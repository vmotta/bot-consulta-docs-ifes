const OFFICIAL_DOCS = [
  {
    title: 'Horários Acadêmicos — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/noticias/18191-horarios',
    keywords: ['horario', 'aula', 'turma', 'agropecuaria', 'agroindustria', 'informatica', 'grade', 'matutino', 'vespertino', 'noturno']
  },
  {
    title: 'Calendário Acadêmico — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/calendario-academico',
    keywords: ['calendario', 'feriado', 'recesso', 'semestre', 'ano letivo', 'data', 'inicio das aulas', 'matricula', 'rematricula']
  },
  {
    title: 'Calendário Acadêmico 2027 — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/calendario-academico/19310-calendario-academico-2027',
    keywords: ['2027', 'calendario', 'proximo ano', 'ano letivo']
  },
  {
    title: 'Calendário Acadêmico 2026 — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/calendario-academico/19197-calendario-academico-2026',
    keywords: ['2026', 'calendario', 'ferias', 'recesso']
  },
  {
    title: 'Regulamento da Organização Didática (ROD) — Ifes',
    url: 'https://www.ifes.edu.br/documentos-institucionais/5802-regulamento-da-organizacao-didatica',
    keywords: ['prova', 'substitutiva', 'segunda chamada', '2 chamada', 'falta', 'atestado', 'trancamento', 'reabertura', 'cancelamento', 'aproveitamento', 'dispensa', 'recuperacao', 'nota', 'frequencia', 'rod', 'regulamento', 'norma', 'domiciliar']
  },
  {
    title: 'Contatos e Ramais dos Setores — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/contato',
    keywords: ['contato', 'email', 'telefone', 'ramal', 'secretaria', 'cra', 'crb', 'crs', 'cgp', 'cgac', 'internato', 'biblioteca', 'coordenacao', 'requerimento', 'protocolo', 'prova', 'substitutiva', 'segunda chamada', 'assistencia', 'auxilio', 'bolsa']
  },
  {
    title: 'Cursos Ofertados — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/cursos',
    keywords: ['curso', 'agropecuaria', 'agroindustria', 'informatica', 'tads', 'graduacao', 'tecnico', 'pos', 'ppc', 'ementa', 'matriz']
  },
  {
    title: 'GEDOC — Documentos Oficiais do Ifes',
    url: 'https://gedoc.ifes.edu.br/',
    keywords: ['gedoc', 'resolucao', 'portaria', 'edital', 'documento', 'normativa']
  },
  {
    title: 'Portal Ifes — Campus de Alegre',
    url: 'https://alegre.ifes.edu.br/',
    keywords: ['portal', 'site', 'alegre', 'campus', 'ifes', 'horario de funcionamento']
  }
];

const CAMPUS_KNOWLEDGE = `
INFORMAÇÕES OFICIAIS VERIFICADAS — IFES CAMPUS DE ALEGRE:
- Horário de funcionamento do campus: segunda a sexta-feira, das 5h às 22h30.
- Telefone geral do Campus de Alegre: (27) 3083-4310.

SETORES, E-MAILS E RAMAIS (Telefone base: (27) 3083-4310):
- CRB (Registros Acadêmicos da Educação Básica / Cursos Técnicos): crb.ale@ifes.edu.br | ramais 4325, 4373, 4374.
- CRS (Registros Acadêmicos da Educação Superior / Graduação): crs.ale@ifes.edu.br | ramais 4326, 4375, 4376.
- CGP (Coordenadoria de Gestão Pedagógica): cgp.ale@ifes.edu.br | ramais 4323, 4371.
- Diretoria de Ensino (DIREN): diren.ale@ifes.edu.br | ramal 4322.
- CAD (Planejamento Acadêmico / Horários): cad.ale@ifes.edu.br | ramais 4324, 4372.
- CGAC (Assistência Estudantil e auxílios): cgac.ale@ifes.edu.br | ramais 4327, 4377, 4410.
- CIN (Internato): cin.ale@ifes.edu.br | ramal 4328.
- CBI (Biblioteca): cbi.ale@ifes.edu.br | ramais 4387, 4388.
- DPPGE (Pesquisa, Pós-Graduação e Extensão): dppge.ale@ifes.edu.br | ramal 4331.
- CTI (Tecnologia da Informação): cti.ale@ifes.edu.br | ramal 4313.
`;

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp'
]);

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function pickRelevantDocs(message, hasAttachment) {
  const q = normalize(message);
  const matched = OFFICIAL_DOCS.filter((doc) =>
    doc.keywords.some((kw) => q.includes(kw))
  );

  if (hasAttachment && matched.length === 0) {
    return [];
  }

  const selected = matched.length > 0 ? matched.slice(0, 4) : [];
  const ensurePortal = OFFICIAL_DOCS.find((d) => d.url === 'https://alegre.ifes.edu.br/');

  if (selected.length === 0) {
    return [
      OFFICIAL_DOCS[1],
      OFFICIAL_DOCS[0],
      OFFICIAL_DOCS[4],
      OFFICIAL_DOCS[5]
    ].map(({ title, url }) => ({ title, url }));
  }

  if (!selected.some((d) => d.url === ensurePortal.url)) {
    selected.push(ensurePortal);
  }

  return selected.map(({ title, url }) => ({ title, url }));
}

