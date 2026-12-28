import fs from 'node:fs';
import path from 'node:path';
import { getCityConfig } from './lib/env.mjs';
import { collectFatorPrefeituraRaw, normalizeFatorPrefeitura } from './lib/adapter-fator.mjs';
import { collectProcedePrefeituraRaw, linkProcurementChain } from './lib/adapter-procede.mjs';

const cwd = process.cwd();
const fromRawFlag = process.argv.includes('--from-raw');
const diarioOnlyFlag = process.argv.includes('--diario-only');

async function main() {
  const cityConfig = getCityConfig(cwd);
  const rawDir = path.join(cwd, 'data', 'raw');
  const rawPath = path.join(rawDir, `${cityConfig.citySlug}-prefeitura-latest.json`);
  const procedeRawPath = path.join(rawDir, `${cityConfig.citySlug}-procede-latest.json`);

  let raw;
  if ((fromRawFlag || diarioOnlyFlag) && fs.existsSync(rawPath)) {
    console.log(`[Prefeitura] Lendo snapshot Fator em ${rawPath}...`);
    raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
  } else {
    try {
      raw = await collectFatorPrefeituraRaw(cityConfig);
      fs.mkdirSync(rawDir, { recursive: true });
      fs.writeFileSync(rawPath, JSON.stringify(raw, null, 2), 'utf8');
      console.log(`[Prefeitura] Snapshot Fator salvo em ${rawPath}`);
    } catch (err) {
      if (fs.existsSync(rawPath)) {
        console.warn(`[Prefeitura] Falha Fator (${err.message}). Usando último snapshot válido.`);
        raw = JSON.parse(fs.readFileSync(rawPath, 'utf8'));
      } else {
        throw err;
      }
    }
  }

  let procedeRaw = null;
  if (fromRawFlag && fs.existsSync(procedeRawPath)) {
    console.log(`[Prefeitura] Lendo snapshot Procede em ${procedeRawPath}...`);
    procedeRaw = JSON.parse(fs.readFileSync(procedeRawPath, 'utf8'));
  } else if (diarioOnlyFlag && fs.existsSync(procedeRawPath)) {
    console.log(`[Prefeitura] Atualizando apenas edições do Diário Oficial...`);
    procedeRaw = JSON.parse(fs.readFileSync(procedeRawPath, 'utf8'));
    const fresh = await collectProcedePrefeituraRaw({ ...cityConfig, _onlyDiario: true });
    procedeRaw.diarioEdicoes = fresh.diarioEdicoes;
    procedeRaw.collectedAt = new Date().toISOString();
    fs.writeFileSync(procedeRawPath, JSON.stringify(procedeRaw, null, 2), 'utf8');
  } else {
    try {
      procedeRaw = await collectProcedePrefeituraRaw(cityConfig);
      fs.mkdirSync(rawDir, { recursive: true });
      fs.writeFileSync(procedeRawPath, JSON.stringify(procedeRaw, null, 2), 'utf8');
      console.log(`[Prefeitura] Snapshot Procede salvo em ${procedeRawPath}`);
    } catch (err) {
      if (fs.existsSync(procedeRawPath)) {
        console.warn(`[Prefeitura] Falha Procede (${err.message}). Usando último snapshot válido.`);
        procedeRaw = JSON.parse(fs.readFileSync(procedeRawPath, 'utf8'));
      } else {
        console.warn(`[Prefeitura] Aviso Procede indisponível: ${err.message}`);
      }
    }
  }

  const outDir = path.join(cwd, 'public', 'data');
  const outPath = path.join(outDir, 'prefeitura.json');
  const prevPublished = fs.existsSync(outPath)
    ? JSON.parse(fs.readFileSync(outPath, 'utf8'))
    : null;

  const base = normalizeFatorPrefeitura(raw, cityConfig);

  // Preserva dados anteriores caso algum sub-endpoint do Fator tenha dado timeout
  const licitacoesFinais =
    base.licitacoes.length > 0 ? base.licitacoes : prevPublished?.licitacoes || [];
  const despesasFinais =
    base.despesas.length > 0 ? base.despesas : prevPublished?.despesas || [];
  const empenhadoFinal = base.resumo.empenhado || prevPublished?.resumo?.empenhado || 0;
  const liquidadoFinal = base.resumo.liquidado || prevPublished?.resumo?.liquidado || 0;
  const pagoFinal = base.resumo.pago || prevPublished?.resumo?.pago || 0;
  const obrasFinal =
    base.resumo.obras?.total > 0
      ? base.resumo.obras
      : prevPublished?.resumo?.obras || base.resumo.obras;

  const linked = linkProcurementChain({
    licitacoes: licitacoesFinais,
    procedeRaw,
    cityConfig,
  });

  const output = {
    meta: {
      ...base.meta,
      portalAtualizadoEm:
        base.meta.portalAtualizadoEm || prevPublished?.meta?.portalAtualizadoEm || '',
      fonte: 'Portal da Transparência da Prefeitura (Fator Sistemas + Procede / Diário Oficial)',
    },
    resumo: {
      ...base.resumo,
      empenhado: empenhadoFinal,
      liquidado: liquidadoFinal,
      pago: pagoFinal,
      obras: obrasFinal,
      totalLicitacoes: linked.licitacoes.length,
      totalDespesas: despesasFinais.length,
      totalContratos: linked.estatisticasCruzamento.totalContratacoes,
      totalDiarioEdicoes: linked.estatisticasCruzamento.totalDiarioEdicoes,
      licitacoesComContrato: linked.estatisticasCruzamento.licitacoesComContrato,
      licitacoesComDiario: linked.estatisticasCruzamento.licitacoesComDiario,
      cadeiaCompleta: linked.estatisticasCruzamento.cadeiaCompleta,
    },
    licitacoes: linked.licitacoes,
    contratacoes: linked.contratacoes,
    diarioEdicoes: linked.diarioEdicoes,
    despesas: despesasFinais,
  };

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf8');

  console.log('\n[Prefeitura] Cruzamento concluído com sucesso!');
  console.log(`  Arquivo: ${outPath}`);
  console.log(`  Resumo:`, output.resumo);
}

main().catch((err) => {
  console.error('[Prefeitura] Erro:', err);
  process.exit(1);
});
