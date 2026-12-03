// Regras de transbordo human-in-the-loop — port de escalation.py.
// Determinístico, fora do LLM: a ordem das regras segue a especificação.

import type {
  Classificacao,
  Ticket,
  TransbordoConfig,
  Urgencia,
} from './types';

function normalizar(texto: string): string {
  const decomposto = texto.toLowerCase().normalize('NFKD');
  let saida = '';
  for (const ch of decomposto) {
    const codigo = ch.codePointAt(0) ?? 0;
    if (codigo < 0x03_00 || codigo > 0x03_6f) saida += ch;
  }
  return saida;
}

function contemTermoCritico(mensagem: string, termos: string[]): boolean {
  const texto = normalizar(mensagem);
  return termos.some(termo => texto.includes(normalizar(termo)));
}

/** Aplica as regras fixas de transbordo, na ordem da especificação. */
export function deveTransbordar(
  classificacao: Classificacao,
  resposta: string,
  mensagemOriginal: string,
  cfg: TransbordoConfig,
): { transbordo: boolean; motivo: string | null } {
  if (
    cfg.reclamacao_critica &&
    classificacao.intencao === 'reclamacao_critica'
  ) {
    return { transbordo: true, motivo: 'reclamacao_critica' };
  }

  if (
    cfg.termos_criticos_urgentes &&
    (classificacao.urgencia === 'alta' ||
      classificacao.urgencia === 'critica') &&
    contemTermoCritico(mensagemOriginal, cfg.termos_criticos)
  ) {
    return { transbordo: true, motivo: 'cancelamento_ou_reembolso_critico' };
  }

  const respostaNormalizada = (resposta || '').trim();
  if (
    cfg.sem_cobertura &&
    (!respostaNormalizada ||
      respostaNormalizada.toUpperCase().includes('NAO_COBERTO'))
  ) {
    return { transbordo: true, motivo: 'nao_coberto_pela_base' };
  }

  if (
    cfg.fora_de_escopo_urgente &&
    classificacao.intencao === 'fora_de_escopo' &&
    (classificacao.urgencia === 'alta' || classificacao.urgencia === 'critica')
  ) {
    return { transbordo: true, motivo: 'fora_de_escopo_urgente' };
  }

  return { transbordo: false, motivo: null };
}

export function acaoSugerida(
  urgencia: Urgencia,
  cfg: TransbordoConfig,
): string {
  return cfg.prazos[urgencia] ?? cfg.prazos.media;
}

export function montarTicket(
  ticketId: string,
  criadoEm: string,
  cliente: Ticket['cliente'],
  mensagemOriginal: string,
  classificacao: Classificacao,
  motivo: string,
  cfg: TransbordoConfig,
): Ticket {
  const acao = acaoSugerida(classificacao.urgencia, cfg);
  let trecho = mensagemOriginal.trim();
  if (trecho.length > 180) trecho = `${trecho.slice(0, 177)}...`;

  const resumo =
    `Cliente ${cliente.nome} (${cliente.cliente_id}) relata: "${trecho}". ` +
    `Intenção: ${classificacao.intencao}. ` +
    `Urgência: ${classificacao.urgencia}. ` +
    `Motivo do transbordo: ${motivo}. ` +
    `Ação sugerida: ${acao.charAt(0).toLowerCase()}${acao.slice(1)}`;

  return {
    ticket_id: ticketId,
    criado_em: criadoEm,
    status: 'ABERTO',
    cliente,
    mensagem_original: mensagemOriginal,
    classificacao,
    motivo_transbordo: motivo,
    resumo_estruturado: resumo,
    acao_sugerida: acao,
  };
}
