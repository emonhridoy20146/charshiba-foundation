# Charshiba Manob Kollan Foundation — website and admin panel

Public bilingual site (English at `/`, বাংলা at `/bn`) plus an admin panel at `/admin`
for content, photographs, donations and expenses.

## Run

```bash
npm install
npm start
```

Open http://localhost:3000. On the first run the admin password is printed in the
terminal and saved to `data/FIRST_LOGIN.txt`. Log in at `/admin` (username `admin`)
and change it under Account.

## On a server

Set these environment variables:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV=production` | secure cookies, HTTPS upgrade |
| `PORT` | port to listen on (default 3000) |
| `SESSION_SECRET` | long random string |
| `ADMIN_PASSWORD` | optional: first admin password instead of a generated one |
| `DATA_DIR` | optional: where the database and uploads live (default `./data`) |

Run it behind HTTPS. `DEPLOY.md` has the full step-by-step (Docker with automatic HTTPS, or systemd), plus backup and restore.

## Sample (test) data

A fresh install fills itself with sample data on first start: 6 programmes, 3 stories,
8 photo captions, 4 impact numbers, a timeline, 10 donations and 12 expenses. It lives in
`db.js`, so it is part of this repository.

To get it back later (for testing or a demo), stop the site and run:

```bash
npm run sample-data -- --yes
```

The database in use is set aside as `data/app.db.before-reset-...`, not deleted.

## Backup

Everything the foundation enters lives in the `data/` folder: `app.db` (all content
and the ledger) and `uploads/` (photographs and receipts). `npm run backup` writes a dated
archive of both into `data/backups/`.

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
