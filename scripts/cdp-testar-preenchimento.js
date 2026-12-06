// Testa a técnica de preenchimento do compositor do WhatsApp: seleciona o
// conteúdo existente e usa execCommand('insertText') — o caminho de edição
// nativo que dispara beforeinput/input como um digito real — e acompanha o
// campo por 3s para ver se o texto "gruda" ou se o React o sobrescreve.
//
// Uso: CDP_PORT=9334 CDP_TITLE="(3) WhatsApp" node scripts/cdp-testar-preenchimento.js "texto"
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

const EXPRESSAO = texto => `(() => {
  const campo = document.querySelector('#main footer div[contenteditable="true"]');
  if (!campo) return 'sem campo';
  campo.focus();

  // Seleciona tudo o que já existe no compositor...
  const selecao = window.getSelection();
  const faixa = document.createRange();
  faixa.selectNodeContents(campo);
  selecao.removeAllRanges();
  selecao.addRange(faixa);

  // ...e insere pelo caminho nativo (dispara beforeinput/input reais).
  const ok = document.execCommand('insertText', false, ${JSON.stringify(texto)});
  return JSON.stringify({
    ok,
    depois: (campo.innerText || '').replace(/\\n/g, '↵').slice(0, 80),
    selecaoNoCampo: selecao.anchorNode ? campo.contains(selecao.anchorNode) : false,
  });
})()`;

async function main() {
  const texto = process.argv[2] || 'Resposta de teste Ateendi+';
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

  console.log('escrita:', await avaliar(EXPRESSAO(texto)));

  for (let i = 1; i <= 10; i += 1) {
    await new Promise(r => setTimeout(r, 300));
    const txt = await avaliar(
      `(document.querySelector('#main footer div[contenteditable="true"]')?.innerText ?? 'NULL').replace(/\\n/g, '↵').slice(0, 70)`,
    );
    const grudou = String(txt).includes('Ateendi') ? 'OK ' : 'DIF ';
    process.stdout.write(`${i * 300}ms ${grudou}${JSON.stringify(txt)}\n`);
  }

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
