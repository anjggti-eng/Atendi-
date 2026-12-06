// Compara quebras de linha na colagem sintética (text/plain): \n, \r\n e
// \u2028, e inspeciona o HTML resultante do compositor do WhatsApp para achar
// a variante que produz 1 linha por item (sem linha em branco extra).
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-testar-quebras.js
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
  const contextos = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.executionContextCreated') {
      const c = msg.params.context;
      contextos.push({ id: c.id, isDefault: c.auxData?.isDefault });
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
  await new Promise(r => setTimeout(r, 800));

  const avaliar = async (expr, contextId) => {
    const r = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      ...(contextId ? { contextId } : {}),
    });
    const out = r.result?.result;
    return out?.subtype === 'error' ? `ERRO: ${out.description}` : out?.value;
  };

  const espera = ms => new Promise(r => setTimeout(r, ms));
  const CAMPOS = '#main footer div[contenteditable="true"]';
  const isolado = contextos.find(c => !c.isDefault)?.id;

  const ler = () =>
    avaliar(
      `JSON.stringify({
        texto: (document.querySelector('${CAMPOS}')?.innerText || '').slice(0, 80),
        html: (document.querySelector('${CAMPOS}')?.innerHTML || '').slice(0, 220),
      })`,
    );

  const limpar = async () => {
    await avaliar(
      `(() => {
        const c = document.querySelector('${CAMPOS}');
        if (!c) return 'sem campo';
        c.focus();
        const s = window.getSelection();
        const f = document.createRange();
        f.selectNodeContents(c);
        s.removeAllRanges();
        s.addRange(f);
        return 'selecionado';
      })()`,
      isolado,
    );
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Backspace',
      code: 'Backspace',
      windowsVirtualKeyCode: 8,
    });
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Backspace',
      code: 'Backspace',
      windowsVirtualKeyCode: 8,
    });
    await espera(500);
  };

  const colar = (texto) =>
    avaliar(
      `(() => {
        const c = document.querySelector('${CAMPOS}');
        if (!c) return 'sem campo';
        c.focus();
        const s = window.getSelection();
        const f = document.createRange();
        f.selectNodeContents(c);
        s.removeAllRanges();
        s.addRange(f);
        const dt = new DataTransfer();
        dt.setData('text/plain', ${JSON.stringify(texto)});
        c.dispatchEvent(new ClipboardEvent('paste', {
          clipboardData: dt, bubbles: true, cancelable: true,
        }));
        return 'colado';
      })()`,
      isolado,
    );

  for (const [rotulo, quebra] of [
    ['\\n', '\n'],
    ['\\r\\n', '\r\n'],
    ['\\u2028', '\u2028'],
  ]) {
    await limpar();
    await colar(`Q1 linha${quebra}Q2 linha${quebra}Q3 linha`);
    await espera(1200);
    console.log(`--- ${rotulo}`);
    console.log(await ler());
  }

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
