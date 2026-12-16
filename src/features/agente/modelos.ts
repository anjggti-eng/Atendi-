// Catálogo de modelos Muse (Meta Model API) oferecidos no agente.
// Endpoint compatível com OpenAI: https://api.meta.ai/v1

export interface ModeloAgente {
  id: string;
  nome: string;
  resumo: string;
}

export const MODELOS_MUSE: ModeloAgente[] = [
  {
    id: 'muse-spark-1.3',
    nome: 'Muse Spark 1.3',
    resumo: 'Raciocínio forte e uso de ferramentas — recomendado no dia a dia.',
  },
  {
    id: 'muse-ember-1.0',
    nome: 'Muse Ember 1.0',
    resumo: 'Mais econômico, para perguntas rápidas e rascunhos.',
  },
  {
    id: 'muse-wonder-1.0',
    nome: 'Muse Wonder 1.0',
    resumo: 'Máximo desempenho em tarefas complexas.',
  },
];

export const MODELO_PADRAO = 'muse-spark-1.3';

export function modeloValido(id: string): boolean {
  return MODELOS_MUSE.some(m => m.id === id);
}
