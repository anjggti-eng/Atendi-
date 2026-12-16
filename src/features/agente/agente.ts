// Agente de atendimento integrado ao Ateendi+.
//
// O agente conversa no formato OpenAI-compatible (/chat/completions) e pode
// chamar "ferramentas" locais (listar fila, consultar FAQ, classificar,
// rascunhar resposta). A chave fica no processo principal (safeStorage); aqui
// no renderer só guardamos preferências (provedor, base URL, modelo).
//
// IMPORTANTE: a ferramenta de rascunho NUNCA envia mensagem. Ela só
// pré-escreve no campo de digitação para o atendente confirmar (Enter).

import { makeAutoObservable, runInAction } from 'mobx';

import {
  executarFerramenta,
  FERRAMENTAS,
  type FerramentaNome,
} from './ferramentas';
import {
  obterProvedor,
  PROVEDOR_PADRAO,
  PROVEDORES,
  type ProvedorAgente,
} from './modelos';

const KEY_MODELO = 'ateendi.agente.modelo';
const KEY_PROVEDOR = 'ateendi.agente.provedor';
const KEY_BASE_URL = 'ateendi.agente.baseUrl';
const MAX_PASSOS = 6;

export interface MensagemChat {
  id: string;
  papel: 'usuario' | 'agente' | 'aviso';
  texto: string;
  ferramenta?: FerramentaNome;
}

interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

type MsgApi =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string };

const SISTEMA = `Você é o agente de atendimento do Ateendi+.
O Ateendi+ reúne contas de WhatsApp/Telegram/Instagram etc. em um só lugar.
Você ajuda o atendente a: ver a fila de contas conectadas, consultar a base de FAQ,
classificar mensagens e preparar respostas.

Regras:
- Responda em português, de forma curta e objetiva.
- Use as ferramentas quando elas ajudarem (listar contas, consultar FAQ, classificar).
- Para preparar uma resposta use rascunhar_resposta com o servico_id correto: ela apenas pré-escreve no campo de digitação da conta, e o atendente decide enviar (Enter). Nunca diga que a mensagem foi enviada.
- Se a base não cobrir o assunto, diga que não há cobertura e sugira atendimento humano.
- Nunca invente dados que as ferramentas não retornaram.`;

function id(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // segue sem persistir
  }
}

function textoConteudo(conteudo: unknown): string {
  if (typeof conteudo === 'string') return conteudo;
  if (Array.isArray(conteudo)) {
    return conteudo
      .map(parte =>
        parte && typeof parte === 'object' && 'text' in (parte as object)
          ? String((parte as { text?: unknown }).text ?? '')
          : '',
      )
      .join('');
  }
  return '';
}

function erroApi(r: { status: number; json: unknown }): string {
  const corpo = r.json as { error?: { message?: string } } | null;
  const detalhe =
    corpo?.error && typeof corpo.error.message === 'string'
      ? corpo.error.message
      : '';
  if (r.status === 0) {
    return `Não consegui conectar ao provedor. Verifique a internet${
      detalhe ? ` (${detalhe})` : ''
    }.`;
  }
  if (r.status === 401 || r.status === 403) {
    return 'O provedor recusou a chave. Confira se copiou inteira ou gere outra.';
  }
  if (r.status === 429) {
    return 'Limite de uso da conta atingido. Tente de novo em instantes.';
  }
  if (r.status === 404) {
    return `Modelo ou endpoint não encontrado.${detalhe ? ` (${detalhe})` : ''}`;
  }
  return `O provedor retornou erro ${r.status}.${detalhe ? ` ${detalhe}` : ''}`;
}

class AgenteStore {
  aberto = false;

  conectado = false;

  sufixoChave = '';

  provedorId = PROVEDOR_PADRAO;

  baseUrl = obterProvedor(PROVEDOR_PADRAO).baseUrl;

  modelo = obterProvedor(PROVEDOR_PADRAO).modeloPadrao;

  mensagens: MensagemChat[] = [];

