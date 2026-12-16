// Agente IA — pontes de IPC do processo principal.
//
// A chave da API fica SOMENTE nesta máquina, criptografada pelo cofre do
// sistema (safeStorage: DPAPI no Windows, Keychain no macOS, libsecret no
// Linux). O renderer nunca recebe a chave de volta: ele só pergunta se há
// uma chave conectada e o sufixo mascarado. As chamadas HTTP saem daqui
// (sem CORS) direto para o provedor escolhido pelo usuário.
//
// Cada usuário conecta a PRÓPRIA conta/chave: o limite e o custo ficam na
// conta dele, nada é compartilhado pelo Ateendi+.

import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, ipcMain, safeStorage } from 'electron';

const BASE_URL_PADRAO = 'https://api.groq.com/openai/v1';
const CAMINHOS_PERMITIDOS = new Set(['/models', '/chat/completions']);
const LIMITE_CORPO_BYTES = 2 * 1024 * 1024;
const TEMPO_LIMITE_MS = 120_000;

function chaveValida(chave: string): boolean {
  return /^[\w+./:=-]{10,1024}$/.test(chave.trim());
}

function normalizarBaseUrl(valor: string): string {
  try {
    const url = new URL(String(valor || '').trim() || BASE_URL_PADRAO);
    if (url.protocol !== 'https:') return BASE_URL_PADRAO;
    // remove barra final para montar `${base}${caminho}`
    return url.toString().replace(/\/+$/, '');
  } catch {
    return BASE_URL_PADRAO;
  }
}

function ehCaminhoPermitido(caminho: string): boolean {
  return CAMINHOS_PERMITIDOS.has(caminho);
}

interface ResultadoApi {
  ok: boolean;
  status: number;
  json: unknown;
}

function arquivoChave(): string {
  return join(app.getPath('userData'), 'agente-meta.bin');
}

function lerChave(): string | null {
  const caminho = arquivoChave();
  if (!existsSync(caminho)) return null;
  try {
    const bruto = readFileSync(caminho);
    if (bruto.length === 0) return null;
    const cifrada = bruto[0] === 1;
    const dados = bruto.subarray(1);
    if (!cifrada) {
      const texto = dados.toString('utf8').trim();
      return texto || null;
    }
    if (!safeStorage.isEncryptionAvailable()) return null;
    const texto = safeStorage.decryptString(dados).trim();
    return texto || null;
  } catch {
    return null;
  }
}

function gravarChave(chave: string): { criptografada: boolean } {
  const disponivel = safeStorage.isEncryptionAvailable();
  const dados = disponivel
    ? safeStorage.encryptString(chave)
    : Buffer.from(chave, 'utf8');
  const bruto = Buffer.concat([Buffer.from([disponivel ? 1 : 0]), dados]);
  writeFileSync(arquivoChave(), bruto, { mode: 0o600 });
  return { criptografada: disponivel };
}

function removerChave(): void {
  try {
    unlinkSync(arquivoChave());
  } catch {
    // já não existia
  }
}

function mascarar(chave: string): string {
  if (chave.length <= 4) return '••••';
  return `••••${chave.slice(-4)}`;
}

async function chamarApi(
  baseUrl: string,
  caminho: string,
  chave: string,
  opcoes: { metodo?: 'GET' | 'POST'; corpo?: unknown } = {},
): Promise<ResultadoApi> {
  const metodo = opcoes.metodo ?? (opcoes.corpo === undefined ? 'GET' : 'POST');
  const corpo =
    opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo);

  if (corpo && Buffer.byteLength(corpo) > LIMITE_CORPO_BYTES) {
    return {
      ok: false,
      status: 413,
      json: { error: { message: 'Corpo da requisição grande demais.' } },
    };
  }

  try {
    const resp = await fetch(`${normalizarBaseUrl(baseUrl)}${caminho}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${chave}`,
        ...(corpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo,
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });

    const texto = await resp.text();
    let json: unknown;
    try {
      json = texto ? JSON.parse(texto) : null;
    } catch {
      json = { error: { message: texto.slice(0, 500) } };
    }

    return { ok: resp.ok, status: resp.status, json };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { ok: false, status: 0, json: { error: { message: msg } } };
  }
}

export class AgenteIpcHandler {
  registrar(): void {
    ipcMain.handle(
      'agente:salvar-chave',
      async (_event, chaveBruta: unknown) => {
        const chave = String(chaveBruta ?? '').trim();
        if (!chaveValida(chave)) {
          return { ok: false, erro: 'INVALIDO' as const };
        }
        const { criptografada } = gravarChave(chave);
        return { ok: true as const, criptografada, sufixo: mascarar(chave) };
      },
    );

    ipcMain.handle('agente:remover-chave', async () => {
      removerChave();
      return { ok: true as const };
    });

    ipcMain.handle('agente:ler-chave', async () => {
      const chave = lerChave();
      if (!chave) return { conectado: false as const };
      return { conectado: true as const, sufixo: mascarar(chave) };
    });

    ipcMain.handle(
      'agente:testar-chave',
      async (_event, opts: { baseUrl?: unknown } = {}) => {
        const chave = lerChave();
        if (!chave) {
          return {
            ok: false as const,
            status: 0,
            erro: 'SEM_CHAVE' as const,
          };
        }
        const baseUrl = normalizarBaseUrl(String(opts?.baseUrl ?? ''));
        const r = await chamarApi(baseUrl, '/models', chave);
        return { ok: r.ok, status: r.status, json: r.json };
      },
    );

    ipcMain.handle(
      'agente:requisitar',
      async (
        _event,
        opts: {
          baseUrl?: unknown;
          caminho?: unknown;
          metodo?: unknown;
          corpo?: unknown;
        },
      ) => {
        const chave = lerChave();
        if (!chave) {
          return {
            ok: false,
            status: 0,
            json: { error: { message: 'SEM_CHAVE' } },
          };
        }
        const caminho = String(opts?.caminho ?? '');
        if (!ehCaminhoPermitido(caminho)) {
          return {
            ok: false,
            status: 400,
            json: { error: { message: 'Caminho não permitido.' } },
          };
        }
        const baseUrl = normalizarBaseUrl(String(opts?.baseUrl ?? ''));
        const metodo = opts?.metodo === 'GET' ? 'GET' : 'POST';
        return chamarApi(baseUrl, caminho, chave, {
          metodo,
          corpo: opts?.corpo,
        });
      },
    );
  }
}

const handler = new AgenteIpcHandler();
export default function agenteIpc() {
  handler.registrar();
}
