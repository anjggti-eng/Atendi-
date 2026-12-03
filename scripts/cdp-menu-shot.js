// Abre o menu, captura e verifica o estado na MESMA sessão CDP.
// Uso: node scripts/cdp-menu-shot.js [porta] [arquivo.png] [indiceMenu]
const http = require('node:http');
const fs = require('node:fs');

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
  const port = process.argv[2] || '9333';
  const out = process.argv[3] || 'menu.png';
  const idx = Number(process.argv[4] || 0);

  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const page = list.find(
    t => t.type === 'page' && !t.url.startsWith('devtools://'),
  );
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
  const evalJs = async expression => {
    const res = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    const r = res.result?.result;
    if (r && r.subtype === 'error') return { erro: r.description };
    return r ? r.value : null;
  };

  await new Promise(r => ws.addEventListener('open', r));
  await send('Page.enable');

  const state = `JSON.stringify({idx:[...document.querySelectorAll('.toolbar-dropdown')].findIndex(d=>d.classList.contains('open')),temFoldout:!!document.querySelector('#foldout-container'),pane:(()=>{const p=document.querySelector('.menu-pane');if(!p)return null;const r=p.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};})()})`;

  const antes = await evalJs(
    `(async()=>{ const el=document.querySelectorAll('.toolbar-dropdown')[${idx}]; el.dispatchEvent(new MouseEvent('mousemove',{bubbles:true})); el.dispatchEvent(new MouseEvent('mouseover',{bubbles:true})); if(!el.classList.contains('open')) el.click(); await new Promise(r=>setTimeout(r,400)); return ${state}; })()`,
  );

  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  if (shot.result?.data) {
    fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
    console.log('salvo', out, fs.statSync(out).size, 'bytes');
  } else {
    console.log('falha na captura:', JSON.stringify(shot).slice(0, 300));
  }

  const depois = await evalJs(state);
  console.log('antes  :', antes);
  console.log('depois :', depois);
  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
