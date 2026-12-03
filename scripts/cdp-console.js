// Recarrega o webview (por padrão o do WhatsApp) e captura o console por N
// segundos — usado para verificar se o preload do monitor de atendimento
// subiu e se há exceções.
// Uso: CDP_PORT=9334 CDP_URL=web.whatsapp.com node scripts/cdp-console.js [segundos]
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
  const segundos = Number(process.argv[2] || 10);

  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const page = list.find(t => t.url.includes(alvo) && t.webSocketDebuggerUrl);
  if (!page) {
    console.error('alvo não encontrado');
    process.exit(1);
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const logs = [];

  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      const args = (msg.params.args || []).map(a =>
        a.value !== undefined ? a.value : (a.description || a.type),
      );
      logs.push(`[${msg.params.type}] ${args.join(' ')}`);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      logs.push(
        `[exceção] ${d.text || ''} ${d.exception?.description || ''}`,
      );
    }
  });

  const send = (method, params = {}) =>
    new Promise(resolve => {
      id += 1;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });

  await new Promise(r => ws.addEventListener('open', r));
  await send('Runtime.enable');
  await send('Page.enable');
  console.log('recarregando webview...');
  await send('Page.reload', { ignoreCache: false });
  await new Promise(r => setTimeout(r, segundos * 1000));
  ws.close();

  if (logs.length === 0) {
    console.log('(nenhum log de console capturado)');
  }
  for (const l of logs.slice(0, 200)) console.log(l);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
