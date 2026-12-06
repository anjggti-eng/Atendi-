// Distingue se a reversão do compositor vem do app ou do HARNESS (injetar um
// balão falso em #main faz o WhatsApp re-renderizar e restaurar o rascunho).
//
// Executa, no MUNDO ISOLADO do preload (contexto de onde o app escreve):
//   FASE 1 — escreve sem injetar balão falso  → deve grudar
//   FASE 2 — injeta balão falso e escreve     → deve ser revertido (harness)
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-escrita-real.js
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
      contextos.push({ id: c.id, isDefault: c.auxData?.isDefault, type: c.auxData?.type, name: c.name });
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
  await new Promise(r => setTimeout(r, 1000));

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

  const isolado = contextos.find(c => !c.isDefault)?.id;
  const principal = contextos.find(c => c.isDefault)?.id;
  if (!isolado) {
    console.error('sem contexto isolado');
    process.exit(1);
  }

  // Mesmo algoritmo do app (preencherResposta), no mundo isolado.
  const escrever = (texto, ctx) =>
    avaliar(
      `(() => {
        const c = document.querySelector('${CAMPOS}');
        if (!c) return 'sem campo';
        c.focus();
        try {
          const s = window.getSelection();
          const f = document.createRange();
          f.selectNodeContents(c);
          s.removeAllRanges();
          s.addRange(f);
        } catch {}
        const ok = document.execCommand('insertText', false, ${JSON.stringify(texto)});
        return JSON.stringify({ ok, agora: c.innerText.slice(0, 45) });
      })()`,
      ctx,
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
        const ok = document.execCommand('delete', false);
        return JSON.stringify({ ok, agora: c.innerText.slice(0, 30) });
      })()`,
      isolado,
    );
    await espera(300);
  };

  console.log('contextos:', JSON.stringify(contextos));

  // ---------- FASE 1: escrita limpa (como o uso real) ----------
  await limpar();
  console.log('F1 campo limpo:', JSON.stringify(await ler()));
  console.log('F1 escreve   :', await escrever('RESPOSTA-REAL-FASE-1', isolado));
  await espera(500);
  console.log('F1 +0.5s     :', JSON.stringify(await ler()));
  await espera(1500);
  console.log('F1 +2.0s     :', JSON.stringify(await ler()));
  await espera(2500);
  console.log('F1 +4.5s     :', JSON.stringify(await ler()));

  // ---------- FASE 2: escrita + balão falso (como o harness) ----------
  await limpar();
  await avaliar(
    `(() => {
      const alvo = document.querySelector('#main');
      if (!alvo) return 'sem #main';
      const d = document.createElement('div');
      d.setAttribute('data-id', 'false_fase2_${Date.now()}');
      d.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="[10:00, 4/12/2026] Maria Teste: ">' +
        '<span data-testid="selectable-text" class="selectable-text copyable-text">cancelar por favor</span></div>' +
        '<span data-icon="tail-in"></span>';
      const painel = alvo.querySelector('[data-testid="conversation-panel-messages"]');
      (painel || alvo).appendChild(d);
      return 'injetada';
    })()`,
    principal,
  );
  await espera(2000); // deixa o app responder
  console.log('F2 após injeção:', JSON.stringify(await ler()));
  console.log('F2 escreve     :', await escrever('RESPOSTA-REAL-FASE-2', isolado));
  await espera(500);
  console.log('F2 +0.5s       :', JSON.stringify(await ler()));
  await espera(2000);
  console.log('F2 +2.5s       :', JSON.stringify(await ler()));
  await espera(2500);
  console.log('F2 +5.0s       :', JSON.stringify(await ler()));

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
