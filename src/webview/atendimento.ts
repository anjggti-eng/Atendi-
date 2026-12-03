// Observa mensagens entrantes no webview do serviço e devolve a resposta
// sugerida pelo motor de atendimento (modo "automático com aprovação").
//
// Este módulo roda no preload (contexto isolado) e tem acesso ao DOM da página.
// Ele apenas DETECTA e PREENCHE o campo de digitação — quem envia é o humano.

import { ipcRenderer } from 'electron';

const debug = require('../preload-safe-debug')('Ferdium:atendimento');

interface ConfigAtendimento {
  /** Hosts da página em que esta config vale. */
  hosts: string[];
  /** Seletor das mensagens recebidas (não enviadas por mim). */
  entrantes: string;
  /** Seletor do nó de texto dentro da mensagem. */
  texto: string;
  /** Seletor do nome do remetente (grupos), quando existir. */
  remetente?: string;
  /** Seletor do campo de digitação. */
  campo: string;
}

const CONFIGS: ConfigAtendimento[] = [
  {
    // O WhatsApp Web abandonou as classes `message-in`/`message-out`: os
    // balões hoje são `div[data-id]` dentro da conversa, com a direção
    // marcada pelos ícones `tail-in`/`tail-out` e os ticks de status.
    hosts: ['web.whatsapp.com'],
    entrantes: '#main div[data-id]',
    texto: '.copyable-text',
    remetente: '.message-author',
    campo: '#main footer div[contenteditable="true"]',
  },
  {
    hosts: ['web.telegram.org'],
    entrantes: '.bubble-in, .message-in',
    texto: '.text-content, .message-text',
    remetente: '.message-title, .peer-title',
    campo: '.input-message-input, div[contenteditable="true"]',
  },
];

/**
 * Janela da primeira varredura: mensagens mais antigas que isso são
 * histórico (outras conversas/rolagens antigas) e só são marcadas como
 * vistas. Assim, abrir uma conversa com mensagens recentes captura o que
 * chegou há pouco, sem lotar a fila com o histórico inteiro.
 */
const JANELA_RECENTE_MS = 30 * 60 * 1000;

let config: ConfigAtendimento | null = null;
let assinaturas: Set<string> | null = null;
let observador: MutationObserver | null = null;

function resolverConfig(): ConfigAtendimento | null {
  const host = window.location.hostname;
  return CONFIGS.find(c => c.hosts.includes(host)) ?? null;
}

/** Normaliza o texto e devolve uma assinatura estável para deduplicação. */
function assinar(remetente: string, texto: string): string {
  return `${remetente.trim()}|${texto.replaceAll(/\s+/g, ' ').trim()}`;
}

function lerPrePlain(el: Element): string | null {
  const pre = el.querySelector<HTMLElement>('[data-pre-plain-text]');
  return pre?.dataset.prePlainText ?? null;
}

function lerMensagem(el: Element): { remetente: string; texto: string } {
  const noTexto = config!.texto ? el.querySelector(config!.texto) : el;
  const texto = (noTexto?.textContent ?? '').replaceAll(/\s+/g, ' ').trim();

  let remetente = '';
  if (config!.remetente) {
    const noAutor = el.querySelector(config!.remetente);
    remetente = (noAutor?.textContent ?? '').trim();
  }

  // data-pre-plain-text guarda "[hora, data] Remetente: " no WhatsApp.
  const bruto = lerPrePlain(el);
  if (!remetente && bruto) {
    const m = bruto.match(/]\s*(.+?):?\s*$/);
    if (m) remetente = m[1].trim();
  }

  return { remetente, texto };
}

/**
 * Minhas próprias mensagens não são atendimento: o WhatsApp marca a saída
 * com `tail-out` e com os ticks de status (`msg-check`/`msg-dblcheck`/`msg-clock`).
 */
function ehSaida(el: Element): boolean {
  if (
    el.querySelector(
      '[data-icon="tail-out"], [data-icon="msg-clock"], [data-icon^="msg-check"], [data-icon^="msg-dblcheck"]',
    )
  ) {
    return true;
  }

  const bruto = lerPrePlain(el);
  if (!bruto) return false;
  const m = bruto.match(/]\s*(.+?):?\s*$/);
  const autor = (m?.[1] ?? '').replace(/:$/, '').trim();
  return /^(você|voce|you|eu|me)$/i.test(autor);
}

