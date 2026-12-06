// Linha do tempo completa de uma resposta automática no WhatsApp:
// eventos do compositor no mundo principal (com data/inputType/isTrusted),
// console do preload (logs do monitor) e identidade do nó do compositor.
//
// Uso: CDP_PORT=9334 CDP_TITLE='!Business' node scripts/cdp-diagnostico-resposta.js "mensagem"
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
  const logs = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
      return;
    }
    if (msg.method === 'Runtime.consoleAPICalled') {
      const args = (msg.params.args || []).map(a =>
        a.value !== undefined ? a.value : (a.description || a.type),
      );
      const linha = args.join(' ');
      if (linha.includes('atendimento')) logs.push(linha.slice(0, 140));
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      logs.push(`[exceção] ${d.text || ''} ${(d.exception?.description || '').slice(0, 120)}`);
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

  const avaliar = async (expr, contextId) => {
    const r = await send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      ...(contextId ? { contextId } : {}),
    });
    const out = r.result?.result;
    return out?.subtype === 'error' ? `ERRO: ${out.description}` : out?.value;
  };

  // Timeline no mundo principal.
  console.log(
    'observador:',
    await avaliar(`(() => {
      const campo = document.querySelector('#main footer div[contenteditable="true"]');
      if (!campo) return 'sem campo';
      window.__tl = [];
      window.__no = null;
      const t0 = performance.now();
      const push = detalhe => {
        window.__tl.push(
          Math.round(performance.now() - t0) + 'ms ' + detalhe +
          ' | noMudou=' + (window.__no !== campo) +
          ' | texto=' + (campo.innerText || '').replace(/\\n/g, '↵').slice(0, 45),
        );
      };
      window.__no = campo;
      push('início');
      for (const tipo of ['beforeinput', 'input']) {
        campo.addEventListener(tipo, e => {
          push(tipo + '(data=' + String(e.data).slice(0, 25) +
            ', inputType=' + e.inputType + ', trusted=' + e.isTrusted + ')');
        }, true);
      }
      new MutationObserver(() => push('mutação')).observe(campo, {
        childList: true, subtree: true, characterData: true,
      });
      return 'ok';
    })()`),
  );

  // Injeta a mensagem que dispara a resposta.
  console.log(
    'injeção:',
    await avaliar(`(() => {
      const alvo = document.querySelector('#main');
      if (!alvo) return 'sem #main';
      const d = document.createElement('div');
      d.setAttribute('data-id', 'false_diag_${Date.now()}');
      d.innerHTML =
        '<div class="copyable-text" data-pre-plain-text="${carimbo(0)} Maria Teste: ">' +
        '<span data-testid="selectable-text" class="selectable-text copyable-text">${gatilho}</span></div>' +
        '<span data-icon="tail-in"></span>';
      const painel = alvo.querySelector('[data-testid="conversation-panel-messages"]');
      (painel || alvo).appendChild(d);
      return 'injetada';
    })()`),
  );

  await new Promise(r => setTimeout(r, 8000));

  console.log('--- timeline (mundo principal) ---');
  const tl = await avaliar('JSON.stringify(window.__tl || [], null, 1)');
  console.log(tl);

  console.log('--- console do preload ---');
  if (logs.length === 0) console.log('(sem logs de atendimento)');
  for (const l of logs) console.log(l);

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
