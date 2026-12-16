// Barrel do Agente IA (Muse, da Meta): cada pessoa conecta a própria conta.

export {
  agenteStore,
  type MensagemChat,
  type MensagemChat as MensagemAgente,
} from './agente';
export { agenteDrawer } from './drawer';
export {
  executarFerramenta,
  FERRAMENTAS,
  type FerramentaDefinicao,
} from './ferramentas';
export {
  MODELO_PADRAO,
  MODELOS_MUSE,
  modeloValido,
  type ModeloAgente,
} from './modelos';
