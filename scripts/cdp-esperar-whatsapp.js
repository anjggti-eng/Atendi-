// Espera o WhatsApp Web ficar pronto (lista de conversas) e, opcionalmente,
// abre a primeira conversa. Também reaplica o viewport, porque recarregar o
// webview perde o override de métricas.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-esperar-whatsapp.js [abrirConversa]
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
  const abrir = process.argv.includes('abrirConversa');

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
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1100,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const avaliar = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    const out = r.result?.result;
    return out?.subtype === 'error' ? `ERRO: ${out.description}` : out?.value;
  };

  let pronto = false;
  for (let i = 0; i < 30; i += 1) {
    const estado = await avaliar(
      `JSON.stringify({
        qr: !!document.querySelector('[data-testid="qrcode"]'),
        lista: !!document.querySelector('[data-testid="chat-list"]'),
        main: !!document.querySelector('#main'),
        campo: !!document.querySelector('#main footer div[contenteditable="true"]'),
      })`,
    );
    process.stdout.write(`${(i + 1) * 2}s ${estado}\n`);
    const obj = JSON.parse(estado);
    if (obj.qr) {
      console.log('QR: sessão deslogada');
      break;
    }
    if (obj.lista) {
      pronto = true;
      break;
    }
    await new Promise(r => setTimeout(r, 2000));
  }

  if (pronto && abrir) {
    const ponto = await avaliar(
      `(() => {
        const spans = [...document.querySelectorAll('[data-testid="chat-list"] span[title]')];
        const alvo = spans.map(s => s.closest('[data-testid="cell-frame-title"]')).find(Boolean);
        if (!alvo) return null;
        const r = alvo.getBoundingClientRect();
        return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) });
      })()`,
    );
    if (ponto) {
      const { x, y } = JSON.parse(ponto);
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', {
          type,
          x,
          y,
          button: 'left',
          clickCount: 1,
        });
      }
      await new Promise(r => setTimeout(r, 4000));
      console.log(
        'conversa:',
        await avaliar(
          `document.querySelector('#main header')?.innerText?.replace(/\\n/g,' ').slice(0,50) ?? null`,
        ),
      );
      console.log(
        'campo:',
        await avaliar(
          `JSON.stringify({ campo: !!document.querySelector('#main footer div[contenteditable="true"]'), atual: (document.querySelector('#main footer div[contenteditable="true"]')?.innerText||'').slice(0,40) })`,
        ),
      );
    } else {
      console.log('sem conversa para abrir');
    }
  }

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
