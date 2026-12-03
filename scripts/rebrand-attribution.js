/**
 * Replace visible/attribution mentions of the upstream repository with the
 * Ateendi+ brand and William John as maintainer.
 *
 * Scope (per decision): visible text, external URLs and attribution only.
 * Internal identifiers are preserved on purpose:
 *   - i18n message ids (e.g. `settings.supportFerdium.*`)
 *   - D-Bus names (`org.ferdium.Ferdium`) and config keys
 *   - dependency / submodule URLs (functional, would break install)
 *   - `DEBUG=Ferdium:*` namespace
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

// Ordered, case-sensitive-ish rules applied to every target file.
// Each rule: [pattern, replacement]
const RULES = [
  // --- attribution -------------------------------------------------------
  [/Copyright 2022 Ferdium Contributors/g, 'Copyright 2026 William John'],
  [/Ferdium Contributors/g, 'William John'],
  [/"author": "Ateendi\+ Contributors"/g, '"author": "William John"'],

  // --- external links of the upstream repo --------------------------------
  [/https:\/\/github\.com\/ferdium\/ferdium-app\/blob\/HEAD\//g, './'],
  [/https:\/\/github\.com\/ferdium\/ferdium-app\/blob\/master\//g, './'],
  [/https:\/\/github\.com\/ferdium\/ferdium-app/g, '#'],
  [/https:\/\/github\.com\/ferdium\/ferdium-recipes/g, '#'],
  [/https:\/\/github\.com\/ferdium/g, '#'],
  [/https:\/\/ferdium\.org\/download/g, '#'],
  [/https:\/\/ferdium\.org\/faq/g, '#'],
  [/https:\/\/ferdium\.org/g, '#'],
  [/https:\/\/opencollective\.com\/ferdium/g, '#'],
  [/https:\/\/crowdin\.com\/project\/ferdium-app/g, '#'],
  [/https:\/\/badges\.crowdin\.net\/ferdium-app/g, '#'],
  [/https:\/\/img\.shields\.io\/github[^\s")]*/g, '#'],
  [/https:\/\/img\.shields\.io\/opencollective[^\s")]*/g, '#'],
  [/https:\/\/img\.shields\.io\/twitter[^\s")]*/g, '#'],
  [/https:\/\/opencollective\.com\/ferdium[^\s")]*/g, '#'],
  [/https:\/\/twitter\.com\/ferdiumteam\/?/g, '#'],
  [/hello@ferdium\.org/g, 'abrir uma issue neste repositório'],
  [/\[ferdium\/ferdium]\(#[^)]*\)/g, 'Ateendi+'],
  [/\(https?:\/\/#([^)]*)\)/g, ''],

  // --- brand, prose only (identifiers handled separately) -----------------
  [/Ferdium is based on/g, 'Ateendi+ é mantido por'],
  [/Migrating from Ferdi/g, 'Migração a partir do Ferdi'],
  [/the Ferdium Code of Conduct/g, 'o Código de Conduta do Ateendi+'],
  [/Ferdium Code of Conduct/g, 'Código de Conduta do Ateendi+'],
  [/Ferdium project/g, 'projeto Ateendi+'],
  [/Ferdium app/g, 'app Ateendi+'],
  [/Ferdium Recipes/g, 'receitas do Ateendi+'],
  [/Ferdium Recipe/g, 'receita do Ateendi+'],
  [/Ferdium installation/g, 'instalação do Ateendi+'],
  [/Ferdium version/g, 'versão do Ateendi+'],
  [/Ferdium Version/g, 'Versão do Ateendi+'],
  [/Ferdium's/g, 'do Ateendi+'],
  [/Ferdium/g, 'Ateendi+'],
];

const FILES = [
  'LICENSE.md',
  'CONTRIBUTING.md',
  'SECURITY.md',
  'CODE_OF_CONDUCT.md',
  'CLAUDE.md',
  'CHANGELOG.md',
  'branding/README.md',
  'Dockerfile',
  '.all-contributorsrc',
  '.github/CODEOWNERS',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/release.yml',
  '.github/ISSUE_TEMPLATE/config.yml',
  '.github/ISSUE_TEMPLATE/app_bug_report.yml',
  '.github/ISSUE_TEMPLATE/app_feature_request.yml',
  '.github/ISSUE_TEMPLATE/recipe_bug_report.yml',
  '.github/ISSUE_TEMPLATE/recipe_request.yml',
  '.github/ISSUE_TEMPLATE/something_else_open_issue.yml',
  '.github/workflows/builds.yml',
  '.github/workflows/stale.yml',
  '.github/workflows/reddit.yml',
  '.github/workflows/homebrew-cask-updates.yml',
  '.github/workflows/winget-bucket-update.yml',
  '.github/workflows/tag-repos.yml',
  'docs/MIGRATION.md',
  'docs/INTERNAL_SERVER.md',
];

let total = 0;
for (const rel of FILES) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) {
    console.log(`skip (missing): ${rel}`);
    continue;
  }
  const before = fs.readFileSync(abs, 'utf8');
  let after = before;
  for (const [re, rep] of RULES) after = after.replace(re, rep);
  if (after !== before) {
    fs.writeFileSync(abs, after);
    const n = (before.match(/ferdium/gi) || []).length;
    total += n;
    console.log(`ok: ${rel} (~${n} menções)`);
  }
}
console.log(`\nTotal aproximado de menções tratadas: ${total}`);
