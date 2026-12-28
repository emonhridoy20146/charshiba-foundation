// Brings back the built-in sample data (programmes, stories, numbers, 10 donations, 12 expenses).
// What is in the database now is written to data/backups first, so it can be put back with `npm run import`.
// Run:  npm run sample-data -- --yes
const { db, SCHEMA, seed, wipe } = require('../db');
const backup = require('./backup');

if (!process.argv.includes('--yes')) {
  console.log('This empties the database and starts again from the sample data. A backup is made first.\nUploaded photos are kept. Run again with  -- --yes  to go ahead.');
  process.exit(1);
}
(async () => {
  await db.exec(SCHEMA);
  await backup();
  await db.tx(async tx => { await wipe(tx); await seed(tx); });
  await db.close();
  console.log('Sample data restored. The admin login was created again: ADMIN_PASSWORD if you set it, otherwise see data/FIRST_LOGIN.txt');
})().catch(e => { console.error('Could not restore the sample data:', e.message); process.exit(1); });
