const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');
const cookieSession = require('cookie-session');
const multer = require('multer');
const sharp = require('sharp');
const bcrypt = require('bcryptjs');
const { db, init, DATA_DIR, slugify } = require('./db');
const i18n = require('./i18n');
const resources = require('./resources');
const mailer = require('./mailer');
const { art } = require('./art');

const app = express();
const PROD = process.env.NODE_ENV === 'production';
const UPLOADS = path.join(DATA_DIR, 'uploads');

// Session secret: from the environment, or generated once and kept beside the database.
const secretFile = path.join(DATA_DIR, 'session.secret');
if (!process.env.SESSION_SECRET && !fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const SECRET = process.env.SESSION_SECRET || fs.readFileSync(secretFile, 'utf8').trim();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
if (PROD) app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'], fontSrc: ["'self'"],
      frameSrc: ['https://www.google.com', 'https://maps.google.com', 'https://www.youtube.com'],
      objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
      upgradeInsecureRequests: PROD ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false
}));
// Does not touch the database: this runs every 30 seconds and would keep Neon awake (and billing) all day.
app.get('/healthz', (req, res) => res.type('text/plain').send('ok'));
app.use(compression());
app.use(express.static(path.join(__dirname, 'public'), { maxAge: PROD ? '7d' : 0 }));
app.use('/uploads', express.static(UPLOADS, { maxAge: '30d', immutable: true }));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(cookieSession({ name: 'cmkf', secret: SECRET, httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 1000 * 60 * 60 * 12 }));

