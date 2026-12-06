// Compara escrita no compositor do WhatsApp a partir do MUNDO PRINCIPAL vs
// do MUNDO ISOLADO do preload (é de lá que o app escreve). Se só a escrita
// do mundo isolado for revertida, o problema é o mundo, não a API.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-testar-mundo-isolado.js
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
      contextos.push({
        id: c.id,
        name: c.name,
        origin: c.origin,
        isDefault: c.auxData?.isDefault,
        type: c.auxData?.type,
      });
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
  await new Promise(r => setTimeout(r, 1200));

  console.log('contextos:');
  for (const c of contextos) {
    console.log(
      `  id=${c.id} default=${c.isDefault} type=${c.type} name=${JSON.stringify(c.name)} origin=${c.origin}`,
    );
  }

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
  const ler = () =>
    avaliar(
      `(document.querySelector('${CAMPOS}')?.innerText || '').replace(/\\n/g,' ').slice(0,70)`,
    );

  const escrever = (marca, ctx) =>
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
        document.execCommand('insertText', false, '${marca}');
        return c.innerText.slice(0, 40);
      })()`,
      ctx,
    );

  const principal = contextos.find(c => c.isDefault)?.id;
  const isolado = contextos.find(
    c => !c.isDefault && (c.type === 'isolated' || /isolated/i.test(c.name || '')),
  )?.id;

  console.log('campo antes:', await ler());

  if (isolado) {
    console.log('ISOLADO escreve:', await escrever('MUNDO-ISOLADO-777', isolado));
    await espera(300);
    console.log('ISOLADO +300ms:', await ler());
    await espera(3500);
    console.log('ISOLADO +3.8s :', await ler());
  } else {
    console.log('nenhum contexto isolado encontrado');
  }

  console.log('PRINCIPAL escreve:', await escrever('MUNDO-PRINCIPAL-888', principal));
  await espera(300);
  console.log('PRINCIPAL +300ms:', await ler());
  await espera(3500);
  console.log('PRINCIPAL +3.8s :', await ler());

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
