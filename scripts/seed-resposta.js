// Semeia um fluxo de resposta pré-configurada (texto + menu condicional)
// no localStorage da janela principal, para testar o pipeline ao vivo.
//
// Uso: node scripts/seed-resposta.js           (só semeia)
//      node scripts/seed-resposta.js --limpar   (remove os fluxos de teste)

const localStorageChave = 'ateendi.atendimento.respostas';

const fluxos = [
  {
    id: 'flx_teste_cancelar',
    servico: '',
    nome: 'Cancelamento',
    ativo: true,
    gatilhos: ['cancelar', 'cancelamento', 'desistir'],
    passos: [
      {
        id: 'ps_menu',
        tipo: 'menu',
        texto: 'Para cancelar, me diga o motivo:',
        url: '',
        legenda: '',
        opcoes: [
          { id: 'op_1', rotulo: 'Preço alto', proximo: 1 },
          { id: 'op_2', rotulo: 'Sem tempo', proximo: 2 },
        ],
      },
      {
        id: 'ps_preco',
        tipo: 'texto',
        texto: 'Entendo sobre o preço. Consigo oferecer um plano mais barato.',
        url: '',
        legenda: '',
        opcoes: [],
      },
      {
        id: 'ps_tempo',
        tipo: 'texto',
        texto: 'Sem problema! Posso retomar quando quiser.',
        url: '',
        legenda: '',
        opcoes: [],
      },
    ],
  },
];

const args = process.argv.slice(2);
const limpar = args.includes('--limpar');

const janelas = await fetch('http://127.0.0.1:9334/json/list').then(r =>
  r.json(),
);
// A janela principal é a page com URL file:// (o bundle do app); os
// webviews dos serviços também aparecem na lista e não servem aqui.
const alvo = janelas.find(
  w => w.type === 'page' && w.url.startsWith('file://'),
);

if (!alvo) {
  console.error('Nenhuma janela CDP encontrada (porta 9334).');
  process.exit(1);
}

const ws = new WebSocket(alvo.webSocketDebuggerUrl);
let seq = 0;
const pendentes = new Map();

ws.addEventListener('message', ev => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pendentes.has(msg.id)) {
    pendentes.get(msg.id)(msg);
    pendentes.delete(msg.id);
  }
});

function enviar(method, params = {}) {
  seq += 1;
  const id = seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise(resolve => pendentes.set(id, resolve));
}

await new Promise(resolve => ws.addEventListener('open', resolve));

const expressao = limpar
  ? `localStorage.removeItem(${JSON.stringify(localStorageChave)}); 'limpo'`
  : `localStorage.setItem(${JSON.stringify(localStorageChave)}, ${JSON.stringify(JSON.stringify(fluxos))}); 'semeado:' + ${JSON.stringify(localStorageChave)}`;

const resp = await enviar('Runtime.evaluate', {
  expression: expressao,
  returnByValue: true,
});

console.log(resp.result?.result?.value ?? JSON.stringify(resp));
ws.close();