  digitando = false;

  erroConexao = '';

  statusConexao: 'desconhecido' | 'ok' | 'erro' = 'desconhecido';

  private inicializado = false;

  constructor() {
    makeAutoObservable(this);
  }

  get provedor(): ProvedorAgente {
    return obterProvedor(this.provedorId);
  }

  get provedores(): ProvedorAgente[] {
    return PROVEDORES;
  }

  get podeEnviar(): boolean {
    return this.conectado && !this.digitando;
  }

  get baseUrlEfetiva(): string {
    const v = this.baseUrl.trim();
    return v || this.provedor.baseUrl || obterProvedor(PROVEDOR_PADRAO).baseUrl;
  }

  iniciar(): void {
    if (this.inicializado) return;
    this.inicializado = true;
    const provedor = ler(KEY_PROVEDOR);
    if (provedor && obterProvedor(provedor).id === provedor) {
      this.provedorId = provedor;
    }
    const base = ler(KEY_BASE_URL);
    this.baseUrl = base ?? this.provedor.baseUrl;
    const modelo = ler(KEY_MODELO);
    this.modelo = modelo ?? this.provedor.modeloPadrao;
    this.atualizarConexao();
  }

  async atualizarConexao(): Promise<void> {
    try {
      const r = await window['ferdium'].agenteLerChave();
      runInAction(() => {
        this.conectado = r.conectado;
        this.sufixoChave = r.conectado ? r.sufixo : '';
        if (!r.conectado) this.statusConexao = 'desconhecido';
      });
    } catch {
      // rodando fora do Electron (ex.: testes) — sem IPC.
    }
  }

  setAberto(valor: boolean): void {
    this.aberto = valor;
    if (valor) this.iniciar();
  }

  alternar(): void {
    this.setAberto(!this.aberto);
  }

  definirProvedor(id: string): void {
    const p = obterProvedor(id);
    this.provedorId = p.id;
    this.baseUrl = p.baseUrl;
    if (!p.modelos.some(m => m.id === this.modelo)) {
      this.modelo = p.modeloPadrao;
    }
    gravar(KEY_PROVEDOR, this.provedorId);
    gravar(KEY_BASE_URL, this.baseUrl);
    gravar(KEY_MODELO, this.modelo);
  }

  definirBaseUrl(valor: string): void {
    this.baseUrl = valor;
    gravar(KEY_BASE_URL, valor);
  }

  definirModelo(id: string): void {
    this.modelo = id;
    gravar(KEY_MODELO, id);
  }

  async conectar(chave: string): Promise<boolean> {
    this.erroConexao = '';
    try {
      const salvo = await window['ferdium'].agenteSalvarChave(chave);
      if (!salvo.ok) {
        runInAction(() => {
          this.erroConexao =
            'Chave inválida. Cole a chave inteira da sua conta.';
        });
        return false;
      }
      // Valida contra o provedor antes de confirmar.
      const teste = await window['ferdium'].agenteTestarChave({
        baseUrl: this.baseUrlEfetiva,
      });
      if (!teste.ok) {
        await window['ferdium'].agenteRemoverChave();
        runInAction(() => {
          this.conectado = false;
          this.sufixoChave = '';
          this.statusConexao = 'erro';
          this.erroConexao =
            teste.status === 0
              ? 'Não consegui conectar ao provedor. Verifique a Base URL e a internet.'
              : 'O provedor recusou esta chave. Confira se copiou inteira ou gere outra.';
        });
        return false;
      }
      runInAction(() => {
        this.conectado = true;
        this.sufixoChave = salvo.sufixo;
        this.statusConexao = 'ok';
        this.erroConexao = '';
      });
      return true;
    } catch (error) {
      runInAction(() => {
        this.erroConexao =
          error instanceof Error ? error.message : String(error);
      });
      return false;
    }
  }

  async desconectar(): Promise<void> {
    try {
      await window['ferdium'].agenteRemoverChave();
    } finally {
      runInAction(() => {
        this.conectado = false;
        this.sufixoChave = '';
        this.statusConexao = 'desconhecido';
      });
    }
  }

