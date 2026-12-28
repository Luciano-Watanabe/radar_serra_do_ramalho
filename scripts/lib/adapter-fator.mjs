import { cleanWhitespace, normalizeKey } from './normalize.mjs';

const FATOR_BASE = 'https://transparencia.fatorsistemas.com.br/dados/';
const USER_AGENT = 'RadarCamara/1.0 (projeto civico de transparencia municipal)';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseCurrencyBr(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const s = String(val || '')
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .replace(/\./g, '')
    .replace(',', '.')
    .replace(/[^0-9.-]/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

function stripHtml(str = '') {
  return cleanWhitespace(
    String(str)
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;/gi, "'")
  );
}

function extractCookies(res, prevJar = {}) {
  const jar = { ...prevJar };
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [res.headers.get('set-cookie')].filter(Boolean);
  for (const raw of setCookies) {
    const first = String(raw).split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) {
      jar[first.slice(0, eq).trim()] = first.slice(eq + 1).trim();
    }
  }
  return jar;
}

function formatCookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function fetchWithSession(url, jar = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        ...(Object.keys(jar).length > 0 ? { Cookie: formatCookieHeader(jar) } : {}),
      },
      signal: controller.signal,
    });
    const nextJar = extractCookies(res, jar);
    const text = await res.text();
    return { ok: res.ok, status: res.status, text, jar: nextJar };
  } finally {
    clearTimeout(timer);
  }
}

function tryParseJson(text) {
  const trimmed = String(text || '').trim();
  const startArr = trimmed.indexOf('[');
  const startObj = trimmed.indexOf('{');
  const start =
    startArr === -1
      ? startObj
      : startObj === -1
        ? startArr
        : Math.min(startArr, startObj);
  if (start === -1) return null;
  try {
    return JSON.parse(trimmed.slice(start));
  } catch {
    return null;
  }
}

function extractNumericId(html, fallback = '962') {
  const m = html.match(/imprimir\.php\?id=(\d+)/i) || html.match(/var\s+concat\s*=\s*['"]id=(\d+)['"]/i);
  return m ? m[1] : fallback;
}

function extractUpdatedAt(html) {
  const m = html.match(/Dados atualizados em:\s*([0-9/:\s]+)/i);
  return m ? cleanWhitespace(m[1]) : '';
}

function extractHtmlTableRows(html) {
  const headers = [];
  const theadMatch = html.match(/<thead[\s\S]*?<\/thead>/i);
  if (theadMatch) {
    for (const th of theadMatch[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)) {
      headers.push(stripHtml(th[1]));
    }
  }
  const rows = [];
  const tbodyMatch = html.match(/<tbody[\s\S]*?<\/tbody>/i);
  const bodyHtml = tbodyMatch ? tbodyMatch[0] : html;
  for (const tr of bodyHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [];
    for (const td of tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)) {
      cells.push(stripHtml(td[1]));
    }
    if (cells.length >= 3) {
      if (headers.length === cells.length) {
        const obj = {};
        headers.forEach((h, i) => {
          obj[h || `col_${i}`] = cells[i];
        });
        rows.push(obj);
      } else {
        rows.push({ _cells: cells });
      }
    }
  }
  return rows;
}

async function fetchFatorDataset({ pageFile, loadFile, loadQuery, tipoId, fatorId, label, timeoutMs = 45000 }) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      console.log(`[Prefeitura/Fator] Iniciando sessão em ${pageFile} (${label}${attempt > 1 ? ` · tentativa ${attempt}` : ''})...`);
      const pageRes = await fetchWithSession(`${FATOR_BASE}${pageFile}?id=${encodeURIComponent(fatorId)}`, {}, 25000);
      const numericId = extractNumericId(pageRes.text);
      const updatedAt = extractUpdatedAt(pageRes.text);
      let jar = pageRes.jar;

      await sleep(350);
      const fullLoadUrl = `${FATOR_BASE}${loadFile}?${loadQuery(numericId)}`;
      console.log(`[Prefeitura/Fator] Carregando ${label}...`);
      const loadRes = await fetchWithSession(fullLoadUrl, jar, timeoutMs);
      jar = loadRes.jar;

      await sleep(350);
      const exportUrl = `${FATOR_BASE}imprimir.php?id=${numericId}&tipo=${tipoId}&id=${encodeURIComponent(fatorId)}&tipodoc=JSON`;
      const jsonRes = await fetchWithSession(exportUrl, jar, 35000);
      const parsed = tryParseJson(jsonRes.text);

      let rows = Array.isArray(parsed) ? parsed : [];
      if (rows.length === 0) {
        rows = extractHtmlTableRows(loadRes.text);
      }
      console.log(`[Prefeitura/Fator] ${label}: ${rows.length} registros`);
      return { rows, updatedAt, jar, numericId, ok: true };
    } catch (err) {
      console.warn(`[Prefeitura/Fator] Aviso em ${label} (tentativa ${attempt}): ${err.message}`);
      if (attempt < 2) await sleep(2000);
    }
  }
  return { rows: [], updatedAt: '', jar: {}, numericId: '962', ok: false };
}

