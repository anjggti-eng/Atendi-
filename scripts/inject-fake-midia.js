// Injeta um balão SEM texto (adesivo/contato) para confirmar que o monitor
// ignora — antes ele capturava autor + telefone + nome de ícone como se
// fosse texto e a busca de FAQ casava com lixo.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/inject-fake-midia.js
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
  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const titulo = process.env.CDP_TITLE;
  const page = list
    .filter(t => t.url.includes('web.whatsapp.com') && t.webSocketDebuggerUrl)
    .find(t => {
      const negar = titulo?.startsWith('!');
      const alvoTitulo = negar ? titulo.slice(1) : titulo;
      const bate = !alvoTitulo || (t.title || '').includes(alvoTitulo);
      return negar ? !bate : bate;
    });
  if (!page) {
    console.error('webview do WhatsApp não encontrado');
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

  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  const carimbo = `[${p(d.getHours())}:${p(d.getMinutes())}, ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}]`;

  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const alvo = document.querySelector('#main');
      if (!alvo) return 'sem #main';
      const no = document.createElement('div');
      no.setAttribute('data-id', 'false_midia_${Date.now()}');
      no.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="${carimbo} Maria Teste: ">' +
        '<img alt="Figurinha" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" /></div>' +
        '<span data-icon="tail-in"></span>' +
        '<span>20:31</span>';
      (alvo.querySelector('[data-testid="conversation-panel-messages"]') || alvo).appendChild(no);
      return 'midia injetada';
    })()`,
    returnByValue: true,
  });
  console.log(res.result?.result?.value);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
