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

  const base = normalizeFatorPrefeitura(raw, cityConfig);
  const linked = linkProcurementChain({
    licitacoes: base.licitacoes,
    procedeRaw,
    cityConfig,
  });

  const output = {
    meta: {
      ...base.meta,
      fonte: 'Portal da Transparência da Prefeitura (Fator Sistemas + Procede / Diário Oficial)',
    },
    resumo: {
      ...base.resumo,
      totalContratos: linked.estatisticasCruzamento.totalContratacoes,
      totalDiarioEdicoes: linked.estatisticasCruzamento.totalDiarioEdicoes,
      licitacoesComContrato: linked.estatisticasCruzamento.licitacoesComContrato,
      licitacoesComDiario: linked.estatisticasCruzamento.licitacoesComDiario,
      cadeiaCompleta: linked.estatisticasCruzamento.cadeiaCompleta,
    },
    licitacoes: linked.licitacoes,
    contratacoes: linked.contratacoes,
    diarioEdicoes: linked.diarioEdicoes,
    despesas: base.despesas,
  };

  const outDir = path.join(cwd, 'public', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'prefeitura.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf8');

  console.log('\n[Prefeitura] Cruzamento concluído com sucesso!');
  console.log(`  Arquivo: ${outPath}`);
  console.log(`  Resumo:`, output.resumo);
}

main().catch((err) => {
  console.error('[Prefeitura] Erro:', err);
  process.exit(1);
});
