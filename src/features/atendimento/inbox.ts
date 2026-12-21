// Fila de mensagens capturadas automaticamente dos apps (modo
// "automático com aprovação"): classifica sozinho, pré-escreve a resposta no
// webview e registra tudo aqui para o painel mostrar.
//
// Copiloto na bolha: quando a mensagem transborda e existe uma LLM conectada
// pelo usuário, um analisador registrado no boot (o Agente IA) gera em
// segundo plano um resumo de 1 linha e um rascunho de resposta. Nada é
// enviado sozinho: o rascunho só pré-escreve no campo (Enter é do humano).

import { makeAutoObservable } from 'mobx';

import { gerarTicket, processarAtendimento } from './pipeline';
import { respostasStore } from './respostas';
import {
  type ClienteAtendimento,
  NAO_COBERTO,
  type ResultadoAtendimento,
  type Ticket,
} from './types';

const KEY_INBOX = 'ateendi.atendimento.inbox';
const KEY_AUTO = 'ateendi.atendimento.autoAtivo';
const KEY_COPILOTO = 'ateendi.atendimento.copilotoAtivo';
const LIMITE_FILA = 200;

export type StatusMensagem =
  | 'RESPONDIDO' // resposta pré-escrita no campo, aguardando Enter do usuário
  | 'TRANSBORDADO' // sem cobertura/risco — ticket gerado, humano decide
  | 'IGNORADA'; // atendimento automático desligado

/** De onde veio o rascunho sugerido na bolha. */
export type OrigemRascunho = 'faq' | 'fluxo' | 'agente';

/** Estado do copiloto para uma mensagem específica. */
export type EstadoCopiloto =
  | 'ocioso'
  | 'analisando'
  | 'pronto'
  | 'erro'
  | 'desligado';

/** O que deve ser entregue na conversa (texto e/ou mídia). */
export interface RespostaEnvio {
  texto: string | null;
  midia: { tipo: 'imagem' | 'audio'; url: string } | null;
  /** Nome da resposta pré-configurada que originou (quando houver). */
  fluxoNome?: string;
}

export interface MensagemEntrante {
  id: string;
  servico: string;
  remetente: string;
  texto: string;
  recebidoEm: string;
  status: StatusMensagem;
  resultado: ResultadoAtendimento;
  /** Texto que foi (ou seria) pré-escrito no campo de digitação. */
  respostaEnviada: string | null;
  /** Mídia preparada pela resposta pré-configurada (imagem/áudio). */
  midia: { tipo: 'imagem' | 'audio'; url: string } | null;
  /** Resposta pré-configurada que disparou, quando foi o caso. */
  fluxoNome: string | null;
  ticketId: string | null;
  /** Resumo de 1 linha exibido na bolha (copiloto ou origem da resposta). */
  resumo?: string | null;
  /** Rascunho sugerido para pré-escrever no campo (nunca enviado sozinho). */
  rascunho?: string | null;
  origemRascunho?: OrigemRascunho | null;
  copiloto?: EstadoCopiloto;
  copilotoErro?: string | null;
}

export interface NotificacaoAtendimento {
  id: string;
  remetente: string;
  servico: string;
  texto: string;
  status: StatusMensagem;
  em: number;
  ticketId: string | null;
  fluxoNome: string | null;
  topico: string | null;
  motivo: string | null;
  resumo: string | null;
  rascunho: string | null;
  origemRascunho: OrigemRascunho | null;
  copiloto: EstadoCopiloto;
  copilotoErro: string | null;
}

/** Entrada enviada ao analisador (LLM) do copiloto. */
export interface EntradaCopiloto {
  remetente: string;
  mensagem: string;
  servico: string;
  intencao: string;
  urgencia: string;
  motivo: string | null;
}

export interface SugestaoCopiloto {
  resumo: string;
  rascunho: string;
}

export type AnalisadorCopiloto = (
  entrada: EntradaCopiloto,
) => Promise<SugestaoCopiloto | null>;

let analisadorCopiloto: AnalisadorCopiloto | null = null;

/**
 * Registra quem analisa mensagens transbordadas com a LLM do usuário.
 * Fica como injeção para o inbox não depender do Agente IA (e para os testes
 * poderem simular a resposta).
 */
