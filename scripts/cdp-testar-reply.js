// Habilita o console de uma página CDP, injeta uma mensagem de teste no
// WhatsApp e imprime o que o monitor de atendimento logou — serve para
// depurar por que a resposta não chegou ao campo de digitação.
//
// Uso: CDP_PORT=9334 CDP_TITLE="(3) WhatsApp" node scripts/cdp-testar-reply.js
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
  const port = process.env.CDP_PORT || '9222';
  const alvo = process.env.CDP_URL || 'web.whatsapp.com';
  const titulo = process.env.CDP_TITLE;
  const texto = process.argv[2] || 'Quero cancelar o pedido';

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
      logs.push(`[exceção] ${d.text || ''} ${d.exception?.description || ''}`);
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

  // Reporta se o listener do reply está vivo no preload.
  const antes = await send('Runtime.evaluate', {
    expression: `JSON.stringify({
      temCampo: !!document.querySelector('#main footer div[contenteditable="true"]'),
      temMain: !!document.querySelector('#main'),
      baloes: document.querySelectorAll('#main div[data-id]').length,
    })`,
    returnByValue: true,
  });
  console.log('estado:', antes.result?.result?.value);

  const injetada = `
    (function () {
      const alvo = document.querySelector('#main');
      if (!alvo) return 'sem #main';
      const d = document.createElement('div');
      d.setAttribute('data-id', 'false_reply_${Date.now()}');
      d.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="${carimbo(0)} Maria Teste: ">' +
        '<span data-testid="selectable-text" class="selectable-text copyable-text">${texto}</span></div>' +
        '<span data-icon="tail-in"></span>';
      const painel = alvo.querySelector('[data-testid="conversation-panel-messages"]');
      (painel || alvo).appendChild(d);
      return 'injetada';
    })()
  `;
  const r = await send('Runtime.evaluate', {
    expression: injetada,
    returnByValue: true,
  });
  console.log('injeção:', r.result?.result?.value);

  await new Promise(res => setTimeout(res, 4000));

  // Acompanha o campo logo após o reply: se o React do WhatsApp re-renderizar
  // o compositor, ele pode sobrescrever o texto que acabamos de escrever.
  for (const espera of [500, 1500, 3000]) {
    await new Promise(res => setTimeout(res, espera));
    const depois = await send('Runtime.evaluate', {
      expression: `JSON.stringify({
        campo: document.querySelector('#main footer div[contenteditable="true"]')?.innerText ?? null,
      })`,
      returnByValue: true,
    });
    console.log(`campo +${espera}ms:`, depois.result?.result?.value);
  }

  console.log('--- console do webview ---');
  if (logs.length === 0) console.log('(sem logs)');
  for (const l of logs) console.log(l);

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
