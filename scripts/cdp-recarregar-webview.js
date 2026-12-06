// Recarrega o webview do WhatsApp (para o preload novo do atendimento
// entrar) e imprime se a sessão continuou logada.
//
// Uso: CDP_PORT=9334 CDP_TITLE="(3) WhatsApp" node scripts/cdp-recarregar-webview.js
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

  await send('Page.enable');
  console.log('recarregando webview...');
  await send('Page.reload', { ignoreCache: false });

  // Espera a sessão voltar e reporta o estado.
  for (let i = 0; i < 20; i += 1) {
    await new Promise(r => setTimeout(r, 1500));
    const r = await send('Runtime.evaluate', {
      expression: `JSON.stringify({
        qr: !!document.querySelector('[data-testid="qrcode"]'),
        chatList: !!document.querySelector('[data-testid="chat-list"]'),
        painel: !!document.querySelector('[data-testid="conversation-panel-messages"]'),
        campo: !!document.querySelector('#main footer div[contenteditable="true"]'),
      })`,
      returnByValue: true,
    });
    const estado = r.result?.result?.value;
    process.stdout.write(`${(i + 1) * 1.5}s ${estado}\n`);
    const obj = JSON.parse(estado);
    if (obj.chatList || obj.qr) break;
  }

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
