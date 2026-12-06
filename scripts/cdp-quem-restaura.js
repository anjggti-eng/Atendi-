// Descobre QUEM restaura o texto antigo no compositor do WhatsApp depois de
// uma escrita programática: intercepta as escritas de DOM (textContent,
// innerHTML, replaceChildren, replaceData...) feitas no compositor e grava o
// stack da chamada. Dispara também a escrita do preencherResposta (via
// beforeinput sintético) para comparar.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-quem-restaura.js
const http = require('node:http');

function get(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, res => {
        let data = '';
        res.on('data', c => (data += c));
        res.on('end', () => resolve(data));
      })
      .on('error', reject);
  });
}

const INSTRUMENTAR = `(() => {
  window.__escritas = [];
  const registrar = (tipo, valor) => {
    const st = new Error().stack || '';
    const linhas = st.split('\\n').slice(1, 6).join(' | ');
    window.__escritas.push(tipo + ': ' + String(valor).slice(0, 35) + ' <<< ' + linhas.slice(0, 400));
  };

  const alvo = () => document.querySelector('#main footer div[contenteditable="true"]');

  // textContent
  const descTC = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  Object.defineProperty(Element.prototype, 'textContent', {
    get() { return descTC.get.call(this); },
    set(v) {
      if (this === alvo()) registrar('textContent', v);
      descTC.set.call(this, v);
    },
    configurable: true,
  });

  // innerHTML
  const descIH = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Object.defineProperty(Element.prototype, 'innerHTML', {
    get() { return descIH.get.call(this); },
    set(v) {
      if (this === alvo()) registrar('innerHTML', v);
      descIH.set.call(this, v);
    },
    configurable: true,
  });

  // replaceChildren
  const rc = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...args) {
    if (this === alvo()) registrar('replaceChildren', args.map(a => a && a.textContent).join(''));
    return rc.apply(this, args);
  };

  // escrita em Text (dados de <br>/nós de texto)
  for (const metodo of ['appendData', 'replaceData', 'insertData', 'deleteData']) {
    const orig = Text.prototype[metodo];
    if (!orig) continue;
    Text.prototype[metodo] = function (...args) {
      const campo = alvo();
      if (campo && campo.contains(this)) registrar(metodo, args.join(','));
      return orig.apply(this, args);
    };
  }

  // React escreve texto alterando .data de nós de texto (setValueForText).
  const descData = Object.getOwnPropertyDescriptor(CharacterData.prototype, 'data');
  if (descData) {
    Object.defineProperty(CharacterData.prototype, 'data', {
      get() { return descData.get.call(this); },
      set(v) {
        const campo = alvo();
        if (campo && campo.contains(this)) registrar('characterData', v);
        descData.set.call(this, v);
      },
      configurable: true,
    });
  }

  // React também monta estrutura com appendChild/replaceChild.
  for (const metodo of ['appendChild', 'replaceChild', 'insertBefore', 'removeChild']) {
    const orig = Node.prototype[metodo];
    Node.prototype[metodo] = function (...args) {
      const campo = alvo();
      const relevante = campo && (this === campo || campo.contains(this) || (args[0] && args[0].contains && args[0].contains(campo)));
      if (relevante) registrar(metodo, args.map(a => (a && a.textContent ? a.textContent : a)).join(' / ').slice(0, 80));
      return orig.apply(this, args);
    };
  }

  // Observa restaurações: qualquer escrita no compositor vira registro.
  return 'instrumentado';
})()`;

async function main() {
  const port = process.env.CDP_PORT || '9222';
  const alvo = process.env.CDP_URL || 'web.whatsapp.com';
  const titulo = process.env.CDP_TITLE;

  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const page = list
    .filter(t => t.url.includes(alvo) && t.webSocketDebuggerUrl)
    .find(t => {
      const negar = titulo?.startsWith('!');
      const alvoTitulo = negar ? titulo.slice(1) : titulo;
      const bate = !alvoTitulo || (t.title || '').includes(alvoTitulo);
      return negar ? !bate : bate;
    });
  if (!page) {
    console.error('webview não encontrado');
    process.exit(1);
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise(resolve => {
      id += 1;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });

  await new Promise(r => ws.addEventListener('open', r));

  const avaliar = async (expr, contextId) => {
    const r = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      ...(contextId ? { contextId } : {}),
    });
    const out = r.result?.result;
    return out?.subtype === 'error' ? `ERRO: ${out.description}` : out?.value;
  };

  console.log('instrumentação:', await avaliar(INSTRUMENTAR));

  // Escrita programática idêntica à do app (seleção + insertText).
  console.log(
    'escrita:',
    await avaliar(`(() => {
      const campo = document.querySelector('#main footer div[contenteditable="true"]');
      if (!campo) return 'sem campo';
      window.__antesCampo = campo.innerText;
      campo.focus();
      const s = window.getSelection();
      const f = document.createRange();
      f.selectNodeContents(campo);
      s.removeAllRanges();
      s.addRange(f);
      const ok = document.execCommand('insertText', false, 'PROVA-DE-ESCRITA-999');
      return JSON.stringify({ ok, depois: campo.innerText.slice(0, 40) });
    })()`),
  );

  await new Promise(r => setTimeout(r, 4000));

  console.log(
    'após 4s:',
    await avaliar(
      `JSON.stringify({ campo: document.querySelector('#main footer div[contenteditable="true"]')?.innerText?.slice(0, 50), escritas: window.__escritas || [] })`,
    ),
  );

  // Agora dispara a resposta automática REAL (caminho IPC → preload) para
  // ver a restauração acontecer com a instrumentação ligada.
  await avaliar('window.__escritas = []');
  const gatilho = process.argv[2] || 'cancelar isto por favor';
  console.log(
    'injeção:',
    await avaliar(`(() => {
      const alvo = document.querySelector('#main');
      if (!alvo) return 'sem #main';
      const d = document.createElement('div');
      d.setAttribute('data-id', 'false_rest_${Date.now()}');
      d.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="[10:00, 4/12/2026] Maria Teste: ">' +
        '<span data-testid="selectable-text" class="selectable-text copyable-text">${gatilho}</span></div>' +
        '<span data-icon="tail-in"></span>';
      const painel = alvo.querySelector('[data-testid="conversation-panel-messages"]');
      (painel || alvo).appendChild(d);
      return 'injetada';
    })()`),
  );

  await new Promise(r => setTimeout(r, 6000));

  console.log(
    'após resposta automática:',
    await avaliar(
      `JSON.stringify({ campo: document.querySelector('#main footer div[contenteditable="true"]')?.innerText?.slice(0, 50), escritas: (window.__escritas || []).slice(0, 12) }, null, 1)`,
    ),
  );

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
