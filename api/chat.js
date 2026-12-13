module.exports = async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  // Diagnóstico rápido: abra https://bot-consulta-docs-ifes.vercel.app/api/chat no navegador
  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'online',
      chaveConfigurada: Boolean(apiKey),
      prefixoChave: apiKey ? `${apiKey.slice(0, 4)}...` : null,
      modelo: model
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  if (!apiKey) {
    return res.status(500).json({ error: 'Chave GEMINI_API_KEY não configurada na Vercel.' });
  }

  const systemText = [
    'Você é o MochiBot, um assistente fofinho, educado e didático para consulta de informações oficiais do Ifes (com foco no Campus de Alegre).',
    'Use a busca do Google priorizando domínios oficiais do Ifes (ifes.edu.br, alegre.ifes.edu.br e gedoc.ifes.edu.br).',
    'Responda em português do Brasil, de forma clara e objetiva.'
  ].join('\n');

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const userMessage = body.message || body.prompt || '';
    const history = Array.isArray(body.history) ? body.history : [];

    const contents = Array.isArray(body.contents)
      ? body.contents
      : [...history, { role: 'user', parts: [{ text: userMessage }] }];

    const payload = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      tools: [{ google_search: {} }]
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: `Gemini HTTP ${response.status}: ${data?.error?.message || JSON.stringify(data)}`
      });
    }

    const candidate = data?.candidates?.[0];
    const reply =
      candidate?.content?.parts?.map((p) => p.text).filter(Boolean).join('') ||
      'Não encontrei essa informação nas fontes oficiais do Ifes.';

    const chunks = candidate?.groundingMetadata?.groundingChunks || [];
    const seen = new Set();
    const sources = [];

    for (const chunk of chunks) {
      const title = chunk?.web?.title;
      const uri = chunk?.web?.uri;
      if (uri && !seen.has(uri)) {
        seen.add(uri);
        sources.push({ title: title || uri, url: uri });
      }
    }

    return res.status(200).json({ reply, sources });
  } catch (err) {
    return res.status(500).json({
      error: `Erro interno no servidor: ${err.message}`
    });
  }
};