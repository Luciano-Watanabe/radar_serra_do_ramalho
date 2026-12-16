import fs from 'node:fs';
import path from 'node:path';
import { getCityConfig } from './lib/env.mjs';
import {
  cleanAuthorRaw,
  cleanWhitespace,
  normalizeKey,
  slugify,
  toTitleCasePt,
} from './lib/normalize.mjs';
import { buildJustificativa, classifyProposal, classifyThemes, extractPlaces } from './lib/classify.mjs';
import { collectSaiRaw, normalizeSaiRaw } from './lib/adapter-sai.mjs';
import { collectSaplRaw, normalizeSaplRaw } from './lib/adapter-sapl.mjs';

const cwd = process.cwd();
const fromRawFlag = process.argv.includes('--from-raw');

function loadCityMetadata(citySlug) {
  const metaPath = path.join(cwd, 'config', 'cities', `${citySlug}.json`);
  if (fs.existsSync(metaPath)) {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  }
  return null;
}

function buildAuthorResolver(cityMeta, parlamentaresRaw) {
  const registry = new Map(); // slug -> vereador entry
  const aliasToSlug = new Map(); // normalized alias -> slug

  // 1. Seed from optional city metadata (e.g. Serra do Ramalho 2025-2028)
  for (const v of cityMeta?.vereadores || []) {
    const slug = slugify(v.nomePublico || v.nomeCivil);
    registry.set(slug, {
      slug,
      nome: v.nomePublico || v.nomeCivil,
      nomeCivil: v.nomeCivil || v.nomePublico,
      partido: v.partido || 'Sem partido',
      agrovilaBase: v.agrovilaBase || '',
      atual: v.atual !== false,
      foto: v.foto || '',
      linkOficial: v.linkOficial || '',
    });
    for (const alias of [v.nomePublico, v.nomeCivil, ...(v.aliases || [])]) {
      if (alias) aliasToSlug.set(normalizeKey(alias), slug);
    }
  }

  // 2. Merge parlamentares returned by API
  for (const p of parlamentaresRaw || []) {
    const clean = cleanAuthorRaw(p.nome);
    if (!clean) continue;
    const key = normalizeKey(clean);
    const existingSlug = aliasToSlug.get(key);
    if (existingSlug) {
      const entry = registry.get(existingSlug);
      if (p.partido && entry.partido === 'Sem partido') entry.partido = p.partido;
      if (p.foto && !entry.foto) entry.foto = p.foto;
      if (p.linkOficial && !entry.linkOficial) entry.linkOficial = p.linkOficial;
    } else {
      const slug = slugify(clean);
      if (!registry.has(slug)) {
        registry.set(slug, {
          slug,
          nome: toTitleCasePt(clean),
          nomeCivil: toTitleCasePt(clean),
          partido: p.partido || 'Mandato anterior',
          agrovilaBase: '',
          atual: cityMeta ? false : true,
          foto: p.foto || '',
          linkOficial: p.linkOficial || '',
        });
      }
      aliasToSlug.set(key, slug);
    }
  }

  function resolveRawAuthors(autoresRaw = []) {
    const matched = [];
    const seen = new Set();

    for (const rawItem of autoresRaw) {
      const cleaned = cleanAuthorRaw(rawItem);
      if (!cleaned) continue;
      // Handle comma-separated co-authors: "FULANO, BELTRANO, CICLANO"
      const parts = cleaned.split(/\s*,\s*|\s+e\s+(?=[A-Z]{3,})/).map(cleanAuthorRaw).filter(Boolean);
      for (const part of parts) {
        const k = normalizeKey(part);
        if (!k || k === 'poder executivo' || k === 'mesa diretora' || k === 'camara municipal') {
          continue;
        }
        let slug = aliasToSlug.get(k);
        // Fuzzy partial match for minor typos in official records (e.g. "HUDSON SILVA SANTOS" vs "HUDSON SILVA SALTOS")
        if (!slug) {
          const tokens = k.split(' ').filter((t) => t.length > 2);
          for (const [aliasKey, candidateSlug] of aliasToSlug.entries()) {
            const aliasTokens = aliasKey.split(' ').filter((t) => t.length > 2);
            const overlap = tokens.filter((t) => aliasTokens.includes(t)).length;
            if (tokens.length >= 2 && overlap >= Math.min(tokens.length, aliasTokens.length) - 1 && overlap >= 2) {
              slug = candidateSlug;
              aliasToSlug.set(k, slug);
              break;
            }
          }
        }
        if (!slug && part.length >= 5) {
          slug = slugify(part);
          if (!registry.has(slug)) {
            registry.set(slug, {
              slug,
              nome: toTitleCasePt(part),
              nomeCivil: toTitleCasePt(part),
              partido: cityMeta ? 'Mandato anterior' : 'Sem partido',
              agrovilaBase: '',
              atual: cityMeta ? false : true,
              foto: '',
              linkOficial: '',
            });
          }
          aliasToSlug.set(k, slug);
        }
        if (slug && !seen.has(slug)) {
          seen.add(slug);
          matched.push(slug);
        }
      }
    }

    return matched;
  }

  return { registry, resolveRawAuthors };
}

