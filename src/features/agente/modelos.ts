// Catálogo de provedores/modelos para o agente integrado.
// O agente usa a API no formato OpenAI-compatible (/chat/completions).

export interface ModeloAgente {
  id: string;
  nome: string;
  resumo: string;
}

export interface ProvedorAgente {
  id: string;
  nome: string;
  baseUrl: string;
  siteChave: string;
  ajudaChave: string;
  modelos: ModeloAgente[];
  modeloPadrao: string;
  permiteModeloLivre: boolean;
}

export const PROVEDORES: ProvedorAgente[] = [
  {
    id: 'groq',
    nome: 'Groq (grátis)',
    baseUrl: 'https://api.groq.com/openai/v1',
    siteChave: 'https://console.groq.com/keys',
    ajudaChave: 'Crie uma chave grátis no Groq (console.groq.com) e cole aqui.',
    modelos: [
      {
        id: 'llama-3.3-70b-versatile',
        nome: 'Llama 3.3 70B',
        resumo: 'Grátis e rápido — bom para atendimento no dia a dia.',
      },
      {
        id: 'llama-3.1-8b-instant',
        nome: 'Llama 3.1 8B',
        resumo: 'Ainda mais rápido e leve, para respostas curtas.',
      },
      {
        id: 'gemma2-9b-it',
        nome: 'Gemma 2 9B',
        resumo: 'Leve e gratuito, boa opção de fallback.',
      },
    ],
    modeloPadrao: 'llama-3.3-70b-versatile',
    permiteModeloLivre: true,
  },
  {
    id: 'gemini',
    nome: 'Google Gemini (grátis)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    siteChave: 'https://aistudio.google.com/apikey',
    ajudaChave: 'Crie uma chave grátis no Google AI Studio e cole aqui.',
    modelos: [
      {
        id: 'gemini-2.0-flash',
        nome: 'Gemini 2.0 Flash',
        resumo: 'Rápido e com tier grátis no AI Studio.',
      },
      {
        id: 'gemini-1.5-flash',
        nome: 'Gemini 1.5 Flash',
        resumo: 'Opção estável e econômica.',
      },
    ],
    modeloPadrao: 'gemini-2.0-flash',
    permiteModeloLivre: true,
  },
  {
    id: 'openrouter',
    nome: 'OpenRouter (tem modelos grátis)',
    baseUrl: 'https://openrouter.ai/api/v1',
    siteChave: 'https://openrouter.ai/keys',
    ajudaChave:
      'Crie uma chave no OpenRouter; alguns modelos têm limite grátis.',
    modelos: [
      {
        id: 'meta-llama/llama-3.3-70b-instruct:free',
        nome: 'Llama 3.3 70B (free)',
        resumo: 'Modelo grátis via OpenRouter (sujeito a limite).',
      },
      {
        id: 'google/gemma-2-9b-it:free',
        nome: 'Gemma 2 9B (free)',
        resumo: 'Modelo grátis leve via OpenRouter.',
      },
    ],
    modeloPadrao: 'meta-llama/llama-3.3-70b-instruct:free',
    permiteModeloLivre: true,
  },
  {
    id: 'meta',
    nome: 'Meta (Muse API)',
    baseUrl: 'https://api.meta.ai/v1',
    siteChave: 'https://dev.meta.ai',
    ajudaChave: 'Cole a chave criada em dev.meta.ai (Model API → API keys).',
    modelos: [
      {
        id: 'muse-spark-1.3',
        nome: 'Muse Spark 1.3',
        resumo: 'Raciocínio forte e uso de ferramentas.',
      },
      {
        id: 'muse-ember-1.0',
        nome: 'Muse Ember 1.0',
        resumo: 'Mais econômico, para perguntas rápidas.',
      },
      {
        id: 'muse-wonder-1.0',
        nome: 'Muse Wonder 1.0',
        resumo: 'Máximo desempenho em tarefas complexas.',
      },
    ],
    modeloPadrao: 'muse-spark-1.3',
    permiteModeloLivre: true,
  },
  {
    id: 'custom',
    nome: 'Outro (OpenAI-compatible)',
    baseUrl: '',
    siteChave: '',
    ajudaChave: 'Informe a Base URL compatível com OpenAI, a chave e o modelo.',
    modelos: [],
    modeloPadrao: '',
    permiteModeloLivre: true,
  },
];

export const PROVEDOR_PADRAO = 'groq';

export function obterProvedor(id: string): ProvedorAgente {
  return PROVEDORES.find(p => p.id === id) ?? PROVEDORES[0];
}

// Compat com testes/uso antigo.
export const MODELOS_MUSE: ModeloAgente[] = obterProvedor('meta').modelos;
export const MODELO_PADRAO = obterProvedor('meta').modeloPadrao;
export function modeloValido(id: string): boolean {
  return MODELOS_MUSE.some(m => m.id === id);
}
