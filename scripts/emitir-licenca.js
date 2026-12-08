// Emissor de licenças do Ateendi+ — roda SÓ na máquina do dono (William).
//
// Modo interativo (o mais fácil):
//   node scripts/emitir-licenca.js
//   (ou dê duplo clique em Emitir-licenca.cmd na pasta do projeto)
//
// Emitir direto:
//   node scripts/emitir-licenca.js --cliente "Cliente Ltda" --plano 6meses
//   node scripts/emitir-licenca.js --cliente "João" --plano 1mes
//   node scripts/emitir-licenca.js --cliente "X" --plano 1ano --dias 400
//   node scripts/emitir-licenca.js --cliente "X" --plano 1ano --maquina ABCD-EFGH-JKLM-NPQR
//
// Amarração ao computador: o cliente vê o código em Configurações → Licença
// (ou na tela de bloqueio) e envia para você; passe em --maquina para que a
// chave só funcione naquele PC. Sem --maquina, a chave vale em qualquer PC.
//
// Emitir em lote (um cliente por linha: cliente;plano[;dias[;maquina]]):
//   node scripts/emitir-licenca.js --lote clientes.csv
//
// Ver o que já foi emitido:
//   node scripts/emitir-licenca.js --listar
//
// Planos: 1mes (30 dias), 6meses (180 dias), 1ano (365 dias).
// Toda licença emitida é registrada em scripts/chaves/licencas.csv
// (gitignored), com cliente, plano, validade, computador e chave — é o seu
// "livro caixa".
//
// A chave privada fica em scripts/chaves/licenca.ed25519.pem e NUNCA vai
// para o git nem para o instalador. Sem ela ninguém forja uma licença.
//
// Chave gerada (formato ATP1.<payload>.<assinatura>):
//   payload     = base64url(JSON {v, cliente, plano, emitido, expira})
//   assinatura  = base64url(Ed25519(payload)) — assinatura sobre o texto
//                 do payload, verificada offline pelo app com a pública.
//   O separador é "." porque base64url contém "-" e não pode ser usado
//   como divisor.

const {
  generateKeyPairSync,
  sign,
  createPublicKey,
  verify,
} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const DIR_CHAVES = path.join(__dirname, 'chaves');
const CAMINHO_PRIV = path.join(DIR_CHAVES, 'licenca.ed25519.pem');
const CAMINHO_PUB = path.join(DIR_CHAVES, 'licenca.ed25519.pub.pem');
const CAMINHO_REGISTRO = path.join(DIR_CHAVES, 'licencas.csv');
const CABECALHO_REGISTRO = 'emitido;cliente;plano;dias;maquina;expira;chave';

const PLANOS = {
  '1mes': 30,
  '6meses': 180,
  '1ano': 365,
};

const ATALHOS_PLANO = {
  1: '1mes',
  2: '6meses',
  3: '1ano',
};

let avisoChavesNovas = null;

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

/** Normaliza o código do computador (maiúsculas, sem separadores). */
function normalizarCodigo(codigo) {
  return String(codigo ?? '')
    .replaceAll(/[^0-9A-Za-z]/g, '')
    .toUpperCase();
}

