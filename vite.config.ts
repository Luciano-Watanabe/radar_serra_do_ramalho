import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const REQUIRED_VARS = [
  'CITY_NAME',
  'CITY_UF',
  'CITY_SLUG',
  'SITE_NAME',
  'SOURCE_TYPE',
  'CAMARA_URL',
  'PLACES_LABEL',
  'LEGISLATURE_START',
] as const;

const VALID_SOURCE_TYPES = ['sapl', 'betha-diario', 'sai', 'outro'];

function loadAndValidateCityConfig(mode: string) {
  const env = loadEnv(mode, process.cwd(), '');
  const get = (key: string) => (env[key] ?? process.env[key] ?? '').trim();

  const missing = REQUIRED_VARS.filter((k) => !get(k));
  if (missing.length > 0) {
    throw new Error(
      `\n[Radar da Câmara] Build abortada — variáveis obrigatórias ausentes no .env:\n  - ${missing.join('\n  - ')}\nConsulte .env.example para preencher a configuração da cidade.\n`
    );
  }

  const sourceType = get('SOURCE_TYPE');
  if (!VALID_SOURCE_TYPES.includes(sourceType)) {
    throw new Error(
      `\n[Radar da Câmara] SOURCE_TYPE inválido: "${sourceType}". Use um de: ${VALID_SOURCE_TYPES.join(', ')}.\n`
    );
  }

  if (sourceType === 'sapl' && !get('SAPL_URL')) {
    throw new Error(
      `\n[Radar da Câmara] SOURCE_TYPE=sapl exige a variável SAPL_URL preenchida.\n`
    );
  }

  const places = get('PLACES')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    cityName: get('CITY_NAME'),
    cityUf: get('CITY_UF'),
    citySlug: get('CITY_SLUG'),
    siteName: get('SITE_NAME'),
    sourceType,
    camaraUrl: get('CAMARA_URL'),
    prefeituraUrl: get('PREFEITURA_URL'),
    transparenciaUrl: get('TRANSPARENCIA_URL'),
    diarioUrl: get('DIARIO_URL'),
    saplUrl: get('SAPL_URL'),
    placesLabel: get('PLACES_LABEL'),
    places,
    legislatureStart: get('LEGISLATURE_START'),
  };
}

function htmlEnvPlugin(config: ReturnType<typeof loadAndValidateCityConfig>): Plugin {
  return {
    name: 'radar-html-env',
    transformIndexHtml(html) {
      return html
        .replace(/__SITE_NAME__/g, config.siteName)
        .replace(/__CITY_NAME__/g, config.cityName)
        .replace(/__CITY_UF__/g, config.cityUf);
    },
  };
}

export default defineConfig(({ mode }) => {
  const cityConfig = loadAndValidateCityConfig(mode);
  return {
    plugins: [react(), htmlEnvPlugin(cityConfig)],
    define: {
      __CITY_CONFIG__: JSON.stringify(cityConfig),
    },
    server: {
      port: 5173,
      host: true,
    },
  };
});
