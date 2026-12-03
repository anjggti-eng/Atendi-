// Avalia uma expressão JS na janela principal do Electron via CDP.
// Uso: node scripts/cdp-eval.js "<js>"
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
  const expr = process.argv[2] || 'location.href';
  const port = process.env.CDP_PORT || '9222';
  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  // CDP_URL: trecho da URL do alvo (ex.: web.whatsapp.com) — pega o webview.
  const alvo = process.env.CDP_URL;
  const page = alvo
    ? list.find(t => t.url.includes(alvo) && t.webSocketDebuggerUrl)
    : list.find(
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
  const res = await send('Runtime.evaluate', {
    expression: expr,
    returnByValue: true,
    awaitPromise: true,
  });
  const r = res.result?.result;
  if (r && r.subtype === 'error') console.error('ERRO:', r.description);
  else
    console.log(
      typeof r.value === 'string' ? r.value : JSON.stringify(r.value, null, 2),
    );
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
