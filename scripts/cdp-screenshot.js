// Captura screenshot da janela principal via CDP.
// Uso: node scripts/cdp-screenshot.js [porta] [arquivo.png]
const http = require('node:http');
const fs = require('node:fs');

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
  const port = process.argv[2] || '9333';
  const out = process.argv[3] || 'screenshot.png';

  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const page = list.find(
    t => t.type === 'page' && !t.url.startsWith('devtools://'),
  );
  if (!page) {
    console.error('nenhuma página encontrada');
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

  // Bring the window to the front first — an occluded window can produce a
  // stale frame on captureScreenshot (menus/paint would look missing).
  try {
    await send('Page.bringToFront');
  } catch {
    /* older Electron may not support it */
  }

  // Optional: run JS right before capturing (e.g. open a menu).
  const expr = process.argv[4];
  if (expr) {
    await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    await new Promise(r => setTimeout(r, 400));
  }

  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  if (!shot.result || !shot.result.data) {
    console.error('falha ao capturar:', JSON.stringify(shot));
    process.exit(1);
  }
  fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('OK', out, fs.statSync(out).size, 'bytes');
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
