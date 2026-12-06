// Testa como inserir texto MULTILINHA no compositor do WhatsApp: insertText
// com \n, com \r\n, linha a linha com insertLineBreak, e o caminho nativo
// (Input.insertText). Reporta o que fica no campo após 3s.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-testar-multilinha.js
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
  if (!isolado) {
    console.error('sem contexto isolado');
    process.exit(1);
  }

  const ler = () =>
    avaliar(
      `JSON.stringify((document.querySelector('${CAMPOS}')?.innerText || '').slice(0, 80))`,
    );

  const limpar = async () => {
    await avaliar(
      `(() => {
        const c = document.querySelector('${CAMPOS}');
        c.focus();
        const s = window.getSelection();
        const f = document.createRange();
        f.selectNodeContents(c);
        s.removeAllRanges();
        s.addRange(f);
        document.execCommand('delete', false);
        return 'ok';
      })()`,
      isolado,
    );
    await espera(400);
  };

  const selecionarTudo = `
    const c = document.querySelector('${CAMPOS}');
    c.focus();
    const s = window.getSelection();
    const f = document.createRange();
    f.selectNodeContents(c);
    s.removeAllRanges();
    s.addRange(f);
  `;

  // A) insertText com \n
  await limpar();
  console.log(
    'A) insertText \\n :',
    await avaliar(
      `(() => { ${selecionarTudo}
        const ok = document.execCommand('insertText', false, 'A1 linha\\nA2 linha\\nA3 linha');
        return JSON.stringify({ ok });
      })()`,
      isolado,
    ),
  );
  await espera(3000);
  console.log('A) +3s         :', await ler());

  // B) insertText com \r\n
  await limpar();
  console.log(
    'B) insertText \\r\\n:',
    await avaliar(
      `(() => { ${selecionarTudo}
        const ok = document.execCommand('insertText', false, 'B1 linha\\r\\nB2 linha\\r\\nB3 linha');
        return JSON.stringify({ ok });
      })()`,
      isolado,
    ),
  );
  await espera(3000);
  console.log('B) +3s         :', await ler());

  // C) linha a linha com insertLineBreak
  await limpar();
  console.log(
    'C) linha a linha:',
    await avaliar(
      `(() => { ${selecionarTudo}
        const linhas = ['C1 linha', 'C2 linha', 'C3 linha'];
        linhas.forEach((t, i) => {
          if (i > 0) document.execCommand('insertLineBreak', false);
          document.execCommand('insertText', false, t);
        });
        return JSON.stringify({ ok: true });
      })()`,
      isolado,
    ),
  );
  await espera(3000);
  console.log('C) +3s         :', await ler());

  // D) nativo Input.insertText com \n
  await limpar();
  await avaliar(`document.querySelector('${CAMPOS}')?.focus(); 'focado'`, isolado);
  await send('Input.insertText', { text: 'D1 linha\nD2 linha\nD3 linha' });
  await espera(3000);
  console.log('D) nativo +3s  :', await ler());

  // E) textContent + input (fallback atual)
  await limpar();
  console.log(
    'E) textContent :',
    await avaliar(
      `(() => { ${selecionarTudo}
        const campo = document.querySelector('${CAMPOS}');
        campo.textContent = 'E1 linha\\nE2 linha\\nE3 linha';
        campo.dispatchEvent(new InputEvent('input', { bubbles: true, data: campo.textContent, inputType: 'insertText' }));
        return JSON.stringify({ ok: true });
      })()`,
      isolado,
    ),
  );
  await espera(3000);
  console.log('E) +3s         :', await ler());

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