async function main() {
  const cityConfig = getCityConfig(cwd);
  const cityMeta = loadCityMetadata(cityConfig.citySlug);
  const rawDir = path.join(cwd, 'data', 'raw');
  const rawPath = path.join(rawDir, `${cityConfig.citySlug}-latest.json`);

  let raw;
  if (fromRawFlag && fs.existsSync(rawPath)) {
    console.log(`[Coletor] Lendo snapshot bruto salvo em ${rawPath}...`);
    raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
  } else {
    try {
      if (cityConfig.sourceType === 'sapl') {
        raw = await collectSaplRaw(cityConfig);
      } else {
        raw = await collectSaiRaw(cityConfig);
      }
      fs.mkdirSync(rawDir, { recursive: true });
      fs.writeFileSync(rawPath, JSON.stringify(raw, null, 2), 'utf8');
      console.log(`[Coletor] Snapshot bruto salvo em ${rawPath}`);
    } catch (err) {
      if (fs.existsSync(rawPath)) {
        console.warn(`[Coletor] Falha na API (${err.message}). Usando última coleta boa.`);
        raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
      } else {
        throw err;
      }
    }
  }

  const normalized =
    raw.source === 'sapl'
      ? normalizeSaplRaw(raw, cityConfig)
      : normalizeSaiRaw(raw, cityConfig);

  const { registry, resolveRawAuthors } = buildAuthorResolver(
    cityMeta,
    normalized.parlamentaresRaw
  );

  const legislatureStartYear = Number(cityConfig.legislatureStart.slice(0, 4)) || 2025;

  // Classify every proposal, extract places, themes, and justification
  const propostas = normalized.proposals.map((p) => {
    const places = extractPlaces(p.ementa, cityConfig.places);
    const { categoria, regra } = classifyProposal({
      tipoOriginal: p.tipoOriginal,
      ementa: p.ementa,
      places,
    });
    const temas = classifyThemes({
      tipoOriginal: p.tipoOriginal,
      ementa: p.ementa,
      categoria,
    });
    const justificativa = buildJustificativa({
      ementa: p.ementa,
      justificativaOficial: p.justificativaOficial || '',
      tipoOriginal: p.tipoOriginal,
      categoria,
      lugares: places.map((pl) => pl.label),
      temas,
      situacao: p.situacao,
    });
    const autorSlugs = resolveRawAuthors(p.autoresRaw);
    const autoresNomes =
      autorSlugs.length > 0
        ? autorSlugs.map((s) => registry.get(s)?.nome || s)
        : p.autoresRaw.length > 0
          ? p.autoresRaw.map(cleanWhitespace)
          : ['Câmara Municipal'];

    return {
      id: p.id,
      tipoOriginal: p.tipoOriginal,
      numero: p.numero,
      ano: p.ano,
      data: p.data || '',
      dataExata: Boolean(p.dataExata && p.data),
      ementa: p.ementa,
      justificativa: justificativa.texto,
      justificativaOrigem: justificativa.origem,
      categoria,
      regra,
      temas,
      lugares: places.map((pl) => pl.label),
      lugaresKeys: places.map((pl) => pl.key),
      autoresSlugs: autorSlugs,
      autoresNomes,
      situacao: p.situacao,
      linkOficial: p.linkOficial,
      fonte: p.fonte,
      legislaturaAtual: p.ano >= legislatureStartYear,
    };
  });

  // Sort newest first
  propostas.sort((a, b) => {
    if (b.ano !== a.ano) return b.ano - a.ano;
    if (b.data !== a.data) return String(b.data).localeCompare(String(a.data));
    return String(b.numero).localeCompare(String(a.numero));
  });

  // Aggregate per-vereador stats
  const vereadoresMap = new Map();
  for (const [slug, info] of registry.entries()) {
    vereadoresMap.set(slug, {
      ...info,
      linkOficial:
        info.linkOficial ||
        `${(cityConfig.transparenciaUrl || cityConfig.camaraUrl).replace(/\/$/, '')}/indicacao-requerimento`,
      totais: { total: 0, pedido: 0, cobranca: 0, homenagem: 0, lei: 0, outros: 0 },
      totaisMandatoAtual: { total: 0, pedido: 0, cobranca: 0, homenagem: 0, lei: 0, outros: 0 },
      percentualTrabalho: 0,
      percentualTrabalhoMandatoAtual: 0,
    });
  }

  for (const prop of propostas) {
    for (const slug of prop.autoresSlugs) {
      const v = vereadoresMap.get(slug);
      if (!v) continue;
      v.totais.total++;
      v.totais[prop.categoria]++;
      if (prop.legislaturaAtual) {
        v.totaisMandatoAtual.total++;
        v.totaisMandatoAtual[prop.categoria]++;
      }
    }
  }

  for (const v of vereadoresMap.values()) {
    const trab = v.totais.pedido + v.totais.cobranca + v.totais.lei;
    const base = trab + v.totais.homenagem;
    v.percentualTrabalho = base > 0 ? Math.round((trab / base) * 100) : 0;

    const trabAt =
      v.totaisMandatoAtual.pedido +
      v.totaisMandatoAtual.cobranca +
      v.totaisMandatoAtual.lei;
    const baseAt = trabAt + v.totaisMandatoAtual.homenagem;
    v.percentualTrabalhoMandatoAtual = baseAt > 0 ? Math.round((trabAt / baseAt) * 100) : 0;
  }

  const vereadores = Array.from(vereadoresMap.values()).sort((a, b) => {
    if (a.atual !== b.atual) return a.atual ? -1 : 1;
    if (b.totaisMandatoAtual.total !== a.totaisMandatoAtual.total) {
      return b.totaisMandatoAtual.total - a.totaisMandatoAtual.total;
    }
    return b.totais.total - a.totais.total;
  });

  // Repeated places ("O problema que não some"): 2+ pedido/cobranca proposals referencing the same normalized place
  const placeBuckets = new Map();
  for (const prop of propostas) {
    if (prop.categoria !== 'pedido' && prop.categoria !== 'cobranca') continue;
    for (let i = 0; i < prop.lugaresKeys.length; i++) {
      const key = prop.lugaresKeys[i];
      const label = prop.lugares[i];
      if (!placeBuckets.has(key)) {
        placeBuckets.set(key, { key, lugar: label, total: 0, propostasIds: [], anos: new Set(), autores: new Set() });
      }
      const bucket = placeBuckets.get(key);
      bucket.total++;
      bucket.propostasIds.push(prop.id);
      if (prop.ano) bucket.anos.add(prop.ano);
      for (const a of prop.autoresNomes) bucket.autores.add(a);
    }
  }

  const repetidos = Array.from(placeBuckets.values())
    .filter((b) => b.total >= 2)
    .map((b) => ({
      key: b.key,
      lugar: b.lugar,
      total: b.total,
      anos: Array.from(b.anos).sort((a, b) => a - b),
      autoresCount: b.autores.size,
      propostasIds: b.propostasIds,
    }))
    .sort((a, b) => b.total - a.total || a.lugar.localeCompare(b.lugar));

  // Global summary counters (mandato atual + histórico completo)
  const summarize = (list) => {
    const counts = { total: list.length, pedido: 0, cobranca: 0, homenagem: 0, lei: 0, outros: 0 };
    for (const p of list) counts[p.categoria]++;
    return counts;
  };

  const anosDisponiveis = Array.from(new Set(propostas.map((p) => p.ano).filter(Boolean))).sort(
    (a, b) => b - a
  );

  const lugaresIndex = Array.from(placeBuckets.values())
    .map((b) => ({ key: b.key, lugar: b.lugar, total: b.total }))
    .sort((a, b) => b.total - a.total || a.lugar.localeCompare(b.lugar));

  const themeBuckets = new Map();
  for (const prop of propostas) {
    for (const t of prop.temas) {
      if (!themeBuckets.has(t.id)) {
        themeBuckets.set(t.id, { id: t.id, label: t.label, total: 0, totalMandatoAtual: 0 });
      }
      const tb = themeBuckets.get(t.id);
      tb.total++;
      if (prop.legislaturaAtual) tb.totalMandatoAtual++;
    }
  }
  const temasIndex = Array.from(themeBuckets.values()).sort(
    (a, b) => b.totalMandatoAtual - a.totalMandatoAtual || b.total - a.total
  );

  const output = {
    meta: {
      cityName: cityConfig.cityName,
      cityUf: cityConfig.cityUf,
      citySlug: cityConfig.citySlug,
      siteName: cityConfig.siteName,
      sourceType: cityConfig.sourceType,
      sourceAdapter: raw.source,
      orgaoNome: raw.orgao?.des_nome_org || `Câmara Municipal de ${cityConfig.cityName}`,
      collectedAt: raw.collectedAt || new Date().toISOString(),
      legislatureStart: cityConfig.legislatureStart,
      legislaturaLabel: cityMeta?.legislatura || `${legislatureStartYear}–${legislatureStartYear + 3}`,
      totalCadeiras: cityMeta?.totalCadeiras || vereadores.filter((v) => v.atual).length,
      placesLabel: cityConfig.placesLabel,
      anosDisponiveis,
      transparenciaNotas: cityMeta?.transparenciaNotas || [],
    },
    resumo: {
      mandatoAtual: summarize(propostas.filter((p) => p.legislaturaAtual)),
      historico: summarize(propostas),
    },
    vereadores,
    repetidos,
    lugaresIndex,
    temasIndex,
    propostas: propostas.map(({ lugaresKeys, ...rest }) => rest),
  };

  const outDir = path.join(cwd, 'public', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'dados.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf8');

  console.log('\n[Coletor] Concluído com sucesso!');
  console.log(`  Arquivo: ${outPath}`);
  console.log(`  Propostas totais: ${output.resumo.historico.total} (Mandato atual ${legislatureStartYear}+: ${output.resumo.mandatoAtual.total})`);
  console.log(`  Distribuição histórica:`, output.resumo.historico);
  console.log(`  Distribuição mandato atual:`, output.resumo.mandatoAtual);
  console.log(`  Vereadores: ${vereadores.length} (${vereadores.filter((v) => v.atual).length} da legislatura atual)`);
  console.log(`  Lugares com pedidos repetidos: ${repetidos.length}`);
}

main().catch((err) => {
  console.error('[Coletor] Erro:', err);
  process.exit(1);
});
