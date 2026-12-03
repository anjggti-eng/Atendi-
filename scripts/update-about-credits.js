const fs = require('node:fs');

const root = 'C:/Users/JOHN/Documents/ateendi-plus/src/i18n/locales/';
const upd = {
  'en-US.json': {
    'settings.supportFerdium.aboutIntro': 'Maintained by William John.',
    'settings.supportFerdium.about':
      'Ateendi+ is a project by William John, with a glass look and the WhatsApp, Telegram, Gmail, Discord and YouTube services brought together in one place.',
    'settings.supportFerdium.credit':
      'William John — author and maintainer of Ateendi+.',
  },
  'pt-BR.json': {
    'settings.supportFerdium.aboutIntro': 'Projeto mantido por William John.',
    'settings.supportFerdium.about':
      'Ateendi+ é um projeto de William John, com visual glass e os serviços WhatsApp, Telegram, Gmail, Discord e YouTube reunidos em um só lugar.',
    'settings.supportFerdium.credit':
      'William John — autor e mantenedor do Ateendi+.',
  },
};
for (const [f, obj] of Object.entries(upd)) {
  const p = root + f;
  const raw = fs.readFileSync(p, 'utf8');
  const j = JSON.parse(raw);
  Object.assign(j, obj);
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const indentMatch = raw.match(/^(\s+)"/m);
  const indent = indentMatch ? indentMatch[1].length : 2;
  const out =
    JSON.stringify(j, null, indent).replaceAll('\n', eol) +
    (raw.endsWith(eol) ? eol : '');
  fs.writeFileSync(p, out);
  console.log('ok', f, `eol=${JSON.stringify(eol)}`, `indent=${indent}`);
}
// defaultMessages.json is an array of descriptor groups and does not contain
// the About-page messages, so only locale files are updated.
console.log('done');
