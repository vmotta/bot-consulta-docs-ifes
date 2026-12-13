const OFFICIAL_DOCS = [
  {
    title: 'Horários Acadêmicos — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/noticias/18191-horarios',
    keywords: ['horario', 'aula', 'turma', 'agropecuaria', 'agroindustria', 'informatica', 'grade', 'matutino', 'vespertino']
  },
  {
    title: 'Calendário Acadêmico — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/calendario-academico',
    keywords: ['calendario', 'feriado', 'recesso', 'semestre', 'ano letivo', 'data', 'inicio das aulas', 'matricula']
  },
  {
    title: 'Regulamento da Organização Didática (ROD) — Ifes',
    url: 'https://www.ifes.edu.br/documentos-institucionais/5802-regulamento-da-organizacao-didatica',
    keywords: ['prova', 'substitutiva', 'segunda chamada', '2 chamada', 'falta', 'atestado', 'trancamento', 'aproveitamento', 'recuperacao', 'nota', 'rod', 'regulamento', 'norma', 'domiciliar']
  },
  {
    title: 'Contatos e Registros Acadêmicos (CRB/CRS) — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/contato',
    keywords: ['contato', 'email', 'telefone', 'ramal', 'secretaria', 'cra', 'crb', 'crs', 'cgp', 'coordenacao', 'requerimento', 'protocolo', 'prova', 'substitutiva', 'segunda chamada']
  },
  {
    title: 'Cursos Ofertados — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/cursos',
    keywords: ['curso', 'agropecuaria', 'agroindustria', 'informatica', 'graduacao', 'tecnico', 'pos', 'ppc', 'ementa']
  },
  {
    title: 'GEDOC — Documentos Oficiais do Ifes',
    url: 'https://gedoc.ifes.edu.br/',
    keywords: ['gedoc', 'resolucao', 'portaria', 'edital', 'documento', 'normativa']
  },
  {
    title: 'Portal Ifes — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/',
    keywords: ['portal', 'site', 'alegre', 'campus', 'ifes']
  }
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function pickRelevantDocs(message) {
  const q = normalize(message);
  const matched = OFFICIAL_DOCS.filter((doc) =>
    doc.keywords.some((kw) => q.includes(kw))
  );

  const selected = matched.length > 0 ? matched.slice(0, 3) : [];
  const ensurePortal = OFFICIAL_DOCS.find((d) => d.url === 'https://alegre.ifes.edu.br/');

  if (selected.length === 0) {
    return [
      OFFICIAL_DOCS[1],
      OFFICIAL_DOCS[0],
      OFFICIAL_DOCS[2],
      ensurePortal
    ].map(({ title, url }) => ({ title, url }));
  }

  if (!selected.some((d) => d.url === ensurePortal.url)) {
    selected.push(ensurePortal);
  }

  return selected.map(({ title, url }) => ({ title, url }));
}

async function callGemini(model, apiKey, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async function handler(req, res) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const primaryModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const fallbackModels = [...new Set([
    primaryModel,
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash'
  ])];

  if (req.method === 'GET') {
    return res.status(200).json({
      status: 'online',
      chaveConfigurada: Boolean(apiKey),
      modelosComFallback: fallbackModels,
      totalDocumentosOficiais: OFFICIAL_DOCS.length
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  if (!apiKey) {
    return res.status(500).json({ error: 'Chave GEMINI_API_KEY não configurada na Vercel.' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  const userMessage = body.message || body.prompt || '';
  const history = Array.isArray(body.history) ? body.history : [];
  const relevantSources = pickRelevantDocs(userMessage);

  const linksCatalog = OFFICIAL_DOCS.map((d) => `- ${d.title}: ${d.url}`).join('\n');
  const systemText = [
    'Você é o MochiBot, assistente oficial para dúvidas sobre o Ifes — Campus de Alegre.',
    'Responda em português do Brasil, de forma clara, objetiva e sem dizer que não pode fornecer links.',
    'Use SOMENTE os links oficiais verificados abaixo quando responder e indique também que os botões clicáveis estão logo abaixo da mensagem:',
    linksCatalog,
    'Contatos oficiais do Campus de Alegre:',
    '- Registros Acadêmicos Educação Básica/Técnicos (CRB): crb.ale@ifes.edu.br',
    '- Registros Acadêmicos Graduação (CRS): crs.ale@ifes.edu.br',
    '- Gestão Pedagógica (CGP): cgp.ale@ifes.edu.br',
    '- Diretoria de Ensino: diren.ale@ifes.edu.br',
    'Para prova substitutiva (segunda chamada), oriente consultar o Regulamento da Organização Didática (ROD) e abrir requerimento junto ao setor de Registros Acadêmicos (CRB para técnicos ou CRS para graduação) ou ao professor/coordenação do curso dentro do prazo previsto no ROD.',
    'Nunca invente URLs nem datas específicas que não estejam nos links acima.'
  ].join('\n');

  const contents = Array.isArray(body.contents)
    ? body.contents
    : [...history, { role: 'user', parts: [{ text: userMessage }] }];

  const payload = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents
  };

  let lastError = '';

  for (const model of fallbackModels) {
    try {
      const result = await callGemini(model, apiKey, payload);

      if (result.ok) {
        const candidate = result.data?.candidates?.[0];
        const reply =
          candidate?.content?.parts?.map((p) => p.text).filter(Boolean).join('') ||
          'Consulte os links oficiais do Ifes Campus de Alegre logo abaixo.';

        return res.status(200).json({
          reply,
          sources: relevantSources,
          modelUsed: model
        });
      }

      lastError = `Gemini HTTP ${result.status} (${model}): ${result.data?.error?.message || 'Erro na API'}`;

      // Tenta o próximo modelo apenas em sobrecarga (503), cota (429) ou indisponibilidade (404)
      if (![503, 429, 404].includes(result.status)) {
        break;
      }
    } catch (err) {
      lastError = `Falha de rede/tempo limite (${model}): ${err.message}`;
    }
  }

  // Se todos os modelos estiverem temporariamente sobrecarregados, entrega os links oficiais sem quebrar o chat
  const fallbackLinksText = relevantSources
    .map((s) => `- ${s.title}: ${s.url}`)
    .join('\n');

  return res.status(200).json({
    reply:
      'Os servidores da IA estão com pico de acessos neste momento, mas já separei a documentação oficial do Ifes Campus de Alegre para a sua dúvida:\n\n' +
      fallbackLinksText +
      '\n\nClique nos botões abaixo para abrir direto ou tente perguntar novamente em alguns segundos.',
    sources: relevantSources,
    warning: lastError
  });
};
