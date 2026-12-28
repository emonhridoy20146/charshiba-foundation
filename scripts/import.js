// Replaces everything in the database with the contents of a file. Accepts:
//   data/app.db                      the old SQLite database, from before the move to Neon (needs Node 22.13+)
//   data/backups/charshiba-*.tar.gz  a backup made by `npm run backup`, old or new; its photos are copied back too
// Run:  npm run import -- <file> --yes
// What is in the database now is written to data/backups first.
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { db, SCHEMA, TABLES, wipe, DATA_DIR } = require('../db');
const backup = require('./backup');

function readSqlite(file) {
  const { DatabaseSync } = require('node:sqlite');
  const old = new DatabaseSync(file);
  const has = old.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?");
  const data = {};
  for (const t of TABLES) data[t] = has.get(t) ? old.prepare(`SELECT * FROM ${t}`).all() : [];
  old.close();
  return data;
}

async function main() {
  const file = process.argv.slice(2).find(a => !a.startsWith('--'));
  if (!file || !fs.existsSync(file)) throw new Error('Give the file to import, for example:  npm run import -- data/app.db --yes');
  if (!process.argv.includes('--yes')) throw new Error('This replaces everything now in the database. Add --yes to go ahead.');

  let tmp;
  try {
    let source = file;
    if (/\.tar\.gz$/.test(file)) {
      tmp = fs.mkdtempSync(path.join(DATA_DIR, 'import-'));
      execFileSync('tar', ['-xzf', file, '-C', tmp]);
      source = ['db.json', 'app.db'].map(f => path.join(tmp, f)).find(f => fs.existsSync(f));
      if (!source) throw new Error('No database found inside that backup.');
    }
    const data = source.endsWith('.json') ? JSON.parse(fs.readFileSync(source, 'utf8')) : readSqlite(source);
    if (!data.users?.length) throw new Error('That file holds no admin users, so nobody could log in afterwards. Nothing was changed.');

    await db.exec(SCHEMA);
    await backup();
    await db.tx(async tx => {
      await wipe(tx);
      for (const t of TABLES) {
        const rows = data[t] || [];
        for (const row of rows) {
          const cols = Object.keys(row);
          await tx.prepare(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).run(...Object.values(row));
        }
        // New entries must be numbered after the imported ones.
        if (rows.length && 'id' in rows[0]) await tx.exec(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`);
        console.log(`${t}: ${rows.length}`);
      }
    });
    if (tmp && fs.existsSync(path.join(tmp, 'uploads'))) fs.cpSync(path.join(tmp, 'uploads'), path.join(DATA_DIR, 'uploads'), { recursive: true });
    console.log('Import finished. Log in with the usernames and passwords from the imported data.');
  } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
}
main().then(() => db.close()).catch(e => { console.error('Import failed:', e.message); process.exit(1); });
