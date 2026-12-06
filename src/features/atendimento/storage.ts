// Persistência local (localStorage) da base de FAQ, das regras e do histórico
// de tickets — port de knowledge_base.py (validação) e recorder.py (tickets).

import { DEFAULT_BASE, DEFAULT_BASE_CONFIG, DEFAULT_TRANSBORDO } from './data';
import type {
  BaseConfig,
  KnowledgeBase,
  Ticket,
  TransbordoConfig,
} from './types';

const KEY_BASE = 'ateendi.atendimento.base';
const KEY_BASE_CONFIG = 'ateendi.atendimento.baseConfig';
const KEY_TRANSBORDO = 'ateendi.atendimento.transbordo';
const KEY_TICKETS = 'ateendi.atendimento.tickets';

/**
 * Chave por app; quando não há app selecionado usa a chave compartilhada.
 *
 * Atenção: `base` já vem qualificada ("ateendi.atendimento.base") — o
 * compartilhado é ela mesma. Um prefixo extra aqui gravava a base num
 * destino que o pipeline (que sempre passa `servico`) nunca lia, e a
 * configuração de FAQ do usuário era ignorada na hora de responder.
 */
function svcKey(base: string, servico?: string): string {
  return servico ? `ateendi.atendimento.svc.${servico}.${base}` : base;
}

/** Chave legada com `ateendi.atendimento.` duplicado (bug antigo). */
function chaveLegada(base: string): string {
  return `ateendi.atendimento.${base}`;
}

/**
 * Lê o bruto na ordem: chave do app → compartilhada → legada.
 * A legada é migrada para a chave correta na primeira leitura.
 */
function lerBruto(base: string, servico?: string): string | null {
  try {
    if (servico) {
      const proprio = localStorage.getItem(svcKey(base, servico));
      if (proprio) return proprio;
    }
    const compartilhada = localStorage.getItem(base);
    if (compartilhada) return compartilhada;
    const legada = localStorage.getItem(chaveLegada(base));
    if (legada) {
      localStorage.setItem(base, legada);
      return legada;
    }
  } catch {
    // localStorage indisponível: segue com o padrão.
  }
  return null;
}

const ID_VALIDO = /^[\d_a-z-]{3,60}$/;
const LIMITES = { id: 60, topico: 80, resposta_padrao: 1200 };

/** Escapa um valor para CSV entre aspas. */
function escapar(valor: unknown): string {
  return `"${String(valor ?? '').replaceAll('"', '""')}"`;
}

export class BaseInvalida extends Error {}

/**
 * Lê a configuração de um app; se o app ainda não tem configuração própria,
 * herda a compartilhada (migração suave do estado único para o estado por app).
 */
