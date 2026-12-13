module.exports = async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const useGoogleSearch = process.env.ENABLE_GOOGLE_SEARCH === 'true';

  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'online',
      chaveConfigurada: Boolean(apiKey),
      prefixoChave: apiKey ? `${apiKey.slice(0, 4)}...` : null,
      modelo: model,
      buscaGoogleAtiva: useGoogleSearch
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  if (!apiKey) {
    return res.status(500).json({ error: 'Chave GEMINI_API_KEY não configurada na Vercel.' });
  }

  const systemText = [
    'Você é o MochiBot, um assistente fofinho, educado e didático para dúvidas sobre o Ifes (com foco no Campus de Alegre).',
    'Responda em português do Brasil, de forma clara e objetiva.',
    'Quando a pergunta depender de datas recentes, editais ou calendários específicos, oriente a conferir o portal oficial do Ifes ou do Campus de Alegre.'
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
      contents
    };

    if (useGoogleSearch) {
      payload.tools = [{ google_search: {} }];
    }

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
      'Não consegui gerar uma resposta agora.';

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

    if (sources.length === 0) {
      sources.push(
        { title: 'Portal Ifes — Campus de Alegre', url: 'https://alegre.ifes.edu.br/' },
        { title: 'Portal Oficial do Ifes', url: 'https://www.ifes.edu.br/' },
        { title: 'GEDOC — Documentos Oficiais Ifes', url: 'https://gedoc.ifes.edu.br/' }
      );
    }

    return res.status(200).json({ reply, sources });
  } catch (err) {
    return res.status(500).json({
      error: `Erro interno no servidor: ${err.message}`
    });
  }
};
