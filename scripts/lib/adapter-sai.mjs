import { cleanWhitespace, formatEmenta } from './normalize.mjs';

const SAI_API = 'https://sai2.io.org.br/v3/';
const SAI_FILE_BASE = 'https://sai2.io.org.br/Handler.ashx?f=f&query=';
const USER_AGENT = 'RadarCamara/1.0 (projeto civico de transparencia legislativa)';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, options = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/json',
          ...(options.headers || {}),
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ao acessar ${url}`);
      }
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await sleep(800 * (attempt + 1));
    }
  }
}

function buildFileUrl(filename) {
  if (!filename || typeof filename !== 'string') return '';
  const clean = filename.trim();
  if (!clean) return '';
  return `${SAI_FILE_BASE}${encodeURIComponent(clean)}`;
}

function safeDate(rawDate, fallbackYear) {
  if (rawDate && typeof rawDate === 'string') {
    const m = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      const yr = Number(m[1]);
      const nowYr = new Date().getFullYear() + 1;
      if (yr >= 1990 && yr <= nowYr) {
        return { iso: `${m[1]}-${m[2]}-${m[3]}`, exata: true };
      }
      if (yr > nowYr && fallbackYear && fallbackYear >= 1990 && fallbackYear <= nowYr) {
        return { iso: `${fallbackYear}-${m[2]}-${m[3]}`, exata: true };
      }
    }
  }
  return { iso: '', exata: false };
}

export async function collectSaiRaw(cityConfig) {
  const transpUrl = cityConfig.transparenciaUrl || cityConfig.camaraUrl;
  const host = new URL(transpUrl).host;
  const headers = { 'gov-path': host };

  console.log(`[SAI] Consultando órgão via gov-path=${host}...`);
  const orgao = await fetchJson(`${SAI_API}orgao/info`, { headers });
  const codOrgao = orgao?.cod_orgao_org;
  if (!codOrgao) {
    throw new Error(`Não foi possível identificar cod_orgao_org para ${host}`);
  }
  console.log(`[SAI] Órgão identificado: ${orgao.des_nome_org} (cod=${codOrgao})`);

  await sleep(300);
  console.log('[SAI] Coletando indicações e requerimentos...');
  const indicacoes = await fetchJson(`${SAI_API}IndicacaoRequerimento/find`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cod_orgao_org: codOrgao,
      des_numero_ire: '',
      num_ano_ire: '',
      des_responsavel_ire: '',
    }),
  });

  await sleep(300);
  console.log('[SAI] Coletando vereadores cadastrados...');
  const vereadores = await fetchJson(
    `${SAI_API}IndicacaoRequerimento/vereadores/${codOrgao}`,
    { headers }
  );

  await sleep(300);
  console.log('[SAI] Coletando leis e atos normativos...');
  const leis = await fetchJson(`${SAI_API}leisEAtosNormativos/leis`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ cod_orgao_org: codOrgao }),
  });

  return {
    source: 'sai-v3',
    collectedAt: new Date().toISOString(),
    orgao,
    vereadores: Array.isArray(vereadores) ? vereadores : [],
    indicacoes: Array.isArray(indicacoes) ? indicacoes : [],
    leis: Array.isArray(leis) ? leis : [],
  };
}

export function normalizeSaiRaw(raw, cityConfig) {
  const proposals = [];

  // 1. Indicações e Requerimentos (têm autoria individual)
  for (const item of raw.indicacoes || []) {
    const numeroRaw = cleanWhitespace(item.des_numero_ire || '');
    const ano = Number(item.num_ano_ire) || 0;
    const isReq = /^requerimento/i.test(numeroRaw);
    const tipoOriginal = isReq ? 'Requerimento' : 'Indicação';
    const ementa = formatEmenta(item.des_conteudo_ire || item.des_conteudo_ire_resumido || '');
    if (!ementa) continue;

    const pdfFile = item.Midia?._des_nome_arquivo_mid || '';
    const linkOficial =
      buildFileUrl(pdfFile) ||
      `${cityConfig.transparenciaUrl.replace(/\/$/, '')}/indicacao-requerimento`;

    const autoresRaw = [];
    if (item.des_responsavel_ire) autoresRaw.push(item.des_responsavel_ire);
    if (item.des_corresponsavel_irr) autoresRaw.push(item.des_corresponsavel_irr);

    const dt = safeDate(item.dat_inicio_ire, ano);
    proposals.push({
      id: `sai-ire-${item.Id}`,
      tipoOriginal,
      numero: numeroRaw || `${tipoOriginal} s/n`,
      ano,
      data: dt.iso,
      dataExata: dt.exata,
      ementa,
      justificativaOficial: formatEmenta(item.des_conteudo_ire || ''),
      autoresRaw,
      situacao: '',
      linkOficial,
      fonte: 'Portal da Transparência (Indicações e Requerimentos)',
    });
  }

  // 2. Leis, Projetos de Lei, Decretos e Resoluções (exclui Portarias administrativas internas)
  const allowedLeiTypes = new Set([
    'projetos de lei',
    'leis',
    'leis complementares',
    'decretos',
    'resoluções',
    'resolucoes',
    'projeto de resolução',
    'projeto de resolucao',
  ]);

  for (const item of raw.leis || []) {
    const tipo = cleanWhitespace(item.des_tipo_ato_tia || '');
    if (!allowedLeiTypes.has(tipo.toLowerCase())) continue;

    const ano = Number(item.int_numero_ano_lei) || 0;
    const ementa = formatEmenta(item.des_ementa_lei || '');
    if (!ementa) continue;

    const numero = cleanWhitespace(item.des_numero_lei || '');
    const linkOficial =
      buildFileUrl(item.des_nome_arquivo_mid) ||
      `${cityConfig.transparenciaUrl.replace(/\/$/, '')}/leis-atos-normativos`;

    const autoresRaw = [];
    if (item.des_legislacao_leg && cleanWhitespace(item.des_legislacao_leg)) {
      autoresRaw.push(cleanWhitespace(item.des_legislacao_leg));
    }

    const dt = safeDate(item.dat_publicacao_portal_lei, ano);
    proposals.push({
      id: `sai-lei-${item.cod_lei_lei}`,
      tipoOriginal: tipo,
      numero: numero ? `${tipo} nº ${numero}` : tipo,
      ano,
      data: dt.iso,
      dataExata: dt.exata,
      ementa,
      justificativaOficial: formatEmenta(item.des_lei_lei || ''),
      autoresRaw,
      situacao: cleanWhitespace(item.projetoLei?.des_situacao_spl || ''),
      linkOficial,
      fonte: 'Portal da Transparência (Leis e Atos Normativos)',
    });
  }

  return {
    proposals,
    parlamentaresRaw: (raw.vereadores || []).map((v) => ({
      id: String(v.cod_casa_parlamentares_ccp || ''),
      nome: cleanWhitespace(v.nom_nome_parlamentar_ccp || ''),
      partido: '',
      foto: '',
      linkOficial: `${cityConfig.transparenciaUrl.replace(/\/$/, '')}/indicacao-requerimento`,
    })),
  };
}
