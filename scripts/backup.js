// Makes one dated backup file holding every database table (as db.json) and every uploaded photo and PDF.
// Run:  npm run backup            (keeps the newest 14 backups in data/backups)
// Put one back with:  npm run import -- <file> --yes
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { db, TABLES, DATA_DIR } = require('../db');

const OUT = process.env.BACKUP_DIR || path.join(DATA_DIR, 'backups');
const KEEP = parseInt(process.env.BACKUP_KEEP) || 14;

async function backup() {
  fs.mkdirSync(OUT, { recursive: true });
  // One snapshot for all tables, so entries being saved right now are not half in the backup.
  const data = await db.tx(async tx => {
    await tx.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const all = {};
    for (const t of TABLES) all[t] = await tx.prepare(`SELECT * FROM ${t}`).all();
    return all;
  });
  const stamp = new Date().toISOString().replace(/[:T.]/g, '-').slice(0, 23); // to the millisecond, so no backup overwrites another
  const file = path.join(OUT, `charshiba-${stamp}.tar.gz`);
  const tmp = fs.mkdtempSync(path.join(OUT, 'tmp-'));
  try {
    fs.writeFileSync(path.join(tmp, 'db.json'), JSON.stringify(data), { mode: 0o600 });
    execFileSync('tar', ['-czf', file, '-C', tmp, 'db.json', '-C', DATA_DIR, 'uploads']);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const old = fs.readdirSync(OUT).filter(f => /^charshiba-.*\.tar\.gz$/.test(f)).sort().reverse().slice(KEEP);
  old.forEach(f => fs.rmSync(path.join(OUT, f)));
  console.log(`Backup written: ${file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB).`);
}
module.exports = backup;

if (require.main === module) backup().then(() => db.close()).catch(e => { console.error('Backup failed:', e.message); process.exit(1); });
