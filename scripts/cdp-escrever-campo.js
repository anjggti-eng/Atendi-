// Escreve direto no compositor do WhatsApp e lê na mesma avaliação para
// descobrir se o DOM aceita a escrita ou se o WhatsApp a reverte na hora.
//
// Uso: CDP_PORT=9334 CDP_TITLE="(3) WhatsApp" node scripts/cdp-escrever-campo.js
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
  const c = document.querySelector('#main footer div[contenteditable="true"]');
  if (!c) return JSON.stringify({ erro: 'sem campo' });
  const antes = c.innerText;
  c.textContent = '';
  const meio = c.innerText;
  c.textContent = 'XYZ-123';
  const depois = c.innerText;
  const porFilhos = c.childNodes.length;
  return JSON.stringify({
    antes: antes.slice(0, 60),
    meio,
    depois,
    childNodes: porFilhos,
    tag: c.tagName,
    id: c.id,
    temPaiMain: !!c.closest('#main'),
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
