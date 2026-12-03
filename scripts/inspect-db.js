/* Inspect the internal-server template.sqlite schema (and any rows). */
const path = require('node:path');

const sqlite3 = require(path.join(__dirname, '..', 'node_modules', 'sqlite3'));

const dbPath =
  process.argv[2] ||
  path.join(
    __dirname,
    '..',
    'build',
    'internal-server',
    'database',
    'template.sqlite',
  );

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY);

db.all(
  "SELECT name, sql FROM sqlite_master WHERE type IN ('table','index') ORDER BY name",
  (err, rows) => {
    if (err) {
      console.error('ERR', err.message);
      process.exit(1);
    }
    for (const r of rows) {
      console.log(`--- ${r.name} ---`);
      console.log(r.sql);
    }
    db.close();
  },
);
