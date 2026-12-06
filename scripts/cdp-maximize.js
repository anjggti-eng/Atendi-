// Maximiza/redimensiona a janela do Electron via CDP (browser target).
//
// Uso: CDP_PORT=9334 CDP_URL=file:// node scripts/cdp-maximize.js [largura] [altura]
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
  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const page = list.find(
    t => t.webSocketDebuggerUrl && (!alvo || t.url.includes(alvo)),
  );
  if (!page) {
    console.error('página não encontrada');
    process.exit(1);
  }

  // Browser.setWindowBounds só existe na sessão do BROWSER (não da página).
  const browser = await get(`http://127.0.0.1:${port}/json/version`);
  const browserWs = JSON.parse(browser).webSocketDebuggerUrl;
  if (!browserWs) {
    console.error('webSocket do browser não encontrado');
    process.exit(1);
  }

  const ws = new WebSocket(browserWs);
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

  const w = Number(process.argv[2]);
  const h = Number(process.argv[3]);

  const alvoRes = await send('Browser.getWindowForTarget', {
    targetId: page.id,
  });
  const windowId = alvoRes.result?.windowId;
  if (!windowId) {
    console.error('sem windowId:', JSON.stringify(alvoRes).slice(0, 200));
    process.exit(1);
  }

  const bounds = Number.isFinite(w) && Number.isFinite(h)
    ? { width: w, height: h }
    : { windowState: 'maximized' };

  const res = await send('Browser.setWindowBounds', { windowId, bounds });
  console.log(
    res.result?.success
      ? `janela ajustada: ${JSON.stringify(bounds)}`
      : `falha: ${JSON.stringify(res).slice(0, 200)}`,
  );
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
