/**
 * Repoint external links and visible attribution in source files:
 * upstream repository URLs -> William John's repo, upstream site links removed,
 * "About" page credited to William John, locale share-texts de-branded.
 *
 * Internal identifiers (debug namespaces, D-Bus names, headers, i18n ids,
 * protocol handlers, API endpoints) are intentionally NOT touched.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const GH = 'https://github.com/williamjohn/ateendi-plus';

let changed = 0;
function apply(rel, rules) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    console.log(`skip (missing): ${rel}`);
    return;
  }
  const before = fs.readFileSync(abs, 'utf8');
  let after = before;
  for (const [re, rep] of rules) after = after.replace(re, rep);
  if (after !== before) {
    fs.writeFileSync(abs, after);
    changed++;
    console.log(`ok: ${rel}`);
  }
}

// --- config.ts: external URLs (longest first) -----------------------------
apply('src/config.ts', [
  [
    /export const FERDIUM_DEV_DOCS =\s*'[^']*';/g,
    `export const FERDIUM_DEV_DOCS =\n  '${GH}';`,
  ],
  [
    /export const FERDIUM_TRANSLATION = '[^']*';/g,
    `export const FERDIUM_TRANSLATION = '${GH}';`,
  ],
  [
    /export const LIVE_API_FERDIUM_WEBSITE = '[^']*';/g,
    `export const LIVE_API_FERDIUM_WEBSITE = '${GH}';`,
  ],
  [
    /\${GITHUB_FERDIUM_URL}\/ferdium-app/g,
    '${GITHUB_FERDIUM_URL}/ateendi-plus',
  ],
  [
    /export const GITHUB_FERDIUM_URL = 'https:\/\/github\.com\/ferdium';/g,
    "export const GITHUB_FERDIUM_URL = 'https://github.com/williamjohn';",
  ],
  [
    /\/\/ URL used to submit debugger information, see https:\/\/github\.com\/ferdium\/debugger/g,
    '// URL used to submit debugger information',
  ],
]);

// --- source comments / hrefs ---------------------------------------------
apply('src/index.ts', [[/https:\/\/github\.com\/ferdium\/ferdium-app/g, GH]]);
apply('src/components/services/content/ServiceWebview.tsx', [
  [/https:\/\/github\.com\/ferdium\/ferdium-app/g, GH],
]);
apply('src/components/auth/AuthLayout.tsx', [
  [
    /\${GITHUB_FERDIUM_URL}\/ferdium-app/g,
    '${GITHUB_FERDIUM_URL}/ateendi-plus',
  ],
]);

// --- About page: credit William John, drop upstream badges -----------------
apply('src/components/settings/supportFerdium/SupportFerdiumDashboard.tsx', [
  [
    /Special thanks goes to these awesome people:/g,
    'Este projeto é mantido por William John.',
  ],
  [
    /The development of Ateendi\+ is done by contributors\. People who use Ateendi\+ like you\. They maintain, fix, and improve Ateendi\+ in their spare time\./g,
    'Ateendi+ é um projeto de William John, com visual glass e os serviços WhatsApp, Telegram, Gmail, Discord e YouTube reunidos em um só lugar.',
  ],
  [/Special thanks goes to these awesome people/g, 'Mantido por William John'],
  [
    /The development of Ateendi\+ is done by contributors\./g,
    'Desenvolvido e mantido por William John.',
  ],
]);

// --- Settings "based on" paragraph ----------------------------------------
apply('src/components/settings/settings/EditSettingsForm.tsx', [
  [
    /Ferdium is based on{/g,
    'Ateendi+ is maintained by William John and based on {',
  ],
  [
    /Ferdium is based on/g,
    'Ateendi+ is maintained by William John and based on',
  ],
  [
    /\${GITHUB_FERDIUM_URL}\/ferdium-app/g,
    '${GITHUB_FERDIUM_URL}/ateendi-plus',
  ],
]);

// --- internal server contact e-mail ---------------------------------------
apply('src/internal-server/app/Controllers/Http/UserController.js', [
  [/internal@ferdium\.org/g, 'contato@ateendi.plus'],
]);

// --- locale values (visible strings only, ids untouched) -------------------
const LOCALE_RULES = [
  [/github\.co(?:m\/ferdiu){2}m-ap{2}/g, 'github.com/williamjohn/ateendi-plus'],
  [/github\.com\/ferdium/g, 'github.com/williamjohn'],
  [/www\.ferdium\.org/g, 'www.ateendi.plus'],
  [/@ferdiumteam/g, '@ateendiplus'],
  [/ferdium\.org/g, 'Ateendi+'],
  [/Ferdium/g, 'Ateendi+'],
];
const localeDir = path.join(ROOT, 'src', 'i18n', 'locales');
for (const f of fs.readdirSync(localeDir)) {
  if (!f.endsWith('.json')) continue;
  // Transform ONLY the value part of each `"id": "value"` line so message ids
  // (e.g. settings.supportFerdium.*) keep their original keys.
  const rel = `src/i18n/locales/${f}`;
  const abs = path.join(ROOT, rel);
  const before = fs.readFileSync(abs, 'utf8');
  const after = before
    .split('\n')
    .map(line => {
      const m = line.match(/^(\s*"[^"]+":\s*")(.*)(")(,?)$/);
      if (!m) return line;
      let value = m[2];
      for (const [re, rep] of LOCALE_RULES) value = value.replace(re, rep);
      return `${m[1]}${value}${m[3]}${m[4]}`;
    })
    .join('\n');
  if (after !== before) {
    fs.writeFileSync(abs, after);
    changed++;
    console.log(`ok: ${rel}`);
  }
}

console.log(`\n${changed} arquivo(s) atualizado(s).`);
