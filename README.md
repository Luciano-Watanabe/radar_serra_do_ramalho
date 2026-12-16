# Radar da Câmara

Painel público de transparência legislativa municipal — configurável por `.env` para qualquer cidade brasileira (SAPL Interlegis ou Portal da Transparência SAI/io.org.br).

Cidade piloto configurada: **Serra do Ramalho/BA** (legislatura 2025–2028).

## Como rodar localmente

```bash
cp .env.example .env
npm install
npm run collect
npm run dev
```

## Build de produção

A build valida todas as variáveis obrigatórias do `.env` e aborta com mensagem clara se alguma estiver faltando:

```bash
npm run build
```

## Replicar para outra cidade

1. Copie `.env.example` para `.env` (ou configure as variáveis no projeto da Vercel).
2. Defina `SOURCE_TYPE=sapl` (com `SAPL_URL`) ou `SOURCE_TYPE=betha-diario` (com `TRANSPARENCIA_URL`).
3. Preencha `PLACES_LABEL` (`bairro`, `agrovila` ou `localidade`) e o dicionário `PLACES`.
4. Rode `npm run collect` e `npm run build`.
