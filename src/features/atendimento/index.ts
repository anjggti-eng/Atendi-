// Barrel do sistema de atendimento (port TS puro, sem Python/LLM).
// A pipeline em si vive em `pipeline.ts` — aqui só reexportamos.

export * from './types';
export {
  atendimentoInbox,
  type MensagemEntrante,
  type StatusMensagem,
} from './inbox';
export { atendimentoDrawer } from './drawer';
export { buscarFaqs, pontuarFaqs } from './search';
export { classificar } from './classifier';
export { acaoSugerida, deveTransbordar, montarTicket } from './escalation';
export {
  BaseInvalida,
  carregarBase,
  carregarBaseConfig,
  carregarTickets,
  carregarTransbordo,
  exportarCsv,
  salvarBase,
  salvarBaseConfig,
  salvarTickets,
  salvarTransbordo,
  validarBase,
} from './storage';
export {
  DEFAULT_BASE,
  DEFAULT_BASE_CONFIG,
  DEFAULT_TRANSBORDO,
  INTENCAO_LABELS,
  URGENCIA_LABELS,
} from './data';
export {
  processarAtendimento,
  gerarTicket,
  type EntradaAtendimento,
} from './pipeline';
export {
  fluxoVazio,
  novaOpcao,
  passoVazio,
  respostasStore,
  type FluxoResposta,
  type OpcaoMenu,
  type Passo,
  type RespostaPreparada,
  type TipoPasso,
} from './respostas';
