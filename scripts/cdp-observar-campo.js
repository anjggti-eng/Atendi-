// Observa o compositor do WhatsApp no MUNDO PRINCIPAL durante uma resposta
// automática: grava cada mudança de texto (com timestamp) para descobrir se
// preencherResposta escreveu e o React reverteu, ou se nada foi escrito.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-observar-campo.js "mensagem"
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
  return `[${p(d.getHours())}:${p(d.getMinutes())}, ${d.getDate()}/${p(d.getMonth() + 1)}/${d.getFullYear()}]`;
}

async function main() {
  const gatilho = process.argv[2] || 'qual e o prazo de entrega';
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

  // 1) Instala o observador no mundo principal (localStorage compartilhado
  //    entre mundos serve de canal de log).
  console.log(
    'observador:',
    await avaliar(`(() => {
      const campo = document.querySelector('#main footer div[contenteditable="true"]');
      if (!campo) return 'sem campo';
      window.__reg = [];
      const reg = t => window.__reg.push(t + ':' + (campo.innerText || '').replace(/\\n/g, '↵').slice(0, 50));
      reg('t0');
      new MutationObserver(() => reg('mut')).observe(campo, {
        childList: true, subtree: true, characterData: true,
      });
      campo.addEventListener('input', () => reg('input'), true);
      document.addEventListener('selectionchange', () => {
        const s = window.getSelection();
        if (s && campo.contains(s.anchorNode)) reg('sel');
      });
      return 'ok, campo=' + campo.innerText.replace(/\\n/g, '↵').slice(0, 40);
    })()`),
  );

  // 2) Injeta a mensagem que dispara a resposta automática.
  console.log(
    'injeção:',
    await avaliar(`(() => {
      const alvo = document.querySelector('#main');
      if (!alvo) return 'sem #main';
      const d = document.createElement('div');
      d.setAttribute('data-id', 'false_obs_${Date.now()}');
      d.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="${carimbo(0)} Maria Teste: ">' +
        '<span data-testid="selectable-text" class="selectable-text copyable-text">${gatilho}</span></div>' +
        '<span data-icon="tail-in"></span>';
      const painel = alvo.querySelector('[data-testid="conversation-panel-messages"]');
      (painel || alvo).appendChild(d);
      return 'injetada';
    })()`),
  );

  await new Promise(r => setTimeout(r, 5000));

  // 3) Lê o registro de eventos.
  console.log('eventos:', await avaliar('JSON.stringify(window.__reg || [])'));

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