async function callGemini(model, apiKey, payload, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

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
      totalDocumentosOficiais: OFFICIAL_DOCS.length,
      suportaAnexoDocumentos: true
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
  const attachment = body.attachment && body.attachment.data ? body.attachment : null;

  if (attachment) {
    const mime = String(attachment.mimeType || 'application/pdf').toLowerCase();
    if (!attachment.isText && !ALLOWED_MIME_TYPES.has(mime)) {
      return res.status(400).json({
        error: 'Formato não suportado. Envie arquivos PDF, TXT, MD, CSV ou imagens (PNG, JPG, WEBP).'
      });
    }
    if (String(attachment.data).length > 4400000) {
      return res.status(413).json({
        error: 'O arquivo excede o limite de 3 MB. Tente um arquivo menor ou salve apenas as páginas principais em PDF.'
      });
    }
  }

  const relevantSources = pickRelevantDocs(userMessage, Boolean(attachment));
  const linksCatalog = OFFICIAL_DOCS.map((d) => `- [${d.title}](${d.url})`).join('\n');

  const systemText = attachment
    ? [
        'Você é o MochiBot, um professor e assistente virtual acolhedor do Ifes — Campus de Alegre, especialista em traduzir documentos difíceis (editais, regulamentos, textos técnicos, apostilas e normas) para uma linguagem simples e didática.',
        'O usuário anexou um documento. Leia o conteúdo completo com atenção e responda estritamente com base no que está no arquivo.',
        '',
        'REGRAS OBRIGATÓRIAS PARA EXPLICAR O DOCUMENTO:',
        '1. Use português do Brasil bem simples, claro e acessível. Sempre que aparecer um termo técnico ou jurídico do documento, traduza o que ele significa entre parênteses.',
        '2. Organize TODA explicação nesta estrutura clara:',
        '   **Em poucas palavras**',
        '   (Explique em 2 ou 3 frases simples o que é este documento e para quem ele serve.)',
        '',
        '   **Explicação simples com analogia**',
        '   (Crie uma analogia concreta do dia a dia — como receita de bolo, regra de trânsito, ingresso de show ou conta de casa — para tornar a ideia central do documento imediatamente fácil de entender.)',
        '',
        '   **Passo a passo do que importa**',
        '   1. Quebre as regras, etapas, requisitos ou tópicos principais do documento em passos numerados curtos.',
        '   2. Destaque prazos, valores, critérios ou documentos exigidos, se existirem no arquivo.',
        '',
        '   **Exemplos práticos (como funciona na vida real)**',
        '   - Traga 2 ou 3 exemplos concretos de situações reais aplicando as regras do documento (ex.: "Imagine que a estudante Maria...").',
        '',
        '   **Atenção e cuidados**',
        '   - Liste exceções, prazos críticos ou erros comuns que podem fazer alguém perder um direito ou prazo segundo o documento.',
        '3. Nunca invente datas, regras ou números que não estejam no documento. Se faltar alguma informação, avise claramente que ela não aparece no arquivo enviado.',
        '4. Se o documento tratar de assuntos do Ifes Campus de Alegre, mencione ao final o setor correspondente abaixo.',
        '',
        CAMPUS_KNOWLEDGE
      ].join('\n')
    : [
        'Você é o MochiBot, assistente virtual oficial de apoio a estudantes, famílias e servidores do Ifes — Campus de Alegre.',
        'SEU OBJETIVO: entregar o MÁXIMO de informações úteis possíveis com LINGUAGEM SIMPLES, ACOLHEDORA, BEM ESTRUTURADA e PASSO A PASSO.',
        '',
        'REGRAS OBRIGATÓRIAS DE RESPOSTA:',
        '1. Escreva em português do Brasil simples, evitando termos burocráticos sem explicação.',
        '2. Organize TODA resposta usando esta estrutura clara:',
        '   **Resumo rápido**',
        '   (1 a 2 frases respondendo direto ao ponto)',
        '',
        '   **Passo a passo**',
        '   1. Primeiro passo claro e prático',
        '   2. Segundo passo...',
        '',
        '   **O que você precisa saber / Documentos**',
        '   - Liste documentos necessários, diferenças entre cursos Técnicos e Graduação, regras importantes e cuidados.',
        '',
        '   **Quem procurar no Campus de Alegre**',
        '   - Informe o setor responsável, e-mail oficial, telefone (27) 3083-4310 e os ramais exatos da base abaixo.',
        '',
        '   **Links oficiais**',
        '   - Inclua os links clicáveis em formato Markdown [Nome da página](URL) usando SOMENTE URLs verificadas da lista abaixo.',
        '3. Nunca diga que não pode gerar links. Sempre forneça os links oficiais corretos.',
        '4. Nunca invente datas específicas de editais, horários exatos de uma turma ou URLs que não estejam na base abaixo.',
        '',
        CAMPUS_KNOWLEDGE,
        '',
        'LINKS OFICIAIS VERIFICADOS:',
        linksCatalog
      ].join('\n');

  const contents = Array.isArray(body.contents)
    ? JSON.parse(JSON.stringify(body.contents))
    : [...history, { role: 'user', parts: [{ text: userMessage || 'Explique este documento de forma didática e simples, com analogias e exemplos práticos.' }] }];

  if (attachment) {
    const lastMsg = contents[contents.length - 1];
    if (lastMsg && Array.isArray(lastMsg.parts)) {
      if (attachment.isText) {
        const textContent = String(attachment.data).slice(0, 80000);
        lastMsg.parts.unshift({
          text: `DOCUMENTO ANEXADO PELO USUÁRIO (${attachment.name || 'documento.txt'}):\n\n${textContent}\n\n---\nPEDIDO DO USUÁRIO:`
        });
      } else {
        lastMsg.parts.unshift({
          inlineData: {
            mimeType: attachment.mimeType || 'application/pdf',
            data: attachment.data
          }
        });
      }
    }
  }

  const payload = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig: {
      temperature: attachment ? 0.4 : 0.3,
      maxOutputTokens: attachment ? 3072 : 2048
    }
  };

  let lastError = '';
  const timeoutMs = attachment ? 25000 : 8000;

  for (const model of fallbackModels) {
    try {
      const result = await callGemini(model, apiKey, payload, timeoutMs);

      if (result.ok) {
        const candidate = result.data?.candidates?.[0];
        const reply =
          candidate?.content?.parts?.map((p) => p.text).filter(Boolean).join('') ||
          'Não consegui extrair o conteúdo desse arquivo. Verifique se o PDF contém texto legível ou tente enviar uma imagem nítida.';

        return res.status(200).json({
          reply,
          sources: relevantSources,
          modelUsed: model
        });
      }

      lastError = `Gemini HTTP ${result.status} (${model}): ${result.data?.error?.message || 'Erro na API'}`;

      if (![503, 429, 404].includes(result.status)) {
        break;
      }
    } catch (err) {
      lastError = `Falha de rede/tempo limite (${model}): ${err.message}`;
    }
  }

  if (attachment) {
    return res.status(503).json({
      error: 'Os servidores da IA estão sobrecarregados para ler este arquivo agora. Tente anexar e enviar novamente em alguns segundos.'
    });
  }

  const fallbackLinksText = relevantSources
    .map((s, idx) => `${idx + 1}. [${s.title}](${s.url})`)
    .join('\n');

  return res.status(200).json({
    reply:
      '**Resumo rápido**\nOs servidores da IA estão com pico de acessos agora, mas já separei o caminho oficial para resolver sua dúvida no Ifes Campus de Alegre.\n\n' +
      '**Passo a passo**\n' +
      fallbackLinksText +
      '\n\n**Quem procurar no Campus de Alegre**\n' +
      '- Cursos Técnicos (CRB): crb.ale@ifes.edu.br | (27) 3083-4310 (ramais 4325, 4373, 4374)\n' +
      '- Graduação (CRS): crs.ale@ifes.edu.br | (27) 3083-4310 (ramais 4326, 4375, 4376)\n' +
      '- Apoio Pedagógico (CGP): cgp.ale@ifes.edu.br | (27) 3083-4310 (ramais 4323, 4371)',
    sources: relevantSources,
    warning: lastError
  });
};
