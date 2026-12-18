const crypto = require('crypto');
const path = require('path');
const express = require('express');
const { sendToSupport } = require('./support');

const app = express();
const PORT = process.env.PORT || 3000;
const TIMING_SECRET = process.env.CONTACT_FORM_TIMING_SECRET || crypto.randomBytes(32);
const MIN_SUBMISSION_AGE_MS = 3000;

function createTimingToken() {
  const timestamp = String(Date.now());
  const signature = crypto.createHmac('sha256', TIMING_SECRET).update(timestamp).digest('hex');
  return `${timestamp}.${signature}`;
}

function isTimingTokenValid(token) {
  if (typeof token !== 'string') {
    return false;
  }

  const match = /^(\d{13})\.([a-f0-9]{64})$/.exec(token);
  if (!match) {
    return false;
  }

  const timestamp = Number(match[1]);
  const now = Date.now();
  if (!Number.isSafeInteger(timestamp) || timestamp > now) {
    return false;
  }

  const expectedSignature = crypto.createHmac('sha256', TIMING_SECRET).update(match[1]).digest();
  const providedSignature = Buffer.from(match[2], 'hex');
  if (!crypto.timingSafeEqual(expectedSignature, providedSignature)) {
    return false;
  }

  return now - timestamp >= MIN_SUBMISSION_AGE_MS;
}

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.get('/contact/timing', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ token: createTimingToken() });
});

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));

app.post('/contact', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const website = body.website;

  const honeypotFilled = website !== undefined
    && (typeof website !== 'string' || website.length > 0);
  const timingTokenValid = isTimingTokenValid(body.timingToken);
  if (honeypotFilled || !timingTokenValid) {
    return res.json({ ok: true });
  }

  const name = (body.name || '').trim();
  const email = (body.email || '').trim();
  const message = (body.message || '').trim();

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: 'Please fill in your name, email and message.' });
  }

  sendToSupport({ name, email, message });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Calico Media site running at http://localhost:${PORT}`);
});
