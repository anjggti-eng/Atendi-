// Tipos do sistema de qualificação de atendimento
// (port do sistema antigo em Python: models.py)

export type Intencao =
  | 'duvida_comercial'
  | 'suporte_tecnico'
  | 'reclamacao_critica'
  | 'fora_de_escopo'
  | 'saudacao';

export type Urgencia = 'baixa' | 'media' | 'alta' | 'critica';

export type Status = 'RESPONDIDO_AUTOMATICO' | 'TRANSBORDADO';

export interface Faq {
  id: string;
  topico: string;
  palavras_chave: string[];
  resposta_padrao: string;
}

export interface KnowledgeBase {
  empresa: string;
  faqs: Faq[];
}

export interface Classificacao {
  intencao: Intencao;
  urgencia: Urgencia;
  justificativa: string;
}

export interface Trecho {
  id: string;
  topico: string;
  resposta_padrao: string;
  score: number;
}

export interface ClienteAtendimento {
  cliente_id: string;
  nome: string;
  telefone: string;
}

export interface Ticket {
  ticket_id: string;
  criado_em: string;
  status: 'ABERTO';
  cliente: ClienteAtendimento;
  /** App de origem do atendimento (id do serviço), ex.: "whatsapp". */
  servico?: string;
  mensagem_original: string;
  classificacao: Classificacao;
  motivo_transbordo: string;
  resumo_estruturado: string;
  acao_sugerida: string;
}

export interface TransbordoConfig {
  reclamacao_critica: boolean;
  termos_criticos_urgentes: boolean;
  sem_cobertura: boolean;
  fora_de_escopo_urgente: boolean;
  termos_criticos: string[];
  prazos: Record<Urgencia, string>;
}

export interface BaseConfig {
  limiar: number;
  top_k: number;
}

export interface ResultadoAtendimento {
  classificacao: Classificacao;
  trechos: Trecho[];
  resposta: string;
  status: Status;
  transbordo: boolean;
  motivo_transbordo: string | null;
  acao_sugerida: string | null;
}

export const NAO_COBERTO = 'NAO_COBERTO';