function lerServico<T>(base: string, padrao: T, servico?: string): T {
  try {
    const bruto = lerBruto(base, servico);
    if (!bruto) return padrao;
    return { ...padrao, ...JSON.parse(bruto) } as T;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown): void {
  localStorage.setItem(chave, JSON.stringify(valor));
}

/** Valida a base (mesmas regras do sistema antigo). */
export function validarBase(base: unknown): KnowledgeBase {
  if (typeof base !== 'object' || base === null) {
    throw new BaseInvalida(
      "A base deve ser um objeto JSON com a chave 'faqs'.",
    );
  }
  const obj = base as Partial<KnowledgeBase>;
  const { faqs } = obj;
  if (!Array.isArray(faqs) || faqs.length === 0) {
    throw new BaseInvalida('A base precisa de pelo menos uma FAQ.');
  }

  const vistas = new Set<string>();
  const limpas = faqs.map((faq, indice) => {
    const local = `FAQ #${indice + 1}`;
    if (typeof faq !== 'object' || faq === null) {
      throw new BaseInvalida(`${local}: deve ser um objeto.`);
    }
    const id = String(faq.id ?? '')
      .trim()
      .toLowerCase();
    if (!ID_VALIDO.test(id) || id.length > LIMITES.id) {
      throw new BaseInvalida(
        `${local}: 'id' deve ter de 3 a 60 caracteres, apenas letras minúsculas, números, hífen ou sublinhado.`,
      );
    }
    if (vistas.has(id)) {
      throw new BaseInvalida(`O id '${id}' está repetido.`);
    }
    vistas.add(id);

    const topico = String(faq.topico ?? '').trim();
    if (!topico) throw new BaseInvalida(`${local}: 'topico' é obrigatório.`);
    if (topico.length > LIMITES.topico) {
      throw new BaseInvalida(
        `${local}: 'topico' passa de ${LIMITES.topico} caracteres.`,
      );
    }

    const palavras = faq.palavras_chave;
    if (!Array.isArray(palavras)) {
      throw new BaseInvalida(`${local}: informe ao menos uma palavra-chave.`);
    }
    const chaves = palavras
      .map(item => String(item).trim().toLowerCase())
      .filter(Boolean);
    if (chaves.length === 0) {
      throw new BaseInvalida(`${local}: as palavras-chave estão vazias.`);
    }
    if (chaves.length > 30) {
      throw new BaseInvalida(`${local}: use no máximo 30 palavras-chave.`);
    }

    const resposta = String(faq.resposta_padrao ?? '').trim();
    if (!resposta)
      throw new BaseInvalida(`${local}: 'resposta_padrao' é obrigatória.`);
    if (resposta.length > LIMITES.resposta_padrao) {
      throw new BaseInvalida(
        `${local}: a resposta passa de ${LIMITES.resposta_padrao} caracteres.`,
      );
    }

    return { id, topico, palavras_chave: chaves, resposta_padrao: resposta };
  });

  return { empresa: String(obj.empresa ?? '').trim(), faqs: limpas };
}

export function carregarBase(servico?: string): KnowledgeBase {
  try {
    const bruto = lerBruto(KEY_BASE, servico);
    if (!bruto) return DEFAULT_BASE;
    return validarBase(JSON.parse(bruto));
  } catch {
    return DEFAULT_BASE;
  }
}

export function salvarBase(
  base: KnowledgeBase,
  servico?: string,
): KnowledgeBase {
  const limpa = validarBase(base);
  gravar(svcKey(KEY_BASE, servico), limpa);
  return limpa;
}

export function carregarBaseConfig(servico?: string): BaseConfig {
  return lerServico<BaseConfig>(KEY_BASE_CONFIG, DEFAULT_BASE_CONFIG, servico);
}

export function salvarBaseConfig(cfg: BaseConfig, servico?: string): void {
  gravar(svcKey(KEY_BASE_CONFIG, servico), cfg);
}

export function carregarTransbordo(servico?: string): TransbordoConfig {
  return lerServico<TransbordoConfig>(
    KEY_TRANSBORDO,
    DEFAULT_TRANSBORDO,
    servico,
  );
}

export function salvarTransbordo(
  cfg: TransbordoConfig,
  servico?: string,
): void {
  gravar(svcKey(KEY_TRANSBORDO, servico), cfg);
}

export function carregarTickets(): Ticket[] {
  try {
    const bruto = localStorage.getItem(KEY_TICKETS);
    if (!bruto) return [];
    const lista = JSON.parse(bruto);
    return Array.isArray(lista) ? (lista as Ticket[]) : [];
  } catch {
    return [];
  }
}

export function salvarTickets(tickets: Ticket[]): void {
  gravar(KEY_TICKETS, tickets);
}

/** TKT-AAAAMMDD-NNN sequencial por dia (mesmo padrão do recorder.py). */
export function proximoTicketId(existentes: Ticket[]): string {
  const agora = new Date();
  const dia = `${agora.getUTCFullYear()}${String(agora.getUTCMonth() + 1).padStart(2, '0')}${String(
    agora.getUTCDate(),
  ).padStart(2, '0')}`;
  const padrao = new RegExp(`^TKT-${dia}-(\\d{3})$`);
  let maior = 0;
  for (const t of existentes) {
    const m = padrao.exec(t.ticket_id);
    if (m) maior = Math.max(maior, Number(m[1]));
  }
  return `TKT-${dia}-${String(maior + 1).padStart(3, '0')}`;
}

export function agoraIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Exporta o histórico como CSV (mesmas colunas do recorder.py). */
export function exportarCsv(tickets: Ticket[]): string {
  const cabecalho = [
    'timestamp',
    'cliente_id',
    'nome',
    'intencao',
    'urgencia',
    'status',
    'resposta_gerada',
    'ticket_id',
    'motivo_transbordo',
  ];
  const linhas = tickets.map(t =>
    [
      t.criado_em,
      t.cliente.cliente_id,
      t.cliente.nome,
      t.classificacao.intencao,
      t.classificacao.urgencia,
      t.status,
      '',
      t.ticket_id,
      t.motivo_transbordo,
    ]
      .map(valor => escapar(valor))
      .join(','),
  );
  return [cabecalho.join(','), ...linhas].join('\n');
}
