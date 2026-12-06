module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: { message: 'Method not allowed' } });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(501).json({ error: { message: 'GEMINI_API_KEY belum diatur di Vercel Environment Variables' } });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { systemInstruction, contents, generationConfig } = body;
    const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
    let lastError = 'Unknown error';
    let lastStatus = 500;

    for (const model of models) {
      const upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ systemInstruction, contents, generationConfig }),
        }
      );
      const data = await upstream.json();
      if (upstream.ok) {
        return res.status(200).json(data);
      }
      lastStatus = upstream.status;
      lastError = data?.error?.message || `HTTP ${upstream.status}`;
    }

    return res.status(lastStatus).json({ error: { message: lastError } });
  } catch (err) {
    return res.status(500).json({ error: { message: err.message || 'Server error' } });
  }
};