  async enviar(texto: string): Promise<void> {
    const pergunta = texto.trim();
    if (!pergunta || this.digitando) return;
    this.iniciar();
    if (!this.conectado) {
      this.mensagens.push({
        id: id(),
        papel: 'aviso',
        texto:
          'Conecte sua conta/chave de LLM nas Configurações > Agente IA para começar.',
      });
      return;
    }

    this.mensagens.push({ id: id(), papel: 'usuario', texto: pergunta });
    this.digitando = true;

    try {
      const resposta = await this.executarLoop(pergunta);
      runInAction(() => {
        this.mensagens.push({ id: id(), papel: 'agente', texto: resposta });
      });
    } catch (error) {
      runInAction(() => {
        this.mensagens.push({
          id: id(),
          papel: 'aviso',
          texto: error instanceof Error ? error.message : String(error),
        });
      });
    } finally {
      runInAction(() => {
        this.digitando = false;
      });
    }
  }

  private async executarLoop(pergunta: string): Promise<string> {
    const historico: MsgApi[] = [
      { role: 'system', content: SISTEMA },
      ...this.mensagens
        .filter(m => m.papel === 'usuario' || m.papel === 'agente')
        .slice(-12)
        .map(m => ({
          role: (m.papel === 'usuario' ? 'user' : 'assistant') as
            | 'user'
            | 'assistant',
          content: m.texto,
        })),
      { role: 'user', content: pergunta },
    ];

    for (let passo = 0; passo < MAX_PASSOS; passo += 1) {
      // eslint-disable-next-line no-await-in-loop
      const r = await window['ferdium'].agenteRequisitar({
        baseUrl: this.baseUrlEfetiva,
        caminho: '/chat/completions',
        metodo: 'POST',
        corpo: {
          model: this.modelo,
          messages: historico,
          tools: FERRAMENTAS,
          tool_choice: 'auto',
        },
      });

      if (!r.ok) throw new Error(erroApi(r));

      const json = r.json as {
        choices?: {
          message?: { content?: unknown; tool_calls?: ToolCall[] };
        }[];
      };
      const msg = json.choices?.[0]?.message;
      if (!msg) throw new Error('Resposta vazia do provedor.');

      const chamadas = msg.tool_calls ?? [];
      if (chamadas.length === 0) {
        const texto = textoConteudo(msg.content).trim();
        return texto || 'Sem resposta.';
      }

      historico.push({
        role: 'assistant',
        content: textoConteudo(msg.content) || null,
        tool_calls: chamadas,
      });

      for (const chamada of chamadas) {
        const nome = chamada.function?.name as FerramentaNome;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(chamada.function?.arguments || '{}');
        } catch {
          args = {};
        }
        const resultado = executarFerramenta(nome, args);
        runInAction(() => {
          this.mensagens.push({
            id: id(),
            papel: 'aviso',
            texto: this.rotuloFerramenta(nome),
            ferramenta: nome,
          });
        });
        historico.push({
          role: 'tool',
          tool_call_id: chamada.id,
          content: JSON.stringify(resultado),
        });
      }
    }

    return 'Cheguei ao limite de passos. Tente pedir de forma mais específica.';
  }

  private rotuloFerramenta(nome: FerramentaNome): string {
    switch (nome) {
      case 'listar_fila': {
        return 'Consultando contas conectadas…';
      }
      case 'consultar_faq': {
        return 'Consultando a base de FAQ…';
      }
      case 'classificar_mensagem': {
        return 'Classificando a mensagem…';
      }
      case 'rascunhar_resposta': {
        return 'Preparando rascunho no campo de digitação…';
      }
      default: {
        return 'Executando ferramenta…';
      }
    }
  }
}

export const agenteStore = new AgenteStore();
export { PROVEDORES } from './modelos';
export type { ProvedorAgente, ModeloAgente } from './modelos';
