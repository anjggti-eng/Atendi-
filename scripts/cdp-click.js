// Clica em coordenadas (x,y) de uma página CDP — simula mouse real
// (o .click() sintético do React/WhatsApp não abre a conversa).
//
// Uso: CDP_PORT=9334 CDP_URL=web.whatsapp.com node scripts/cdp-click.js 237 186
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
  const x = Number(process.argv[2]);
  const y = Number(process.argv[3]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    console.error('Uso: node scripts/cdp-click.js <x> <y>');
    process.exit(1);
  }

  const port = process.env.CDP_PORT || '9222';
  const alvo = process.env.CDP_URL;
  const titulo = process.env.CDP_TITLE;
  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const candidatos = list.filter(t => t.webSocketDebuggerUrl);
  const page = (alvo
    ? candidatos.filter(t => t.url.includes(alvo))
    : candidatos
  ).find(t => {
    const negar = titulo?.startsWith('!');
    const alvoTitulo = negar ? titulo.slice(1) : titulo;
    const bate = !alvoTitulo || (t.title || '').includes(alvoTitulo);
    return negar ? !bate : bate;
  });
  if (!page) {
    console.error('página não encontrada');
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

  for (const type of [
    'mouseMoved',
    'mousePressed',
    'mouseReleased',
  ]) {
    await send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  }

  console.log(`clicado em (${x}, ${y})`);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
