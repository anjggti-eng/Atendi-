// Depura o preencherResposta: escreve no compositor do WhatsApp e amostra o
// campo a cada 100ms para ver se o texto novo aparece (e é revertido pelo
// React) ou se o seletor está apontando para o nó errado.
//
// Uso: CDP_PORT=9334 CDP_TITLE="(3) WhatsApp" node scripts/cdp-inspecionar-campo.js "texto"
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
  const texto = process.argv[2] || 'TESTE-XYZ-123';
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

  const avaliar = async expressao => {
    const r = await send('Runtime.evaluate', {
      expression: expressao,
      returnByValue: true,
    });
    return r.result?.result?.value;
  };

  // Quantos contenteditable existem no footer e quem é o "alvo" do seletor?
  const mapa = await avaliar(`JSON.stringify(
    [...document.querySelectorAll('#main footer [contenteditable="true"]')].map((e, i) => ({
      i,
      tag: e.tagName,
      visible: !!(e.offsetWidth || e.offsetHeight),
      txt: (e.innerText || '').slice(0, 40),
      primeiro: e === document.querySelector('#main footer div[contenteditable="true"]'),
    }))
  )`);
  console.log('contenteditables no footer:', mapa);

  // Escreve igualzinho ao preencherResposta faz.
  await avaliar(`(() => {
    const campo = document.querySelector('#main footer div[contenteditable="true"]');
    if (!campo) return 'sem campo';
    campo.focus();
    campo.textContent = '';
    const ok = document.execCommand('insertText', false, ${JSON.stringify(texto)});
    if (!ok) {
      campo.textContent = ${JSON.stringify(texto)};
      campo.dispatchEvent(new InputEvent('input', {
        bubbles: true, data: ${JSON.stringify(texto)}, inputType: 'insertText',
      }));
    }
    return 'escrito ok=' + ok;
  })()`);

  for (let i = 0; i < 20; i += 1) {
    await new Promise(r => setTimeout(r, 100));
    const txt = await avaliar(
      `document.querySelector('#main footer div[contenteditable="true"]')?.innerText ?? null`,
    );
    process.stdout.write(`${i * 100}ms=${JSON.stringify(txt)} `);
  }
  console.log('');

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
