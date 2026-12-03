// Pipeline do atendimento: classificar → buscar FAQ → responder → transbordar.
// Port de main.py do sistema antigo, sem dependência de LLM.
//
// Vive num módulo próprio (e não em `index.ts`) para que `inbox.ts` possa
// consumi-lo sem criar ciclo de imports com o barrel.

import { classificar } from './classifier';
import { acaoSugerida, deveTransbordar, montarTicket } from './escalation';
import { buscarFaqs } from './search';
import {
  agoraIso,
  carregarBase,
  carregarBaseConfig,
  carregarTickets,
  carregarTransbordo,
  proximoTicketId,
  salvarTickets,
} from './storage';
import {
  type ClienteAtendimento,
  type KnowledgeBase,
  NAO_COBERTO,
  type ResultadoAtendimento,
  type Ticket,
} from './types';

/**
 * Resposta restrita à base (RAG fechado): sem trechos o LLM/pipeline nem é
 * chamado — retorna NAO_COBERTO, o que força o transbordo.
 */
function gerarResposta(trechos: ReturnType<typeof buscarFaqs>): string {
  if (trechos.length === 0) return NAO_COBERTO;
  return trechos[0].resposta_padrao;
}

export interface EntradaAtendimento {
  mensagem: string;
  cliente: ClienteAtendimento;
  /** App de origem (id do serviço) para escopar base/regras/tickets. */
  servico?: string;
  base?: KnowledgeBase;
}

export function processarAtendimento(
  entrada: EntradaAtendimento,
): ResultadoAtendimento {
  const base = entrada.base ?? carregarBase(entrada.servico);
  const cfgBase = carregarBaseConfig(entrada.servico);
  const cfgTransbordo = carregarTransbordo(entrada.servico);

  const classificacao = classificar(entrada.mensagem, cfgTransbordo);
  const trechos = buscarFaqs(
    entrada.mensagem,
    base,
    cfgBase.limiar,
    cfgBase.top_k,
  );
  const resposta = gerarResposta(trechos);
  const { transbordo, motivo } = deveTransbordar(
    classificacao,
    resposta,
    entrada.mensagem,
    cfgTransbordo,
  );

  return {
    classificacao,
    trechos,
    resposta,
    status: transbordo ? 'TRANSBORDADO' : 'RESPONDIDO_AUTOMATICO',
    transbordo,
    motivo_transbordo: motivo,
    acao_sugerida: transbordo
      ? acaoSugerida(classificacao.urgencia, cfgTransbordo)
      : null,
  };
}

/** Gera o ticket do transbordo e o anexa ao histórico local. */
export function gerarTicket(
  resultado: ResultadoAtendimento,
  entrada: EntradaAtendimento,
): Ticket {
  const existentes = carregarTickets();
  const cfgTransbordo = carregarTransbordo(entrada.servico);
  const ticket = montarTicket(
    proximoTicketId(existentes),
    agoraIso(),
    entrada.cliente,
    entrada.mensagem,
    resultado.classificacao,
    resultado.motivo_transbordo ?? 'sem_motivo',
    cfgTransbordo,
  );
  if (entrada.servico) ticket.servico = entrada.servico;
  salvarTickets([ticket, ...existentes]);
  return ticket;
}
