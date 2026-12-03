/* Rebrand Ferdium -> Ateendi+ in translation values (keys/ids untouched). */
const fs = require('node:fs');
const path = require('node:path');

const localesDir = path.join(__dirname, '..', 'src', 'i18n', 'locales');

let changedFiles = 0;
let changedValues = 0;

for (const file of fs.readdirSync(localesDir)) {
  if (!file.endsWith('.json')) continue;
  const filePath = path.join(localesDir, file);
  const raw = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(raw);

  let touched = false;
  for (const key of Object.keys(data)) {
    const value = data[key];
    if (typeof value === 'string' && value.includes('Ferdium')) {
      data[key] = value.replaceAll('Ferdium', 'Ateendi+');
      changedValues += 1;
      touched = true;
    }
  }

  if (touched) {
    // Preserve original indentation (2 spaces) and trailing newline.
    const indent = raw.includes('\n  "') ? 2 : 0;
    fs.writeFileSync(
      filePath,
      `${JSON.stringify(data, null, indent)}\n`,
      'utf8',
    );
    changedFiles += 1;
  }
}

console.log(`rebrand: ${changedFiles} files, ${changedValues} values updated`);
