// Publica os instaladores (e o SHA256SUMS.txt) como assets de um GitHub Release.
//
// Uso:
//   node scripts/publicar-release.js                       (versao do package.json)
//   node scripts/publicar-release.js v7.2.4-nightly.5      (tag explicita)
//
// Antes de rodar: os arquivos precisam existir em site\downloads\.
// Gere-os com: powershell -NoProfile -File scripts\preparar-site.ps1
//
// O site (Vercel) baixa dos assets do release, entao os binarios nao entram
// no git nem no deploy. Requer credencial do git para github.com (git push
// funcionando); o token nunca e impresso.

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const { execFileSync } = require('node:child_process');

const OWNER = 'anjggti-eng';
const REPO = 'Atendi-';

const RAIZ = path.join(__dirname, '..');
const PASTA_DOWNLOADS = path.join(RAIZ, 'site', 'downloads');

const ARQUIVOS = [
  'Ateendi-Setup-x64.exe',
  'Ateendi-Portable-x64.exe',
  'Ateendi-Windows-x64.zip',
  'SHA256SUMS.txt',
];

function lerToken() {
  const saida = execFileSync('git', ['credential', 'fill'], {
    input: 'protocol=https\nhost=github.com\n\n',
    encoding: 'utf8',
  });
  const linha = saida.split(/\r?\n/).find(item => item.startsWith('password='));
  if (!linha) {
    throw new Error(
      'Credencial do GitHub nao encontrada. Faca um git push primeiro.',
    );
  }
  return linha.slice('password='.length).trim();
}

const TOKEN = lerToken();

function api(metodo, caminho, corpo) {
  return new Promise((resolve, reject) => {
    const carga = corpo ? Buffer.from(JSON.stringify(corpo)) : null;
    const req = https.request(
      {
        hostname: 'api.github.com',
        path: caminho,
        method: metodo,
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'ateendi-release',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(carga
            ? {
                'Content-Type': 'application/json',
                'Content-Length': carga.length,
              }
            : {}),
        },
      },
      res => {
        let texto = '';
        res.on('data', parte => (texto += parte));
        res.on('end', () => {
          let dados = null;
          try {
            dados = texto ? JSON.parse(texto) : null;
          } catch {
            dados = texto;
          }
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(dados);
          else
            reject(
              new Error(`${metodo} ${caminho} -> ${res.statusCode}: ${texto}`),
            );
        });
      },
    );
    req.on('error', reject);
    if (carga) req.write(carga);
    req.end();
  });
}

function enviar(uploadUrlTemplate, caminhoArquivo, nome) {
  const tamanho = fs.statSync(caminhoArquivo).size;
  const base = uploadUrlTemplate.replace(/{.*}$/, '');
  const url = new URL(
    `${base}?name=${encodeURIComponent(nome)}&label=${encodeURIComponent(nome)}`,
  );

  return new Promise((resolve, reject) => {
    let enviado = 0;
    let ultimoLog = 0;

    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'ateendi-release',
          'Content-Type': 'application/octet-stream',
          'Content-Length': tamanho,
        },
      },
      res => {
        let texto = '';
        res.on('data', parte => (texto += parte));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(JSON.parse(texto));
          } else {
            reject(new Error(`upload ${nome} -> ${res.statusCode}: ${texto}`));
          }
        });
      },
    );

    req.on('error', reject);

    const stream = fs.createReadStream(caminhoArquivo);
    stream.on('error', reject);
    stream.on('data', parte => {
      enviado += parte.length;
      const agora = Date.now();
      if (agora - ultimoLog > 10_000) {
        ultimoLog = agora;
        const pct = ((enviado / tamanho) * 100).toFixed(0);
        console.log(
          `  ${nome}: ${pct}% (${(enviado / 1_048_576).toFixed(1)} / ${(
            tamanho / 1_048_576
          ).toFixed(1)} MB)`,
        );
      }
    });
    stream.pipe(req);
  });
}

(async () => {
  const pkg = require(path.join(RAIZ, 'package.json'));
  const tag = (process.argv[2] || `v${pkg.version}`).trim();

  const faltando = ARQUIVOS.filter(
    nome => !fs.existsSync(path.join(PASTA_DOWNLOADS, nome)),
  );
  if (faltando.length > 0) {
    throw new Error(
      `Faltam em site/downloads: ${faltando.join(', ')}. Rode scripts/preparar-site.ps1 antes.`,
    );
  }

  let release = null;
  try {
    release = await api('GET', `/repos/${OWNER}/${REPO}/releases/tags/${tag}`);
    console.log(`release ${tag} ja existe (id ${release.id})`);
  } catch (error) {
    if (!String(error.message).includes('404')) throw error;
    release = await api('POST', `/repos/${OWNER}/${REPO}/releases`, {
      tag_name: tag,
      target_commitish: 'main',
      name: `Ateendi+ ${tag.replace(/^v/, '')}`,
      body: [
        'Instaladores oficiais do Ateendi+ (Windows 10/11 - 64 bits).',
        '',
        '- **Setup** - instalador NSIS com atalhos.',
        '- **Portable** - executavel unico, sem instalacao.',
        '- **ZIP** - pasta descompactada.',
        '',
        'Confira o SHA-256 em `SHA256SUMS.txt` e no site oficial.',
        'Periodo gratuito de 7 dias. Licenca validada offline.',
      ].join('\n'),
      draft: false,
      prerelease: false,
    });
    console.log(`release ${tag} criado (id ${release.id})`);
  }

  const jaPublicados = new Set((release.assets || []).map(a => a.name));

  for (const nome of ARQUIVOS) {
    if (jaPublicados.has(nome)) {
      console.log(`  ${nome}: ja publicado, pulando`);
      continue;
    }
    console.log(`enviando ${nome}...`);
    const asset = await enviar(
      release.upload_url,
      path.join(PASTA_DOWNLOADS, nome),
      nome,
    );
    console.log(`  ok ${nome} -> ${asset.browser_download_url}`);
  }

  const final = await api(
    'GET',
    `/repos/${OWNER}/${REPO}/releases/tags/${tag}`,
  );
  console.log('\nDownloads publicados:');
  for (const asset of final.assets) {
    console.log(`${asset.name}  ${asset.size} bytes`);
    console.log(`  ${asset.browser_download_url}`);
  }
  console.log(
    `\nProximo passo: powershell -NoProfile -File scripts/preparar-site.ps1`,
  );
})().catch(error => {
  console.error('FALHOU:', error.message);
  process.exit(1);
});
