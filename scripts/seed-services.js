/* Seed the 5 requested services into the local Ateendi+ instance:
   - extracts each recipe archive into the user recipes directory
   - inserts a row per service into server.sqlite
*/
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const tar = require(path.join(__dirname, '..', 'node_modules', 'tar'));
const sqlite3 = require(path.join(__dirname, '..', 'node_modules', 'sqlite3'));
const { randomUUID } = require('node:crypto');

const REPO = path.join(__dirname, '..');
const ARCHIVES = path.join(REPO, 'build', 'recipes');
const USER_DATA = path.join(os.homedir(), 'AppData', 'Roaming', 'Ateendi+');
const RECIPES_DIR = path.join(USER_DATA, 'recipes');
const DB_PATH = path.join(USER_DATA, 'server.sqlite');

// recipeId -> display name (order defines sidebar order)
const WANTED = [
  ['whatsapp', 'WhatsApp'],
  ['telegram', 'Telegram'],
  ['gmail', 'Gmail'],
  ['discord', 'Discord'],
  ['youtube', 'YouTube'],
];

async function installRecipe(recipeId) {
  const archive = path.join(ARCHIVES, `${recipeId}.tar.gz`);
  if (!fs.existsSync(archive)) {
    throw new Error(`archive missing: ${archive}`);
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-'));
  await tar.x({ file: archive, cwd: tmp, preservePaths: true, unlink: true });

  const pkg = JSON.parse(
    fs.readFileSync(path.join(tmp, 'package.json'), 'utf8'),
  );
  const dest = path.join(RECIPES_DIR, pkg.id);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(tmp, dest, { recursive: true });
  fs.rmSync(tmp, { recursive: true, force: true });

  if (pkg.defaultIcon) {
    fs.rmSync(path.join(dest, 'icon.svg'), { force: true });
  }
  return pkg.id;
}

function seedServices(rows) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DB_PATH, sqlite3.OPEN_READWRITE, err => {
      if (err) return reject(err);
    });

    db.serialize(() => {
      db.run('BEGIN');
      const stmt = db.prepare(
        'INSERT OR REPLACE INTO services (serviceId, name, recipeId, settings, created_at, updated_at) VALUES (?, ?, ?, ?, datetime("now"), datetime("now"))',
      );
      for (const r of rows) {
        stmt.run(r.serviceId, r.name, r.recipeId, r.settings);
      }
      stmt.finalize();
      db.run('COMMIT', err => {
        if (err) return reject(err);
        db.close(e => (e ? reject(e) : resolve()));
      });
    });
  });
}

(async () => {
  fs.mkdirSync(RECIPES_DIR, { recursive: true });

  const rows = [];
  for (const [i, [recipeId, name]] of WANTED.entries()) {
    const id = await installRecipe(recipeId);
    console.log(`recipe installed: ${recipeId} -> ${id}`);

    const settings = {
      name,
      recipeId: id,
      order: i + 1,
      isEnabled: true,
      isNotificationEnabled: true,
      isBadgeEnabled: true,
      isMuted: false,
      isHibernationEnabled: false,
      isWakeUpEnabled: true,
      isDarkModeEnabled: false,
      isProgressbarEnabled: false,
      trapLinkClicks: false,
      useFavicon: false,
      customIcon: false,
      spellcheckerLanguage: '',
    };

    rows.push({
      serviceId: randomUUID(),
      name,
      recipeId: id,
      settings: JSON.stringify(settings),
    });
  }

  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`database missing: ${DB_PATH}`);
  }

  await seedServices(rows);
  console.log(`seeded ${rows.length} services into ${DB_PATH}`);
})().catch(error => {
  console.error('FAILED:', error.message);
  process.exit(1);
});
