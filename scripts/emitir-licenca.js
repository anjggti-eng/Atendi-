// Emissor de licenças do Ateendi+ — roda SÓ na máquina do dono (William).
//
// Uso:
//   node scripts/emitir-licenca.js --cliente "Cliente Ltda" --plano 6meses
//   node scripts/emitir-licenca.js --cliente "João" --plano 1mes
//   node scripts/emitir-licenca.js --cliente "X" --plano 1ano --dias 400
//
// Planos: 1mes (30 dias), 6meses (180 dias), 1ano (365 dias).
// A chave privada fica em scripts/chaves/licenca.ed25519.pem e NUNCA vai
// para o git (ver .gitignore). Na primeira execução o par é gerado; a chave
// pública impressa é a que vai para src/features/licenca/chave-publica.ts.
//
// Chave gerada (formato ATP1.<payload>.<assinatura>):
//   payload     = base64url(JSON {v, cliente, plano, emitido, expira})
//   assinatura  = base64url(Ed25519(payload)) — assinatura sobre o texto
//                 do payload, verificada offline pelo app com a pública.
//   O separador é "." porque base64url contém "-" e não pode ser usado
//   como divisor.

const { generateKeyPairSync, sign, createPublicKey, verify } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const DIR_CHAVES = path.join(__dirname, 'chaves');
const CAMINHO_PRIV = path.join(DIR_CHAVES, 'licenca.ed25519.pem');
const CAMINHO_PUB = path.join(DIR_CHAVES, 'licenca.ed25519.pub.pem');

const PLANOS = {
  '1mes': 30,
  '6meses': 180,
  '1ano': 365,
};

function carregarOuGerarChaves() {
  fs.mkdirSync(DIR_CHAVES, { recursive: true });

  if (fs.existsSync(CAMINHO_PRIV) && fs.existsSync(CAMINHO_PUB)) {
    return {
      priv: fs.readFileSync(CAMINHO_PRIV),
      pub: fs.readFileSync(CAMINHO_PUB),
      nova: false,
    };
  }

  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const priv = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const pub = publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(CAMINHO_PRIV, priv, { mode: 0o600 });
  fs.writeFileSync(CAMINHO_PUB, pub, { mode: 0o600 });
  return { priv, pub, nova: true };
}

function lerArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i = 0; i < args.length; i += 2) {
    out[args[i].replace(/^--/, '')] = args[i + 1];
  }
  return out;
}

function falhar(msg) {
  console.error(`\n  ✗ ${msg}\n`);
  console.error(
    '  Uso: node scripts/emitir-licenca.js --cliente "Nome" --plano 1mes|6meses|1ano [--dias N]\n',
  );
  process.exit(1);
}

const args = lerArgs();
const cliente = args.cliente;
const plano = args.plano;

if (!cliente) falhar('Informe --cliente "Nome do cliente".');
if (!plano || !PLANOS[plano]) {
  falhar(`--plano inválido. Use: ${Object.keys(PLANOS).join(', ')}.`);
}

const dias = Number(args.dias) > 0 ? Number(args.dias) : PLANOS[plano];

const { priv, pub, nova } = carregarOuGerarChaves();

const agora = new Date();
const expira = new Date(agora.getTime() + dias * 24 * 60 * 60 * 1000);

const payload = {
  v: 1,
  cliente,
  plano,
  emitido: agora.toISOString(),
  expira: expira.toISOString(),
};

const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
  'base64url',
);
const assinatura = sign(null, Buffer.from(payloadB64, 'utf8'), priv);
const assinaturaB64 = assinatura.toString('base64url');

const chave = `ATP1.${payloadB64}.${assinaturaB64}`;

// Sanidade: valida com a pública (é exatamente o que o app faz).
const ok = verify(
  null,
  Buffer.from(payloadB64, 'utf8'),
  createPublicKey(pub),
  assinatura,
);
if (!ok) falhar('Falha interna ao assinar (verificação falhou).');

if (nova) {
  console.log('\n  🔑 Par de chaves gerado pela primeira vez.');
  console.log('     Chave privada (NUNCA compartilhar):', CAMINHO_PRIV);
  console.log('     Chave pública — cole em src/features/licenca/chave-publica.ts:\n');
  console.log(pub.toString().trim());
}

console.log('\n  ✅ Licença emitida\n');
console.log(`     Cliente : ${cliente}`);
console.log(`     Plano   : ${plano} (${dias} dias)`);
console.log(`     Expira  : ${expira.toLocaleString('pt-BR')}`);
console.log(`\n     Chave:\n\n     ${chave}\n`);
