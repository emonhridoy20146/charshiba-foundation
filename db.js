// Database: schema, first-run seed and small helpers. SQLite file lives in ./data/app.db
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(path.join(DATA_DIR, 'uploads'), { recursive: true });

const db = new Database(path.join(DATA_DIR, 'app.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS programs (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE, title_en TEXT NOT NULL, title_bn TEXT DEFAULT '',
  summary_en TEXT DEFAULT '', summary_bn TEXT DEFAULT '', body_en TEXT DEFAULT '', body_bn TEXT DEFAULT '',
  reach_en TEXT DEFAULT '', reach_bn TEXT DEFAULT '', image TEXT DEFAULT '', started_year INTEGER,
  sort INTEGER DEFAULT 0, published INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE, title_en TEXT NOT NULL, title_bn TEXT DEFAULT '',
  excerpt_en TEXT DEFAULT '', excerpt_bn TEXT DEFAULT '', body_en TEXT DEFAULT '', body_bn TEXT DEFAULT '',
  image TEXT DEFAULT '', program_id INTEGER REFERENCES programs(id) ON DELETE SET NULL,
  date TEXT NOT NULL, published INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS gallery (
  id INTEGER PRIMARY KEY, image TEXT DEFAULT '', caption_en TEXT DEFAULT '', caption_bn TEXT DEFAULT '',
  program_id INTEGER REFERENCES programs(id) ON DELETE SET NULL, date TEXT, sort INTEGER DEFAULT 0, published INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS stats (
  id INTEGER PRIMARY KEY, value REAL NOT NULL DEFAULT 0, suffix TEXT DEFAULT '',
  label_en TEXT NOT NULL, label_bn TEXT DEFAULT '', sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS milestones (
  id INTEGER PRIMARY KEY, year TEXT NOT NULL, title_en TEXT NOT NULL, title_bn TEXT DEFAULT '',
  text_en TEXT DEFAULT '', text_bn TEXT DEFAULT '', sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS team (
  id INTEGER PRIMARY KEY, name_en TEXT NOT NULL, name_bn TEXT DEFAULT '', role_en TEXT DEFAULT '', role_bn TEXT DEFAULT '',
  photo TEXT DEFAULT '', sort INTEGER DEFAULT 0, published INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS donations (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, donor_name TEXT DEFAULT '', donor_country TEXT DEFAULT 'Bangladesh',
  donor_email TEXT DEFAULT '', donor_phone TEXT DEFAULT '', amount REAL NOT NULL DEFAULT 0, currency TEXT DEFAULT 'BDT',
  amount_bdt REAL NOT NULL DEFAULT 0, method TEXT DEFAULT 'Bank transfer',
  program_id INTEGER REFERENCES programs(id) ON DELETE SET NULL, reference TEXT DEFAULT '', receipt_no TEXT DEFAULT '',
  anonymous INTEGER DEFAULT 0, status TEXT DEFAULT 'verified', note TEXT DEFAULT '', is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Other',
  program_id INTEGER REFERENCES programs(id) ON DELETE SET NULL, description TEXT NOT NULL DEFAULT '',
  payee TEXT DEFAULT '', amount_bdt REAL NOT NULL DEFAULT 0, voucher_no TEXT DEFAULT '', receipt TEXT DEFAULT '',
  approved_by TEXT DEFAULT '', show_public INTEGER DEFAULT 1, note TEXT DEFAULT '', is_demo INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, name TEXT, email TEXT, country TEXT DEFAULT '', subject TEXT DEFAULT '', body TEXT,
  is_read INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY, title_en TEXT NOT NULL, title_bn TEXT DEFAULT '', kind TEXT DEFAULT 'Annual report',
  year TEXT DEFAULT '', file TEXT DEFAULT '', sort INTEGER DEFAULT 0, published INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY, at TEXT DEFAULT CURRENT_TIMESTAMP, username TEXT, action TEXT, detail TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS resets (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_don_date ON donations(date);
CREATE INDEX IF NOT EXISTS idx_exp_date ON expenses(date);
`);

// Columns added after the first release, for databases created before them.
if (!db.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name='email'").get()) db.exec("ALTER TABLE users ADD COLUMN email TEXT DEFAULT ''");

const DEFAULT_SETTINGS = {
  notify_email: '',
  demo_mode: '1',
  org_name_en: 'Charshiba Manob Kollan Foundation',
  org_name_bn: 'চরশিবা মানব কল্যাণ ফাউন্ডেশন',
  hero_title_en: 'A river island at the edge of the Bay of Bengal, and the neighbours who look after it.',
  hero_title_bn: 'বঙ্গোপসাগরের কোলে এক চর, আর তার পাশে দাঁড়ানো প্রতিবেশীরা।',
  hero_sub_en: 'We are a community foundation in Charshiba, Patuakhali. We run schools support, health camps, safe water and relief work for families that the mainland rarely reaches.',
  hero_sub_bn: 'আমরা পটুয়াখালীর চরশিবার একটি স্থানীয় ফাউন্ডেশন। মূল ভূখণ্ডের সেবা যেখানে সহজে পৌঁছায় না, সেখানকার পরিবারগুলোর জন্য আমরা শিক্ষা, স্বাস্থ্য, নিরাপদ পানি ও ত্রাণের কাজ করি।',
  intro_en: 'Charshiba sits in Charkajal Union, where the rivers of southern Bangladesh open into the sea. The nearest hospital is a boat ride away. So is the nearest college. For years our volunteers have filled that distance themselves, free of charge, one family at a time.',
  intro_bn: 'চরশিবা চরকাজল ইউনিয়নে, যেখানে দক্ষিণ বাংলার নদীগুলো সাগরে গিয়ে মেশে। সবচেয়ে কাছের হাসপাতালে যেতে নৌকা লাগে, কলেজে যেতেও তাই। বছরের পর বছর আমাদের স্বেচ্ছাসেবকেরা নিজেরাই এই দূরত্ব ঘুচিয়ে আসছেন, বিনা পয়সায়, একেকটি পরিবারের পাশে দাঁড়িয়ে।',
  about_en: 'Charshiba Manob Kollan Foundation was started by people who grew up on the char and stayed. We are not an outside agency. The volunteers who carry medicine across the river are the neighbours of the people who need it.\n\nOur work follows what the community asks for: help with school costs so children stay in class, visiting doctors and medicine for families who cannot travel, tubewells and latrines, and food, shelter and repair after storms.\n\nWe keep a public account of every taka we receive and spend. You can read it on our transparency page.',
  about_bn: 'চরশিবা মানব কল্যাণ ফাউন্ডেশন গড়ে তুলেছেন এই চরেই বড় হওয়া মানুষেরা। আমরা বাইরের কোনো সংস্থা নই। যে স্বেচ্ছাসেবকেরা নদী পেরিয়ে ওষুধ নিয়ে আসেন, তাঁরা সেই মানুষদেরই প্রতিবেশী।\n\nএলাকার মানুষ যা চান, আমরা সেই কাজই করি: শিশুদের স্কুলে ধরে রাখতে পড়ালেখার খরচে সহায়তা, যাঁরা দূরে যেতে পারেন না তাঁদের জন্য চিকিৎসক ও ওষুধ, নলকূপ ও স্বাস্থ্যসম্মত ল্যাট্রিন, আর ঝড়ের পরে খাবার, আশ্রয় ও ঘর মেরামত।\n\nআমরা প্রতিটি টাকার আয়-ব্যয়ের হিসাব প্রকাশ্যে রাখি। স্বচ্ছতা পাতায় তা দেখতে পাবেন।',
  mission_en: 'To make sure no family in Charshiba goes without schooling, basic medical care, safe water or help after a disaster because of where they live.',
  mission_bn: 'শুধু দুর্গম এলাকায় বাস করার কারণে চরশিবার কোনো পরিবার যেন শিক্ষা, প্রাথমিক চিকিৎসা, নিরাপদ পানি কিংবা দুর্যোগের পরের সহায়তা থেকে বঞ্চিত না হয়।',
  quote_en: 'When the river is rough, the doctor does not come. So we learned to bring the doctor ourselves.',
  quote_bn: 'নদী উত্তাল থাকলে ডাক্তার আসেন না। তাই আমরা নিজেরাই ডাক্তার নিয়ে আসতে শিখেছি।',
  quote_by_en: 'A foundation volunteer',
  quote_by_bn: 'ফাউন্ডেশনের একজন স্বেচ্ছাসেবক',
  reach_en: 'Charkajal is a river island union in Galachipa Upazila, in the far south of Patuakhali District. Visitors travel to Galachipa by road and continue by boat.',
  reach_bn: 'চরকাজল পটুয়াখালী জেলার একেবারে দক্ষিণে গলাচিপা উপজেলার একটি নদীবেষ্টিত ইউনিয়ন। গলাচিপা পর্যন্ত সড়কপথে এসে এরপর নৌপথে আসতে হয়।',
  founded_year: '',
  reg_no: '',
  reg_authority_en: '',
  reg_authority_bn: '',
  address_en: 'Charshiba, Charkajal Union, Galachipa, Patuakhali, Bangladesh',
  address_bn: 'চরশিবা, চরকাজল ইউনিয়ন, গলাচিপা, পটুয়াখালী, বাংলাদেশ',
  phone: '', email: '', whatsapp: '', facebook: '', youtube: '',
  bank_account_name: '', bank_name: '', bank_branch: '', bank_account_no: '', bank_routing: '', bank_swift: '',
  bkash: '', nagad: '',
  donate_note_en: 'After you send a gift, tell us using the form on this page. We will confirm it, issue a receipt and add it to the public ledger.',
  donate_note_bn: 'অনুদান পাঠানোর পর এই পাতার ফর্মে আমাদের জানান। আমরা যাচাই করে রসিদ দেব এবং প্রকাশ্য হিসাবে যুক্ত করব।',
  usd_rate: '120',
  map_embed_url: '',
  banner_image: '', about_image: '', donate_image: ''
};

const slugify = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || crypto.randomBytes(4).toString('hex');

function seed() {
  const insSetting = db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insSetting.run(k, v);

  if (!db.prepare('SELECT 1 FROM users').get()) {
    const pw = process.env.ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
    db.prepare('INSERT INTO users(username,password_hash) VALUES(?,?)').run('admin', bcrypt.hashSync(pw, 11));
    if (!process.env.ADMIN_PASSWORD) {
      fs.writeFileSync(path.join(DATA_DIR, 'FIRST_LOGIN.txt'), `Admin panel: /admin\nUsername: admin\nPassword: ${pw}\n\nChange this password after the first login (Admin > Account), then delete this file.\n`);
      console.log(`\n  First run: admin login created.\n  Username: admin\n  Password: ${pw}\n  (also saved in data/FIRST_LOGIN.txt)\n`);
    }
  }

  if (db.prepare('SELECT 1 FROM programs').get()) return;

  const P = db.prepare(`INSERT INTO programs(slug,title_en,title_bn,summary_en,summary_bn,body_en,body_bn,reach_en,reach_bn,sort) VALUES(?,?,?,?,?,?,?,?,?,?)`);
  const programs = [
    ['Education support', 'শিক্ষা সহায়তা',
      'Books, fees and exam costs for children whose families would otherwise pull them out of school.',
      'যেসব পরিবার খরচের কারণে সন্তানকে স্কুল ছাড়াতে বাধ্য হয়, তাদের শিশুদের বই, বেতন ও পরীক্ষার খরচ।',
      'Most families on the char live from fishing and day labour. When income stops, school is the first cost to go.\n\nWe cover books, uniforms, monthly fees and board exam registration for children identified by teachers and neighbours. Volunteers visit each family through the year so that a child who starts the school year finishes it.',
      'চরের বেশির ভাগ পরিবার মাছ ধরা আর দিনমজুরির ওপর নির্ভরশীল। আয় বন্ধ হলে সবার আগে বাদ পড়ে স্কুলের খরচ।\n\nশিক্ষক ও প্রতিবেশীদের পরামর্শে বাছাই করা শিশুদের বই, পোশাক, মাসিক বেতন ও বোর্ড পরীক্ষার ফি আমরা বহন করি। বছরজুড়ে স্বেচ্ছাসেবকেরা প্রতিটি পরিবারের খোঁজ রাখেন, যাতে যে শিশু বছর শুরু করে সে বছর শেষও করে।',
      'School costs for children through the year', 'সারা বছর শিশুদের পড়ালেখার খরচ'],
    ['Health camps and medicine', 'স্বাস্থ্য ক্যাম্প ও ওষুধ',
      'Visiting doctors, free medicine and help with travel for patients who need a hospital.',
      'ভ্রাম্যমাণ চিকিৎসক, বিনামূল্যে ওষুধ, আর হাসপাতালে নিতে হলে যাতায়াতের সহায়তা।',
      'There is no hospital on the char. A serious illness means a boat, a long road and money most families do not have.\n\nWe bring doctors to the char for free camps, keep a stock of common medicines and pay for transport when a patient has to be moved to Galachipa or Patuakhali.',
      'চরে কোনো হাসপাতাল নেই। বড় অসুখ মানেই নৌকা, দীর্ঘ পথ আর এমন খরচ যা বেশির ভাগ পরিবারের সাধ্যের বাইরে।\n\nআমরা চরে চিকিৎসক এনে বিনামূল্যে ক্যাম্প করি, প্রয়োজনীয় ওষুধ মজুত রাখি এবং রোগীকে গলাচিপা বা পটুয়াখালী নিতে হলে যাতায়াতের খরচ দিই।',
      'Free camps with visiting doctors', 'চিকিৎসক নিয়ে বিনামূল্যে ক্যাম্প'],
    ['Safe water and sanitation', 'নিরাপদ পানি ও স্যানিটেশন',
      'Deep tubewells and sanitary latrines, placed where neighbours agree to share and maintain them.',
      'গভীর নলকূপ ও স্বাস্থ্যসম্মত ল্যাট্রিন, যেখানে প্রতিবেশীরা মিলে ব্যবহার ও দেখভালের দায়িত্ব নেন।',
      'Near the coast, shallow water turns salty and ponds flood with every high tide. Clean water has to come from deep tubewells.\n\nWe install tubewells and latrines in clusters of households. Each one has a named caretaker family, and we return to repair them.',
      'উপকূলের কাছে অগভীর পানি লবণাক্ত হয়ে যায়, জোয়ারে পুকুর ডুবে যায়। নিরাপদ পানির জন্য গভীর নলকূপই ভরসা।\n\nআমরা কয়েকটি পরিবার মিলিয়ে নলকূপ ও ল্যাট্রিন বসাই। প্রতিটির দেখভালের দায়িত্বে একটি নির্দিষ্ট পরিবার থাকে, আর মেরামতের জন্য আমরা ফিরে আসি।',
      'Tubewells and latrines shared by household clusters', 'পরিবারগুচ্ছের জন্য নলকূপ ও ল্যাট্রিন'],
    ['Cyclone and flood relief', 'ঘূর্ণিঝড় ও বন্যায় ত্রাণ',
      'Dry food, drinking water, tarpaulin and house repair in the days after a storm.',
      'ঝড়ের পরের দিনগুলোতে শুকনো খাবার, খাবার পানি, ত্রিপল ও ঘর মেরামত।',
      'Charshiba faces the Bay of Bengal. Cyclones and tidal surges are part of every year.\n\nBecause we live here, we are on the ground before outside help can cross the river. We keep emergency stock, help families move to shelters and stay for the rebuilding afterwards.',
      'চরশিবা বঙ্গোপসাগরের মুখোমুখি। ঘূর্ণিঝড় আর জলোচ্ছ্বাস এখানে প্রতি বছরের বাস্তবতা।\n\nআমরা এখানেই থাকি, তাই বাইরের সাহায্য নদী পার হওয়ার আগেই আমরা মাঠে থাকি। জরুরি মজুত রাখি, পরিবারগুলোকে আশ্রয়কেন্দ্রে নিতে সাহায্য করি এবং পুনর্গঠনের সময়ও পাশে থাকি।',
      'First response when storms cut the char off', 'ঝড়ে চর বিচ্ছিন্ন হলে প্রথম সাড়া'],
    ['Livelihood support', 'জীবিকা সহায়তা',
      'Nets, seeds, livestock and small tools that let a family earn again.',
      'জাল, বীজ, গবাদিপশু ও ছোট সরঞ্জাম, যাতে একটি পরিবার আবার আয় করতে পারে।',
      'A lost boat or a dead cow can push a family into debt for years.\n\nWe replace the one thing a family needs to work: a net, a sewing machine, seed for a season, a goat. There is no loan and no interest.',
      'একটি নৌকা হারানো বা একটি গরু মারা যাওয়া একটি পরিবারকে বছরের পর বছর ঋণে ডুবিয়ে দিতে পারে।\n\nকাজে ফেরার জন্য একটি পরিবারের যা দরকার, আমরা সেটিই দিই: জাল, সেলাই মেশিন, এক মৌসুমের বীজ, একটি ছাগল। কোনো ঋণ নয়, কোনো সুদ নয়।',
      'Tools and livestock, given not lent', 'সরঞ্জাম ও পশু, ঋণ নয় অনুদান'],
    ['Winter and food aid', 'শীতবস্ত্র ও খাদ্য সহায়তা',
      'Blankets in winter and food parcels in Ramadan and lean months for the elderly and widowed.',
      'শীতে কম্বল, আর রমজান ও অভাবের মাসে প্রবীণ ও বিধবাদের জন্য খাদ্যসামগ্রী।',
      'Some of our neighbours cannot work at all: the very old, widows raising children alone, people with disabilities.\n\nWe keep a list, kept up to date by volunteers in each ward, and deliver blankets, rice, lentils and oil to their doors.',
      'আমাদের কিছু প্রতিবেশী একেবারেই কাজ করতে পারেন না: অতি বৃদ্ধ, একা সন্তান মানুষ করা বিধবা, প্রতিবন্ধী মানুষ।\n\nপ্রতিটি ওয়ার্ডের স্বেচ্ছাসেবকেরা তালিকা হালনাগাদ রাখেন, আর আমরা তাঁদের দরজায় কম্বল, চাল, ডাল ও তেল পৌঁছে দিই।',
      'Delivered to the door of those who cannot work', 'কর্মক্ষমতাহীনদের দরজায় পৌঁছে দেওয়া']
  ];
  programs.forEach((p, i) => P.run(slugify(p[0]), ...p, i + 1));

  const S = db.prepare('INSERT INTO stats(value,suffix,label_en,label_bn,sort) VALUES(?,?,?,?,?)');
  [[1200, '+', 'families reached', 'পরিবারের কাছে পৌঁছেছি'], [350, '', 'students kept in school', 'শিক্ষার্থী স্কুলে টিকে আছে'],
   [2400, '+', 'patients seen at free camps', 'রোগী বিনামূল্যে চিকিৎসা পেয়েছেন'], [40, '', 'tubewells and latrines installed', 'নলকূপ ও ল্যাট্রিন স্থাপন']]
    .forEach((s, i) => S.run(...s, i + 1));

  const M = db.prepare('INSERT INTO milestones(year,title_en,title_bn,text_en,text_bn,sort) VALUES(?,?,?,?,?,?)');
  [['Year 1', 'A few neighbours and a notebook', 'কয়েকজন প্রতিবেশী আর একটি খাতা', 'Volunteers begin collecting small monthly contributions to pay school fees for children on the char.', 'চরের শিশুদের স্কুলের বেতন দিতে স্বেচ্ছাসেবকেরা মাসিক অল্প অল্প চাঁদা তোলা শুরু করেন।'],
   ['Year 2', 'The first free health camp', 'প্রথম বিনামূল্যের স্বাস্থ্য ক্যাম্প', 'Doctors cross the river for a one-day camp. It becomes a regular event.', 'চিকিৎসকেরা নদী পেরিয়ে এক দিনের ক্যাম্পে আসেন। এরপর তা নিয়মিত আয়োজন হয়ে ওঠে।'],
   ['Year 4', 'Formal registration', 'আনুষ্ঠানিক নিবন্ধন', 'The group registers as a foundation and opens its accounts to the public.', 'দলটি ফাউন্ডেশন হিসেবে নিবন্ধিত হয় এবং হিসাব সবার জন্য উন্মুক্ত করে।'],
   ['Today', 'Six programmes, run by volunteers', 'ছয়টি কর্মসূচি, স্বেচ্ছাসেবকদের হাতে', 'Education, health, water, relief, livelihoods and food aid across Charshiba.', 'চরশিবাজুড়ে শিক্ষা, স্বাস্থ্য, পানি, ত্রাণ, জীবিকা ও খাদ্য সহায়তা।']]
    .forEach((m, i) => M.run(...m, i + 1));

  const T = db.prepare('INSERT INTO stories(slug,title_en,title_bn,excerpt_en,excerpt_bn,body_en,body_bn,program_id,date) VALUES(?,?,?,?,?,?,?,?,?)');
  const today = new Date();
  const dAgo = n => new Date(today - n * 864e5).toISOString().slice(0, 10);
  [['A health camp day on the char', 'চরে একটি স্বাস্থ্য ক্যাম্পের দিন',
    'The boat leaves before sunrise. By the time the doctors arrive, the queue already reaches the pond.',
    'নৌকা ছাড়ে সূর্য ওঠার আগে। চিকিৎসকেরা পৌঁছানোর আগেই লাইন গিয়ে ঠেকে পুকুরপাড়ে।',
    'The boat leaves before sunrise so the doctors can cross while the water is calm. Volunteers have been at the school building since the night before, arranging benches, registers and boxes of medicine.\n\nBy the time the team arrives the queue already reaches the pond. Mothers with infants are seen first, then the elderly. Each patient leaves with a prescription and the medicine itself, because the nearest pharmacy is across the river.\n\nThis is a sample story. Replace it with a real one from your own camps, with your own photographs.',
    'পানি শান্ত থাকতে থাকতে চিকিৎসকেরা যাতে পার হতে পারেন, তাই নৌকা ছাড়ে সূর্য ওঠার আগে। স্বেচ্ছাসেবকেরা আগের রাত থেকেই স্কুলঘরে বেঞ্চ, খাতা আর ওষুধের বাক্স গুছিয়ে রাখেন।\n\nদল পৌঁছানোর আগেই লাইন গিয়ে ঠেকে পুকুরপাড়ে। আগে দেখা হয় শিশু কোলে মায়েদের, এরপর প্রবীণদের। প্রত্যেক রোগী ব্যবস্থাপত্রের সঙ্গে ওষুধও হাতে নিয়ে ফেরেন, কারণ সবচেয়ে কাছের ফার্মেসি নদীর ওপারে।\n\nএটি একটি নমুনা লেখা। নিজেদের ক্যাম্পের সত্যিকারের গল্প ও ছবি দিয়ে এটি বদলে নিন।', 2, dAgo(12)],
   ['What a tubewell changes', 'একটি নলকূপ কী বদলে দেয়',
    'Before the well, fetching water took the first two hours of the day. Now it takes ten minutes.',
    'নলকূপের আগে দিনের প্রথম দুই ঘণ্টা যেত পানি আনতে। এখন লাগে দশ মিনিট।',
    'In the dry months the ponds turn salty. Families used to walk to the far side of the char for drinking water, and it was usually the girls who went.\n\nA deep tubewell shared by a cluster of households gives that time back. It also means fewer stomach illnesses in the monsoon, when the ponds flood.\n\nThis is a sample story. Replace it with a real one.',
    'শুকনো মৌসুমে পুকুরের পানি লবণাক্ত হয়ে যায়। খাবার পানির জন্য পরিবারগুলোকে চরের অন্য প্রান্তে হেঁটে যেতে হতো, আর সাধারণত যেত মেয়েরাই।\n\nকয়েকটি পরিবারের জন্য একটি গভীর নলকূপ সেই সময়টা ফিরিয়ে দেয়। বর্ষায় পুকুর ডুবে গেলে পেটের অসুখও কমে।\n\nএটি একটি নমুনা লেখা। সত্যিকারের গল্প দিয়ে বদলে নিন।', 3, dAgo(40)],
   ['Getting ready for cyclone season', 'ঘূর্ণিঝড় মৌসুমের প্রস্তুতি',
    'Dry food, tarpaulin, torches and a list of who needs help reaching the shelter.',
    'শুকনো খাবার, ত্রিপল, টর্চ আর কাকে আশ্রয়কেন্দ্রে নিতে সাহায্য লাগবে তার তালিকা।',
    'Every year before the storm months our volunteers check the emergency stock: flattened rice, molasses, water purification tablets, tarpaulin, rope and torches.\n\nThey also update a list of households with elderly people, pregnant women and people with disabilities, so that no one is left behind when the warning signal goes up.\n\nThis is a sample story. Replace it with a real one.',
    'প্রতি বছর ঝড়ের মাসগুলোর আগে আমাদের স্বেচ্ছাসেবকেরা জরুরি মজুত মিলিয়ে নেন: চিড়া, গুড়, পানি বিশুদ্ধকরণ ট্যাবলেট, ত্রিপল, দড়ি ও টর্চ।\n\nযেসব ঘরে প্রবীণ, অন্তঃসত্ত্বা নারী ও প্রতিবন্ধী মানুষ আছেন, তার তালিকাও হালনাগাদ করা হয়, যাতে সংকেত উঠলে কেউ পেছনে পড়ে না থাকেন।\n\nএটি একটি নমুনা লেখা। সত্যিকারের গল্প দিয়ে বদলে নিন।', 4, dAgo(75)]]
    .forEach(s => T.run(slugify(s[0]), ...s));

  const G = db.prepare('INSERT INTO gallery(caption_en,caption_bn,program_id,sort) VALUES(?,?,?,?)');
  [['Health camp at the primary school', 'প্রাথমিক বিদ্যালয়ে স্বাস্থ্য ক্যাম্প', 2], ['New books at the start of the school year', 'বছরের শুরুতে নতুন বই', 1],
   ['A shared tubewell', 'কয়েক পরিবারের যৌথ নলকূপ', 3], ['Relief packing before a storm', 'ঝড়ের আগে ত্রাণ প্যাকিং', 4],
   ['Blanket distribution', 'কম্বল বিতরণ', 6], ['A new net for a fishing family', 'জেলে পরিবারের নতুন জাল', 5],
   ['Volunteers crossing the river', 'নদী পার হচ্ছেন স্বেচ্ছাসেবকেরা', null], ['Evening class', 'সন্ধ্যার পাঠ', 1]]
    .forEach((g, i) => G.run(...g, i + 1));

  // Sample ledger entries, flagged is_demo so they can be cleared in one click from the admin panel.
  const y = today.getFullYear();
  const D = db.prepare(`INSERT INTO donations(date,donor_name,donor_country,amount,currency,amount_bdt,method,program_id,receipt_no,anonymous,status,is_demo) VALUES(?,?,?,?,?,?,?,?,?,?,?,1)`);
  [[`${y - 1}-02-10`, 'Sample donor A', 'Bangladesh', 50000, 'BDT', 50000, 'Bank transfer', 1],
   [`${y - 1}-04-22`, 'Sample donor B', 'United Kingdom', 500, 'GBP', 76000, 'Bank transfer', 2],
   [`${y - 1}-06-03`, 'Sample donor C', 'Bangladesh', 15000, 'BDT', 15000, 'bKash', null],
   [`${y - 1}-09-15`, 'Sample donor D', 'United States', 1000, 'USD', 120000, 'Bank transfer', 4],
   [`${y - 1}-11-28`, 'Sample donor E', 'Bangladesh', 30000, 'BDT', 30000, 'Cash', 6],
   [`${y}-01-12`, 'Sample donor F', 'Saudi Arabia', 2000, 'SAR', 64000, 'Bank transfer', 3],
   [`${y}-03-05`, 'Sample donor G', 'Bangladesh', 25000, 'BDT', 25000, 'bKash', 1],
   [`${y}-05-19`, 'Sample donor H', 'Canada', 800, 'CAD', 70000, 'Bank transfer', null],
   [`${y}-07-08`, 'Sample donor I', 'Bangladesh', 40000, 'BDT', 40000, 'Cash', 5],
   [`${y}-09-21`, 'Sample donor J', 'Italy', 600, 'EUR', 78000, 'Bank transfer', 2]]
    .forEach((d, i) => D.run(...d, `R-${String(i + 1).padStart(4, '0')}`, i % 4 === 2 ? 1 : 0, 'verified'));
  const E = db.prepare(`INSERT INTO expenses(date,category,program_id,description,payee,amount_bdt,voucher_no,approved_by,is_demo) VALUES(?,?,?,?,?,?,?,?,1)`);
  [[`${y - 1}-02-25`, 'Education', 1, 'Books and exam fees (sample entry)', 'Local bookshop', 42000],
   [`${y - 1}-05-06`, 'Health', 2, 'Medicine for free health camp (sample entry)', 'Pharmacy, Galachipa', 58000],
   [`${y - 1}-05-06`, 'Transport', 2, 'Boat hire for medical team (sample entry)', 'Boat owner', 6500],
   [`${y - 1}-07-14`, 'Water and sanitation', 3, 'Deep tubewell installation (sample entry)', 'Tubewell mechanic', 68000],
   [`${y - 1}-10-02`, 'Relief', 4, 'Dry food and tarpaulin (sample entry)', 'Wholesale market', 95000],
   [`${y - 1}-12-18`, 'Food and winter aid', 6, 'Blankets (sample entry)', 'Cloth wholesaler', 28000],
   [`${y}-01-30`, 'Education', 1, 'Monthly fees, first quarter (sample entry)', 'Schools', 24000],
   [`${y}-03-22`, 'Health', 2, 'Patient transfer to Patuakhali (sample entry)', 'Transport', 9000],
   [`${y}-04-11`, 'Water and sanitation', 3, 'Sanitary latrines, 4 units (sample entry)', 'Mason', 36000],
   [`${y}-06-27`, 'Livelihood', 5, 'Fishing nets and goats (sample entry)', 'Local market', 38000],
   [`${y}-08-09`, 'Administration', null, 'Printing, registers, bank charges (sample entry)', 'Various', 7500],
   [`${y}-10-04`, 'Health', 2, 'Medicine for free health camp (sample entry)', 'Pharmacy, Galachipa', 61000]]
    .forEach((e, i) => E.run(...e, `V-${String(i + 1).padStart(4, '0')}`, 'Committee'));
}
seed();

module.exports = { db, DATA_DIR, slugify };
