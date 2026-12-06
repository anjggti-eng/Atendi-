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

/**
 * Folga para o relógio do carimbo do WhatsApp estar à frente (fuso/aparelho
 * de quem enviou). Sem ela, toda mensagem "do futuro" é descartada — foi
 * exatamente isso que fez o atendimento automático ignorar a conversa real.
 */
const TOLERANCIA_RELOGIO_MS = 48 * 60 * 60 * 1000;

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

/**
 * Remove o carimbo de hora/data que o balão renderiza junto do texto
 * ("… 11:42", "… 12/05/2026"). Sem isso o texto chega colado
 * ("prazo11:42"), o token vira "prazo11" e a busca de FAQ não casa.
 */
function limparCarimboFinal(texto: string): string {
  return texto
    .replace(/\s+[0-2]?\d:[0-5]\d(?:\s*[ap]m)?\s*$/i, ' ')
    .replace(/\s+\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*$/, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
}

function lerMensagem(el: Element): { remetente: string; texto: string } {
  // O texto real fica no span selecionável; `.copyable-text` (fallback)
  // também contém o carimbo de hora do balão. Sem nenhum dos dois (adesivo,
  // contato, enquete...) não há texto — devolve vazio e processarBalao pula:
  // usar el.textContent ali misturava autor, telefone e nome de ícone no
  // texto e a busca de FAQ casava com lixo.
  let noTexto: Element | null = null;
  if (config!.texto) {
    noTexto =
      el.querySelector('[data-testid="selectable-text"]') ??
      el.querySelector(config!.texto);
    if (!noTexto) return { remetente: '', texto: '' };
  } else {
    noTexto = el;
  }
  const texto = limparCarimboFinal(
    (noTexto.textContent ?? '').replaceAll(/\s+/g, ' ').trim(),
  );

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
 * aberta, então o histórico entra no DOM "como se fosse novo". O carimbo do
 * `data-pre-plain-text` resolve isso.
 *
 * O relógio do carimbo vem do aparelho de quem enviou (e do fuso da conta),
 * então ele pode estar HORAS à frente daqui — na prática já vimos +7h30.
 * Por isso o "futuro" é tolerado com folga generosa: a janela que importa é
 * a do passado (30 min), que é o que segura o histórico antigo.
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
  return idade <= JANELA_RECENTE_MS && idade >= -TOLERANCIA_RELOGIO_MS;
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

/** Corta espaço no fim e iguala as quebras para comparar com o alvo. */
function normalizarCampo(t: string): string {
  return t
    .replaceAll(/\r\n?/g, '\n')
    .replaceAll(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Preenche o campo de digitação com a resposta sugerida.
 * Não envia: a aprovação (Enter) é do usuário.
 *
 * O compositor do WhatsApp Web é um editor Lexical: `insertText` com quebra
 * de linha é revertido (testado ao vivo), e o `textContent` é sobrescrito no
 * render seguinte. Colar um `text/plain` é o único caminho que o editor
 * aceita de verdade — inclusive para respostas com várias linhas (menus).
 *
 * A colagem é processada de forma assíncrona pelo WhatsApp, então conferimos
 * depois: se o campo voltar exatamente ao rascunho anterior (o editor
 * restaurou o draft), colamos de novo; se o humano mexeu, não tocamos mais.
 */
function preencherResposta(texto: string): boolean {
  if (!config) return false;
  const campo = document.querySelector<HTMLElement>(config.campo);
  if (!campo) {
    debug('Campo de digitação não encontrado', config.campo);
    return false;
  }

  const alvo = normalizarCampo(texto);
  // innerText (não textContent): as quebras renderizadas importam na
  // comparação com um menu multilinha.
  // eslint-disable-next-line unicorn/prefer-dom-node-text-content
  const antes = normalizarCampo(campo.innerText ?? '');

  const escrever = (): void => {
    campo.focus();

    // Seleciona tudo o que já existe para substituir em um único paste.
    try {
      const selecao = window.getSelection();
      if (selecao) {
        const faixa = document.createRange();
        faixa.selectNodeContents(campo);
        selecao.removeAllRanges();
        selecao.addRange(faixa);
      }
    } catch {
      // Sem suporte a seleção: segue com o paste direto.
    }

    const dados = new DataTransfer();
    dados.setData('text/plain', texto);
    campo.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: dados,
        bubbles: true,
        cancelable: true,
      }),
    );
  };

  escrever();

  const conferir = (atraso: number): void => {
    window.setTimeout(() => {
      // eslint-disable-next-line unicorn/prefer-dom-node-text-content
      const atual = normalizarCampo(campo.innerText ?? '');
      if (atual === alvo) return; // texto grudou
      // Só reescreve se o compositor voltou exatamente ao rascunho anterior
      // (o WhatsApp restaurou o draft). Se o humano mexeu no campo — inclusive
      // apagou tudo — não tocamos mais nele.
      if (atual !== antes) return;
      escrever();
      debug('Resposta reescrita após re-render do compositor');
    }, atraso);
  };
  conferir(900);
  conferir(2400);

  debug('Resposta pré-escrita no campo');
  return true;
}

/** Mídia preparada pela resposta pré-configurada (imagem/áudio). */
interface MidiaReply {
  tipo: 'imagem' | 'audio';
  url: string;
}

/**
 * Anexa imagem/áudio na conversa.
 *
 * A imagem entra como "colagem" (o WhatsApp Web anexa o que é colado no
 * campo) e o áudio como "arraste" (drop). O download é feito no processo
 * principal porque o webview sofre CORS em URLs externas. Se nenhum dos
 * dois caminhos anexar, devolve false e o chamador deixa o texto (com a
 * URL) pronto para o humano decidir.
 */
async function anexarMidia(midia: MidiaReply): Promise<boolean> {
  if (!config) return false;

  let baixado: { nome: string; tipo: string; dados: Uint8Array } | null = null;
  try {
    baixado = await ipcRenderer.invoke('atendimento:baixar-midia', midia.url);
  } catch {
    baixado = null;
  }

  if (!baixado?.dados?.length) {
    debug('Falha ao baixar mídia', midia.url);
    return false;
  }

  const tipo =
    baixado.tipo || (midia.tipo === 'imagem' ? 'image/png' : 'audio/mpeg');
  const arquivo = new File([baixado.dados], baixado.nome || 'midia', {
    type: tipo,
  });
  const dados = new DataTransfer();
  dados.items.add(arquivo);

  const campo = document.querySelector<HTMLElement>(config.campo);
  if (!campo) {
    debug('Campo de digitação não encontrado para anexar mídia');
    return false;
  }
  campo.focus();

  const evento =
    midia.tipo === 'imagem'
      ? new ClipboardEvent('paste', {
          clipboardData: dados,
          bubbles: true,
          cancelable: true,
        })
      : new DragEvent('drop', {
          dataTransfer: dados,
          bubbles: true,
          cancelable: true,
        });

  campo.dispatchEvent(evento);

  // Espera a UI do WhatsApp processar e confirma pelo preview no compositor.
  await new Promise<void>(resolve => {
    setTimeout(resolve, 700);
  });
  const rodape = document.querySelector('#main footer');
  const anexado = Boolean(
    rodape?.querySelector('img, audio, [data-testid*="audio"]'),
  );
  debug(anexado ? 'Mídia anexada' : 'Mídia não anexada', midia.url);
  return anexado;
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

  ipcRenderer.on(
    'atendimento:reply',
    (_event, args: { texto?: string | null; midia?: MidiaReply | null }) => {
      const entregar = async () => {
        let anexado = true;
        if (args?.midia) {
          anexado = await anexarMidia(args.midia);
        }
        // Legenda (com mídia anexada) ou texto puro: pré-escreve no campo.
        // Sem anexo e sem texto, não há o que preparar.
        if (args?.texto && (anexado || !args.midia)) {
          preencherResposta(args.texto);
        }
      };
      entregar().catch(error => debug('Falha ao entregar resposta', error));
    },
  );

  ipcRenderer.on('atendimento:rescan', () => varrer(true));
}
