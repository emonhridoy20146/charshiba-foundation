// Makes one dated backup file holding the database and every uploaded photo and PDF.
// Run:  npm run backup            (keeps the newest 14 backups in data/backups)
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const OUT = process.env.BACKUP_DIR || path.join(DATA_DIR, 'backups');
const KEEP = parseInt(process.env.BACKUP_KEEP) || 14;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const snap = path.join(OUT, 'app.db');
  // A live-safe copy: SQLite's own backup, so entries being saved right now are not half-written.
  const db = new Database(path.join(DATA_DIR, 'app.db'), { readonly: true });
  await db.backup(snap);
  db.close();
  const file = path.join(OUT, `charshiba-${stamp}.tar.gz`);
  execFileSync('tar', ['-czf', file, '-C', OUT, 'app.db', '-C', DATA_DIR, 'uploads']);
  fs.rmSync(snap);
  const old = fs.readdirSync(OUT).filter(f => /^charshiba-.*\.tar\.gz$/.test(f)).sort().reverse().slice(KEEP);
  old.forEach(f => fs.rmSync(path.join(OUT, f)));
  console.log(`Backup written: ${file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB).`);
})().catch(e => { console.error('Backup failed:', e.message); process.exit(1); });
