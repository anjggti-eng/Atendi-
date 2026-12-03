/* Replaces "Ferdium" with "Ateendi+" inside defaultMessage string values in .ts/.tsx.
   Only the quoted value after `defaultMessage:` is touched — ids and code are preserved. */
const fs = require('node:fs');
const path = require('node:path');

const APPLY = process.argv.includes('--apply');
const ROOT = path.join(__dirname, '..', 'src');

// Matches: defaultMessage: '...'  or  defaultMessage: "..."  (value may span lines)
const RE = /(defaultMessage:\s*)('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/gs;

let total = 0;
let files = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry.name)) continue;

    const source = fs.readFileSync(full, 'utf8');
    let count = 0;

    const updated = source.replaceAll(RE, (match, prefix, quoted) => {
      if (!quoted.includes('Ferdium')) return match;
      count += 1;
      return prefix + quoted.replaceAll('Ferdium', 'Ateendi+');
    });

    if (count > 0) {
      total += count;
      files += 1;
      if (APPLY) fs.writeFileSync(full, updated, 'utf8');
    }
  }
}

walk(ROOT);
console.log(
  `${APPLY ? 'replaced' : 'found'} ${total} defaultMessage values in ${files} files`,
);
