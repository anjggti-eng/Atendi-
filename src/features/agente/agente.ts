// Agente IA do Ateendi+ — cada pessoa conecta a PRÓPRIA conta Meta (Muse).
//
// A chave da API (criada em dev.meta.ai) é salva pelo processo principal no
// cofre do sistema e nunca volta para a interface: aqui só ficam o estado
// "conectado", a chave mascarada, o modelo escolhido e o histórico do chat.
//
// O loop é o clássico de tool calling (compatível com OpenAI/chat
// completions): manda o histórico + ferramentas, executa as chamadas
// localmente e devolve o resultado até o modelo fechar a resposta.

import { ipcRenderer } from 'electron';
import { makeAutoObservable, runInAction } from 'mobx';

import { FERRAMENTAS, executarFerramenta } from './ferramentas';
import { MODELOS_MUSE, MODELO_PADRAO, modeloValido } from './modelos';

const KEY_MODELO = 'ateendi.agente.modelo';
const KEY_HISTORICO = 'ateendi.agente.historico';
const MAX_HISTORICO = 40;
const MAX_ITERACOES = 6;

export interface MensagemAgente {
  id: string;
  papel: 'user' | 'assistant';
  conteudo: string;
  criadoEm: number;
  ferramentas?: string[];
  erro?: boolean;
}

interface RespostaChat {
  ok: boolean;
  status: number;
  json: unknown;
}

interface MensagemApi {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: {
    id?: string;
    type?: string;
    function?: { name?: string; arguments?: string };
  }[];
  tool_call_id?: string;
}

const SYSTEM_PROMPT = `Você é o Agente Muse dentro do Ateendi+, um aplicativo desktop de atendimento com várias contas conectadas (WhatsApp, Telegram, Gmail e outros).
Você ajuda o atendente a entender o que chegou, consultar a base de FAQ e preparar respostas.
Regras:
- Responda em português do Brasil, curto e direto.
- Não invente informação que não esteja nas ferramentas ou no que o usuário disse.
- Use as ferramentas para ler a fila, consultar FAQs e classificar mensagens.
- Para preparar uma resposta use rascunhar_resposta com o servico_id correto: ela apenas pré-escreve no campo de digitação da conta, e o atendente decide enviar (Enter). Nunca diga que a mensagem foi enviada.
- Se a base não cobrir o assunto, diga que não há cobertura e sugira transbordo para um humano.
- Não repita dados pessoais sem necessidade.`;