/** Assina uma licença e devolve os dados prontos para exibir/registrar. */
function emitirLicenca({ cliente, plano, diasPersonalizados, maquina }) {
  if (!cliente || !cliente.trim()) {
    throw new Error('Informe o nome do cliente.');
  }
  if (!plano || !PLANOS[plano]) {
    throw new Error(`Plano inválido. Use: ${Object.keys(PLANOS).join(', ')}.`);
  }

  const codigo = normalizarCodigo(maquina);
  if (maquina && codigo.length !== 16) {
    throw new Error(
      'Código do computador inválido: são 16 caracteres, no formato XXXX-XXXX-XXXX-XXXX.',
    );
  }

  const dias =
    Number(diasPersonalizados) > 0 ? Number(diasPersonalizados) : PLANOS[plano];

  const { priv, pub, nova } = carregarOuGerarChaves();
  if (nova && !avisoChavesNovas) {
    avisoChavesNovas = pub.toString().trim();
  }

  const agora = new Date();
  const expira = new Date(agora.getTime() + dias * 24 * 60 * 60 * 1000);

  const payload = {
    v: 1,
    cliente: cliente.trim(),
    plano,
    emitido: agora.toISOString(),
    expira: expira.toISOString(),
    ...(codigo ? { maquina: codigo } : {}),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const assinatura = sign(null, Buffer.from(payloadB64, 'utf8'), priv);

  // Sanidade: valida com a pública (é exatamente o que o app faz).
  const ok = verify(
    null,
    Buffer.from(payloadB64, 'utf8'),
    createPublicKey(pub),
    assinatura,
  );
  if (!ok) throw new Error('Falha interna ao assinar (verificação falhou).');

  return {
    cliente: payload.cliente,
    plano,
    dias,
    maquina: codigo,
    emitido: agora,
    expira,
    chave: `ATP1.${payloadB64}.${assinatura.toString('base64url')}`,
  };
}

/** Acrescenta a licença ao CSV de controle (cria com cabeçalho se faltar). */
function registrar(licenca) {
  const seguro = valor => String(valor).replaceAll(/[;\r\n]+/g, ' ');
  const linha = [
    licenca.emitido.toISOString(),
    seguro(licenca.cliente),
    seguro(licenca.plano),
    licenca.dias,
    licenca.maquina || '',
    licenca.expira.toISOString(),
    seguro(licenca.chave),
  ].join(';');

  fs.mkdirSync(DIR_CHAVES, { recursive: true });
  if (!fs.existsSync(CAMINHO_REGISTRO)) {
    fs.writeFileSync(CAMINHO_REGISTRO, `${CABECALHO_REGISTRO}\n`, 'utf8');
  }
  fs.appendFileSync(CAMINHO_REGISTRO, `${linha}\n`, 'utf8');
}

function imprimirLicenca(licenca) {
  console.log('\n  ✅ Licença emitida\n');
  console.log(`     Cliente : ${licenca.cliente}`);
  console.log(`     Plano   : ${licenca.plano} (${licenca.dias} dias)`);
  console.log(`     Expira  : ${licenca.expira.toLocaleString('pt-BR')}`);
  console.log(
    `     Comput. : ${licenca.maquina ? licenca.maquina : 'sem amarração (vale em qualquer PC)'}`,
  );
  console.log(`\n     Chave:\n\n     ${licenca.chave}\n`);
}

function imprimirAvisoChaves() {
  if (!avisoChavesNovas) return;
  console.log('\n  🔑 Par de chaves gerado pela primeira vez.');
  console.log('     Chave privada (NUNCA compartilhar):', CAMINHO_PRIV);
  console.log(
    '     Chave pública — cole em src/features/licenca/chave-publica.ts:\n',
  );
  console.log(avisoChavesNovas);
  console.log('');
  avisoChavesNovas = null;
}

function lerRegistro() {
  if (!fs.existsSync(CAMINHO_REGISTRO)) return [];
  return fs
    .readFileSync(CAMINHO_REGISTRO, 'utf8')
    .split(/\r?\n/)
    .filter(linha => linha.trim())
    .slice(1)
    .map(linha => {
      const [emitido, cliente, plano, dias, maquina, expira, chave] =
        linha.split(';');
      return { emitido, cliente, plano, dias, maquina, expira, chave };
    });
}

function formatarMaquina(codigo) {
  const limpo = normalizarCodigo(codigo);
  if (limpo.length !== 16) return codigo || '';
  return (limpo.match(/.{4}/g) ?? [limpo]).join('-');
}

function listar() {
  const registros = lerRegistro();
  if (registros.length === 0) {
    console.log('\n  Nenhuma licença registrada ainda.\n');
    return;
  }

  const agora = Date.now();
  console.log(`\n  ${registros.length} licença(s) emitida(s)\n`);
  for (const r of registros) {
    const expiraEm = new Date(r.expira).getTime();
    const ativa = Number.isFinite(expiraEm) && expiraEm > agora;
    const status = ativa ? 'ativa' : 'EXPIRADA';
    const validade = Number.isFinite(expiraEm)
      ? new Date(expiraEm).toLocaleDateString('pt-BR')
      : '?';
    const maquina = r.maquina ? formatarMaquina(r.maquina) : 'sem amarração';
    console.log(
      `  ${status.padEnd(9)} ${String(r.cliente).padEnd(24)} ${String(
        r.plano,
      ).padEnd(8)} até ${validade}  ·  ${maquina}`,
    );
  }
  console.log(`\n  Registro: ${CAMINHO_REGISTRO}\n`);
}

/** Lê um CSV de clientes (cliente;plano[;dias[;maquina]]) e emite cada linha. */
function emitirEmLote(caminho) {
  const absoluto = path.resolve(caminho);
  if (!fs.existsSync(absoluto)) {
    throw new Error(`Arquivo não encontrado: ${absoluto}`);
  }

  const linhas = fs
    .readFileSync(absoluto, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(linha => linha.trim() && !linha.trim().startsWith('#'));

  const licencas = [];
  for (const linha of linhas) {
    const campos = linha.split(/[;,]/).map(campo => campo.trim());
    if (campos[0].toLowerCase() === 'cliente') continue; // cabeçalho
    if (!campos[0]) continue;

    const plano = campos[1] || '1mes';
    if (!PLANOS[plano]) {
      console.log(`  ⚠ Ignorado: plano '${plano}' inválido em "${linha}"`);
      continue;
    }

    let licenca;
    try {
      licenca = emitirLicenca({
        cliente: campos[0],
        plano,
        diasPersonalizados: campos[2],
        maquina: campos[3],
      });
    } catch (error) {
      console.log(`  ⚠ Ignorado "${linha}": ${error.message}`);
      continue;
    }

    registrar(licenca);
    licencas.push(licenca);
    console.log(`  • ${licenca.cliente} — ${plano} — ${licenca.chave}`);
  }

  imprimirAvisoChaves();
  console.log(
    `\n  ✅ ${licencas.length} licença(s) emitida(s) e registrada(s) em ${CAMINHO_REGISTRO}\n`,
  );
}

function lerArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i = 0; i < args.length; i += 1) {
    const atual = args[i];
    if (!atual?.startsWith('--')) continue;

    const nome = atual.slice(2);
    const proximo = args[i + 1];
    if (proximo === undefined || proximo.startsWith('--')) {
      out[nome] = true;
    } else {
      out[nome] = proximo;
      i += 1;
    }
  }
  return out;
}

