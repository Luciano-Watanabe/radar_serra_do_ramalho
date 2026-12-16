# Radar da Câmara — plano detalhado de construção

Modelo: Radar PTlândia (Hortolândia/SP) · objetivo: replicar para várias cidades

## 1\. O que o site entrega (escopo funcional)

### Home

- Contadores do mandato/ano: total de propostas, pedidos no bairro, cobranças, homenagens, leis  
- Busca por bairro ou rua ("o que pediram pelo seu bairro?"): lista os pedidos daquele lugar, com vereador, data e link oficial  
- "O problema que não some": logradouros com pedidos repetidos, ordenados por nº de repetições, com os pedidos abertos um a um  
- "Homenagem ou trabalho?": ranking dos vereadores pela composição das propostas (pedido/cobrança × homenagem)

### Vereadores

- Lista dos vereadores com foto, partido, busca por nome, filtro por partido e ordenação (total, pedidos, homenagens, % trabalho)  
- Ficha individual (crachá): contadores por tipo, lista completa das propostas com filtro por tipo/ano, link para a ficha oficial no SAPL

### Metodologia / transparência

- De onde vêm os números (SAPL da Câmara, link direto)  
- Regra de classificação publicada, igual para todos  
- Ressalvas: pedido não é obra feita; pedido repetido não prova omissão da Prefeitura; erro se corrige na fonte e reflete aqui  
- Data/hora da última coleta visível no topo

### Extras (fase 2\)

- Presença em sessões e votações nominais (SAPL tem)  
- Emendas impositivas por vereador/área (se a Câmara publicar)  
- PWA instalável, compartilhamento por WhatsApp de cada cartão  
- Alertas por bairro (assinar um bairro e receber novidades)

## 2\. Fonte de dados: SAPL

- SAPL \= Sistema de Apoio ao Processo Legislativo (Interlegis/Senado), open source, usado por 1.700+ câmaras municipais.  
- Cada casa tem seu endereço: `sapl.<cidade>.<uf>.leg.br` (ex.: sapl.hortolandia.sp.leg.br).  
- API REST aberta (Django REST): endpoints típicos  
  - `/api/materia/materialegislativa/` — matérias (indicação, requerimento, projeto de lei, moção...) com ementa, data, tipo  
  - `/api/materia/autoria/` — quem assinou cada matéria  
  - `/api/parlamentares/parlamentar/` — vereadores  
  - `/api/parlamentares/filiacao/` — partido de cada um  
  - `/api/sessao/sessaoplenaria/` e presenças/votações  
  - Paginação e filtros por ano/tipo/autor  
- Nem toda casa expõe a API do mesmo jeito: algumas bloqueiam, outras têm SAPL antigo. Por isso a cidade piloto precisa de verificação antes (teste de leitura nos endpoints acima).  
- Cidade sem SAPL (sistema próprio/terceirizado): coletor sob medida por raspagem do portal — viável, mas é outro custo; deixar para depois.  
- Referência de coleta open source: SAPyL (github.com/leoaucar/sapyl, AGPL-3.0) — raspa o SAPL de centenas de casas, traz lista de 1.714 casas; útil para validar quais cidades têm SAPL acessível.

## 3\. Arquitetura

```
[SAPL da Câmara] --API--> [Coletor agendado 2x/dia]
                              |  bruto (JSON) + tratado
                              v
                        [Classificador]
                        - tipo: pedido/cobrança/homenagem/lei/outros
                        - bairro/rua extraídos da ementa
                        - repetições por logradouro
                              |
                              v
                        [dados.json por cidade]
                              |
                              v
                        [Site estático Vite -> Vercel]
                        home / vereadores / ficha / metodologia
```

### Coletor

- Script Node ou Python, roda 06h e 18h (cron na Vercel ou GitHub Actions)  
- Baixa incremental: só matérias novas/alteradas desde a última coleta  
- Guarda o bruto com carimbo; se a API cair, o site segue com a última coleta boa e mostra a data dela  
- Respeita limite de requisições: pausa entre páginas, User-Agent identificável, sem paralelismo agressivo

### Classificador (o coração do produto)

- Entrada: tipo da matéria \+ texto da ementa  
- Regras públicas, determinísticas, iguais para todos:  
  - Homenagem: moção de aplauso/pesar, título honorífico, nome de rua/prédio, palavras "homenageia", "congratula", "denomina"  
  - Pedido no bairro: indicação/requerimento com logradouro ou bairro citado e verbo de obra/serviço (asfalto, iluminação, limpeza, poda, tapa-buraco, sinalização...)  
  - Cobrança: requerimento de informação, convocação, fiscalização  
  - Lei: projeto de lei, lei complementar, emenda à lei orgânica  
  - Outros: o que não cair nas regras (mostrado como tal, sem chute)  