async function fetchPrefeituraObras(prefeituraUrl) {
  if (!prefeituraUrl) return { andamento: 0, concluidas: 0, paralisadas: 0, total: 0, url: '' };
  try {
    const url = `${prefeituraUrl.replace(/\/$/, '')}/transparencia/obras-publicas/`;
    const res = await fetchWithSession(url, {}, 15000);
    const text = stripHtml(res.text);
    const getNum = (re) => {
      const m = text.match(re);
      return m ? Number(m[1]) || 0 : 0;
    };
    const andamento = getNum(/Em Andamento\s+(\d+)/i);
    const concluidas = getNum(/Conclu[íi]das?\s+(\d+)/i);
    const paralisadas = getNum(/Paralisadas?\s+(\d+)/i);
    return {
      andamento,
      concluidas,
      paralisadas,
      total: andamento + concluidas + paralisadas,
      url,
    };
  } catch (err) {
    console.warn(`[Prefeitura/Obras] Aviso: ${err.message}`);
    return { andamento: 0, concluidas: 0, paralisadas: 0, total: 0, url: '' };
  }
}

export async function collectFatorPrefeituraRaw(cityConfig) {
  const fatorId = cityConfig.prefeituraFatorId;
  if (!fatorId) {
    throw new Error('PREFEITURA_FATOR_ID não configurado no .env.');
  }

  const currentYear = new Date().getFullYear();
  const startDate = `01/01/${currentYear}`;
  const endDate = `31/12/${currentYear}`;

  const lic = await fetchFatorDataset({
    pageFile: 'licitacao.php',
    loadFile: 'carregaLicitacao.php',
    loadQuery: () =>
      `id=${encodeURIComponent(fatorId)}&unidade_gestora=&DT_HOMOLOGACAO=&DT_HOMOLOGACAO_fim=&DT_PUBLICACAO=${encodeURIComponent(startDate)}&DT_PUBLICACAO_fim=${encodeURIComponent(endDate)}&ID_MODALIDADE=`,
    tipoId: 7,
    fatorId,
    label: `Licitações ${currentYear}`,
    timeoutMs: 45000,
  });

  await sleep(400);
  const despesas = await fetchFatorDataset({
    pageFile: 'despesa.php',
    loadFile: 'carregaDespesa.php',
    loadQuery: () =>
      `id=${encodeURIComponent(fatorId)}&unidade_gestora=&tipo=&fornecedor=&cpfcnpj=&data_publicacao=${encodeURIComponent(startDate)}&data_publicacao_fim=${encodeURIComponent(endDate)}&Numero=&NProcesso=&funcao=&subfuncao=&programa=&acao=&fonte=&ValorReal=&modalidade=&Categoria_Economica=&Grupo_Despesa=&Modalidade_Aplicacao=&Elemento=&Subelemento=&nContrato=&tipoFase=&unidOrc=`,
    tipoId: 2,
    fatorId,
    label: `Despesas e Pagamentos ${currentYear}`,
    timeoutMs: 75000,
  });

  const totais = { empenhado: 0, liquidado: 0, pago: 0 };
  if (despesas.ok) {
    for (const [key, param] of [
      ['empenhado', 'empenhadocalc'],
      ['liquidado', 'liquidacaocalc'],
      ['pago', 'pagamentocalc'],
    ]) {
      try {
        const r = await fetchWithSession(
          `${FATOR_BASE}carregaDespesaSub.php?${param}&id=${encodeURIComponent(fatorId)}`,
          despesas.jar,
          25000
        );
        totais[key] = parseCurrencyBr(stripHtml(r.text));
      } catch {
        totais[key] = 0;
      }
    }
  }

  const obras = await fetchPrefeituraObras(cityConfig.prefeituraUrl);

  return {
    source: 'fator-sistemas',
    fatorId,
    anoReferencia: currentYear,
    collectedAt: new Date().toISOString(),
    portalAtualizadoEm: despesas.updatedAt || lic.updatedAt || '',
    totaisDespesa: totais,
    obras,
    licitacoesRaw: lic.rows,
    contratosRaw: [],
    despesasRaw: despesas.rows,
  };
}

