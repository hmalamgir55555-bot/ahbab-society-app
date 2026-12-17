const admin = require('firebase-admin');
const { RtcTokenBuilder, RtcRole } = require('agora-token');
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST দরকার' });
  try {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!tok) return res.status(401).json({ error: 'লগইন করা নেই' });
    await admin.auth().verifyIdToken(tok);

    const appId = process.env.AGORA_APP_ID;
    if (!appId) return res.status(500).json({ error: 'AGORA_APP_ID বসানো নেই' });
    const cert = process.env.AGORA_APP_CERTIFICATE || '';
    const channel = String((req.body || {}).channel || 'ahbab-main').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'ahbab-main';
    const uid = Math.floor(Math.random() * 2000000000) + 1;
    let token = null;
    if (cert) {
      const exp = Math.floor(Date.now() / 1000) + 3 * 3600;
      token = RtcTokenBuilder.buildTokenWithUid(appId, cert, channel, uid, RtcRole.PUBLISHER, exp, exp);
    }
    return res.status(200).json({ appId, token, uid, channel });
  } catch (e) {
    return res.status(500).json({ error: e.code || e.message || 'অজানা সমস্যা' });
  }
};
