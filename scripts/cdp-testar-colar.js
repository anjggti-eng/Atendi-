// Testa inserir texto no compositor do WhatsApp COLANDO (ClipboardEvent com
// text/plain), que é o caminho que preserva várias linhas sem Enter (Enter
// enviaria a mensagem). Também confere estabilidade após 1s e 4s.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-testar-colar.js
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
      `JSON.stringify((document.querySelector('${CAMPOS}')?.innerText || '').slice(0, 90))`,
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
        const ev = new ClipboardEvent('paste', {
          clipboardData: dt,
          bubbles: true,
          cancelable: true,
        });
        const aceito = c.dispatchEvent(ev);
        return JSON.stringify({ aceito, interno: c.innerText.slice(0, 50) });
      })()`,
      isolado,
    );

  const MENU = 'Para cancelar, me diga o motivo:';

  await limpar();
  console.log('campo limpo:', await ler());

  console.log('colar 1 linha:', await colar('COLADO-1-LINHA'));
  await espera(1000);
  console.log('+1s:', await ler());
  await espera(3000);
  console.log('+4s:', await ler());

  await limpar();
  console.log(
    'colar multilinha:',
    await colar('M1 preco alto\nM2 demora\nM3 ideia'),
  );
  await espera(1000);
  console.log('+1s:', await ler());
  await espera(3000);
  console.log('+4s:', await ler());

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
