const admin = require('firebase-admin');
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

    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY বসানো নেই' });

    const img = String((req.body || {}).image || '');
    const m = img.match(/^data:(image\/[a-z+]+);base64,(.+)$/i);
    if (!m) return res.status(400).json({ error: 'ছবি ঠিক নয়' });
    if (img.length > 2000000) return res.status(413).json({ error: 'ছবি বড়' });

    const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const prompt = 'এটি বিকাশ/নগদ/রকেট/ব্যাংকের পেমেন্টের স্ক্রিনশট বা রসিদ। শুধু JSON দাও: {"amount": সংখ্যা বা null, "trxId": "লেনদেন আইডি বা null", "method": "বিকাশ|নগদ|রকেট|ব্যাংক|অন্যান্য", "date": "YYYY-MM-DD বা null"}। অনুমান করবে না, না পেলে null দাও।';
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: m[1], data: m[2] } }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 }
      })
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'Gemini সমস্যা' });
    const txt = (((j.candidates || [])[0] || {}).content || {}).parts;
    let out = {};
    try { out = JSON.parse((txt && txt[0] && txt[0].text) || '{}'); } catch (e) {}
    return res.status(200).json({ amount: Number(out.amount) || null, trxId: out.trxId || null, method: out.method || null, date: out.date || null });
  } catch (e) {
    return res.status(500).json({ error: e.code || e.message || 'অজানা সমস্যা' });
  }
};
