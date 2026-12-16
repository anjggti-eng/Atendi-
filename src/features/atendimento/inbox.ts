// Fila de mensagens capturadas automaticamente dos apps (modo
// "automático com aprovação"): classifica sozinho, pré-escreve a resposta no
// webview e registra tudo aqui para o painel mostrar.

import { makeAutoObservable } from 'mobx';

import { gerarTicket, processarAtendimento } from './pipeline';
import { respostasStore } from './respostas';
import type { ClienteAtendimento, ResultadoAtendimento, Ticket } from './types';

const KEY_INBOX = 'ateendi.atendimento.inbox';
const KEY_AUTO = 'ateendi.atendimento.autoAtivo';
const LIMITE_FILA = 200;

export type StatusMensagem =
  | 'RESPONDIDO' // resposta pré-escrita no campo, aguardando Enter do usuário
  | 'TRANSBORDADO' // sem cobertura/risco — ticket gerado, humano decide
  | 'IGNORADA'; // atendimento automático desligado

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
}

export interface NotificacaoAtendimento {
  id: string;
  remetente: string;
  servico: string;
  texto: string;
  status: StatusMensagem;
  em: number;
}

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

class AtendimentoInbox {
  mensagens: MensagemEntrante[] = [];

  autoAtivo = true;

  /** Última resposta que falhou ao ser escrita no webview (tela fechada etc.). */
  ultimoErro: string | null = null;

  /** Notificação flutuante da última mensagem recebida. */
  notificacao: NotificacaoAtendimento | null = null;

  constructor() {
    makeAutoObservable(this);
    this.mensagens = lerJson<MensagemEntrante[]>(KEY_INBOX, []);
    this.autoAtivo = lerJson<boolean>(KEY_AUTO, true);
  }

  private persistir(): void {
    gravar(KEY_INBOX, this.mensagens.slice(0, LIMITE_FILA));
  }

  setAutoAtivo(valor: boolean): void {
    this.autoAtivo = valor;
    gravar(KEY_AUTO, valor);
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
    };

    this.mensagens = [item, ...this.mensagens].slice(0, LIMITE_FILA);
    this.persistir();
    this.notificacao = {
      id: item.id,
      remetente: item.remetente,
      servico: item.servico,
      texto: item.texto,
      status: item.status,
      em: Date.now(),
    };

    if (status !== 'RESPONDIDO') return null;
    if (!respostaEnviada && !midia) return null;
    return { texto: respostaEnviada, midia, fluxoNome: fluxoNome ?? undefined };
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