- Extração de lugar: dicionário de bairros da cidade (montado uma vez por cidade) \+ padrões "Rua X", "Av. Y", "Praça Z" na ementa; normalização (sem acento, caixa baixa) para cruzar repetições  
- Repetido \= mesmo logradouro normalizado em 2+ pedidos, com datas e autores diferentes ou não; o cartão mostra todos os pedidos  
- Conferência: amostra manual de \~100 matérias classificadas antes de publicar; ajuste de palavras-chave até acertar \~95%

### Site

- Vite \+ React (stack atual), build estático, deploy na Vercel  
- Uma configuração por cidade: nome, UF, host do SAPL, brasão/cores, dicionário de bairros, legislatura vigente  
- Mesmo código gera N sites: subdomínio por cidade (ex.: hortolandia.radar..., foz.radar...) ou domínio próprio  
- Busca no cliente sobre o JSON tratado (cidade média: poucos MB)  
- PWA: instalável, funciona offline com a última coleta  
- Sem login, sem cadastro, sem coleta de dado pessoal

### Custos

- Hospedagem: Vercel (plano atual comporta site estático)  
- Coleta: GitHub Actions ou cron da Vercel — custo \~zero  
- Domínio por cidade: opcional, \~R\$ 40/ano cada (.org/.site)  
- Manutenção: monitorar quebra de API quando a Câmara atualizar o SAPL

## 4\. Riscos e cuidados

- Jurídico/reputação: só dado oficial, link para a fonte em cada cartão, regra igual para todos, metodologia pública. Não afirmar atendimento/omissão que o SAPL não informa.  
- Qualidade do dado: ementa mal escrita \= classificação errada; por isso "outros" existe e a amostra é conferida antes de lançar.  
- API instável/bloqueada: coleta agendada com retry e cache da última boa; se a casa bloquear, negociar acesso ou raspar o portal público (dado público, LAI).  
- Eleição: em ano eleitoral, cuidado redobrado com neutralidade e prazos da legislação eleitoral para divulgação.

## 5\. Ordem de construção

1. Cidade piloto: confirmar SAPL \+ API aberta (teste nos endpoints)  
2. Coletor da piloto \+ primeira carga completa da legislatura  
3. Classificador \+ dicionário de bairros \+ conferência de amostra  
4. Site: home, busca por bairro, repetidos, vereadores, ficha, metodologia  
5. Publicar piloto, coletar retorno, ajustar regras  
6. Replicar: nova cidade \= nova configuração \+ dicionário de bairros (meta: cidade nova no ar em horas, não semanas)

## 6\. Decisões pendentes (Luciano)

- Cidade piloto  
- Nome/marca do produto e padrão de domínio  
- Escopo da v1: só matérias (como o PTlândia) ou já incluir presença/votação?  
- Modelo: projeto cívico gratuito, mídia local, ou produto para vender a portais/vereadores?

## 7\. Cidade piloto definida: Serra do Ramalho/BA (2026-12-15)

Verificação feita em 2026-12-15:

