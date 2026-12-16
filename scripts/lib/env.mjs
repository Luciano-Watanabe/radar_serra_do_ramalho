import fs from 'node:fs';
import path from 'node:path';

export function loadDotEnv(cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env');
  const parsed = {};
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      parsed[key] = val;
    }
  }
  return { ...parsed, ...process.env };
}

export function getCityConfig(cwd = process.cwd()) {
  const env = loadDotEnv(cwd);
  const get = (k) => (env[k] ?? '').trim();

  const required = [
    'CITY_NAME',
    'CITY_UF',
    'CITY_SLUG',
    'SITE_NAME',
    'SOURCE_TYPE',
    'CAMARA_URL',
    'PLACES_LABEL',
    'LEGISLATURE_START',
  ];

  const missing = required.filter((k) => !get(k));
  if (missing.length > 0) {
    throw new Error(
      `Variáveis obrigatórias ausentes no .env: ${missing.join(', ')}`
    );
  }

  return {
    cityName: get('CITY_NAME'),
    cityUf: get('CITY_UF'),
    citySlug: get('CITY_SLUG'),
    cityIbge: get('CITY_IBGE'),
    gcpProjectId: get('GCP_PROJECT_ID'),
    siteName: get('SITE_NAME'),
    sourceType: get('SOURCE_TYPE'),
    camaraUrl: get('CAMARA_URL'),
    prefeituraUrl: get('PREFEITURA_URL'),
    prefeituraCnpj: get('PREFEITURA_CNPJ'),
    prefeituraFatorId: get('PREFEITURA_FATOR_ID'),
    prefeituraProcedeSlug: get('PREFEITURA_PROCEDE_SLUG'),
    transparenciaUrl: get('TRANSPARENCIA_URL'),
    diarioUrl: get('DIARIO_URL'),
    saplUrl: get('SAPL_URL'),
    placesLabel: get('PLACES_LABEL'),
    places: get('PLACES')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    legislatureStart: get('LEGISLATURE_START'),
  };
}