export function definirAnalisadorCopiloto(
  analisador: AnalisadorCopiloto | null,
): void {
  analisadorCopiloto = analisador;
}

const MOTIVO_LABELS: Record<string, string> = {
  reclamacao_critica: 'reclamação crítica',
  cancelamento_ou_reembolso_critico: 'cancelamento ou reembolso crítico',
  nao_coberto_pela_base: 'não coberto pela FAQ',
  fora_de_escopo_urgente: 'fora do escopo (urgente)',
  transbordo_manual: 'encaminhado manualmente',
};

function lerJson<T>(chave: string, padrao: T): T {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown): void {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // localStorage cheio/indisponível: segue sem persistir.
  }
}

function normalizarItem(m: MensagemEntrante): MensagemEntrante {
  return {
    resumo: null,
    rascunho: null,
    origemRascunho: null,
    copiloto: m.status === 'TRANSBORDADO' ? 'ocioso' : 'pronto',
    copilotoErro: null,
    ...m,
  };
}

function notificacaoDe(
  item: MensagemEntrante,
  em: number,
): NotificacaoAtendimento {
  return {
    id: item.id,
    remetente: item.remetente,
    servico: item.servico,
    texto: item.texto,
    status: item.status,
    em,
    ticketId: item.ticketId,
    fluxoNome: item.fluxoNome,
    topico: item.resultado.trechos?.[0]?.topico ?? null,
    motivo: item.resultado.motivo_transbordo ?? null,
    resumo: item.resumo ?? null,
    rascunho: item.rascunho ?? null,
    origemRascunho: item.origemRascunho ?? null,
    copiloto: item.copiloto ?? 'ocioso',
    copilotoErro: item.copilotoErro ?? null,
  };
}