// ---------- helpers ----------
const getSettings = async () => Object.fromEntries((await db.prepare('SELECT key,value FROM settings').all()).map(r => [r.key, r.value]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s || '');
const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const toId = v => (/^\d{1,9}$/.test(v || '') ? Number(v) : null); // Postgres rejects ids that are not integers
const toPage = v => Math.min(Math.max(1, parseInt(v) || 1), 1e6);

// Long text from the admin panel: blank line = new paragraph, plus a few plain marks.
//   ## Heading    - list item    > quotation    **bold**    [link text](https://...)
// Everything is escaped first, so no HTML typed into a field ever reaches the page.
const inline = s => esc(s)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2">$1</a>');
function rich(text) {
  return String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const lines = b.split('\n');
    if (lines.every(l => /^- /.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    if (/^## /.test(b) && lines.length === 1) return `<h2>${inline(b.slice(3))}</h2>`;
    if (lines.every(l => /^> ?/.test(l))) return `<blockquote>${lines.map(l => inline(l.replace(/^> ?/, ''))).join('<br>')}</blockquote>`;
    return `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join('');
}
// Address used in emailed links. Taken from configuration, not from the request, so a forged Host header cannot redirect a reset link.
const siteUrl = req => process.env.SITE_URL || (process.env.DOMAIN ? `https://${process.env.DOMAIN}` : `${req.protocol}://${req.get('host')}`);
const notify = (S, subject, text, replyTo) => { if (S.notify_email) mailer.send(S.notify_email, subject, text, replyTo); };

app.use(async (req, res, next) => {
  // /bn/... serves the Bengali version of the same route
  let lang = 'en';
  const m = req.url.match(/^\/bn(\/|\?|$)/);
  if (m) { lang = 'bn'; req.url = req.url.slice(3) || '/'; if (req.url[0] !== '/') req.url = '/' + req.url; }
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(18).toString('base64url');
  const S = await getSettings();
  const loc = lang === 'bn' ? 'bn-BD' : 'en-US';
  const nf = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  Object.assign(res.locals, {
    lang, S, csrf: req.session.csrf, path: req.path, esc,
    t: k => i18n[lang][k] ?? i18n.en[k] ?? k,
    L: (row, f) => (row && (row[`${f}_${lang}`] || row[`${f}_en`])) || '',
    url: p => (lang === 'bn' ? '/bn' + (p === '/' ? '' : p) : p),
    altUrl: lang === 'bn' ? req.url : '/bn' + (req.url === '/' ? '' : req.url),
    num: n => nf.format(n || 0),
    money: n => '৳' + nf.format(Math.round(n || 0)),
    usd: n => '$' + new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format((n || 0) / (parseFloat(S.usd_rate) || 120)),
    date: d => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); },
    cat: c => (lang === 'bn' && i18n.categories[c]) || c,
    paras: rich, art,
    img: (f, size) => (f ? `/uploads/${size === 'sm' ? f.replace(/\.webp$/, '-sm.webp') : f}` : ''),
    origin: siteUrl(req),
    title: '', description: '', ogImage: ''
  });
  next();
});

const checkCsrf = (req, res, next) => {
  const tok = (req.body && req.body._csrf) || req.query._csrf;
  if (!tok || tok !== req.session.csrf) return res.status(403).send('Form expired. Go back, reload the page and try again.');
  next();
};
const formLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

// ---------- finance queries (used by public transparency page and admin reports) ----------
async function finance(from, to) {
  const w = [], a = [];
  if (from) { w.push('date >= ?'); a.push(from); }
  if (to) { w.push('date <= ?'); a.push(to); }
  const dw = ['status = \'verified\'', ...w].join(' AND ');
  const ew = w.length ? w.join(' AND ') : '1=1';
  const all = sql => db.prepare(sql).all(...a);
  const [[received], [spent], byCategory, byProgram, recByProgram, byMethod, origin, inByYear, outByYear] = await Promise.all([
    all(`SELECT COALESCE(SUM(amount_bdt),0) v, COUNT(*) n, COUNT(DISTINCT donor_country) c FROM donations WHERE ${dw}`),
    all(`SELECT COALESCE(SUM(amount_bdt),0) v, COUNT(*) n FROM expenses WHERE ${ew}`),
    all(`SELECT category k, SUM(amount_bdt) v FROM expenses WHERE ${ew} GROUP BY category ORDER BY v DESC`),
    all(`SELECT p.id, p.title_en, p.title_bn, SUM(e.amount_bdt) v FROM expenses e LEFT JOIN programs p ON p.id=e.program_id WHERE ${ew.replace(/date/g, 'e.date')} GROUP BY p.id ORDER BY v DESC`),
    all(`SELECT p.id, p.title_en, p.title_bn, SUM(d.amount_bdt) v FROM donations d LEFT JOIN programs p ON p.id=d.program_id WHERE ${dw.replace(/date/g, 'd.date')} GROUP BY p.id ORDER BY v DESC`),
    all(`SELECT method k, SUM(amount_bdt) v, COUNT(*) n FROM donations WHERE ${dw} GROUP BY method ORDER BY v DESC`),
    all(`SELECT CASE WHEN donor_country='Bangladesh' OR donor_country='' THEN 'domestic' ELSE 'international' END k, SUM(amount_bdt) v FROM donations WHERE ${dw} GROUP BY k`),
    all(`SELECT substr(date,1,4) y, SUM(amount_bdt) v FROM donations WHERE ${dw} GROUP BY y`),
    all(`SELECT substr(date,1,4) y, SUM(amount_bdt) v FROM expenses WHERE ${ew} GROUP BY y`)
  ]);
  const years = {};
  for (const r of inByYear) (years[r.y] ??= { y: r.y, in: 0, out: 0 }).in = r.v;
  for (const r of outByYear) (years[r.y] ??= { y: r.y, in: 0, out: 0 }).out = r.v;
  const admin = byCategory.find(c => c.k === 'Administration')?.v || 0;
  return {
    received: received.v, donationCount: received.n, countries: received.c, spent: spent.v, expenseCount: spent.n,
    balance: received.v - spent.v, byCategory, byProgram, recByProgram, byMethod,
    origin: Object.fromEntries(origin.map(o => [o.k, o.v])), years: Object.values(years).sort((x, y) => y.y.localeCompare(x.y)),
    programShare: spent.v ? Math.round(((spent.v - admin) / spent.v) * 100) : 0
  };
}

// ---------- public site ----------
const pub = express.Router();
const programsAll = () => db.prepare('SELECT * FROM programs WHERE published=1 ORDER BY sort,id').all();

pub.get('/', async (req, res) => {
  res.render('home', {
    programs: await programsAll(),
    stats: await db.prepare('SELECT * FROM stats ORDER BY sort,id').all(),
    stories: await db.prepare('SELECT * FROM stories WHERE published=1 ORDER BY date DESC LIMIT 3').all(),
    fin: await finance()
  });
});
pub.get('/about', async (req, res) => res.render('about', {
  milestones: await db.prepare('SELECT * FROM milestones ORDER BY sort,id').all(),
  team: await db.prepare('SELECT * FROM team WHERE published=1 ORDER BY sort,id').all()
}));
pub.get('/programs', async (req, res) => res.render('programs', { programs: await programsAll() }));
pub.get('/programs/:slug', async (req, res, next) => {
  const p = await db.prepare('SELECT * FROM programs WHERE slug=? AND published=1').get(req.params.slug);
  if (!p) return next();
  res.render('program', {
    p, others: (await programsAll()).filter(o => o.id !== p.id),
    stories: await db.prepare('SELECT * FROM stories WHERE published=1 AND program_id=? ORDER BY date DESC LIMIT 3').all(p.id),
    photos: await db.prepare('SELECT * FROM gallery WHERE published=1 AND program_id=? ORDER BY sort,id LIMIT 6').all(p.id),
    spent: (await db.prepare('SELECT COALESCE(SUM(amount_bdt),0) v FROM expenses WHERE program_id=?').get(p.id)).v
  });
});
pub.get('/stories', async (req, res) => res.render('stories', { stories: await db.prepare('SELECT s.*, p.title_en ptitle_en, p.title_bn ptitle_bn FROM stories s LEFT JOIN programs p ON p.id=s.program_id WHERE s.published=1 ORDER BY date DESC').all() }));
pub.get('/stories/:slug', async (req, res, next) => {
  const s = await db.prepare('SELECT s.*, p.title_en ptitle_en, p.title_bn ptitle_bn, p.slug pslug FROM stories s LEFT JOIN programs p ON p.id=s.program_id WHERE s.slug=? AND s.published=1').get(req.params.slug);
  if (!s) return next();
  res.render('story', { s, more: await db.prepare('SELECT * FROM stories WHERE published=1 AND id<>? ORDER BY date DESC LIMIT 2').all(s.id) });
});
pub.get('/gallery', async (req, res) => res.render('gallery', {
  photos: await db.prepare('SELECT * FROM gallery WHERE published=1 ORDER BY sort,id').all(), programs: await programsAll()
}));
pub.get('/transparency', async (req, res) => res.render('transparency', {
  fin: await finance(),
  docs: await db.prepare("SELECT * FROM documents WHERE published=1 AND file<>'' ORDER BY year DESC, sort, id DESC").all(),
  recent: await db.prepare('SELECT e.*, p.title_en ptitle_en, p.title_bn ptitle_bn FROM expenses e LEFT JOIN programs p ON p.id=e.program_id WHERE e.show_public=1 ORDER BY e.date DESC, e.id DESC LIMIT 25').all()
}));
pub.get('/donate', async (req, res) => res.render('donate', { programs: await programsAll(), sent: req.query.sent === '1', pick: parseInt(req.query.program) || 0 }));
pub.post('/donate', formLimiter, checkCsrf, async (req, res) => {
  const b = req.body;
  if (b.website) return res.redirect(res.locals.url('/donate') + '?sent=1'); // honeypot
  const amount = Math.abs(parseFloat(String(b.amount).replace(',', '.'))) || 0;
  if (!clip(b.name, 120) || !amount) return res.redirect(res.locals.url('/donate') + '#tell');
  const currency = clip(b.currency, 3).toUpperCase() || 'BDT';
  await db.prepare(`INSERT INTO donations(date,donor_name,donor_country,donor_email,donor_phone,amount,currency,amount_bdt,method,program_id,reference,anonymous,status,note)
    VALUES(to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD'),?,?,?,?,?,?,?,?,?,?,?,'pending',?)`).run(
    clip(b.name, 120), clip(b.country, 60) || 'Bangladesh', isEmail(b.email) ? clip(b.email, 160) : '', clip(b.phone, 40), amount, currency,
    currency === 'BDT' ? amount : 0, clip(b.method, 40) || 'Bank transfer',
    (await db.prepare('SELECT id FROM programs WHERE id=?').get(toId(b.program_id)))?.id ?? null,
    clip(b.reference, 120), b.anonymous ? 1 : 0, clip(b.note, 1000));
  notify(res.locals.S, `Donation reported on the website: ${amount} ${currency} from ${clip(b.name, 120)}`,
    `A visitor reported a donation.\n\nName: ${clip(b.name, 120)}\nCountry: ${clip(b.country, 60)}\nAmount: ${amount} ${currency}\nSent by: ${clip(b.method, 40)}\nReference: ${clip(b.reference, 120)}\nEmail: ${clip(b.email, 160)}\n\nCheck it against the bank or mobile banking statement, then mark it verified:\n${siteUrl(req)}/admin/r/donations?status=pending\n`, isEmail(b.email) ? b.email : '');
  res.redirect(res.locals.url('/donate') + '?sent=1#tell');
});
pub.get('/contact', (req, res) => res.render('contact', { sent: req.query.sent === '1', error: req.query.error === '1' }));
pub.post('/contact', formLimiter, checkCsrf, async (req, res) => {
  const b = req.body;
  if (b.website) return res.redirect(res.locals.url('/contact') + '?sent=1');
  if (!clip(b.name, 120) || !isEmail(b.email) || !clip(b.message, 5000)) return res.redirect(res.locals.url('/contact') + '?error=1#form');
  await db.prepare('INSERT INTO messages(name,email,country,subject,body) VALUES(?,?,?,?,?)').run(clip(b.name, 120), clip(b.email, 160), clip(b.country, 60), clip(b.subject, 200), clip(b.message, 5000));
  notify(res.locals.S, `Website message from ${clip(b.name, 120)}: ${clip(b.subject, 120) || '(no subject)'}`,
    `${clip(b.message, 5000)}\n\nFrom: ${clip(b.name, 120)} <${clip(b.email, 160)}>\nCountry: ${clip(b.country, 60)}\n\nReply to this email to answer them. All messages: ${siteUrl(req)}/admin/r/messages\n`, b.email);
  res.redirect(res.locals.url('/contact') + '?sent=1#form');
});
pub.get('/sitemap.xml', async (req, res) => {
  const base = `${req.protocol}://${req.get('host')}`;
  const urls = ['/', '/about', '/programs', '/stories', '/transparency', '/gallery', '/donate', '/contact',
    ...(await programsAll()).map(p => `/programs/${p.slug}`),
    ...(await db.prepare('SELECT slug FROM stories WHERE published=1').all()).map(s => `/stories/${s.slug}`)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.flatMap(u => [u, '/bn' + (u === '/' ? '' : u)]).map(u => `<url><loc>${base}${u}</loc></url>`).join('')}</urlset>`);
});
pub.get('/robots.txt', async (req, res) => res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${req.protocol}://${req.get('host')}/sitemap.xml\n`));

// ---------- admin ----------
const admin = express.Router();
admin.param('id', (req, res, next, id) => next(toId(id) === null ? 'route' : undefined));
const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => cb(null, /^(image\/(jpeg|png|webp|heic|heif|avif)|application\/pdf)$/.test(file.mimetype))
});
async function saveImage(buffer) {
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}`;
  const base = sharp(buffer, { failOn: 'none' }).rotate();
  await base.clone().resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(UPLOADS, `${name}.webp`));
  await base.clone().resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(UPLOADS, `${name}-sm.webp`));
  return `${name}.webp`;
}
function savePdf(buffer) {
  if (buffer.subarray(0, 5).toString() !== '%PDF-') throw Object.assign(new Error('That file is not a PDF.'), { userFacing: true });
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.pdf`;
  fs.writeFileSync(path.join(UPLOADS, name), buffer);
  return name;
}
const isImg = f => f && f.mimetype.startsWith('image/');
// Next number in a yearly series such as R-2026-0007
async function nextNumber(db, table, col, prefix, date) {
  const y = String(date || '').slice(0, 4) || new Date().getFullYear();
  const last = await db.prepare(`SELECT ${col} v FROM ${table} WHERE ${col} LIKE ? ORDER BY ${col} DESC LIMIT 1`).get(`${prefix}-${y}-%`);
  const n = last ? parseInt(last.v.split('-').pop()) || 0 : 0;
  return `${prefix}-${y}-${String(n + 1).padStart(4, '0')}`;
}
const audit = (req, action, detail = '') => db.prepare('INSERT INTO audit_log(username,action,detail) VALUES(?,?,?)').run(req.session?.user?.username || '-', action, String(detail).slice(0, 500));
const flash = (req, msg) => { req.session.flash = msg; };

