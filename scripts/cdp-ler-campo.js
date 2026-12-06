// Lê o estado do compositor/conversa do webview (WhatsApp) via CDP.
//
// Uso: CDP_PORT=9334 CDP_TITLE="(3) WhatsApp" node scripts/cdp-ler-campo.js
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

const EXPRESSAO = `(() => {
  const footer = document.querySelector('#main footer');
  const editaveis = [...document.querySelectorAll('#main [contenteditable="true"]')];
  return JSON.stringify({
    temMain: !!document.querySelector('#main'),
    temPainel: !!document.querySelector('[data-testid="conversation-panel-messages"]'),
    temFooter: !!footer,
    qtdEditaveis: editaveis.length,
    editaveis: editaveis.map(e => ({
      tag: e.tagName,
      visivel: !!(e.offsetWidth || e.offsetHeight),
      txt: (e.innerText || '').replace(/\\n/g, '↵').slice(0, 70),
      seletorGenerico: e === document.querySelector('#main footer div[contenteditable="true"]'),
    })),
    footerTestId: footer ? !!footer.querySelector('[data-testid="compose-box"]') : false,
  });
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
  const r = await send('Runtime.evaluate', {
    expression: EXPRESSAO,
    returnByValue: true,
  });
  const out = r.result?.result;
  console.log(out?.subtype === 'error' ? out.description : out?.value);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
