const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
  });
}

const SUPER = ['hmalamgir55555@gmail.com'];
const BASE = ['hmalamgir55555@gmail.com', 'sayedbintaj27@gmail.com', 'nomansiddique8688@gmail.com'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST দরকার' });
  try {
    const h = req.headers.authorization || '';
    const idToken = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!idToken) return res.status(401).json({ error: 'লগইন করা নেই' });

    const decoded = await admin.auth().verifyIdToken(idToken);
    const caller = (decoded.email || '').toLowerCase();

    let isAdmin = BASE.includes(caller);
    if (!isAdmin && caller) {
      const d = await admin.firestore().doc('admins/' + caller).get();
      isAdmin = d.exists;
    }
    if (!isAdmin) return res.status(403).json({ error: 'শুধু অ্যাডমিন পারবে' });

    const body = req.body || {};
    const target = String(body.targetEmail || '').trim().toLowerCase();
    const pw = String(body.newPassword || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(target)) return res.status(400).json({ error: 'ইমেইল ঠিক নয়' });
    if (pw.length < 6) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষর' });
    if (SUPER.includes(target) && target !== caller) return res.status(403).json({ error: 'সুপার অ্যাডমিনের পাসওয়ার্ড বদলানো যাবে না' });

    try {
      const user = await admin.auth().getUserByEmail(target);
      await admin.auth().updateUser(user.uid, { password: pw });
      return res.status(200).json({ ok: true });
    } catch (e) {
      if (e.code === 'auth/user-not-found') {
        await admin.auth().createUser({ email: target, password: pw });
        return res.status(200).json({ ok: true, created: true });
      }
      throw e;
    }
  } catch (e) {
    return res.status(500).json({ error: e.code || e.message || 'অজানা সমস্যা' });
  }
};
