// Injeta uma mensagem fake dentro da conversa aberta (#main) para testar o
// monitor de atendimento do WhatsApp Web.
//
// Uso:
//   CDP_PORT=9334 node scripts/inject-fake-message.js "texto" [in|out|old]
//
//   in  (padrão) mensagem recebida recente  -> DEVE ser capturada
//   out           minha mensagem (ticks)     -> NÃO deve ser capturada
//   old           recebida há 3 horas         -> NÃO deve ser capturada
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

function carimbo(horasAtras) {
  const d = new Date(Date.now() - horasAtras * 3600 * 1000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `[${hh}:${mm}, ${dd}/${mo}/${yyyy}]`;
}

async function main() {
  const texto = process.argv[2] || 'mensagem de teste ateendi';
  const modo = process.argv[3] || 'in';
  const port = process.env.CDP_PORT || '9222';

  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  // CDP_TITLE desempata quando há vários webviews com a mesma URL
  // (ex.: WhatsApp pessoal "(3)" x WhatsApp Business "(1)").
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

  const horas =
    modo === 'old' ? 3 : modo === 'future' ? -7.5 : 0; // future = relógio à frente
  const autor = modo === 'out' ? 'Você' : 'Maria Teste';
  const icone = modo === 'out'
    ? '<span data-icon="msg-check"></span>'
    : '<span data-icon="tail-in"></span>';

  const expr = `
    (function () {
      let alvo = document.querySelector('#main');
      let sintetico = false;
      if (!alvo) {
        // Sem conversa aberta (ex.: tela de QR): cria um #main oculto para
        // exercitar o monitor na mesma DOM que o WhatsApp usa.
        alvo = document.createElement('div');
        alvo.id = 'main';
        alvo.style.display = 'none';
        document.body.appendChild(alvo);
        sintetico = true;
      }
      const d = document.createElement('div');
      d.setAttribute('data-id', 'false_teste_${Date.now()}');
      d.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="${carimbo(horas)} ${autor}: ">' +
        '<span data-testid="selectable-text" class="selectable-text copyable-text">' +
        '${texto.replace(/['<>&]/g, '')}</span></div>' + ${JSON.stringify(icone)};
      alvo.querySelector('[data-testid="conversation-panel-messages"]')?.appendChild(d)
        || alvo.appendChild(d);
      return 'injetada (' + ${JSON.stringify(modo)} + ') em #main' + (sintetico ? ' sintetico' : ' real');
    })()
  `;

  const res = await send('Runtime.evaluate', {
    expression: expr,
    returnByValue: true,
    awaitPromise: true,
  });
  const r = res.result?.result;
  if (r && r.subtype === 'error') console.error('ERRO:', r.description);
  else console.log(r.value);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
