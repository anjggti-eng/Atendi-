// Dispara o caminho REAL da resposta do app (host -> webview.send) SEM injetar
// balão falso no WhatsApp, para separar "a escrita é revertida" de "o harness
// (DOM injetado) faz o WhatsApp re-renderizar e restaurar o rascunho".
//
// Uso: CDP_PORT=9334 node scripts/cdp-enviar-resposta-app.js "texto"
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
  const texto = process.argv[2] || 'TESTE-CAMINHO-REAL-321';
  const port = process.env.CDP_PORT || '9222';

  const list = JSON.parse(await get(`http://127.0.0.1:${port}/json/list`));
  const host = list.find(t => t.type === 'page' && t.url.startsWith('file://'));
  if (!host) {
    console.error('janela principal não encontrada');
    process.exit(1);
  }

  const ws = new WebSocket(host.webSocketDebuggerUrl);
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
      awaitPromise: true,
    });
    const out = r.result?.result;
    return out?.subtype === 'error' ? `ERRO: ${out.description}` : out?.value;
  };

  console.log(
    'webviews:',
    await avaliar(`JSON.stringify([...document.querySelectorAll('webview')].map(w => {
      let url = ''; let titulo = '';
      try { url = w.getURL(); } catch {}
      try { titulo = w.getTitle(); } catch {}
      return { url: (url || '').slice(0, 45), titulo: (titulo || '').slice(0, 35) };
    }))`),
  );

  console.log(
    'envio:',
    await avaliar(`(() => {
      const wv = [...document.querySelectorAll('webview')].find(w => {
        try {
          const url = w.getURL() || '';
          const titulo = w.getTitle() || '';
          return url.includes('web.whatsapp.com') && !titulo.includes('Business');
        } catch { return false; }
      });
      if (!wv) return 'webview do WhatsApp pessoal não encontrado';
      wv.send('atendimento:reply', { texto: ${JSON.stringify(texto)} });
      return 'enviado via webview.send';
    })()`),
  );

  ws.close();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
