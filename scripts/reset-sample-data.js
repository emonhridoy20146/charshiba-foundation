// Brings back the built-in sample data (programmes, stories, numbers, 10 donations, 12 expenses).
// The current database is NOT deleted: it is set aside as app.db.before-reset-<time>, so it can be put back.
// Stop the site first, then:  npm run sample-data -- --yes     and start the site again.
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const file = path.join(DATA_DIR, 'app.db');

if (!process.argv.includes('--yes')) {
  console.log('This sets the current database aside and starts again from the sample data.\nUploaded photos are kept. Run again with  -- --yes  to go ahead.');
  process.exit(1);
}
if (fs.existsSync(file)) {
  const kept = `${file}.before-reset-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
  fs.renameSync(file, kept);
  for (const ext of ['-wal', '-shm']) fs.rmSync(file + ext, { force: true });
  console.log(`Current database set aside as ${path.basename(kept)}`);
}
require('../db'); // creating the database again fills it with the sample data
console.log('Sample data restored. The admin login was created again: see data/FIRST_LOGIN.txt');
