// Força o viewport de uma página CDP para um tamanho fixo (útil quando o
// renderer ignora o redimensionamento da janela do OS e fica preso num
// tamanho errado, travando cliques e screenshots nos testes ao vivo).
//
// Uso: CDP_PORT=9334 CDP_URL=file:// node scripts/cdp-fixar-viewport.js 1280 800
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
  const largura = Number(process.argv[2] || 1280);
  const altura = Number(process.argv[3] || 800);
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

  await send('Emulation.setDeviceMetricsOverride', {
    width: largura,
    height: altura,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const r = await send('Runtime.evaluate', {
    expression:
      'JSON.stringify({inner: [window.innerWidth, window.innerHeight]})',
    returnByValue: true,
  });
  console.log('viewport fixado:', r.result?.result?.value);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
