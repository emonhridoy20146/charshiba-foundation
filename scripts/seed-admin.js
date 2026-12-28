// Creates an admin login, or resets the password of one that exists.
// Run:  npm run seed-admin -- [username] [--reset]
// The password is ADMIN_PASSWORD when set, otherwise a generated one is printed. It is not taken from the
// command line, where it would stay in the shell history.
const { db, init, createAdmin } = require('../db');

const args = process.argv.slice(2);
const username = (args.find(a => !a.startsWith('--')) || process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();

(async () => {
  const find = () => db.prepare('SELECT id FROM users WHERE username=?').get(username).catch(() => null); // no tables yet on a new database
  const before = await find();
  await init();
  if (!before && await find()) return console.log(`New database set up with the admin login "${username}".`);
  if (before && !args.includes('--reset')) return console.log(`"${username}" already exists; nothing was changed. Add --reset to give it a new password.`);
  const admin = await db.tx(async tx => {
    const a = await createAdmin(tx, username);
    if (before) await tx.prepare('DELETE FROM resets WHERE user_id=?').run(before.id);
    await tx.prepare('INSERT INTO audit_log(username,action,detail) VALUES(?,?,?)').run('-', `${before ? 'Reset admin password' : 'Added admin user'} from the server`, username);
    return a;
  });
  console.log(`Admin login ${before ? 'reset' : 'created'}.\n  Username: ${admin.username}\n  Password: ${admin.generated ? admin.password : '(the ADMIN_PASSWORD you set)'}\nLog in at /admin and change it under Account.`);
})().then(() => db.close()).catch(e => { console.error('Could not create the admin login:', e.message || e); process.exit(1); });
