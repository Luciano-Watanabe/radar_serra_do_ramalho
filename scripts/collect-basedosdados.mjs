import fs from 'node:fs';
import path from 'node:path';
import { BigQuery } from '@google-cloud/bigquery';
import { getCityConfig } from './lib/env.mjs';
import { normalizeKey } from './lib/normalize.mjs';

const cwd = process.cwd();

async function safeQuery(bigquery, label, query, params) {
  try {
    console.log(`[BaseDosDados] Consultando ${label}...`);
    const [rows] = await bigquery.query({
      query,
      params,
      location: 'US',
    });
    console.log(`[BaseDosDados] ${label}: ${rows.length} registros`);
    return rows;
  } catch (err) {
    console.warn(`[BaseDosDados] Aviso em ${label}: ${err.message}`);
    return [];
  }
}

async function main() {
  const cityConfig = getCityConfig(cwd);
  const idMunicipio = cityConfig.cityIbge;
  const projectId = cityConfig.gcpProjectId;

  if (!idMunicipio) {
    throw new Error('Defina CITY_IBGE (código IBGE de 7 dígitos) no .env.');
  }
  if (!projectId) {
    throw new Error('Defina GCP_PROJECT_ID no .env (ex.: autoantigravity).');
  }

  const bigquery = new BigQuery({ projectId });
  const params = { id_municipio: String(idMunicipio) };

  const populacaoRows = await safeQuery(
    bigquery,
    'IBGE População',
    `SELECT ano, populacao
     FROM \`basedosdados.br_ibge_populacao.municipio\`
     WHERE id_municipio = @id_municipio
     ORDER BY ano DESC
     LIMIT 5`,
    params
  );

  const pibRows = await safeQuery(
    bigquery,
    'IBGE PIB Municipal',
    `SELECT ano, pib, impostos_liquidos, va, va_agropecuaria, va_industria, va_servicos, va_adespss
     FROM \`basedosdados.br_ibge_pib.municipio\`
     WHERE id_municipio = @id_municipio
     ORDER BY ano DESC
     LIMIT 5`,
    params
  );

  const siconfiRows = await safeQuery(
    bigquery,
    'SICONFI Despesas por Função',
    `WITH ultimo_ano AS (
       SELECT MAX(ano) AS ano
       FROM \`basedosdados.br_me_siconfi.municipio_despesas_funcao\`
       WHERE id_municipio = @id_municipio AND estagio = 'Despesas Pagas'
     )
     SELECT d.ano, d.conta AS funcao, SUM(d.valor) AS valor_pago
     FROM \`basedosdados.br_me_siconfi.municipio_despesas_funcao\` d
     JOIN ultimo_ano u ON d.ano = u.ano
     WHERE d.id_municipio = @id_municipio
       AND d.estagio = 'Despesas Pagas'
       AND d.conta IS NOT NULL
     GROUP BY d.ano, d.conta
     HAVING SUM(d.valor) > 0
     ORDER BY valor_pago DESC
     LIMIT 15`,
    params
  );

  const idebRows = await safeQuery(
    bigquery,
    'INEP IDEB',
    `SELECT ano, ensino, anos_escolares, ideb, nota_saeb_matematica, nota_saeb_lingua_portuguesa
     FROM \`basedosdados.br_inep_ideb.municipio\`
     WHERE id_municipio = @id_municipio AND rede = 'municipal'
     ORDER BY ano DESC, anos_escolares ASC
     LIMIT 10`,
    params
  );

  const tseEleitosRows = await safeQuery(
    bigquery,
    'TSE Eleições 2024',
    `SELECT ano, cargo, sigla_partido, resultado, numero_candidato, SUM(votos) AS votos
     FROM \`basedosdados.br_tse_eleicoes.resultados_candidato\`
     WHERE id_municipio = @id_municipio
       AND ano = 2024
       AND resultado IN ('eleito', 'eleito por qp', 'eleito por media')
     GROUP BY ano, cargo, sigla_partido, resultado, numero_candidato
     ORDER BY cargo, votos DESC`,
    params
  );

  const tseDoadoresRows = await safeQuery(
    bigquery,
    'TSE Receitas de Campanha 2024',
    `SELECT nome_doador, cpf_cnpj_doador, sigla_partido, cargo, SUM(valor_receita) AS total_doado
     FROM \`basedosdados.br_tse_eleicoes.receitas_candidato\`
     WHERE id_municipio = @id_municipio
       AND ano = 2024
       AND nome_doador IS NOT NULL
     GROUP BY nome_doador, cpf_cnpj_doador, sigla_partido, cargo
     ORDER BY total_doado DESC
     LIMIT 60`,
    params
  );

  const cruzamentoDoadores = [];
  const prefPath = path.join(cwd, 'public', 'data', 'prefeitura.json');
  if (fs.existsSync(prefPath) && tseDoadoresRows.length > 0) {
    const pref = JSON.parse(fs.readFileSync(prefPath, 'utf8'));
    const vencedores = (pref.licitacoes || [])
      .map((l) => ({
        numero: l.numero,
        valor: l.valor,
        vencedor: String(l.unidade || '').replace(/^Vencedor:\s*/i, '').trim(),
      }))
      .filter((v) => v.vencedor && v.vencedor.length >= 6);

    for (const doador of tseDoadoresRows) {
      const dNorm = normalizeKey(doador.nome_doador || '');
      if (dNorm.length < 6) continue;
      for (const v of vencedores) {
        const vNorm = normalizeKey(v.vencedor);
        if (vNorm && (vNorm.includes(dNorm) || dNorm.includes(vNorm))) {
          cruzamentoDoadores.push({
            doador: doador.nome_doador,
            partido: doador.sigla_partido,
            cargo: doador.cargo,
            totalDoado: Number(doador.total_doado) || 0,
            licitacao: v.numero,
            valorLicitacao: v.valor,
            vencedor: v.vencedor,
          });
        }
      }
    }
  }

  const popMaisRecente = populacaoRows[0] || null;
  const pibMaisRecente = pibRows[0] || null;
  const pibPerCapita =
    popMaisRecente?.populacao && pibMaisRecente?.pib
      ? Math.round(Number(pibMaisRecente.pib) / Number(popMaisRecente.populacao))
      : null;

  const output = {
    meta: {
      cityName: cityConfig.cityName,
      cityUf: cityConfig.cityUf,
      idMunicipio,
      gcpProjectId: projectId,
      collectedAt: new Date().toISOString(),
      fonte: 'Base dos Dados (basedosdados.org via Google BigQuery)',
    },
    ibge: {
      populacaoAtual: popMaisRecente
        ? { ano: Number(popMaisRecente.ano), valor: Number(popMaisRecente.populacao) }
        : null,
      pibAtual: pibMaisRecente
        ? {
            ano: Number(pibMaisRecente.ano),
            valorReais: Number(pibMaisRecente.pib),
            perCapitaEstimado: pibPerCapita,
          }
        : null,
      seriePopulacao: populacaoRows.map((r) => ({
        ano: Number(r.ano),
        populacao: Number(r.populacao),
      })),
    },
    siconfi: {
      ano: siconfiRows[0]?.ano ? Number(siconfiRows[0].ano) : null,
      despesasPorFuncao: siconfiRows.map((r) => ({
        funcao: String(r.funcao || ''),
        valorPago: Number(r.valor_pago) || 0,
      })),
    },
    ideb: idebRows.map((r) => ({
      ano: Number(r.ano),
      ensino: String(r.ensino || ''),
      anosEscolares: String(r.anos_escolares || ''),
      ideb: r.ideb != null ? Number(r.ideb) : null,
    })),
    tse: {
      eleitos2024: tseEleitosRows.map((r) => ({
        cargo: String(r.cargo || ''),
        partido: String(r.sigla_partido || ''),
        resultado: String(r.resultado || ''),
        numero: String(r.numero_candidato || ''),
        votos: Number(r.votos) || 0,
      })),
      totalDoadoresAnalisados: tseDoadoresRows.length,
      cruzamentoDoadoresContratados: cruzamentoDoadores,
    },
  };

  const outDir = path.join(cwd, 'public', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'contexto.json');
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2), 'utf8');

  console.log('\n[BaseDosDados] Concluído com sucesso!');
  console.log(`  Arquivo: ${outPath}`);
  console.log(`  População:`, output.ibge.populacaoAtual);
  console.log(`  SICONFI funções:`, output.siconfi.despesasPorFuncao.length);
  console.log(`  IDEB registros:`, output.ideb.length);
  console.log(`  Cruzamentos doadores × licitações:`, cruzamentoDoadores.length);
}

main().catch((err) => {
  console.error('\n[BaseDosDados] Erro:', err.message);
  if (/Could not load the default credentials|UNAUTHENTICATED/i.test(err.message)) {
    console.error(
      '\nRode no terminal:\n  gcloud auth application-default login\n  gcloud auth application-default set-quota-project autoantigravity\n'
    );
  }
  process.exit(1);
});
