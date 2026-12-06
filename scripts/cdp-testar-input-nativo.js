// Teste decisivo de viabilidade da pré-escrita no compositor do WhatsApp.
//
// Compara dois caminhos:
//   A) escrita programática (execCommand insertText no mundo principal)
//   B) digitação NATIVA via CDP Input.insertText (mesmo pipeline de
//      webContents.sendInputEvent, que o app pode usar em produção)
//
// Se (B) gruda e (A) é revertido, a viabilidade depende de trocar o mecanismo
// de escrita. Se nem (B) gruda, remover a pré-escrita.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-testar-input-nativo.js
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

  const espera = ms => new Promise(r => setTimeout(r, ms));
  const CAMPOS = '#main footer div[contenteditable="true"]';
  const lerCampo = () =>
    avaliar(
      `(document.querySelector('${CAMPOS}')?.innerText || '').replace(/\\n/g,' ').slice(0,60)`,
    );

  const limpar = async () => {
    await avaliar(`(() => {
      const c = document.querySelector('${CAMPOS}');
      if (!c) return 'sem campo';
      c.focus();
      const s = window.getSelection();
      const f = document.createRange();
      f.selectNodeContents(c);
      s.removeAllRanges();
      s.addRange(f);
      return 'selecionado';
    })()`);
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
    await espera(400);
  };

  console.log('campo atual:', await lerCampo());

  // --- A) escrita programática ---
  await limpar();
  console.log(
    'A) início:',
    await avaliar(`(() => {
      const c = document.querySelector('${CAMPOS}');
      if (!c) return 'sem campo';
      c.focus();
      const s = window.getSelection();
      const f = document.createRange();
      f.selectNodeContents(c);
      s.removeAllRanges();
      s.addRange(f);
      const ok = document.execCommand('insertText', false, 'A-PROGRAMATICO-111');
      return JSON.stringify({ ok, agora: c.innerText.slice(0, 40) });
    })()`),
  );
  await espera(300);
  console.log('A) +300ms:', await lerCampo());
  await espera(3500);
  console.log('A) +3.8s :', await lerCampo());

  // --- B) digitação nativa (mesmo pipeline de sendInputEvent) ---
  await limpar();
  await avaliar(`document.querySelector('${CAMPOS}')?.focus(); 'focado'`);
  await send('Input.insertText', { text: 'B-NATIVO-222' });
  await espera(300);
  console.log('B) +300ms:', await lerCampo());
  await espera(3500);
  console.log('B) +3.8s :', await lerCampo());

  // --- C) teclas char (sendInputEvent type:char) ---
  await limpar();
  await avaliar(`document.querySelector('${CAMPOS}')?.focus(); 'focado'`);
  for (const ch of 'C-TECLAS-333') {
    await send('Input.dispatchKeyEvent', {
      type: 'char',
      text: ch,
      unmodifiedText: ch,
      key: ch,
    });
  }
  await espera(300);
  console.log('C) +300ms:', await lerCampo());
  await espera(3500);
  console.log('C) +3.8s :', await lerCampo());

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
