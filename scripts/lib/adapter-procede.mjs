import { cleanWhitespace, normalizeKey } from './normalize.mjs';

const PROCEDE_API = 'https://apipref.procede.api.br';
const USER_AGENT = 'RadarCamara/1.0 (projeto civico de transparencia municipal)';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function extractProcessKeys(text = '') {
  const keys = new Set();
  const norm = normalizeKey(text);
  const rawUpper = String(text || '').toUpperCase();

  const patterns = [
    { code: 'PE', re: /\b(?:PE|PREGAO\s+ELETRONICO(?:\s+SRP)?)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'PP', re: /\b(?:PP|PREGAO\s+PRESENCIAL)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'CE', re: /\b(?:CE|CONCORRENCIA\s+ELETRONICA)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'CC', re: /\b(?:CC|CONCORRENCIA(?:\s+PUBLICA)?)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'DL', re: /\b(?:DL|DP|DISP\.?|DISPENSA(?:\s+DE\s+LICITACAO|\s+ELETRONICA)?)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'INEX', re: /\b(?:INEX\.?|IN\.?|IL|INEXIGIBILIDADE(?:\s+DE\s+LICITACAO)?)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'TP', re: /\b(?:TP|TOMADA\s+DE\s+PRECOS?)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'CRED', re: /\b(?:CRED|CREDENCIAMENTO)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'CP', re: /\b(?:CP|CHAMADA\s+PUBLICA)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
    { code: 'PA', re: /\b(?:PA|PROCESSO\s+ADMINISTRATIVO)\s*(?:N[Oº°.]*\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/gi },
  ];

  const stripped = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  for (const { code, re } of patterns) {
    for (const m of stripped.matchAll(re)) {
      const num = String(Number(m[1])).padStart(3, '0');
      const yr = m[2];
      keys.add(`${code}-${num}-${yr}`);
      if (code === 'CE') keys.add(`CC-${num}-${yr}`);
    }
  }

  for (const m of rawUpper.matchAll(/\b(PE|PP|CE|CC|DL|DP|INEX|IN|TP|CP)0*(\d{1,4})[\/.\-](20\d{2})\b/g)) {
    let code = m[1];
    if (code === 'DP') code = 'DL';
    if (code === 'IN') code = 'INEX';
    const num = String(Number(m[2])).padStart(3, '0');
    keys.add(`${code}-${num}-${m[3]}`);
  }

  for (const m of stripped.matchAll(/\bCONTRATO\s*(?:N[Oº°.]*\s*[-:]?\s*)?0*(\d{1,4})\s*[\/.\-]\s*(20\d{2})\b/g)) {
    const num = String(Number(m[1])).padStart(3, '0');
    keys.add(`CTR-${num}-${m[2]}`);
  }
  const leadCtr = stripped.match(/^(?:EXTRATO\s+DE\s+CONTRATO\s*(?:N[Oº°.]*)?\s*[-]?\s*)?0*(\d{1,4})\s*[-]\s*\d{2}\.\d{2}\.(20\d{2})\b/);
  if (leadCtr && norm.includes('contrato')) {
    const num = String(Number(leadCtr[1])).padStart(3, '0');
    keys.add(`CTR-${num}-${leadCtr[2]}`);
  }

  return Array.from(keys);
}

export function extractContractNumber(titulo = '', fallbackYear = '') {
  const s = String(titulo || '').toUpperCase();
  const m1 = s.match(/CONTRATO\s*(?:N[Oº°.]*)?\s*[-:]?\s*0*(\d{1,4})(?:\s*[\/.\-]\s*(20\d{2}))?/);
  if (m1) {
    const yr = m1[2] || fallbackYear;
    return yr ? `Contrato nº ${m1[1].padStart(3, '0')}/${yr}` : `Contrato nº ${m1[1].padStart(3, '0')}`;
  }
  const m2 = s.match(/^0*(\d{1,4})\s*[-]\s*\d{2}\.\d{2}\.(20\d{2})/);
  if (m2) return `Contrato nº ${m2[1].padStart(3, '0')}/${m2[2]}`;
  return '';
}

async function fetchProcedePublicacoes({ slug, queryParam, maxPages = 15, minYear = 2026, label }) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = `${PROCEDE_API}/portal/transparencia/${slug}/publicacoes?${queryParam}&pagina=${page}&por_pagina=20`;
    const res = await fetchJson(url);
    const items = Array.isArray(res?.dados) ? res.dados : [];
    if (items.length === 0) break;

    let hitOlder = false;
    for (const item of items) {
      const yr = Number(String(item.publicacao_data || '').slice(0, 4)) || 0;
      if (yr > 0 && yr < minYear) {
        hitOlder = true;
        continue;
      }
      all.push(item);
    }

    const totalPages = res?.paginacao?.paginas || 1;
    if (hitOlder || page >= totalPages) break;
    await sleep(200);
  }
  console.log(`[Prefeitura/Procede] ${label}: ${all.length} registros (${minYear}+)`);
  return all;
}

