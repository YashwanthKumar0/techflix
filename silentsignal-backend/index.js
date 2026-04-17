require('dotenv').config();
const express = require('express');
const cors = require('cors');
const twilio = require('twilio');

const app = express();
app.use(cors());
app.use(express.json());

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// ── SEND EMERGENCY SMS ──────────────────────────────────────
app.post('/send-alert', async (req, res) => {
  const { contacts, message, emergencyType, location } = req.body;

  if (!contacts || contacts.length === 0) {
    return res.status(400).json({ error: 'No contacts provided' });
  }

  const fullMessage =
    `🚨 SILENTSIGNAL EMERGENCY ALERT\n\n` +
    `Type: ${emergencyType?.toUpperCase() || 'UNKNOWN'}\n` +
    `${message || ''}\n` +
    `${location ? `📍 Location: https://maps.google.com/?q=${location.lat},${location.lng}` : '📍 Location unavailable'}\n\n` +
    `⚠️ This is AI-detected. Call them immediately or dial 112.`;

  const results = [];

  for (const phone of contacts) {
    try {
      const msg = await client.messages.create({
        body: fullMessage,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: phone,
      });
      results.push({ phone, status: 'sent', sid: msg.sid });
    } catch (err) {
      results.push({ phone, status: 'failed', error: err.message });
    }
  }

  res.json({ success: true, results });
});

// ── HEALTH CHECK ─────────────────────────────────────────────
app.get('/', (req, res) => res.json({ status: 'SilentSignal backend running ✅' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));