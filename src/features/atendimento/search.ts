// Busca na base de conhecimento com TF-IDF + similaridade de cosseno
// (port de knowledge_base.py — sem scikit-learn, tudo em TS puro)

import type { Faq, KnowledgeBase, Trecho } from './types';

// Stopwords PT do sistema antigo: sem elas, palavras funcionais geram
// similaridade espúria em documentos curtos.
const STOPWORDS_PT = new Set([
  'a',
  'acho',
  'agora',
  'ai',
  'alguem',
  'alguma',
  'algumas',
  'algum',
  'alguns',
  'ao',
  'aos',
  'aquela',
  'aquelas',
  'aquele',
  'aqueles',
  'aqui',
  'as',
  'assim',
  'ate',
  'bem',
  'boa',
  'bom',
  'com',
  'como',
  'da',
  'das',
  'de',
  'dela',
  'dele',
  'deles',
  'demais',
  'depois',
  'do',
  'dos',
  'e',
  'ela',
  'elas',
  'ele',
  'eles',
  'em',
  'entre',
  'era',
  'essa',
  'essas',
  'esse',
  'esses',
  'esta',
  'estas',
  'este',
  'estes',
  'eu',
  'foi',
  'fui',
  'ha',
  'isso',
  'isto',
  'ja',
  'la',
  'lhe',
  'mais',
  'mas',
  'me',
  'mesmo',
  'meu',
  'minha',
  'muito',
  'na',
  'nao',
  'nas',
  'nem',
  'no',
  'nos',
  'nossa',
  'nosso',
  'o',
  'os',
  'ou',
  'para',
  'pela',
  'pelo',
  'por',
  'qual',
  'quando',
  'que',
  'quem',
  'se',
  'sem',
  'seu',
  'sua',
  'suas',
  'sao',
  'tambem',
  'tem',
  'tenho',
  'ter',
  'teu',
  'tua',
  'um',
  'uma',
  'voce',
  'voces',
  'oi',
  'ola',
  'dia',
  'tarde',
  'noite',
  'preciso',
  'quero',
  'gostaria',
  'poderia',
  'consigo',
  'fazer',
  'favor',
]);

/** Minúsculas e sem acentos ("juridico" casa com "jurídico"). */
export function normalizar(texto: string): string {
  const decomposto = texto.toLowerCase().normalize('NFKD');
  let saida = '';
  for (const ch of decomposto) {
    const codigo = ch.codePointAt(0) ?? 0;
    if (codigo < 0x03_00 || codigo > 0x03_6f) saida += ch;
  }
  return saida;
}

function tokens(texto: string): string[] {
  const base = normalizar(texto)
    .replaceAll(/[^\d\sa-z]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1 && !STOPWORDS_PT.has(t));
  // unigramas + bigramas (ngram_range=(1, 2) do scikit-learn)
  const saida = [...base];
  for (let i = 0; i + 1 < base.length; i += 1) {
    saida.push(`${base[i]} ${base[i + 1]}`);
  }
  return saida;
}

function documento(faq: Faq): string {
  return [faq.topico, faq.palavras_chave.join(' '), faq.resposta_padrao].join(
    ' ',
  );
}

interface Vetor {
  tf: Map<string, number>;
  norma: number;
}

function vetorizar(termos: string[], idf: Map<string, number>): Vetor {
  const tf = new Map<string, number>();
  for (const t of termos) tf.set(t, (tf.get(t) ?? 0) + 1);
  // sublinear_tf: 1 + log(tf)
  let soma = 0;
  for (const [t, freq] of tf) {
    const peso = (1 + Math.log(freq)) * (idf.get(t) ?? 0);
    tf.set(t, peso);
    soma += peso * peso;
  }
  return { tf, norma: Math.sqrt(soma) };
}

function pontuar(mensagem: string, faqs: Faq[]): [number, Faq][] {
  if (faqs.length === 0 || !mensagem.trim()) {
    return faqs.map(faq => [0, faq] as [number, Faq]);
  }

  const docs = faqs.map(faq => tokens(documento(faq)));
  const df = new Map<string, number>();
  for (const termos of docs) {
    for (const t of new Set(termos)) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const idf = new Map<string, number>();
  for (const [t, frequencia] of df) {
    idf.set(t, Math.log((faqs.length + 1) / (frequencia + 1)) + 1);
  }

  const consulta = vetorizar(tokens(mensagem), idf);
  const resultados = docs.map((termos, i) => {
    const doc = vetorizar(termos, idf);
    let produto = 0;
    for (const [t, peso] of consulta.tf) {
      const outro = doc.tf.get(t);
      if (outro) produto += peso * outro;
    }
    const denom = consulta.norma * doc.norma;
    const score = denom === 0 ? 0 : produto / denom;
    return [score, faqs[i]] as [number, Faq];
  });

  return resultados.sort((a, b) => b[0] - a[0]);
}

/** Até `top_k` FAQs com similaridade >= `limiar`. Lista vazia = não coberto. */
export function buscarFaqs(
  mensagem: string,
  base: KnowledgeBase,
  limiar: number,
  topK: number,
): Trecho[] {
  const trechos: Trecho[] = [];
  for (const [score, faq] of pontuar(mensagem, base.faqs).slice(0, topK)) {
    if (score >= limiar) {
      trechos.push({
        id: faq.id,
        topico: faq.topico,
        resposta_padrao: faq.resposta_padrao,
        score: Math.round(score * 10_000) / 10_000,
      });
    }
  }
  return trechos;
}

/** Diagnóstico para a UI: score de todas as FAQs contra uma mensagem. */
export function pontuarFaqs(
  mensagem: string,
  base: KnowledgeBase,
  limiar: number,
  topK: number,
): {
  resultados: {
    id: string;
    topico: string;
    score: number;
    cobre: boolean;
  }[];
  cobre: boolean;
} {
  const resultados = pontuar(mensagem, base.faqs)
    .slice(0, topK)
    .map(([score, faq]) => ({
      id: faq.id,
      topico: faq.topico,
      score: Math.round(score * 10_000) / 10_000,
      cobre: score >= limiar,
    }));
  const cobre = resultados.some(r => r.cobre);
  return { resultados, cobre };
}