admin.use(async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.locals.resources = resources;
  res.locals.user = req.session.user || null;
  res.locals.mailOn = mailer.enabled;
  res.locals.flash = req.session.flash || ''; req.session.flash = null;
  res.locals.bdt = n => (n < 0 ? '-' : '') + '৳' + new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Math.abs(n || 0));
  if (req.session.user) {
    res.locals.badges = {
      donations: (await db.prepare("SELECT COUNT(*) n FROM donations WHERE status='pending'").get()).n,
      messages: (await db.prepare('SELECT COUNT(*) n FROM messages WHERE is_read=0').get()).n
    };
  }
  next();
});
admin.get('/login', (req, res) => (req.session.user ? res.redirect('/admin') : res.render('admin/login', { error: '' })));
admin.post('/login', loginLimiter, checkCsrf, async (req, res) => {
  const u = await db.prepare('SELECT * FROM users WHERE username=?').get(clip(req.body.username, 60));
  if (!u || !bcrypt.compareSync(String(req.body.password || ''), u.password_hash)) return res.status(401).render('admin/login', { error: 'Wrong username or password.' });
  req.session.user = { id: u.id, username: u.username };
  await audit(req, 'Logged in');
  req.session.csrf = crypto.randomBytes(18).toString('base64url');
  res.redirect('/admin');
});
// Forgotten password: emails a one-hour link. Only offered when outgoing email is set up.
const hashTok = t => crypto.createHash('sha256').update(t).digest('hex');
admin.get('/forgot', (req, res) => res.render('admin/forgot', { sent: false }));
admin.post('/forgot', loginLimiter, checkCsrf, async (req, res) => {
  const email = clip(req.body.email, 160).toLowerCase();
  const u = mailer.enabled && isEmail(email) ? await db.prepare("SELECT * FROM users WHERE lower(email)=? AND email<>''").get(email) : null;
  if (u) {
    const tok = crypto.randomBytes(32).toString('base64url');
    await db.prepare('DELETE FROM resets WHERE user_id=? OR expires<?').run(u.id, Date.now());
    await db.prepare('INSERT INTO resets(token_hash,user_id,expires) VALUES(?,?,?)').run(hashTok(tok), u.id, Date.now() + 60 * 60 * 1000);
    mailer.send(u.email, 'Reset your admin password', `Someone asked to reset the admin password for "${u.username}".\n\nOpen this link within one hour to choose a new password:\n${siteUrl(req)}/admin/reset/${tok}\n\nIf this was not you, ignore this email; nothing has changed.\n`);
  }
  res.render('admin/forgot', { sent: true }); // same answer whether or not the address is known
});
const findReset = tok => db.prepare('SELECT r.*, u.username FROM resets r JOIN users u ON u.id=r.user_id WHERE r.token_hash=? AND r.expires>?').get(hashTok(String(tok)), Date.now());
admin.get('/reset/:tok', async (req, res) => res.render('admin/reset', { ok: !!await findReset(req.params.tok), error: '' }));
admin.post('/reset/:tok', loginLimiter, checkCsrf, async (req, res) => {
  const r = await findReset(req.params.tok);
  if (!r) return res.status(400).render('admin/reset', { ok: false, error: '' });
  const { next: nw = '', confirm = '' } = req.body;
  const error = String(nw).length < 10 ? 'New password needs at least 10 characters.' : nw !== confirm ? 'The two passwords do not match.' : '';
  if (error) return res.status(400).render('admin/reset', { ok: true, error });
  await db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(String(nw), 11), r.user_id);
  await db.prepare('DELETE FROM resets WHERE user_id=?').run(r.user_id);
  await db.prepare('INSERT INTO audit_log(username,action,detail) VALUES(?,?,?)').run(r.username, 'Password reset by email', '');
  flash(req, 'Password changed. Log in with the new one.');
  res.redirect('/admin/login');
});

