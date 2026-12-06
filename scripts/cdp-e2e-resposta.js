// E2E: escreve um texto-âncora no compositor, injeta uma mensagem que
// dispara a resposta pré-configurada e verifica se o campo mudou para a
// resposta nova (e grudou).
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-e2e-resposta.js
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
  const p = n => String(n).padStart(2, '0');
  return `[${p(d.getHours())}:${p(d.getMinutes())}, ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}]`;
}

async function main() {
  const gatilho = process.argv[2] || 'cancelar por favor';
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

  const avaliar = async expr => {
    const r = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
    });
    const out = r.result?.result;
    return out?.subtype === 'error' ? `ERRO: ${out.description}` : out?.value;
  };

  const LEITURA = `JSON.stringify({
    campo: (document.querySelector('#main footer div[contenteditable="true"]')?.innerText ?? null),
    painel: !!document.querySelector('[data-testid="conversation-panel-messages"]'),
  })`;

  // 1) Âncora no campo (só para provar que o texto é substituído de fato).
  const ancora = 'ANCORA-XYZ-999';
  console.log('âncora:', await avaliar(`(() => {
    const c = document.querySelector('#main footer div[contenteditable="true"]');
    if (!c) return 'sem campo';
    c.focus();
    const s = window.getSelection();
    const f = document.createRange();
    f.selectNodeContents(c);
    s.removeAllRanges();
    s.addRange(f);
    document.execCommand('insertText', false, ${JSON.stringify(ancora)});
    return c.innerText;
  })()`));

  // 2) Injeta a mensagem que dispara o fluxo.
  const injetada = await avaliar(`(() => {
    const alvo = document.querySelector('#main');
    if (!alvo) return 'sem #main';
    const d = document.createElement('div');
    d.setAttribute('data-id', 'false_e2e_${Date.now()}');
    d.innerHTML =
      '<div class="copyable-text" data-pre-plain-text="${carimbo(0)} Maria Teste: ">' +
      '<span data-testid="selectable-text" class="selectable-text copyable-text">${gatilho}</span></div>' +
      '<span data-icon="tail-in"></span>';
    const painel = alvo.querySelector('[data-testid="conversation-panel-messages"]');
    (painel || alvo).appendChild(d);
    return 'injetada';
  })()`);
  console.log('injeção:', injetada);

  // 3) Acompanha o campo por 5s.
  for (let i = 1; i <= 5; i += 1) {
    await new Promise(r => setTimeout(r, 1000));
    const leitura = await avaliar(LEITURA);
    const obj = JSON.parse(leitura);
    const mudou = obj.campo !== ancora;
    console.log(
      `${i}s ${mudou ? 'MUDOU' : 'igual'} campo=${JSON.stringify((obj.campo || '').slice(0, 70))}`,
    );
  }

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