- Câmara com **13 vereadores** (legislatura eleita em 2024: PSDB 5, PL 3, Republicanos 2, PDT 1, PT 1, União 1).  
- **Não usa SAPL**: `sapl.serradoramalho.ba.leg.br` não resolve. Ou seja, não entra no molde automático das 1.700+ casas com SAPL; o coletor aqui é sob medida.  
- Fontes oficiais localizadas:  
  - Site da Câmara: [https\://www\.camaraserradoramalho.ba.gov.br/](https://www.camaraserradoramalho.ba.gov.br/)  
  - Portal da transparência (Betha): [https\://transparencia.camaraserradoramalho.ba.gov.br/](https://transparencia.camaraserradoramalho.ba.gov.br/) (legislação municipal, leis/atos normativos, dados abertos, despesa, folha de pagamento)  
  - Diário oficial: [https\://diario.camaraserradoramalho.ba.gov.br](https://diario.camaraserradoramalho.ba.gov.br)  
  - Transparência Betha e-gov (recursos)  
- Particularidade local: a cidade é organizada em **agrovilas** (sede na agrovila 09; vereadores identificados pela agrovila, ex. "Zico da 21", "Vei da 11"). A busca "o que pediram pelo seu bairro?" vira "o que pediram pela sua agrovila/localidade?" — o dicionário de lugares é de agrovilas e localidades rurais.

### Implicação para a construção

1. Primeiro mapear onde as matérias (indicações, requerimentos, projetos) são publicadas: diário oficial, legislação municipal do portal Betha ou só atas/notícias do site.  
2. Se matéria não estiver estruturada, a v1 trabalha com o que há: leis/atos publicados \+ diário, classificados por vereador quando a autoria constar; e registra a lacuna como achado de transparência.  
3. Coletor sob medida (raspagem do portal/diário) reaproveitando classificador e site do plano geral.

## 8\. Refinamento (decisões de Luciano, 2026-12-15)

### Repositório e hospedagem

- Código em **GitHub público** (projeto aberto; qualquer cidade pode bifurcar e publicar a sua).  
- Front na **Vercel**, deploy automático a cada push na `main`.  
- Um deploy por cidade a partir do mesmo repositório: muda só o `.env` do projeto na Vercel (e o domínio).

### Configuração da cidade via `.env` (Vercel)

Nada de cidade hardcoded no código. Variáveis:

```
CITY_NAME=Serra do Ramalho
CITY_UF=BA
CITY_SLUG=serra-do-ramalho
SOURCE_TYPE=betha-diario        # sapl | betha-diario | outro
CAMARA_URL=https://www.camaraserradoramalho.ba.gov.br/
PREFEITURA_URL=https://serradoramalho.ba.gov.br/
TRANSPARENCIA_URL=https://transparencia.camaraserradoramalho.ba.gov.br/
DIARIO_URL=https://diario.camaraserradoramalho.ba.gov.br
SAPL_URL=                        # só quando SOURCE_TYPE=sapl
PLACES_LABEL=agrovila            # bairro | agrovila | localidade
PLACES=Agrovila 09,Agrovila 11,Agrovila 21,...
LEGISLATURE_START=2025-01-01
SITE_NAME=Radar Serra do Ramalho
```

- `.env.example` no repo com todas as variáveis comentadas.  
- Validação na build: variável obrigatória faltando \= build falha com mensagem clara (nunca publicar cidade errada).

### Direcionador: como descobrir os dados de uma cidade nova

Antes de configurar, levantar os links oficiais. Roteiro:

1. Buscar no Google, nesta ordem:  
   - `câmara municipal de <cidade> <UF> site oficial`  
   - `sapl <cidade> <UF>` (se existir `sapl.<cidade>.<uf>.leg.br`, a fonte é SAPL — caminho mais fácil)  
   - `portal da transparência câmara <cidade> <UF>`  
   - `diário oficial câmara <cidade> <UF>`  
   - `prefeitura de <cidade> <UF> site oficial`  
2. Conferir cada link: domínio `.gov.br`/`.leg.br`, nome da cidade no rodapé, CNPJ/endereço batendo.  
3. Identificar o sistema da fonte: SAPL, Betha, outro — define o `SOURCE_TYPE` e o adaptador.  
4. Levantar a lista de lugares (bairros/agrovilas/localidades) e o nº de vereadores da legislatura vigente.  
5. Preencher o `.env` da Vercel e fazer o primeiro deploy.

### Script/prompt para pedir à IA (ou usar no Google)

Prompt pronto para colar numa IA com busca, trocando cidade/UF:

```
Pesquise e me devolva, só com links oficiais (.gov.br ou .leg.br)
conferidos, os dados da cidade de <CIDADE>/<UF> para configurar um
painel de transparência da Câmara:
1. Site oficial da Câmara Municipal
2. A Câmara usa o SAPL (Interlegis)? Se sim, qual o endereço
   (sapl.<cidade>.<uf>.leg.br)? A API está aberta?
3. Portal da transparência da Câmara (qual sistema: Betha ou outro?)
4. Diário oficial do município/Câmara
5. Site oficial da Prefeitura
6. Quantos vereadores tem a legislatura atual e quem são
   (nome e partido)
7. Lista de bairros, agrovilas ou localidades do município
Responda em formato de variáveis de ambiente:
CITY_NAME, CITY_UF, SOURCE_TYPE (sapl|betha-diario|outro),
CAMARA_URL, PREFEITURA_URL, TRANSPARENCIA_URL, DIARIO_URL,
SAPL_URL, PLACES_LABEL, PLACES.
Se não encontrar algum item, diga "não localizado" — não invente link.
```

O mesmo roteiro serve de checklist manual no Google: cada pergunta vira uma busca, e o resultado preenche o `.env`.