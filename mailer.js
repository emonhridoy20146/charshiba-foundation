// Outgoing email. Switched on by setting SMTP_HOST (see .env.example); without it nothing is sent
// and the site works exactly as before.
const nodemailer = require('nodemailer');

const enabled = !!process.env.SMTP_HOST;
const port = parseInt(process.env.SMTP_PORT) || 587;
const transport = enabled ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port, secure: port === 465,
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
}) : null;

// Never throws: a mail server being down must not stop a donation or message from being saved.
async function send(to, subject, text, replyTo) {
  if (!enabled || !to) return false;
  try {
    await transport.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, replyTo: replyTo || undefined, subject: String(subject).replace(/[\r\n]+/g, ' ').slice(0, 200), text });
    return true;
  } catch (e) { console.error('Mail not sent:', e.message); return false; }
}
module.exports = { enabled, send };
