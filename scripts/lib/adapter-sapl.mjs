import { cleanWhitespace, formatEmenta } from './normalize.mjs';

const USER_AGENT = 'RadarCamara/1.0 (projeto civico de transparencia legislativa)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchPaginated(baseUrl, path, maxPages = 40) {
  const results = [];
  let nextUrl = `${baseUrl.replace(/\/$/, '')}${path}`;
  let page = 0;

  while (nextUrl && page < maxPages) {
    page++;
    const res = await fetch(nextUrl, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`SAPL HTTP ${res.status} em ${nextUrl}`);
    }
    const data = await res.json();
    if (Array.isArray(data.results)) {
      results.push(...data.results);
    }
    nextUrl = data.pagination?.links?.next || data.next || null;
    if (nextUrl) await sleep(350);
  }
  return results;
}

export async function collectSaplRaw(cityConfig) {
  const baseUrl = cityConfig.saplUrl.replace(/\/$/, '');
  const startYear = Number(cityConfig.legislatureStart.slice(0, 4)) || new Date().getFullYear();

  console.log(`[SAPL] Coletando parlamentares de ${baseUrl}...`);
  const parlamentares = await fetchPaginated(baseUrl, '/api/parlamentares/parlamentar/?page_size=100');

  console.log(`[SAPL] Coletando filiações...`);
  const filiacoes = await fetchPaginated(baseUrl, '/api/parlamentares/filiacao/?page_size=100');

  console.log(`[SAPL] Coletando matérias a partir de ${startYear}...`);
  const materias = await fetchPaginated(
    baseUrl,
    `/api/materia/materialegislativa/?ano__gte=${startYear}&page_size=100`,
    60
  );

  console.log(`[SAPL] Coletando tipos de matéria...`);
  const tipos = await fetchPaginated(baseUrl, '/api/materia/tipomaterialegislativa/?page_size=100');

  return {
    source: 'sapl',
    collectedAt: new Date().toISOString(),
    baseUrl,
    parlamentares,
    filiacoes,
    materias,
    tipos,
  };
}

export function normalizeSaplRaw(raw) {
  const baseUrl = raw.baseUrl || '';
  const tipoMap = new Map((raw.tipos || []).map((t) => [t.id, t.descricao || t.sigla || 'Matéria']));
  const filiacaoByParl = new Map();
  for (const f of raw.filiacoes || []) {
    if (!f.data_desfiliacao) {
      filiacaoByParl.set(f.parlamentar, f.partido_str || f.__str__ || '');
    }
  }

  const parlById = new Map();
  const parlamentaresRaw = (raw.parlamentares || []).map((p) => {
    const obj = {
      id: String(p.id),
      nome: cleanWhitespace(p.nome_parlamentar || p.nome_completo || ''),
      partido: cleanWhitespace(filiacaoByParl.get(p.id) || ''),
      foto: p.fotografia || '',
      linkOficial: `${baseUrl}/parlamentar/${p.id}`,
    };
    parlById.set(p.id, obj);
    return obj;
  });

  const proposals = (raw.materias || [])
    .map((m) => {
      const tipoOriginal = tipoMap.get(m.tipo) || m.tipo_str || 'Matéria';
      const ementa = formatEmenta(m.ementa || '');
      if (!ementa) return null;
      const autoresRaw = Array.isArray(m.autores)
        ? m.autores.map((a) => (typeof a === 'object' ? a.__str__ || a.nome : String(a)))
        : [];
      return {
        id: `sapl-${m.id}`,
        tipoOriginal,
        numero: `${tipoOriginal} nº ${m.numero}/${m.ano}`,
        ano: Number(m.ano) || 0,
        data: m.data_apresentacao || `${m.ano}-01-01`,
        ementa,
        autoresRaw,
        situacao: m.em_tramitacao ? 'Em tramitação' : 'Tramitação encerrada',
        linkOficial: `${baseUrl}/materia/${m.id}`,
        fonte: 'SAPL da Câmara Municipal',
      };
    })
    .filter(Boolean);

  return { proposals, parlamentaresRaw };
}
