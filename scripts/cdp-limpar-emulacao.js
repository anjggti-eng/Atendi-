// Limpa overrides de emulação (device metrics/mobile) de uma página CDP e
// imprime o viewport antes/depois — usado quando o renderer fica preso num
// tamanho fixo (ex.: 245x600) ignorando o redimensionamento da janela.
//
// Uso: CDP_PORT=9334 CDP_URL=file:// node scripts/cdp-limpar-emulacao.js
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
  const alvo = process.env.CDP_URL;
  const titulo = process.env.CDP_TITLE;
  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const page = list
    .filter(t => t.webSocketDebuggerUrl && (!alvo || t.url.includes(alvo)))
    .find(t => {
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

  const ler = async () => {
    const r = await send('Runtime.evaluate', {
      expression:
        "JSON.stringify({inner: [window.innerWidth, window.innerHeight], outer: [window.outerWidth, window.outerHeight], meta: !!document.querySelector('meta[name=viewport]')})",
      returnByValue: true,
    });
    return r.result?.result?.value;
  };

  console.log('antes:', await ler());
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Emulation.clearPageScaleFactor');
  await send('Emulation.setEmulatedMedia', { media: 'screen' });
  console.log('depois:', await ler());
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