admin.use(async (req, res, next) => {
  if (req.session.user && await db.prepare('SELECT 1 FROM users WHERE id=?').get(req.session.user.id)) return next();
  req.session.user = null;
  res.redirect('/admin/login');
});
admin.post('/logout', checkCsrf, (req, res) => { req.session = null; res.redirect('/admin/login'); });

admin.get('/', async (req, res) => {
  const y = new Date().getFullYear();
  res.render('admin/dashboard', {
    all: await finance(), year: await finance(`${y}-01-01`, `${y}-12-31`), y,
    lastDon: await db.prepare('SELECT * FROM donations ORDER BY date DESC, id DESC LIMIT 6').all(),
    lastExp: await db.prepare('SELECT * FROM expenses ORDER BY date DESC, id DESC LIMIT 6').all(),
    demoCount: (await db.prepare('SELECT (SELECT COUNT(*) FROM donations WHERE is_demo=1)+(SELECT COUNT(*) FROM expenses WHERE is_demo=1) n').get()).n
  });
});
admin.post('/demo/clear', checkCsrf, async (req, res) => {
  await db.prepare('DELETE FROM donations WHERE is_demo=1').run();
  await db.prepare('DELETE FROM expenses WHERE is_demo=1').run();
  await audit(req, 'Removed sample ledger entries');
  flash(req, 'Sample ledger entries removed. The ledger now holds only what you enter.');
  res.redirect('/admin');
});

