/* Lists string literals (single/double/backtick) containing "Ferdium" in src, excluding
   ones that are clearly identifiers/headers/debug-namespaces. */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', 'src');
const results = [];

const STR =
  /('((?:[^\n'\\]|\\.)*)'|"((?:[^\n"\\]|\\.)*)"|`((?:[^\\`]|\\.)*)`)/g;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx|js|html)$/.test(entry.name)) continue;
    const lines = fs.readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, i) => {
      STR.lastIndex = 0;
      let m;
      while ((m = STR.exec(line))) {
        const value = m[2] ?? m[3] ?? m[4] ?? '';
        if (!value.includes('Ferdium')) continue;
        results.push({
          file: path.relative(ROOT, full),
          line: i + 1,
          text: value,
        });
      }
    });
  }
}

walk(ROOT);

const SKIP =
  /^(ferdium:|x-ferdium|ferdium::|\.\.?\/|https?:|{ferdium|ferdium\.)/i;

for (const r of results) {
  if (SKIP.test(r.text)) continue;
  console.log(`${r.file}:${r.line}\n    "${r.text}"`);
}
console.log(`\ntotal: ${results.length}`);