async function fetchProcedeDiarioYear({ slug, year }) {
  const edicoes = [];
  const currentMonth = year === new Date().getFullYear() ? new Date().getMonth() + 1 : 12;

  for (let mes = currentMonth; mes >= 1; mes--) {
    try {
      const url = `${PROCEDE_API}/portal/diario-oficial/${slug}/calendario?ano=${year}&mes=${mes}`;
      const res = await fetchJson(url);
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res?.dias)
          ? res.dias
          : Array.isArray(res?.edicoes)
            ? res.edicoes
            : Array.isArray(res?.dados)
              ? res.dados
              : [];
      for (const ed of list) {
        edicoes.push(ed);
      }
      await sleep(180);
    } catch (err) {
      console.warn(`[Prefeitura/Diário] Aviso mês ${mes}/${year}: ${err.message}`);
    }
  }
  console.log(`[Prefeitura/Procede] Diário Oficial ${year}: ${edicoes.length} edições`);
  return edicoes;
}

export async function collectProcedePrefeituraRaw(cityConfig) {
  const slug = cityConfig.prefeituraProcedeSlug || cityConfig.citySlug.replace(/-/g, '');
  const currentYear = new Date().getFullYear();

  if (cityConfig._onlyDiario) {
    const diarioEdicoes = await fetchProcedeDiarioYear({ slug, year: currentYear });
    return {
      slug,
      anoReferencia: currentYear,
      collectedAt: new Date().toISOString(),
      contratos: [],
      extratos: [],
      dispensas: [],
      diarioEdicoes,
    };
  }

  const [contratos, extratos, dispensas, diarioEdicoes] = await Promise.all([
    fetchProcedePublicacoes({
      slug,
      queryParam: 'cod_categoria=23',
      maxPages: 18,
      minYear: currentYear,
      label: `Contratos ${currentYear}`,
    }),
    fetchProcedePublicacoes({
      slug,
      queryParam: 'cod_categoria=61',
      maxPages: 25,
      minYear: currentYear,
      label: `Extratos de Contratos ${currentYear}`,
    }),
    fetchProcedePublicacoes({
      slug,
      queryParam: 'cod_tipo=15',
      maxPages: 18,
      minYear: currentYear,
      label: `Dispensas/Inexigibilidades ${currentYear}`,
    }),
    fetchProcedeDiarioYear({ slug, year: currentYear }),
  ]);

  return {
    slug,
    anoReferencia: currentYear,
    collectedAt: new Date().toISOString(),
    contratos,
    extratos,
    dispensas,
    diarioEdicoes,
  };
}