/**
 * Distingue mensagem nova de histórico: o WhatsApp só renderiza a conversa
 * aberta, então o histórico entra no DOM "como se fosse novo". O carimbo
 * do `data-pre-plain-text` ([11:55, 03/12/2026]) resolve isso — e também
 * capta o que chegou enquanto a conversa não estava aberta.
 */
function ehRecente(el: Element): boolean {
  const bruto = lerPrePlain(el);
  if (!bruto) return true;

  const m = bruto.match(
    /^\[(\d{1,2}):(\d{2}),\s*(\d{1,2})\/(\d{1,2})\/(\d{4})]/,
  );
  if (!m) return true;

  const quando = new Date(+m[5], +m[4] - 1, +m[3], +m[1], +m[2]);
  if (Number.isNaN(quando.getTime())) return true;

  const idade = Date.now() - quando.getTime();
  return idade <= JANELA_RECENTE_MS && idade >= -5 * 60 * 1000;
}

/** Processa um balão: deduplica e, se for nova, reporta ao host. */
function processarBalao(no: Element, enviarNovas: boolean): void {
  // Minhas mensagens não são atendimento.
  if (ehSaida(no)) return;

  const { remetente, texto } = lerMensagem(no);
  if (!texto) return;

  const assinatura = assinar(remetente, texto);
  const jaVista = assinaturas!.has(assinatura);
  assinaturas!.add(assinatura);

  // Na primeira varredura só marcamos o histórico como visto, e o histórico
  // antigo (fora da janela) também é apenas marcado como visto.
  if (!enviarNovas || jaVista || !ehRecente(no)) return;

  debug('Mensagem recebida', { remetente, texto });
  ipcRenderer.sendToHost('atendimento:message', {
    remetente,
    texto,
    recebidoEm: new Date().toISOString(),
  });
}

/** Varre as mensagens já renderizadas; reporta apenas as novas. */
function varrer(enviarNovas: boolean): void {
  if (!config || !assinaturas) return;

  document
    .querySelectorAll(config.entrantes)
    .forEach(no => processarBalao(no, enviarNovas));

  // Evita crescimento infinito em conversas longas.
  if (assinaturas.size > 2000) {
    assinaturas = new Set([...assinaturas].slice(-1000));
  }
}

/**
 * Preenche o campo de digitação com a resposta sugerida.
 * Não envia: a aprovação (Enter) é do usuário.
 */
function preencherResposta(texto: string): boolean {
  if (!config) return false;
  const campo = document.querySelector<HTMLElement>(config.campo);
  if (!campo) {
    debug('Campo de digitação não encontrado', config.campo);
    return false;
  }

  campo.focus();
  campo.textContent = '';

  // execCommand dispara os eventos de input que o React/WhatsApp escuta.
  // eslint-disable-next-line sonar/deprecation
  const ok = document.execCommand('insertText', false, texto);
  if (!ok) {
    campo.textContent = texto;
    campo.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        data: texto,
        inputType: 'insertText',
      }),
    );
  }

  debug('Resposta pré-escrita no campo');
  return true;
}

export function iniciarAtendimento(): void {
  config = resolverConfig();
  if (!config) {
    debug('Sem configuração de atendimento para', window.location.hostname);
    return;
  }

  assinaturas = new Set();

  const iniciar = () => {
    // Primeira varredura: marca o histórico como já visto.
    varrer(false);

    if (observador) observador.disconnect();
    observador = new MutationObserver(() => varrer(true));
    observador.observe(document.body, { childList: true, subtree: true });

    debug('Monitor de atendimento ativo em', window.location.hostname);
  };

  if (document.body) {
    iniciar();
  } else {
    document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  }

  ipcRenderer.on('atendimento:reply', (_event, args: { texto?: string }) => {
    if (args?.texto) preencherResposta(args.texto);
  });

  ipcRenderer.on('atendimento:rescan', () => varrer(true));
}
