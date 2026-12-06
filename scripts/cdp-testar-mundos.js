// Testa se eventos DOM disparados no MUNDO ISOLADO (onde roda o preload)
// chegam ao MUNDO PRINCIPAL (onde roda o React do WhatsApp) — é a pergunta
// que decide por que a resposta pré-escrevida é revertida.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-testar-mundos.js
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

  // 1) No mundo principal: escuta eventos no compositor.
  console.log(
    'escuta principal:',
    await avaliar(`(() => {
      const campo = document.querySelector('#main footer div[contenteditable="true"]');
      if (!campo) return 'sem campo';
      window.__ev = [];
      for (const tipo of ['input', 'beforeinput', 'teste-x']) {
        campo.addEventListener(tipo, e => {
          window.__ev.push(tipo + (e.data !== undefined ? ':' + String(e.data).slice(0, 30) : ''));
        }, true);
      }
      document.addEventListener('selectionchange', () => window.__ev.push('selchange'), true);
      return 'ok';
    })()`),
  );

  // 2) Cria um mundo isolado (como o preload) e dispara de lá.
  const mundo = await send('Page.createIsolatedWorld', {
    frameId: page.id,
    worldName: 'teste-ateendi',
    grantUniveralAccess: true,
  });
  const ctx = mundo.result?.executionContextId;
  if (!ctx) {
    console.error('sem contexto isolado:', JSON.stringify(mundo).slice(0, 300));
    process.exit(1);
  }
  console.log('mundo isolado id:', ctx);

  console.log(
    'escrita isolada:',
    await avaliar(
      `(() => {
        const campo = document.querySelector('#main footer div[contenteditable="true"]');
        if (!campo) return 'sem campo';
        const antes = campo.innerText.replace(/\\n/g, '↵').slice(0, 40);
        campo.focus();
        const s = window.getSelection();
        const f = document.createRange();
        f.selectNodeContents(campo);
        s.removeAllRanges();
        s.addRange(f);
        const ok = document.execCommand('insertText', false, 'DO-MUNDO-ISOLADO');
        return JSON.stringify({ ok, antes, depois: campo.innerText.replace(/\\n/g, '↵').slice(0, 40) });
      })()`,
      ctx,
    ),
  );

  await new Promise(r => setTimeout(r, 1500));

  console.log(
    'após 1,5s (mundo principal):',
    await avaliar(
      `JSON.stringify({ eventos: window.__ev || [], campo: (document.querySelector('#main footer div[contenteditable="true"]')?.innerText || '').replace(/\\n/g, '↵').slice(0, 60) })`,
    ),
  );

  await new Promise(r => setTimeout(r, 2000));

  console.log(
    'após 3,5s (mundo principal):',
    await avaliar(
      `JSON.stringify({ eventos: window.__ev || [], campo: (document.querySelector('#main footer div[contenteditable="true"]')?.innerText || '').replace(/\\n/g, '↵').slice(0, 60) })`,
    ),
  );

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