function imprimirAjuda() {
  console.log(`
  Emissor de licenças do Ateendi+

  Interativo (recomendado):  node scripts/emitir-licenca.js
  Uma licença:               node scripts/emitir-licenca.js --cliente "Nome" --plano 1mes|6meses|1ano [--dias N] [--maquina XXXX-XXXX-XXXX-XXXX]
  Lote (CSV):                node scripts/emitir-licenca.js --lote clientes.csv
  Ver emitidas:              node scripts/emitir-licenca.js --listar

  O código do computador aparece no próprio app, em Configurações → Licença.
  Com ele a chave só funciona naquele PC. Sem ele (ou sem --maquina), a chave
  vale em qualquer computador.
  `);
}

/**
 * Leitor de linhas com fila: quando a entrada chega toda de uma vez (pipe,
 * arquivo, teste automatizado), o readline emite todos os eventos 'line'
 * antes da próxima pergunta existir. A fila garante que nenhuma linha se
 * perca — funciona igual digitando no terminal ou redirecionando um arquivo.
 */
function criarLeitor() {
  const rl = require('node:readline').createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const fila = [];
  const aguardando = [];
  let fechado = false;

  rl.on('line', linha => {
    if (aguardando.length > 0) aguardando.shift()(linha);
    else fila.push(linha);
  });

  rl.on('close', () => {
    fechado = true;
    while (aguardando.length > 0) aguardando.shift()(null);
  });

  return {
    perguntar(texto) {
      process.stdout.write(texto);
      if (fila.length > 0) return Promise.resolve(fila.shift());
      if (fechado) return Promise.resolve(null);
      return new Promise(resolve => {
        aguardando.push(resolve);
      });
    },
    fechar() {
      rl.close();
    },
  };
}

async function modoInterativo() {
  const leitor = criarLeitor();

  console.log(`
  Emissor de licenças do Ateendi+
  ---------------------------------
  Planos: 1 = 1 mês (30d) · 2 = 6 meses (180d) · 3 = 1 ano (365d)
  `);

  try {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const respostaCliente = await leitor.perguntar(
        '  Cliente (Enter em branco para sair): ',
      );
      if (respostaCliente === null) break;
      const cliente = respostaCliente.trim();
      if (!cliente) break;

      const respostaPlano = await leitor.perguntar(
        '  Plano [1/2/3] (padrão 1): ',
      );
      let plano = (respostaPlano ?? '1').trim() || '1';
      plano = ATALHOS_PLANO[plano] ?? plano;
      if (!PLANOS[plano]) {
        console.log('  ⚠ Plano inválido, usando 1 mês.\n');
        plano = '1mes';
      }

      const respostaDias = await leitor.perguntar(
        `  Dias (Enter para ${PLANOS[plano]}): `,
      );
      const dias = (respostaDias ?? '').trim();

      const respostaMaquina = await leitor.perguntar(
        '  Código do computador XXXX-XXXX-XXXX-XXXX (Enter para não amarrar): ',
      );
      const maquina = (respostaMaquina ?? '').trim();

      try {
        const licenca = emitirLicenca({
          cliente,
          plano,
          diasPersonalizados: dias,
          maquina,
        });
        registrar(licenca);
        imprimirAvisoChaves();
        imprimirLicenca(licenca);
        console.log(`     Registrada em ${CAMINHO_REGISTRO}\n`);
      } catch (error) {
        console.log(`\n  ✗ ${error.message}\n`);
      }
    }
  } finally {
    leitor.fechar();
  }

  console.log('\n  Até mais!\n');
}

async function main() {
  const args = lerArgs();

  try {
    if (args.ajuda || args.help) {
      imprimirAjuda();
      return;
    }

    if (args.listar) {
      listar();
      return;
    }

    if (args.lote) {
      emitirEmLote(String(args.lote));
      return;
    }

    if (args.cliente) {
      const licenca = emitirLicenca({
        cliente: String(args.cliente),
        plano: String(args.plano ?? '1mes'),
        diasPersonalizados: args.dias,
        maquina: args.maquina,
      });
      registrar(licenca);
      imprimirAvisoChaves();
      imprimirLicenca(licenca);
      console.log(`     Registrada em ${CAMINHO_REGISTRO}\n`);
      return;
    }

    await modoInterativo();
  } catch (error) {
    console.error(`\n  ✗ ${error.message}\n`);
    console.error('  Uso: node scripts/emitir-licenca.js --ajuda\n');
    process.exit(1);
  }
}

main();