// Finance report + CSV
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
admin.get('/finance', async (req, res) => {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : '';
  const w = [], a = [];
  if (from) { w.push('date >= ?'); a.push(from); }
  if (to) { w.push('date <= ?'); a.push(to); }
  const where = w.length ? w.join(' AND ') : '1=1';
  const months = {};
  for (const r of await db.prepare(`SELECT substr(date,1,7) m, SUM(amount_bdt) v FROM donations WHERE status='verified' AND ${where} GROUP BY m`).all(...a)) (months[r.m] ??= { m: r.m, in: 0, out: 0 }).in = r.v;
  for (const r of await db.prepare(`SELECT substr(date,1,7) m, SUM(amount_bdt) v FROM expenses WHERE ${where} GROUP BY m`).all(...a)) (months[r.m] ??= { m: r.m, in: 0, out: 0 }).out = r.v;
  res.render('admin/finance', { fin: await finance(from, to), from, to, months: Object.values(months).sort((x, y) => y.m.localeCompare(x.m)) });
});
admin.get('/export/:what.csv', async (req, res, next) => {
  const what = req.params.what;
  if (!['donations', 'expenses'].includes(what)) return next();
  const rows = await db.prepare(`SELECT t.*, p.title_en program FROM ${what} t LEFT JOIN programs p ON p.id=t.program_id ORDER BY t.date, t.id`).all();
  const cols = what === 'donations'
    ? ['date', 'receipt_no', 'donor_name', 'donor_country', 'donor_email', 'donor_phone', 'amount', 'currency', 'amount_bdt', 'method', 'program', 'reference', 'status', 'anonymous', 'note']
    : ['date', 'voucher_no', 'category', 'program', 'description', 'payee', 'amount_bdt', 'approved_by', 'show_public', 'note'];
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${what}-${new Date().toISOString().slice(0, 10)}.csv"` });
  res.send('\ufeff' + [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\r\n'));
});

// Settings
const SETTING_GROUPS = require('./resources').settingGroups;
admin.get('/settings', (req, res) => res.render('admin/settings', { groups: SETTING_GROUPS }));
admin.post('/settings', upload.any(), checkCsrf, async (req, res, next) => {
  try {
    const set = db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    for (const g of SETTING_GROUPS) for (const f of g.fields) {
      if (f.t === 'image') {
        const file = (req.files || []).find(x => x.fieldname === f.n);
        if (isImg(file)) await set.run(f.n, await saveImage(file.buffer));
        else if (req.body[`remove_${f.n}`]) await set.run(f.n, '');
      } else if (f.t === 'bool') await set.run(f.n, req.body[f.n] ? '1' : '0');
      else if (f.n in req.body) await set.run(f.n, clip(req.body[f.n], 8000));
    }
    await audit(req, 'Changed site settings');
    flash(req, 'Settings saved.');
    res.redirect('/admin/settings');
  } catch (e) { next(e); }
});

// Account
admin.get('/account', async (req, res) => res.render('admin/account', { error: '', me: await db.prepare('SELECT email FROM users WHERE id=?').get(req.session.user.id) }));
admin.post('/account/email', checkCsrf, async (req, res) => {
  const email = clip(req.body.email, 160);
  if (email && !isEmail(email)) flash(req, 'That does not look like an email address.');
  else { await db.prepare('UPDATE users SET email=? WHERE id=?').run(email, req.session.user.id); flash(req, 'Email saved.'); }
  res.redirect('/admin/account');
});
admin.post('/account', checkCsrf, async (req, res) => {
  const u = await db.prepare('SELECT * FROM users WHERE id=?').get(req.session.user.id);
  const { current = '', next: nw = '', confirm = '' } = req.body;
  let error = '';
  if (!bcrypt.compareSync(String(current), u.password_hash)) error = 'Current password is not correct.';
  else if (String(nw).length < 10) error = 'New password needs at least 10 characters.';
  else if (nw !== confirm) error = 'The two new passwords do not match.';
  if (error) return res.status(400).render('admin/account', { error, me: await db.prepare('SELECT email FROM users WHERE id=?').get(u.id) });
  await db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(String(nw), 11), u.id);
  fs.rmSync(path.join(DATA_DIR, 'FIRST_LOGIN.txt'), { force: true });
  await audit(req, 'Changed own password');
  flash(req, 'Password changed.');
  res.redirect('/admin');
});

// Printable money receipt for one donation
admin.get('/receipt/:id', async (req, res, next) => {
  const d = await db.prepare('SELECT d.*, p.title_en program FROM donations d LEFT JOIN programs p ON p.id=d.program_id WHERE d.id=?').get(req.params.id);
  if (!d) return next();
  res.render('admin/receipt', { d });
});
admin.post('/receipt/:id/email', checkCsrf, async (req, res, next) => {
  const d = await db.prepare('SELECT d.*, p.title_en program FROM donations d LEFT JOIN programs p ON p.id=d.program_id WHERE d.id=?').get(req.params.id);
  if (!d) return next();
  const S = res.locals.S;
  const amount = d.currency === 'BDT' ? `BDT ${d.amount_bdt}` : `${d.currency} ${d.amount} (credited as BDT ${d.amount_bdt})`;
  const ok = isEmail(d.donor_email) && d.status === 'verified' && await mailer.send(d.donor_email, `Receipt ${d.receipt_no} from ${S.org_name_en}`,
    `Dear ${d.donor_name},\n\nThank you. We have received your gift and recorded it in our public account book.\n\nReceipt number: ${d.receipt_no}\nDate: ${d.date}\nAmount: ${amount}\nReceived by: ${d.method}${d.reference ? ', ref. ' + d.reference : ''}\nGiven for: ${d.program || 'General fund'}\n\nYou can see how donations are spent here:\n${siteUrl(req)}/transparency\n\n${S.org_name_en}\n${S.address_en}\n${S.reg_no ? 'Registration: ' + S.reg_no + '\n' : ''}`, S.email);
  if (ok) await audit(req, 'Emailed receipt', `${d.receipt_no} to ${d.donor_email}`);
  flash(req, ok ? `Receipt emailed to ${d.donor_email}.` : 'The receipt could not be emailed. Check the donor email address and the server mail settings.');
  res.redirect(`/admin/r/donations/${d.id}`);
});
admin.get('/log', async (req, res) => {
  const page = toPage(req.query.page), per = 100;
  res.render('admin/log', { rows: await db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT ? OFFSET ?').all(per, (page - 1) * per), page, more: (await db.prepare('SELECT COUNT(*) n FROM audit_log').get()).n > page * per });
});

// Admin users
admin.get('/users', async (req, res) => res.render('admin/users', { users: await db.prepare('SELECT id, username, email, created_at FROM users ORDER BY id').all(), error: '' }));
admin.post('/users', checkCsrf, async (req, res) => {
  const username = clip(req.body.username, 40).toLowerCase(), pw = String(req.body.password || '');
  let error = '';
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) error = 'Username: 3 to 40 letters, digits, dot, dash or underscore.';
  else if (pw.length < 10) error = 'Password needs at least 10 characters.';
  else if (await db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) error = 'That username is already taken.';
  const email = clip(req.body.email, 160);
  if (!error && email && !isEmail(email)) error = 'That does not look like an email address.';
  if (error) return res.status(400).render('admin/users', { users: await db.prepare('SELECT id, username, email, created_at FROM users ORDER BY id').all(), error });
  await db.prepare('INSERT INTO users(username,password_hash,email) VALUES(?,?,?)').run(username, bcrypt.hashSync(pw, 11), email);
  await audit(req, 'Added admin user', username);
  flash(req, `User "${username}" added. Give them the password in person; they can change it under Account.`);
  res.redirect('/admin/users');
});
admin.post('/users/:id/delete', checkCsrf, async (req, res) => {
  const id = parseInt(req.params.id);
  if (id === req.session.user.id) flash(req, 'You cannot remove your own account while logged in with it.');
  else { const gone = await db.prepare('SELECT username FROM users WHERE id=?').get(id); await db.prepare('DELETE FROM users WHERE id=?').run(id); if (gone) await audit(req, 'Removed admin user', gone.username); flash(req, 'User removed.'); }
  res.redirect('/admin/users');
});

// Generic content and ledger management, driven by resources.js
// One line that identifies a row in the activity log
const describe = (r, row) => r.table === 'donations' ? `${row.receipt_no || 'no receipt no.'}: ${row.donor_name}, ৳${row.amount_bdt}, ${row.status}`
  : r.table === 'expenses' ? `${row.voucher_no || ''}: ${row.description}, ৳${row.amount_bdt}`
  : String(row.title_en || row.name_en || row.caption_en || row.label_en || row.subject || `#${row.id || ''}`);
const R = (req, res, next) => { const r = resources[req.params.res]; if (!r) return next('route'); req.R = r; res.locals.R = r; res.locals.resKey = req.params.res; next(); };
const fkOptions = () => db.prepare('SELECT id, title_en FROM programs ORDER BY sort,id').all();

admin.get('/r/:res', R, async (req, res) => {
  const r = req.R, w = [], a = [];
  const q = clip(req.query.q, 80);
  if (q && r.search) { w.push('(' + r.search.map(c => `t.${c} ILIKE ? ESCAPE ''`).join(' OR ') + ')'); r.search.forEach(() => a.push(`%${q}%`)); }
  const filters = {};
  for (const f of r.filters || []) {
    const v = clip(req.query[f], 40); filters[f] = v;
    if (!v) continue;
    if (f === 'year') { w.push("substr(t.date,1,4) = ?"); a.push(v); } else { w.push(`t.${f} = ?`); a.push(v); }
  }
  const where = w.length ? 'WHERE ' + w.join(' AND ') : '';
  const hasProg = r.fields.some(f => f.n === 'program_id');
  const page = toPage(req.query.page), per = 50;
  const total = await db.prepare(`SELECT COUNT(*) n ${r.sum ? `, COALESCE(SUM(t.${r.sum}),0) s` : ''} FROM ${r.table} t ${where}`).get(...a);
  const rows = await db.prepare(`SELECT t.* ${hasProg ? ', p.title_en program' : ''} FROM ${r.table} t ${hasProg ? 'LEFT JOIN programs p ON p.id=t.program_id' : ''} ${where} ORDER BY ${r.order} LIMIT ${per} OFFSET ${(page - 1) * per}`).all(...a);
  const years = r.filters?.includes('year') ? (await db.prepare(`SELECT DISTINCT substr(date,1,4) y FROM ${r.table} ORDER BY y DESC`).all()).map(x => x.y) : [];
  res.render('admin/list', { rows, total, page, per, q, filters, years, query: req.query });
});
admin.get('/r/:res/new', R, async (req, res) => {
  if (req.R.noCreate) return res.redirect(`/admin/r/${req.params.res}`);
  const row = {}; for (const f of req.R.fields) row[f.n] = f.def === 'today' ? new Date().toISOString().slice(0, 10) : (f.def ?? '');
  res.render('admin/form', { row, isNew: true, programs: await fkOptions() });
});
admin.get('/r/:res/:id', R, async (req, res, next) => {
  const row = await db.prepare(`SELECT * FROM ${req.R.table} WHERE id=?`).get(req.params.id);
  if (!row) return next();
  if (req.R.table === 'messages' && !row.is_read) await db.prepare('UPDATE messages SET is_read=1 WHERE id=?').run(row.id);
  res.render('admin/form', { row, isNew: false, programs: await fkOptions() });
});
admin.post('/r/:res/:id/delete', R, checkCsrf, async (req, res) => {
  const old = await db.prepare(`SELECT * FROM ${req.R.table} WHERE id=?`).get(req.params.id);
  if (old) await audit(req, `Deleted ${req.R.one.toLowerCase()}`, describe(req.R, old));
  await db.prepare(`DELETE FROM ${req.R.table} WHERE id=?`).run(req.params.id);
  flash(req, `${req.R.one} deleted.`);
  res.redirect(`/admin/r/${req.params.res}`);
});
admin.post(['/r/:res', '/r/:res/:id'], R, upload.any(), checkCsrf, async (req, res, next) => {
  try {
    const r = req.R, id = req.params.id ? parseInt(req.params.id) : null, b = req.body, vals = {};
    if (!id && r.noCreate) return res.redirect(`/admin/r/${req.params.res}`);
    for (const f of r.fields) {
      const raw = b[f.n];
      switch (f.t) {
        case 'image': {
          const file = (req.files || []).find(x => x.fieldname === f.n);
          if (isImg(file)) vals[f.n] = await saveImage(file.buffer);
          else if (b[`remove_${f.n}`]) vals[f.n] = '';
          break;
        }
        case 'file': {
          const file = (req.files || []).find(x => x.fieldname === f.n);
          if (file) vals[f.n] = savePdf(file.buffer);
          else if (b[`remove_${f.n}`]) vals[f.n] = '';
          break;
        }
        case 'bool': vals[f.n] = raw ? 1 : 0; break;
        case 'money': vals[f.n] = Number(raw) || 0; break;
        case 'number': {
          const n = Number(raw) || 0;
          if (raw === '' || raw == null) vals[f.n] = f.def ?? null;
          else vals[f.n] = f.decimal ? n : Math.max(-1e9, Math.min(1e9, Math.trunc(n)));
          break;
        }
        case 'fk': vals[f.n] = toId(raw); break;
        case 'date': vals[f.n] = /^\d{4}-\d{2}-\d{2}$/.test(raw || '') ? raw : new Date().toISOString().slice(0, 10); break;
        case 'slug': break;
        case 'select': vals[f.n] = f.options.includes(raw) ? raw : f.options[0]; break;
        default: vals[f.n] = clip(raw, f.t === 'longtext' ? 20000 : 2000);
      }
      if (f.req && f.t !== 'image' && f.t !== 'file' && (vals[f.n] === '' || vals[f.n] == null)) { flash(req, `"${f.l}" is required.`); return res.redirect(`/admin/r/${req.params.res}/${id || 'new'}`); }
    }
    // Donations: when the gift is in taka, the taka value is the amount itself.
    if (r.table === 'donations' && vals.currency === 'BDT') vals.amount_bdt = vals.amount;
    if (r.fields.some(f => f.t === 'slug')) {
      const wanted = slugify(clip(b.slug, 80) || vals.title_en);
      const clash = await db.prepare(`SELECT id FROM ${r.table} WHERE slug=? AND id<>?`).get(wanted, id || 0);
      vals.slug = clash ? `${wanted}-${crypto.randomBytes(2).toString('hex')}` : wanted;
    }
    // One transaction, so two people saving at the same moment cannot be given the same receipt or voucher number.
    const before = await db.tx(async tx => {
      // Receipts and vouchers are numbered automatically when the field is left empty.
      const autoReceipt = r.table === 'donations' && !vals.receipt_no && vals.status === 'verified';
      const autoVoucher = r.table === 'expenses' && !vals.voucher_no;
      if (autoReceipt || autoVoucher) await tx.lock('ledger-number');
      if (autoReceipt) vals.receipt_no = await nextNumber(tx, 'donations', 'receipt_no', 'R', vals.date);
      if (autoVoucher) vals.voucher_no = await nextNumber(tx, 'expenses', 'voucher_no', 'V', vals.date);
      const keys = Object.keys(vals);
      const old = id ? await tx.prepare(`SELECT * FROM ${r.table} WHERE id=?`).get(id) : null;
      if (id) await tx.prepare(`UPDATE ${r.table} SET ${keys.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...Object.values(vals), id);
      else await tx.prepare(`INSERT INTO ${r.table}(${keys.join(',')}) VALUES(${keys.map(() => '?').join(',')})`).run(...Object.values(vals));
      return old;
    });
    const moneyCol = r.sum, changed = before && moneyCol && Number(before[moneyCol]) !== Number(vals[moneyCol]) ? ` (was ৳${before[moneyCol]})` : '';
    if (r.table !== 'messages') await audit(req, `${id ? 'Edited' : 'Added'} ${r.one.toLowerCase()}`, describe(r, { ...before, ...vals }) + changed);
    flash(req, `${r.one} saved.`);
    res.redirect(b._again ? `/admin/r/${req.params.res}/new` : `/admin/r/${req.params.res}`);
  } catch (e) {
    if (e.userFacing) { flash(req, e.message); return res.redirect(`/admin/r/${req.params.res}/${req.params.id || 'new'}`); }
    next(e);
  }
});

app.use('/admin', admin);
app.use(pub);
app.use((req, res) => res.status(404).render(req.path.startsWith('/admin') ? 'admin/404' : '404'));
app.use((err, req, res, next) => {
  console.error(err);
  if (err instanceof multer.MulterError) return res.status(400).send('Upload failed: ' + (err.code === 'LIMIT_FILE_SIZE' ? 'the image is larger than 15 MB.' : err.message));
  res.status(500).send('Something went wrong on the server. The error has been logged.');
});

const PORT = process.env.PORT || 3000;
init().then(() => {
  const server = app.listen(PORT, () => console.log(`Charshiba Manob Kollan Foundation site running on http://localhost:${PORT}`));
  // Finish open requests and close the database connections cleanly when the host stops or restarts the app.
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { server.close(async () => { await db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 8000).unref(); });
}).catch(e => { console.error('Could not start:', e.message || e); process.exit(1); });
