/* Replaces Ferdium -> Ateendi+ in remaining user-visible string literals.
   Skips: i18n ids (dotted), pure ${...} interpolations, debug namespaces,
   dbus/protocol names, paths and URLs. */
const fs = require('node:fs');
const path = require('node:path');

const APPLY = process.argv.includes('--apply');
const ROOT = path.join(__dirname, '..', 'src');

const STR =
  /('((?:[^\n'\\]|\\.)*)'|"((?:[^\n"\\]|\\.)*)"|`((?:[^\\`]|\\.)*)`)/g;

const DOTTED_ID = /^[\dA-Za-z]+(?:\.\w+)+$/;

function shouldSkip(value) {
  // Pure interpolation template: ${something}
  if (/^\${[^}]*}$/.test(value)) return true;
  // i18n key like menu.view.reloadFerdium / tray.hideFerdium
  if (DOTTED_ID.test(value)) return true;
  // debug namespace (Ferdium:...) or protocol/dbus/header names
  if (value.includes('Ferdium:')) return true;
  if (/^(X-Ferdium|org\.|http|\.\.?\/)/.test(value)) return true;
  // lowercase-only prefixes are paths/urls (ferdium://, ./ferdium…), not display text
  if (value.startsWith('ferdium')) return true;
  return false;
}

let total = 0;
let files = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx|js|edge)$/.test(entry.name)) continue;

    const source = fs.readFileSync(full, 'utf8');
    let count = 0;

    const updated = source.replaceAll(
      STR,
      (match, whole, single, dbl, tmpl) => {
        const value = single ?? dbl ?? tmpl;
        if (!value || !value.includes('Ferdium')) return match;
        if (shouldSkip(value)) return match;
        count += 1;
        return whole.replaceAll('Ferdium', 'Ateendi+');
      },
    );

    if (count > 0) {
      total += count;
      files += 1;
      if (APPLY) fs.writeFileSync(full, updated, 'utf8');
      else console.log(`${path.relative(ROOT, full)}: ${count} occurrence(s)`);
    }
  }
}

walk(ROOT);
console.log(
  `${APPLY ? 'replaced' : 'found'} ${total} literals in ${files} files`,
);