function erroTexto(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

class AtendimentoInbox {
  mensagens: MensagemEntrante[] = [];

  autoAtivo = true;

  /** Copiloto na bolha: resumo + rascunho quando a mensagem transborda. */
  copilotoAtivo = true;

  /** Última resposta que falhou ao ser escrita no webview (tela fechada etc.). */
  ultimoErro: string | null = null;

  /** Notificação flutuante da última mensagem recebida. */
  notificacao: NotificacaoAtendimento | null = null;

  constructor() {
    makeAutoObservable(this);
    const salvas = lerJson<MensagemEntrante[]>(KEY_INBOX, []);
    this.mensagens = Array.isArray(salvas)
      ? salvas.map(item => normalizarItem(item))
      : [];
    this.autoAtivo = lerJson<boolean>(KEY_AUTO, true);
    this.copilotoAtivo = lerJson<boolean>(KEY_COPILOTO, true);
  }

  private persistir(): void {
    gravar(KEY_INBOX, this.mensagens.slice(0, LIMITE_FILA));
  }

  setAutoAtivo(valor: boolean): void {
    this.autoAtivo = valor;
    gravar(KEY_AUTO, valor);
  }

  setCopilotoAtivo(valor: boolean): void {
    this.copilotoAtivo = valor;
    gravar(KEY_COPILOTO, valor);
  }

  /**
   * Processa uma mensagem capturada do webview.
   * Devolve o texto a ser pré-escrito no campo, ou null quando não há
   * resposta automática (transbordo ou desligado).
   */
  receber(entrada: {
    servico: string;
    remetente: string;
    texto: string;
    recebidoEm: string;
  }): RespostaEnvio | null {
    const cliente: ClienteAtendimento = {
      cliente_id: '',
      nome: entrada.remetente,
      telefone: '',
    };

    const resultado = processarAtendimento({
      mensagem: entrada.texto,
      cliente,
      servico: entrada.servico || undefined,
    });

    let status: StatusMensagem;
    let respostaEnviada: string | null = null;
    let midia: RespostaEnvio['midia'] = null;
    let fluxoNome: string | null = null;
    let ticketId: string | null = null;

    if (this.autoAtivo) {
      // 1) Resposta pré-configurada (texto, imagem, áudio, menu, botões)
      //    tem prioridade sobre o pipeline de FAQ — é o que o usuário montou.
      const pre = respostasStore.processar({
        servico: entrada.servico,
        remetente: entrada.remetente,
        texto: entrada.texto,
      });

      if (pre && (pre.texto || pre.midia)) {
        status = 'RESPONDIDO';
        respostaEnviada = pre.texto;
        midia = pre.midia;
        fluxoNome = pre.fluxoNome;
      } else if (resultado.transbordo) {
        // 2) Sem cobertura: ticket para o humano decidir.
        status = 'TRANSBORDADO';
        const ticket: Ticket = gerarTicket(resultado, {
          mensagem: entrada.texto,
          cliente,
          servico: entrada.servico || undefined,
        });
        ticketId = ticket.ticket_id;
      } else {
        // 3) Base de FAQ cobriu o tema.
        status = 'RESPONDIDO';
        respostaEnviada = resultado.resposta;
      }
    } else {
      status = 'IGNORADA';
    }

    // ---- Copiloto: resumo + rascunho sugerido -------------------------
    const topico = resultado.trechos?.[0]?.topico ?? null;
    let resumo: string | null = null;
    let rascunho: string | null = null;
    let origemRascunho: OrigemRascunho | null = null;
    let copiloto: EstadoCopiloto;
    let deveAnalisar = false;

    if (fluxoNome && respostaEnviada) {
      // Resposta pré-configurada pelo usuário já está pronta no campo.
      resumo = `Fluxo: ${fluxoNome}`;
      rascunho = respostaEnviada;
      origemRascunho = 'fluxo';
      copiloto = 'pronto';
    } else if (!resultado.transbordo && resultado.resposta !== NAO_COBERTO) {
      // FAQ cobriu: reaproveita a resposta da base, sem gastar tokens.
      resumo = topico ? `Assunto: ${topico}` : 'Coberto pela FAQ';
      rascunho = resultado.resposta;
      origemRascunho = 'faq';
      copiloto = 'pronto';
    } else {
      // Transbordo: o copiloto (se ligado e com chave conectada) analisa em
      // segundo plano e preenche resumo + rascunho quando responder.
      const motivo = resultado.motivo_transbordo;
      resumo = `Motivo: ${MOTIVO_LABELS[motivo ?? ''] ?? motivo ?? 'precisa de humano'}`;
      if (this.copilotoAtivo && analisadorCopiloto) {
        copiloto = 'analisando';
        deveAnalisar = true;
      } else {
        copiloto = 'desligado';
      }
    }

    const item: MensagemEntrante = {
      id: `msg_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 7)}`,
      servico: entrada.servico,
      remetente: entrada.remetente,
      texto: entrada.texto,
      recebidoEm: entrada.recebidoEm,
      status,
      resultado,
      respostaEnviada,
      midia,
      fluxoNome,
      ticketId,
      resumo,
      rascunho,
      origemRascunho,
      copiloto,
      copilotoErro: null,
    };

    this.mensagens = [item, ...this.mensagens].slice(0, LIMITE_FILA);
    this.persistir();
    this.notificacao = notificacaoDe(item, Date.now());

    if (deveAnalisar) {
      this.executarCopiloto(item.id).catch(error => {
        this.atualizarItem(item.id, {
          copiloto: 'erro',
          copilotoErro: erroTexto(error),
        });
      });
    }

    if (status !== 'RESPONDIDO') return null;
    if (!respostaEnviada && !midia) return null;
    return { texto: respostaEnviada, midia, fluxoNome: fluxoNome ?? undefined };
  }

  /** Atualiza uma mensagem (e a bolha, se for a mesma) de forma reativa. */
  private atualizarItem(id: string, patch: Partial<MensagemEntrante>): void {
    let achou = false;
    const atualizadas = this.mensagens.map(m => {
      if (m.id !== id) return m;
      achou = true;
      return { ...m, ...patch };
    });
    if (!achou) return;
    this.mensagens = atualizadas;
    this.persistir();
    if (this.notificacao?.id === id) {
      const item = atualizadas.find(m => m.id === id);
      if (item) {
        this.notificacao = notificacaoDe(item, this.notificacao.em);
      }
    }
  }

  private async executarCopiloto(id: string): Promise<void> {
    const item = this.mensagens.find(m => m.id === id);
    const analisador = analisadorCopiloto;
    if (!item || !analisador) {
      this.atualizarItem(id, { copiloto: 'desligado' });
      return;
    }

    this.atualizarItem(id, { copiloto: 'analisando', copilotoErro: null });

    try {
      const sugestao = await analisador({
        remetente: item.remetente,
        mensagem: item.texto,
        servico: item.servico,
        intencao: item.resultado.classificacao.intencao,
        urgencia: item.resultado.classificacao.urgencia,
        motivo: item.resultado.motivo_transbordo,
      });
      if (!sugestao || (!sugestao.resumo && !sugestao.rascunho)) {
        this.atualizarItem(id, { copiloto: 'desligado' });
        return;
      }
      this.atualizarItem(id, {
        copiloto: 'pronto',
        copilotoErro: null,
        resumo: sugestao.resumo || item.resumo || null,
        rascunho: sugestao.rascunho || null,
        origemRascunho: sugestao.rascunho
          ? 'agente'
          : (item.origemRascunho ?? null),
      });
    } catch (error) {
      this.atualizarItem(id, {
        copiloto: 'erro',
        copilotoErro: erroTexto(error),
      });
    }
  }

  /** Texto que o botão "Usar rascunho" da bolha vai pré-escrever. */
  rascunhoDe(id: string): string | null {
    const item = this.mensagens.find(m => m.id === id);
    if (!item) return null;
    const texto = (item.rascunho ?? item.respostaEnviada ?? '').trim();
    return texto || null;
  }

  /**
   * Pré-escreve o rascunho no campo da conversa (nunca envia: Enter é do
   * humano) e leva o usuário até a conversa.
   */
  usarRascunho(id: string): boolean {
    const item = this.mensagens.find(m => m.id === id);
    const texto = this.rascunhoDe(id);
    if (!item || !texto || !item.servico) return false;
    try {
      const { ferdium } = window as any;
      const acoes = ferdium?.actions?.service;
      if (!acoes?.sendIPCMessage) return false;
      acoes.setActive?.({ serviceId: item.servico });
      acoes.sendIPCMessage({
        serviceId: item.servico,
        channel: 'atendimento:reply',
        args: { texto, midia: null },
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Abre um ticket de transbordo para uma mensagem que ainda não tinha sido
   * encaminhada (ex.: o atendente achou melhor não usar a resposta da FAQ).
   */
  transbordar(id: string): Ticket | null {
    const item = this.mensagens.find(m => m.id === id);
    if (!item) return null;

    if (item.ticketId) {
      const existente = this.tickets().find(t => t.ticket_id === item.ticketId);
      if (existente) return existente;
    }

    const cliente: ClienteAtendimento = {
      cliente_id: '',
      nome: item.remetente,
      telefone: '',
    };
    const motivo = item.resultado.motivo_transbordo ?? 'transbordo_manual';
    const resultado: ResultadoAtendimento = {
      ...item.resultado,
      status: 'TRANSBORDADO',
      transbordo: true,
      motivo_transbordo: motivo,
    };

    try {
      const ticket = gerarTicket(resultado, {
        mensagem: item.texto,
        cliente,
        servico: item.servico || undefined,
      });
      this.atualizarItem(id, {
        status: 'TRANSBORDADO',
        ticketId: ticket.ticket_id,
        resultado,
      });
      return ticket;
    } catch (error) {
      this.ultimoErro = erroTexto(error);
      return null;
    }
  }

  private tickets(): Ticket[] {
    try {
      const bruto = localStorage.getItem('ateendi.atendimento.tickets');
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? (lista as Ticket[]) : [];
    } catch {
      return [];
    }
  }

  marcarFalha(erro: string): void {
    this.ultimoErro = erro;
  }

  limparErro(): void {
    this.ultimoErro = null;
  }

  descartar(id: string): void {
    this.mensagens = this.mensagens.filter(m => m.id !== id);
    this.persistir();
  }

  limpar(): void {
    this.mensagens = [];
    this.persistir();
  }

  dispensarNotificacao(id?: string): void {
    if (!id || this.notificacao?.id === id) this.notificacao = null;
  }

  get pendentes(): MensagemEntrante[] {
    return this.mensagens.filter(m => m.status === 'RESPONDIDO');
  }

  get transbordadas(): MensagemEntrante[] {
    return this.mensagens.filter(m => m.status === 'TRANSBORDADO');
  }
}

export const atendimentoInbox = new AtendimentoInbox();
