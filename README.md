# Charshiba Manob Kollan Foundation — website and admin panel

Public bilingual site (English at `/`, বাংলা at `/bn`) plus an admin panel at `/admin`
for content, photographs, donations and expenses.

## Run

The database is PostgreSQL on [Neon](https://neon.tech). Create a project there, copy its
connection string (Connect button), and put it in a file named `.env` in this folder:

```
DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require
```

```bash
npm install
npm start
```

The tables and sample content are created on the first start.

Open http://localhost:3000. On the first run the admin password is printed in the
terminal and saved to `data/FIRST_LOGIN.txt`. Log in at `/admin` (username `admin`)
and change it under Account.

## On a server

Set these environment variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon connection string (required) |
| `NODE_ENV=production` | secure cookies, HTTPS upgrade |
| `PORT` | port to listen on (default 3000) |
| `SESSION_SECRET` | long random string |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_EMAIL` | optional: the first admin login (default `admin` with a generated password) |
| `DATA_DIR` | optional: where uploads and backups live (default `./data`) |

Run it behind HTTPS. `DEPLOY.md` has the full step-by-step (Docker with automatic HTTPS, or systemd), plus backup and restore.

## Admin logins

The first start creates one. To add another, or if nobody can log in any more:

```bash
npm run seed-admin -- rahim
```

If that username already exists nothing changes; add `--reset` to give it a new password.
The password is `ADMIN_PASSWORD` when that is set, otherwise a generated one is printed.

## Sample (test) data

A fresh install fills itself with sample data on first start: 6 programmes, 3 stories,
8 photo captions, 4 impact numbers, a timeline, 10 donations and 12 expenses. It lives in
`db.js`, so it is part of this repository.

To get it back later (for testing or a demo), run:

```bash
npm run sample-data -- --yes
```

What was in the database is saved to `data/backups/` first.

## Backup

All content and the ledger live in Neon; photographs, receipts and PDFs live on the server in
`data/uploads/`. `npm run backup` writes a dated archive of both into `data/backups/`.
To put one back (this replaces what is in the database):

```bash
npm run import -- data/backups/charshiba-DATE.tar.gz --yes
```

Because uploads are files on disk, host the site where the disk is permanent (a VPS). On Vercel,
or Render without a disk, uploaded photographs would disappear.

## Moving an older SQLite install to Neon

With `DATABASE_URL` set and Node 22.13 or newer, `npm run import -- data/app.db --yes` copies everything
from the old database file. The old file is left as it is.

## Before going live

1. Admin > Overview > "Remove sample entries" (clears the sample ledger).
2. Replace sample programmes, stories, impact numbers and timeline with real ones; upload photographs.
3. Site settings: registration details, contact, bank / bKash details.
4. Site settings > Launch: switch off the preview ribbon.

## Admin extras

- Donations get a receipt number (R-year-0001) when verified; open a donation and choose "Print receipt".
- Expenses get a voucher number (V-year-0001) when the field is left empty.
- Documents: upload audit and annual report PDFs; they are listed on the transparency page.
- Admin users: give each committee member their own login.
- Activity log: who added, edited or deleted what, and when.
- Long text fields accept `## Heading`, `- list`, `> quote`, `**bold**` and `[text](https://link)`.
- Email (optional, set `SMTP_*` in `.env`): notifications, receipts to donors, password reset.

## Where things are

- `server.js` routes, `db.js` schema and first-run sample content
- `resources.js` what the admin panel manages (add a field here and it appears in the forms)
- `i18n.js` interface text in both languages
- `views/` page templates, `public/css/site.css` design, `public/js/site.js` motion