function pickField(obj, candidates) {
  if (!obj || typeof obj !== 'object') return '';
  const entries = Object.entries(obj);
  for (const cand of candidates) {
    const cNorm = normalizeKey(cand);
    const exact = entries.find(([k]) => normalizeKey(k) === cNorm);
    if (exact && exact[1] != null && String(exact[1]).trim() !== '') return stripHtml(exact[1]);
  }
  for (const cand of candidates) {
    const cNorm = normalizeKey(cand);
    const partial = entries.find(([k]) => normalizeKey(k).includes(cNorm));
    if (partial && partial[1] != null && String(partial[1]).trim() !== '') return stripHtml(partial[1]);
  }
  return '';
}

function isErrorRow(row) {
  const txt = JSON.stringify(row || '').toLowerCase();
  return txt.includes('ops!') || txt.includes('nao pode ser encontrada') || txt.includes('não pôde ser encontrada') || txt.includes('n&atilde;o p&ocirc;de');
}

export function normalizeFatorPrefeitura(raw, cityConfig) {
  const fatorId = raw.fatorId || cityConfig.prefeituraFatorId || '';
  const encId = encodeURIComponent(fatorId);

  const licitacoes = (raw.licitacoesRaw || [])
    .filter((row) => !isErrorRow(row))
    .map((row, idx) => {
      const vencedor = pickField(row, ['vencedor', 'fornecedor', 'ganhador']);
      const pub = pickField(row, ['publicacao', 'certame', 'abertura', 'data']);
      const hom = pickField(row, ['homologacao']);
      return {
        id: `lic-${idx}`,
        numero: pickField(row, ['licitacao', 'edital', 'numero', 'processo']) || `Licitação #${idx + 1}`,
        modalidade: pickField(row, ['modalidade', 'tipo']) || 'Licitação',
        objeto: pickField(row, ['objeto', 'descricao', 'resumo', 'finalidade']) || '',
        situacao: hom ? `Homologada em ${hom}` : pickField(row, ['situacao', 'status', 'fase']) || '',
        data: pub || hom || '',
        valor: parseCurrencyBr(pickField(row, ['valor_homologado', 'valor_estimado', 'valor', 'total'])),
        unidade: vencedor
          ? `Vencedor: ${vencedor}`
          : pickField(row, ['unidade_gestora', 'unidade', 'orgao']) || `Prefeitura de ${cityConfig.cityName}`,
        linkOficial: `${FATOR_BASE}licitacao.php?id=${encId}`,
      };
    })
    .filter((l) => l.objeto);

  const contratos = (raw.contratosRaw || [])
    .filter((row) => !isErrorRow(row))
    .map((row, idx) => ({
      id: `ctr-${idx}`,
      numero: pickField(row, ['numero', 'n_contrato', 'contrato', 'num']) || `Contrato #${idx + 1}`,
      fornecedor: pickField(row, ['fornecedor', 'contratado', 'credor', 'razao', 'nome']) || 'Fornecedor não informado',
      documento: pickField(row, ['cpf_cnpj', 'cpfcnpj', 'cnpj', 'cpf']) || '',
      objeto: pickField(row, ['objeto', 'descricao', 'finalidade']) || '',
      dataAssinatura: pickField(row, ['assinatura', 'publicacao', 'inicio', 'data']) || '',
      vigenciaFim: pickField(row, ['termino', 'fim', 'vigencia']) || '',
      valor: parseCurrencyBr(pickField(row, ['valor_global', 'valor_atual', 'valor', 'total'])),
      unidade: pickField(row, ['unidade_gestora', 'unidade', 'orgao']) || `Prefeitura de ${cityConfig.cityName}`,
      linkOficial: `${FATOR_BASE}contrato.php?id=${encId}`,
    }))
    .filter((c) => c.objeto);

  // Fator Sistemas exports some rows with inverted { value: headerName } structure
  const despesas = (raw.despesasRaw || [])
    .filter((row) => !isErrorRow(row))
    .map((row, idx) => {
      const vals = Object.values(row || {}).map((v) => normalizeKey(String(v)));
      if (vals.includes('data') && vals.includes('valor')) {
        const inv = {};
        for (const [k, v] of Object.entries(row)) {
          inv[normalizeKey(String(v))] = stripHtml(k);
        }
        const valNum = parseCurrencyBr(inv.valor);
        return {
          id: `desp-${idx}`,
          numero: inv.tipo || `Lançamento #${idx + 1}`,
          fornecedor: inv.credor || inv.fornecedor || inv.tipo || 'Arrecadação / Execução Municipal',
          documento: '',
          historico: inv.receita || inv.historico || inv.descricao || '',
          data: inv.data || '',
          fase: inv.tipo || 'Execução',
          unidade: `Prefeitura de ${cityConfig.cityName}`,
          empenhado: 0,
          liquidado: 0,
          pago: valNum,
          linkOficial: `${FATOR_BASE}despesa.php?id=${encId}`,
        };
      }
      return {
        id: `desp-${idx}`,
        numero: pickField(row, ['empenho', 'numero', 'num']) || `Despesa #${idx + 1}`,
        fornecedor: pickField(row, ['fornecedor', 'credor', 'favorecido', 'nome']) || 'Credor não informado',
        documento: pickField(row, ['cpfcnpj', 'cpf_cnpj', 'cnpj', 'cpf']) || '',
        historico: pickField(row, ['historico', 'descricao', 'objeto', 'elemento', 'funcao']) || '',
        data: pickField(row, ['data', 'dt_empenho', 'dt_pagamento', 'publicacao']) || '',
        fase: pickField(row, ['fase', 'tipo']) || '',
        unidade: pickField(row, ['unidade_gestora', 'unidade_orcamentaria', 'unidade', 'orgao']) || '',
        empenhado: parseCurrencyBr(pickField(row, ['empenhado', 'vl_empenhado', 'valor_empenhado', 'valor'])),
        liquidado: parseCurrencyBr(pickField(row, ['liquidado', 'vl_liquidado', 'valor_liquidado'])),
        pago: parseCurrencyBr(pickField(row, ['pago', 'vl_pago', 'valor_pago'])),
        linkOficial: `${FATOR_BASE}despesa.php?id=${encId}`,
      };
    })
    .filter((d) => d.historico);

  const empenhado =
    raw.totaisDespesa?.empenhado || despesas.reduce((acc, d) => acc + d.empenhado, 0);
  const liquidado =
    raw.totaisDespesa?.liquidado || despesas.reduce((acc, d) => acc + d.liquidado, 0);
  const pago = raw.totaisDespesa?.pago || despesas.reduce((acc, d) => acc + d.pago, 0);
  const valorContratos = contratos.reduce((acc, c) => acc + c.valor, 0);

  const linksOficiais = [
    { label: 'Licitações (Fator Sistemas)', url: `${FATOR_BASE}licitacao.php?id=${encId}` },
    { label: 'Dispensas de Licitação', url: `${FATOR_BASE}dispensaInex.php?id=${encId}` },
    { label: 'Inexigibilidades', url: `${FATOR_BASE}inexigibilidade.php?id=${encId}` },
    { label: 'Contratos', url: `${FATOR_BASE}contrato.php?id=${encId}` },
    { label: 'Despesas e Pagamentos', url: `${FATOR_BASE}despesa.php?id=${encId}` },
    { label: 'Receitas', url: `${FATOR_BASE}receita.php?id=${encId}` },
    { label: 'Diárias de Viagens', url: `${FATOR_BASE}diarias.php?id=${encId}` },
    { label: 'Convênios', url: `${FATOR_BASE}convenio.php?id=${encId}` },
    { label: 'Folha de Pagamento', url: `${FATOR_BASE}folhapag.php?id=${encId}` },
    ...(cityConfig.prefeituraUrl
      ? [
          {
            label: 'Portal da Transparência da Prefeitura',
            url: `${cityConfig.prefeituraUrl.replace(/\/$/, '')}/transparencia/`,
          },
          {
            label: 'Obras Públicas Municipais',
            url: `${cityConfig.prefeituraUrl.replace(/\/$/, '')}/transparencia/obras-publicas/`,
          },
        ]
      : []),
  ];

  return {
    meta: {
      orgao: `Prefeitura Municipal de ${cityConfig.cityName}`,
      cityName: cityConfig.cityName,
      cityUf: cityConfig.cityUf,
      cnpj: cityConfig.prefeituraCnpj || '',
      anoReferencia: raw.anoReferencia || new Date().getFullYear(),
      collectedAt: raw.collectedAt || new Date().toISOString(),
      portalAtualizadoEm: raw.portalAtualizadoEm || '',
      fonte: 'Portal da Transparência da Prefeitura (Fator Sistemas)',
      linksOficiais,
    },
    resumo: {
      empenhado,
      liquidado,
      pago,
      valorContratos,
      totalLicitacoes: licitacoes.length,
      totalContratos: contratos.length,
      totalDespesas: despesas.length,
      obras: raw.obras || { andamento: 0, concluidas: 0, paralisadas: 0, total: 0, url: '' },
    },
    licitacoes,
    contratos,
    despesas,
  };
}