function buildDiarioPdfUrl(slug, ed) {
  if (ed.parte1 && /^https?:\/\//i.test(ed.parte1)) return ed.parte1;
  if (ed.arquivo && /^https?:\/\//i.test(ed.arquivo)) return ed.arquivo;
  if (ed.edicao) {
    return `https://procede.api.br/pdfGateway/${slug}/publicacoes/Diario%20Oficial%20-%20PREFEITURA%20MUNICIPAL%20DE%20SERRA%20DO%20RAMALHO%20-%20Ed%20${ed.edicao}.pdf`;
  }
  return '';
}

function formatIsoToBr(iso = '') {
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

export function linkProcurementChain({ licitacoes, procedeRaw, cityConfig }) {
  const slug = procedeRaw?.slug || cityConfig.prefeituraProcedeSlug || '';

  const rawDocs = [
    ...(procedeRaw?.contratos || []).map((d) => ({ ...d, tipoDoc: 'Contrato' })),
    ...(procedeRaw?.extratos || []).map((d) => ({ ...d, tipoDoc: 'Extrato de Contrato' })),
    ...(procedeRaw?.dispensas || []).map((d) => ({ ...d, tipoDoc: 'Dispensa / Inexigibilidade' })),
  ];

  const seenDoc = new Set();
  const contratacoes = [];
  for (const d of rawDocs) {
    const keyId = `${d.tipoDoc}-${d.codigo}`;
    if (seenDoc.has(keyId)) continue;
    seenDoc.add(keyId);

    const titulo = cleanWhitespace(d.titulo || '');
    if (!titulo) continue;
    const ano = String(d.publicacao_data || '').slice(0, 4);
    const chaves = extractProcessKeys(`${titulo} ${d.num_processo || ''}`);
    const numCtr = extractContractNumber(titulo, ano);

    contratacoes.push({
      id: `proc-${d.codigo}`,
      tipoDoc: d.tipoDoc,
      numero: numCtr || d.num_processo || `${d.tipoDoc} #${d.codigo}`,
      titulo,
      data: formatIsoToBr(d.publicacao_data || ''),
      dataIso: d.publicacao_data || '',
      arquivoPdf: d.arquivo || '',
      chavesProcesso: chaves,
      licitacoesVinculadas: [],
      diarioVinculado: [],
    });
  }

  contratacoes.sort((a, b) => String(b.dataIso).localeCompare(String(a.dataIso)));

  const diarioEdicoes = (procedeRaw?.diarioEdicoes || [])
    .map((ed) => {
      const resumo = String(ed.resumo || '').trim();
      const linhas = resumo
        .split(/\r?\n+/)
        .map(cleanWhitespace)
        .filter((l) => l.length > 10);

      const atosComChave = [];
      const todasChaves = new Set();
      for (const linha of linhas) {
        const chaves = extractProcessKeys(linha);
        if (chaves.length > 0) {
          atosComChave.push({ texto: linha, chaves });
          for (const k of chaves) todasChaves.add(k);
        }
      }

      return {
        id: `diario-${ed.edicao || ed.codigo}`,
        edicao: ed.edicao,
        data: formatIsoToBr(ed.data || ''),
        dataIso: ed.data || '',
        pdfUrl: buildDiarioPdfUrl(slug, ed),
        resumo,
        totalAtos: linhas.length,
        atosComChave,
        chavesProcesso: Array.from(todasChaves),
        licitacoesVinculadas: [],
        contratacoesVinculadas: [],
      };
    })
    .sort((a, b) => String(b.dataIso).localeCompare(String(a.dataIso)) || (b.edicao || 0) - (a.edicao || 0));

  const ctrByKey = new Map();
  for (const c of contratacoes) {
    for (const k of c.chavesProcesso) {
      if (!ctrByKey.has(k)) ctrByKey.set(k, []);
      ctrByKey.get(k).push(c);
    }
  }

  const diarioByKey = new Map();
  for (const ed of diarioEdicoes) {
    for (const k of ed.chavesProcesso) {
      if (!diarioByKey.has(k)) diarioByKey.set(k, []);
      diarioByKey.get(k).push(ed);
    }
  }

  const licitacoesEnriquecidas = licitacoes.map((lic) => {
    const chaves = extractProcessKeys(`${lic.numero} ${lic.modalidade} ${lic.objeto}`);
    const matchedCtrs = new Map();
    const matchedDiarios = new Map();

    for (const k of chaves) {
      for (const c of ctrByKey.get(k) || []) {
        if (!matchedCtrs.has(c.id)) {
          matchedCtrs.set(c.id, {
            id: c.id,
            tipoDoc: c.tipoDoc,
            numero: c.numero,
            titulo: c.titulo,
            data: c.data,
            arquivoPdf: c.arquivoPdf,
            chaveComum: k,
          });
          if (!c.licitacoesVinculadas.some((x) => x.id === lic.id)) {
            c.licitacoesVinculadas.push({
              id: lic.id,
              numero: lic.numero,
              modalidade: lic.modalidade,
              valor: lic.valor,
              vencedor: lic.unidade,
              chaveComum: k,
            });
          }
        }
      }

      for (const ed of diarioByKey.get(k) || []) {
        if (!matchedDiarios.has(ed.id)) {
          const trecho =
            ed.atosComChave.find((a) => a.chaves.includes(k))?.texto ||
            `Edição nº ${ed.edicao} cita ${k}`;
          matchedDiarios.set(ed.id, {
            id: ed.id,
            edicao: ed.edicao,
            data: ed.data,
            pdfUrl: ed.pdfUrl,
            trecho: trecho.slice(0, 260),
            chaveComum: k,
          });
          if (!ed.licitacoesVinculadas.some((x) => x.id === lic.id)) {
            ed.licitacoesVinculadas.push({
              id: lic.id,
              numero: lic.numero,
              chaveComum: k,
            });
          }
        }
      }
    }

    return {
      ...lic,
      chavesProcesso: chaves,
      contratacoesVinculadas: Array.from(matchedCtrs.values()),
      diarioVinculado: Array.from(matchedDiarios.values()),
    };
  });

  for (const c of contratacoes) {
    const seenEd = new Set();
    for (const k of c.chavesProcesso) {
      for (const ed of diarioByKey.get(k) || []) {
        if (seenEd.has(ed.id)) continue;
        seenEd.add(ed.id);
        const trecho =
          ed.atosComChave.find((a) => a.chaves.includes(k))?.texto ||
          `Edição nº ${ed.edicao} cita ${k}`;
        c.diarioVinculado.push({
          id: ed.id,
          edicao: ed.edicao,
          data: ed.data,
          pdfUrl: ed.pdfUrl,
          trecho: trecho.slice(0, 260),
          chaveComum: k,
        });
        if (!ed.contratacoesVinculadas.some((x) => x.id === c.id)) {
          ed.contratacoesVinculadas.push({
            id: c.id,
            tipoDoc: c.tipoDoc,
            numero: c.numero,
            chaveComum: k,
          });
        }
      }
    }
  }

  const licitacoesComContrato = licitacoesEnriquecidas.filter(
    (l) => l.contratacoesVinculadas.length > 0
  ).length;
  const licitacoesComDiario = licitacoesEnriquecidas.filter(
    (l) => l.diarioVinculado.length > 0
  ).length;
  const cadeiaCompleta = licitacoesEnriquecidas.filter(
    (l) => l.contratacoesVinculadas.length > 0 && l.diarioVinculado.length > 0
  ).length;

  const diarioCompacto = diarioEdicoes.map((ed) => ({
    id: ed.id,
    edicao: ed.edicao,
    data: ed.data,
    pdfUrl: ed.pdfUrl,
    totalAtos: ed.totalAtos,
    resumoCurto: ed.resumo.slice(0, 420),
    atosLicitatorios: ed.atosComChave.slice(0, 12).map((a) => a.texto.slice(0, 260)),
    licitacoesVinculadas: ed.licitacoesVinculadas,
    contratacoesVinculadas: ed.contratacoesVinculadas,
  }));

  return {
    licitacoes: licitacoesEnriquecidas,
    contratacoes,
    diarioEdicoes: diarioCompacto,
    estatisticasCruzamento: {
      totalContratacoes: contratacoes.length,
      totalDiarioEdicoes: diarioCompacto.length,
      licitacoesComContrato,
      licitacoesComDiario,
      cadeiaCompleta,
    },
  };
}