function idMensagem(): string {
  return `agt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function mascarar(chave: string): string {
  if (chave.length <= 4) return '••••';
  return `••••••••${chave.slice(-4)}`;
}

function lerModeloSalvo(): string {
  try {
    const salvo = localStorage.getItem(KEY_MODELO) ?? '';
    return modeloValido(salvo) ? salvo : MODELO_PADRAO;
  } catch {
    return MODELO_PADRAO;
  }
}

function lerHistorico(): MensagemAgente[] {
  try {
    const bruto = localStorage.getItem(KEY_HISTORICO);
    if (!bruto) return [];
    const lista = JSON.parse(bruto) as MensagemAgente[];
    if (!Array.isArray(lista)) return [];
    return lista.filter(
      m =>
        m &&
        (m.papel === 'user' || m.papel === 'assistant') &&
        typeof m.conteudo === 'string',
    );
  } catch {
    return [];
  }
}

function formatarErroApi(r: RespostaChat | undefined): string {
  if (!r) return 'Sem resposta do serviço.';
  const detalhe =
    (r.json as { error?: { message?: string } } | null)?.error?.message ?? '';
  if (r.status === 0) {
    return `Não consegui falar com a Meta. Verifique a internet.${
      detalhe ? ` (${detalhe})` : ''
    }`;
  }
  if (r.status === 401 || r.status === 403) {
    return 'A Meta recusou a chave. Confira a chave ou crie outra em dev.meta.ai e reconecte.';
  }
  if (r.status === 429) {
    return 'Limite de uso da sua conta Meta atingido. Tente novamente em instantes.';
  }
  if (r.status === 404) {
    return `Modelo ou recurso não encontrado na Meta.${
      detalhe ? ` (${detalhe})` : ''
    }`;
  }
  return `A Meta retornou erro ${r.status}.${detalhe ? ` ${detalhe}` : ''}`;
}

class AgenteStore {
  conectado = false;

  mascarada = '';

  modelo = MODELO_PADRAO;

  mensagens: MensagemAgente[] = [];

  enviando = false;

  testando = false;

  erro: string | null = null;

  statusConexao: 'desconhecido' | 'ok' | 'erro' = 'desconhecido';

  private inicializado = false;

  constructor() {
    makeAutoObservable(this);
    this.modelo = lerModeloSalvo();
    this.mensagens = lerHistorico().slice(-MAX_HISTORICO);
  }

  private persistir(): void {
    try {
      localStorage.setItem(
        KEY_HISTORICO,
        JSON.stringify(this.mensagens.slice(-MAX_HISTORICO)),
      );
    } catch {
      // sem espaço/localStorage: segue só em memória
    }
  }

  async inicializar(): Promise<void> {
    if (this.inicializado) return;
    this.inicializado = true;
    try {
      const r = (await ipcRenderer.invoke('agente:ler-chave')) as {
        conectado?: boolean;
        mascarada?: string;
      };
      runInAction(() => {
        this.conectado = Boolean(r?.conectado);
        this.mascarada = r?.mascarada ?? '';
      });
      if (this.conectado) await this.testar();
    } catch {
      // IPC indisponível (testes): mantém desconectado
    }
  }

  setModelo(id: string): void {
    if (!modeloValido(id)) return;
    this.modelo = id;
    try {
      localStorage.setItem(KEY_MODELO, id);
    } catch {
      // ignora
    }
  }

  get modeloAtual() {
    return MODELOS_MUSE.find(m => m.id === this.modelo) ?? MODELOS_MUSE[0];
  }

  limparErro(): void {
    this.erro = null;
  }

  /** Conecta a conta Meta do usuário (salva a chave no cofre e testa). */
  async conectar(chave: string): Promise<{ ok: boolean; erro?: string }> {
    const limpa = chave.trim();
    this.erro = null;
    this.testando = true;
    try {
      const salvo = (await ipcRenderer.invoke(
        'agente:salvar-chave',
        limpa,
      )) as {
        ok?: boolean;
        erro?: string;
      };
      if (!salvo?.ok) {
        const msg =
          salvo?.erro === 'disco'
            ? 'Não consegui salvar a chave no computador.'
            : 'Chave inválida. Copie a chave inteira criada em dev.meta.ai (Model API → API keys).';
        runInAction(() => {
          this.erro = msg;
        });
        return { ok: false, erro: msg };
      }

      const teste = (await ipcRenderer.invoke('agente:testar-chave')) as {
        ok?: boolean;
        status?: number;
        erro?: string;
      };

      if (teste?.ok) {
        runInAction(() => {
          this.conectado = true;
          this.mascarada = mascarar(limpa);
          this.statusConexao = 'ok';
        });
        return { ok: true };
      }

      if (
        teste?.status === 401 ||
        teste?.status === 403 ||
        teste?.status === 400
      ) {
        await ipcRenderer.invoke('agente:remover-chave');
        const msg =
          'A Meta recusou esta chave. Confira se copiou inteira ou crie outra em dev.meta.ai.';
        runInAction(() => {
          this.conectado = false;
          this.mascarada = '';
          this.statusConexao = 'erro';
          this.erro = msg;
        });
        return { ok: false, erro: msg };
      }

      if (teste?.status === 0) {
        // Sem internet ou API fora do ar: guarda a chave e tenta de novo depois.
        runInAction(() => {
          this.conectado = true;
          this.mascarada = mascarar(limpa);
          this.statusConexao = 'desconhecido';
        });
        return { ok: true };
      }

      await ipcRenderer.invoke('agente:remover-chave');
      const msg = `A Meta respondeu erro ${teste?.status ?? '?'}. Tente novamente.`;
      runInAction(() => {
        this.erro = msg;
      });
      return { ok: false, erro: msg };
    } catch {
      const msg = 'Não consegui salvar a chave. Tente novamente.';
      runInAction(() => {
        this.erro = msg;
      });
      return { ok: false, erro: msg };
    } finally {
      runInAction(() => {
        this.testando = false;
      });
    }
  }

  async desconectar(): Promise<void> {
    try {
      await ipcRenderer.invoke('agente:remover-chave');
    } catch {
      // ignora
    }
    runInAction(() => {
      this.conectado = false;
      this.mascarada = '';
      this.statusConexao = 'desconhecido';
      this.erro = null;
      this.mensagens = [];
    });
    this.persistir();
  }

  async testar(): Promise<boolean> {
    this.testando = true;
    try {
      const r = (await ipcRenderer.invoke('agente:testar-chave')) as {
        ok?: boolean;
        status?: number;
        erro?: string;
      };
      const ok = Boolean(r?.ok);
      runInAction(() => {
        this.statusConexao = ok
          ? 'ok'
          : r?.status === 401 || r?.status === 403
            ? 'erro'
            : this.statusConexao === 'ok'
              ? 'ok'
              : 'desconhecido';
        if (!ok && r?.status && r.status !== 0) {
          this.erro =
            r.status === 401 || r.status === 403
              ? 'A Meta recusou a chave. Reconecte sua conta.'
              : `A Meta retornou erro ${r.status}.`;
        }
      });
      return ok;
    } catch {
      return false;
    } finally {
      runInAction(() => {
        this.testando = false;
      });
    }
  }

  limparConversa(): void {
    this.mensagens = [];
    this.erro = null;
    this.persistir();
  }

  async enviar(texto: string): Promise<void> {
    const limpo = texto.trim();
    if (!limpo || this.enviando) return;
    if (!this.conectado) {
      this.erro = 'Conecte sua conta Meta em Configurações → Agente IA.';
      return;
    }

    this.erro = null;
    const mensagemUsuario: MensagemAgente = {
      id: idMensagem(),
      papel: 'user',
      conteudo: limpo,
      criadoEm: Date.now(),
    };
    this.mensagens = [...this.mensagens, mensagemUsuario].slice(-MAX_HISTORICO);
    this.persistir();
    this.enviando = true;

    const conversa: MensagemApi[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...this.mensagens
        .filter(m => !m.erro)
        .slice(-20)
        .map<MensagemApi>(m => ({
          role: m.papel === 'user' ? 'user' : 'assistant',
          content: m.conteudo,
        })),
    ];
    const usadas: string[] = [];
    let respostaFinal = '';
    let erroFinal: string | null = null;

    try {
      for (let passo = 0; passo <= MAX_ITERACOES; passo += 1) {
        // Sequencial de propósito: o próximo passo depende das ferramentas
        // executadas agora.
        // eslint-disable-next-line no-await-in-loop
        const r = (await ipcRenderer.invoke('agente:requisitar', {
          caminho: '/chat/completions',
          corpo: {
            model: this.modelo,
            messages: conversa,
            tools: FERRAMENTAS,
            tool_choice: 'auto',
          },
        })) as RespostaChat;

        if (!r?.ok) {
          erroFinal = formatarErroApi(r);
          break;
        }

        const escolha = (
          r.json as {
            choices?: { message?: MensagemApi }[];
          } | null
        )?.choices?.[0]?.message;
        if (!escolha) {
          erroFinal = 'A Meta respondeu sem mensagem.';
          break;
        }

        const chamadas = Array.isArray(escolha.tool_calls)
          ? escolha.tool_calls
          : [];

        if (chamadas.length === 0) {
          respostaFinal =
            typeof escolha.content === 'string' ? escolha.content.trim() : '';
          break;
        }

        conversa.push({
          role: 'assistant',
          content: escolha.content ?? null,
          tool_calls: chamadas,
        });

        for (const chamada of chamadas) {
          const nome = chamada?.function?.name ?? '';
          usadas.push(nome);
          let args: unknown = {};
          try {
            args = JSON.parse(chamada?.function?.arguments || '{}');
          } catch {
            args = {};
          }
          const resultado = executarFerramenta(nome, args);
          conversa.push({
            role: 'tool',
            tool_call_id: chamada?.id ?? '',
            content: JSON.stringify(resultado),
          });
        }
      }

      if (!erroFinal && !respostaFinal) {
        respostaFinal =
          'Não consegui concluir a resposta. Tente pedir de forma mais direta.';
      }
    } catch {
      erroFinal = 'Falha inesperada ao falar com o agente. Tente novamente.';
    }

    const nova: MensagemAgente = erroFinal
      ? {
          id: idMensagem(),
          papel: 'assistant',
          conteudo: erroFinal,
          criadoEm: Date.now(),
          erro: true,
        }
      : {
          id: idMensagem(),
          papel: 'assistant',
          conteudo: respostaFinal,
          criadoEm: Date.now(),
          ...(usadas.length > 0 ? { ferramentas: usadas } : {}),
        };

    runInAction(() => {
      this.mensagens = [...this.mensagens, nova].slice(-MAX_HISTORICO);
      this.enviando = false;
      if (erroFinal) this.erro = erroFinal;
    });
    this.persistir();
  }
}

export const agenteStore = new AgenteStore();
