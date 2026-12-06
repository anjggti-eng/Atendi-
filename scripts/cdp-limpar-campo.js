// Limpa o compositor do WhatsApp via seleção + Backspace NATIVO (o
// `execCommand('delete')` não limpa o editor Lexical do WhatsApp).
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-limpar-campo.js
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

  const CAMPOS = '#main footer div[contenteditable="true"]';
  const antes = await send('Runtime.evaluate', {
    expression: `JSON.stringify((document.querySelector('${CAMPOS}')?.innerText || '').slice(0, 40))`,
    returnByValue: true,
  });
  console.log('antes:', antes.result?.result?.value);

  await send('Runtime.evaluate', {
    expression: `(() => {
      const c = document.querySelector('${CAMPOS}');
      if (!c) return 'sem campo';
      c.focus();
      const s = window.getSelection();
      const f = document.createRange();
      f.selectNodeContents(c);
      s.removeAllRanges();
      s.addRange(f);
      return 'selecionado';
    })()`,
    returnByValue: true,
  });

  for (const type of ['keyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', {
      type,
      key: 'Backspace',
      code: 'Backspace',
      windowsVirtualKeyCode: 8,
    });
  }
  await new Promise(r => setTimeout(r, 600));

  const depois = await send('Runtime.evaluate', {
    expression: `JSON.stringify((document.querySelector('${CAMPOS}')?.innerText || '').slice(0, 40))`,
    returnByValue: true,
  });
  console.log('depois:', depois.result?.result?.value);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
