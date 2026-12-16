// Agente IA (Muse, da Meta) — pontes de IPC do processo principal.
//
// A chave da API fica SOMENTE nesta máquina, criptografada pelo cofre do
// sistema (safeStorage: DPAPI no Windows, Keychain no macOS, libsecret no
// Linux). O renderer nunca recebe a chave de volta: ele só pergunta se há
// uma conta conectada e o sufixo mascarado. As chamadas para
// https://api.meta.ai/v1 saem daqui (sem CORS).
//
// Cada usuário conecta a PRÓPRIA conta Meta: o limite e o custo ficam na
// conta dele, nada é compartilhado pelo Ateendi+.

import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, ipcMain, safeStorage } from 'electron';

const BASE_URL = 'https://api.meta.ai/v1';
const CAMINHOS_PERMITIDOS = new Set(['/models', '/chat/completions']);
const LIMITE_CORPO_BYTES = 2 * 1024 * 1024;
const TEMPO_LIMITE_MS = 120_000;

/**
 * A chave é criada no painel da Meta (Model API → API keys) e o formato não é
 * documentado como fixo; validamos só o essencial: texto ASCII sem espaços,
 * num tamanho plausível. Quem decide se vale é a própria API.
 */
function chaveValida(chave: string): boolean {
  return (
    chave.length >= 8 && chave.length <= 512 && /^[\u0021-\u007E]+$/.test(chave)
  );
}

interface ResultadoApi {
  ok: boolean;
  status: number;
  json: unknown;
}

function arquivoChave(): string {
  return join(app.getPath('userData'), 'agente-meta.bin');
}

/** Lê a chave salva; null quando não há (ou o arquivo está corrompido). */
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
  return `••••••••${chave.slice(-4)}`;
}

async function chamarMeta(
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
    const resp = await fetch(`${BASE_URL}${caminho}`, {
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
    return {
      ok: false,
      status: 0,
      json: {
        error: {
          message: error instanceof Error ? error.message : 'Falha de rede',
        },
      },
    };
  }
}

interface TesteChave {
  ok: boolean;
  status: number;
  erro?: string;
  modelos?: string[];
}

async function testarChave(chave: string): Promise<TesteChave> {
  const r = await chamarMeta('/models', chave);
  if (r.ok) {
    const dados = (r.json as { data?: { id?: string }[] } | null)?.data;
    return {
      ok: true,
      status: r.status,
      modelos: Array.isArray(dados)
        ? dados
            .map(m => m?.id)
            .filter((id): id is string => typeof id === 'string')
        : [],
    };
  }
  const mensagem =
    (r.json as { error?: { message?: string } } | null)?.error?.message ?? '';
  return {
    ok: false,
    status: r.status,
    erro: mensagem || `Erro ${r.status}`,
  };
}

export default () => {
  ipcMain.handle(
    'agente:salvar-chave',
    (_event, chaveBruta: unknown): { ok: boolean; erro?: string } => {
      const chave = typeof chaveBruta === 'string' ? chaveBruta.trim() : '';
      if (!chaveValida(chave)) {
        return { ok: false, erro: 'formato' };
      }
      try {
        gravarChave(chave);
        return { ok: true };
      } catch {
        return { ok: false, erro: 'disco' };
      }
    },
  );

  ipcMain.handle(
    'agente:ler-chave',
    (): { conectado: boolean; mascarada?: string } => {
      const chave = lerChave();
      if (!chave) return { conectado: false };
      return { conectado: true, mascarada: mascarar(chave) };
    },
  );

  ipcMain.handle('agente:remover-chave', (): { ok: boolean } => {
    removerChave();
    return { ok: true };
  });

  ipcMain.handle(
    'agente:testar-chave',
    async (_event, chaveInformada?: unknown): Promise<TesteChave> => {
      let chave: string | null = null;
      if (typeof chaveInformada === 'string' && chaveInformada.trim()) {
        const limpa = chaveInformada.trim();
        if (!chaveValida(limpa)) {
          return { ok: false, status: 400, erro: 'Formato de chave inválido.' };
        }
        chave = limpa;
      } else {
        chave = lerChave();
      }
      if (!chave) return { ok: false, status: 409, erro: 'sem-chave' };
      return testarChave(chave);
    },
  );

  ipcMain.handle(
    'agente:requisitar',
    async (
      _event,
      pedido: { caminho?: unknown; corpo?: unknown } | undefined,
    ): Promise<ResultadoApi> => {
      const caminho = typeof pedido?.caminho === 'string' ? pedido.caminho : '';
      if (!CAMINHOS_PERMITIDOS.has(caminho)) {
        return {
          ok: false,
          status: 400,
          json: { error: { message: 'Caminho não permitido.' } },
        };
      }
      const chave = lerChave();
      if (!chave) {
        return {
          ok: false,
          status: 409,
          json: {
            error: {
              message: 'Nenhuma conta Meta conectada neste computador.',
            },
          },
        };
      }
      return chamarMeta(caminho, chave, { corpo: pedido?.corpo });
    },
  );
};
