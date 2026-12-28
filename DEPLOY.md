# Website live korar niyom

Ei guide-e dui rokom poth ache. Prothom-ta (Docker) shohoj ebong eta-i suparish.

## Ja ja lagbe

1. **Ekta VPS server** (Ubuntu 22.04 ba 24.04, 1 GB RAM jothesto). Sadharon PHP shared hosting-e ei site cholbe na, karon eta Node.js app.
2. **Ekta domain** (jemon `charshiba.org`).
3. Ekta **Neon account** (https://neon.tech, free plan diye shuru kora jay). Project banan, **Connect** button theke connection string copy korun. Region Singapore nile Bangladesh theke kache hoy.
4. Domain-er DNS-e ekta **A record** jeta server-er IP address-e point kore. `www` chaile setar jonno-o ekta.

## Poth 1: Docker diye (suparish)

Server-e SSH diye dhuke:

```bash
curl -fsSL https://get.docker.com | sudo sh
```

```bash
git clone https://github.com/emonhridoy20146/charshiba-foundation.git
```

```bash
cd charshiba-foundation && cp .env.example .env
```

`.env` file khule `DOMAIN=` er pashe nijer domain likhun (https:// chara), ar `DATABASE_URL=` er pashe Neon-er connection string bosan. Tarpor:

```bash
sudo docker compose up -d --build
```

Ek-dui minute por `https://apnar-domain` khulle site dekhabe. HTTPS certificate nije nije bose jay (Caddy kore).

**Prothom admin password** dekhte:

```bash
sudo cat data/FIRST_LOGIN.txt
```

`/admin`-e login kore Account theke password bodle nin. Bodlale file-ta nije muche jay.

### Notun version ana

```bash
git pull && sudo docker compose up -d --build
```

Entry thake Neon-e ar chobi `data/` folder-e, tai duita-i thik thake.

### Purono SQLite version theke Neon-e ana

Age jodi site SQLite (`data/app.db`) diye cholto, notun version chalu korar por ekbar:

```bash
sudo docker compose exec app npm run import -- data/app.db --yes
```

Purono `app.db` file-ta thekei jay, muche na.

## Poth 2: Docker chara

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash - && sudo apt install -y nodejs
```

```bash
sudo git clone https://github.com/emonhridoy20146/charshiba-foundation.git /var/www/charshiba-foundation
```

```bash
cd /var/www/charshiba-foundation && sudo npm ci --omit=dev && sudo chown -R www-data:www-data .
```

Ei folder-e `.env` file banan (`.env.example` dekhe), `DATABASE_URL` soho. Tarpor:

```bash
sudo cp deploy/charshiba.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now charshiba
```

Site ekhon server-er 3000 port-e cholche. Samne HTTPS-er jonno Caddy ba Nginx boshate hobe, ja `localhost:3000`-e reverse proxy korbe.

## Email chalu kora (ichchhadhin)

Email chara site puro cholbe. Chalu korle tinta subidha pawa jay:

- Website theke notun message ba donation-er khobor ele committee-r email-e notification
- Donor-ke email-e receipt pathano (donation khule Print receipt > Email receipt)
- Password bhule gele email-e reset link

Chalu korte `.env` file-e `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` bosan (domain-er nijer mailbox, Zoho, ba Gmail-er app password diye hoy), tarpor:

```bash
sudo docker compose up -d
```

Er por admin panel-e:

1. Site settings > "Send website notifications to" te committee-r email din.
2. Protyek admin Account-e giye nijer email save korun (reset link-er jonno).

## Backup (khub joruri)

Donation/khoroch entry ar lekha thake Neon-e, chobi ar PDF thake server-er `data/uploads/` folder-e. Kono-tai GitHub-e jay na. Backup file-e duita-i thake.

Ekta backup file banate:

```bash
sudo docker compose exec app npm run backup
```

(Docker chara hole: `sudo -u www-data npm run backup`)

File-ta `data/backups/`-e jome, shesh 14 ta thake. **Protidin nije theke** backup nite `sudo crontab -e` diye ei line jog korun:

```
30 2 * * * cd /root/charshiba-foundation && docker compose exec -T app npm run backup
```

Backup file gulo majhe majhe server-er baire (nijer computer ba Google Drive) copy kore rakhun. Server-ei shudhu thakle server gele backup-o jabe.

### Backup theke ferot ana

```bash
sudo docker compose exec app npm run import -- data/backups/charshiba-TARIKH.tar.gz --yes
```

## Live korar age checklist

- [ ] Admin > Overview > "Remove sample entries" (sample hisab muche fela)
- [ ] Sample kormosuchi, golpo, sonkha, timeline bodle real tothyo o chobi
- [ ] Site settings: registration no., phone, email, bank ar bKash/Nagad details
- [ ] Protyek committee sodosyo-r alada admin login (Admin users)
- [ ] Site settings > Launch: preview ribbon bondho
- [ ] Protidin-er backup chalu, ar ekbar ferot ene porikkha kora

## Somossa hole

| Lokkhon | Ki dekhben |
| --- | --- |
| Site khulche na | `sudo docker compose ps` ar `sudo docker compose logs app` |
| Log-e "Could not start" | `.env`-er `DATABASE_URL` thik ache ki na; Neon dashboard-e project chalu ki na |
| HTTPS hocche na | DNS A record server-er IP-te point korche ki na; port 80 ar 443 khola ki na |
| Chobi upload hocche na | File 15 MB-er kom ki na; `data/` folder-e lekhar onumoti ache ki na |
| Password bhule gechen | Email chalu thakle login page-e "Forgot password?"; na thakle `sudo docker compose exec app npm run seed-admin -- admin --reset` |
| Email jacche na | `sudo docker compose logs app` e "Mail not sent" line-e karon lekha thake |
