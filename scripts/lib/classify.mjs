import { normalizeKey, cleanWhitespace, toTitleCasePt } from './normalize.mjs';

export const CATEGORY_LABELS = {
  pedido: 'Pedido no local',
  cobranca: 'Cobrança',
  homenagem: 'Homenagem',
  lei: 'Lei / Projeto',
  outros: 'Outros',
};

export const THEMES = [
  {
    id: 'asfalto',
    label: 'Asfalto e Estradas',
    pattern:
      /\b(asfalto|asfalt|pavimentac|calcam|tapa[- ]buraco|patrolamento|cascalhamento|recapeamento|estrada|vicinal|vicinais|ponte|passarela|mata[- ]burro|bueiro|recuperac[aã]o de vias|vias nao pavimentadas|bloqueio de via|meio[- ]fio|calcada|calcadas)\b/i,
  },
  {
    id: 'saude',
    label: 'Saúde',
    pattern:
      /\b(saude|posto de saude|ubs|psfs?|hospital|medic[oa]s?|enfermeir|ambulancia|medicamento|farmacia|vacin|dentista|odontolog|exame|upa|unidade basica|agente comunitario|acs|clinica|samu|atendimento medico|fisioterap|psicolog)\b/i,
  },
  {
    id: 'saneamento',
    label: 'Saneamento e Água',
    pattern:
      /\b(saneamento|esgoto|agua|abastecimento|poco artesiano|pocos artesianos|caixa d ?agua|drenagem|canalizac|rede de agua|adutora|lixo|coleta de lixo|limpeza|capina|rocagem|residuos|aterro|desobstruc|cisterna|embasa|saa?e)\b/i,
  },
  {
    id: 'educacao',
    label: 'Educação',
    pattern:
      /\b(escola|escolas|creche|creches|educac|professor|professores|aluno|alunos|transporte escolar|merenda|ensino|sala de aula|salas de aula|biblioteca|universidade|faculdade|alfabetizac|pedagog|estudante)\b/i,
  },
  {
    id: 'iluminacao',
    label: 'Iluminação e Energia',
    pattern:
      /\b(iluminac|luminaria|poste|postes|energia eletrica|rede eletrica|lampada|led|eletrificac|coelba|neoenergia|transformador|subestac)\b/i,
  },
  {
    id: 'esporte-lazer',
    label: 'Praças, Esporte e Lazer',
    pattern:
      /\b(praca|pracas|quadra|quadras|campo de futebol|estadio|ginasio|esporte|esportiv|lazer|academia ao ar livre|parque infantil|parquinho|cultura|cultural|festa|tradicao|museu|teatro|arena)\b/i,
  },
  {
    id: 'transito-seguranca',
    label: 'Trânsito e Segurança',
    pattern:
      /\b(sinalizac|redutor de velocidade|quebra[- ]molas|lombada|semaforo|ciclista|ciclovia|transito|seguranca|guarda municipal|policia|delegacia|camera|monitoramento|iluminacao de seguranca|faixa de pedestre)\b/i,
  },
  {
    id: 'agricultura-rural',
    label: 'Agricultura e Zona Rural',
    pattern:
      /\b(agricultura|agricultor|produtor rural|trator|aracao|irrigac|feira livre|mercado municipal|zona rural|assentamento|pecuaria|abatedouro|horta|sementes|maquinas agricolas|cooperativa rural)\b/i,
  },
  {
    id: 'assistencia-social',
    label: 'Assistência Social',
    pattern:
      /\b(assistencia social|cras|creas|idoso|crianca|adolescente|mulher|inclusao|acessibilidade|pcd|deficiencia|moradia|habitac|internet|wi[- ]?fi|conecta bahia|cesta basica|beneficio eventual|conselho tutelar)\b/i,
  },
  {
    id: 'administracao-orcamento',
    label: 'Orçamento e Gestão',
    pattern:
      /\b(orcament|loa\b|ldo\b|ppa\b|credito adicional|credito suplementar|credito especial|tributo|imposto|iptu|servidor|servidores|salario|vencimento|remunerac|concurso|cargo|estrutura administrativa|transparencia|conselho municipal|plano diretor|diaria|diarias|subsidio|prestacao de contas|licitac|contrato)\b/i,
  },
  {
    id: 'homenagens-titulos',
    label: 'Homenagens e Títulos',
    pattern:
      /\b(mocao de aplauso|mocao de pesar|mocao de congratulac|titulo de cidadao|titulo cidadao|titulo honorifico|comenda|medalha|homenagei|congratula|denomina|denominacao de|passa a denominar|da nome a|dando o nome|voto de pesar|voto de aplauso|voto de louvor|luto oficial|dia municipal do|dia municipal da)\b/i,
  },
];

const HOMENAGEM_RE =
  /\b(mocao de aplauso|mocao de pesar|mocao de congratulac|titulo de cidadao|titulo cidadao|titulo honorifico|comenda|medalha|homenagei|congratula|denomina|denominacao de|passa a denominar|da nome a|dando o nome|voto de pesar|voto de aplauso|voto de louvor|luto oficial|dia municipal do|dia municipal da)\b/i;

const COBRANCA_RE =
  /\b(requerimento de informac|informacoes sobre|prestar informac|prestacao de contas|convocacao|convocar|fiscalizac|esclareciment|copia d[eo] contrato|copia de processo|auditoria|relatorio detalhado|transparencia|cpi|comissao parlamentar|oficio solicitando informac|justificativa sobre)\b/i;

const PEDIDO_VERBS_RE =
  /\b(asfalto|asfalt|pavimentac|calcam|iluminac|luminaria|poste|limpeza|capina|poda|tapa[- ]buraco|sinalizac|reforma|construc|manutenc|patrolamento|cascalhamento|drenagem|esgoto|saneamento|agua|abastecimento|poco artesiano|estrada|vicinal|ponte|passarela|praca|quadra|escola|creche|posto de saude|ubs|psfs?|ambulancia|medico|medicamento|transporte escolar|onibus|lixo|coleta|mata[- ]burro|redutor de velocidade|quebra[- ]molas|lombada|energia eletrica|extensao de rede|cemit[eé]rio|feira livre|mercado|campo de futebol|academia ao ar livre|parque infantil|recapeamento|ro[cç]agem|recuperac[aã]o de vias|desobstruc|bueiro|canalizac)\b/i;

const LEI_TYPE_RE =
  /\b(projetos? de lei|projetos? de resolucao|leis? municipais?|leis? complementares?|leis?|lei organica|emendas? a lei|resolucoes|resolucao|decretos? legislativos?|decretos?)\b/i;

const INDICACAO_TYPE_RE = /\b(indicacao|requerimento)\b/i;

export function classifyThemes({ tipoOriginal = '', ementa = '', categoria = '' }) {
  const textNorm = normalizeKey(`${tipoOriginal} ${ementa}`);
  const matched = [];

  for (const theme of THEMES) {
    if (theme.id === 'homenagens-titulos' && categoria !== 'homenagem' && !theme.pattern.test(textNorm)) {
      continue;
    }
    if (theme.pattern.test(textNorm)) {
      matched.push({ id: theme.id, label: theme.label });
    }
  }

  if (matched.length === 0) {
    if (categoria === 'homenagem') {
      matched.push({ id: 'homenagens-titulos', label: 'Homenagens e Títulos' });
    } else {
      matched.push({ id: 'outros-temas', label: 'Outros temas' });
    }
  }

  return matched;
}

export function buildJustificativa({
  ementa = '',
  justificativaOficial = '',
  tipoOriginal = '',
  categoria = 'outros',
  lugares = [],
  temas = [],
  situacao = '',
}) {
  const cleanOficial = cleanWhitespace(justificativaOficial);
  if (cleanOficial && cleanOficial.length >= 25 && normalizeKey(cleanOficial) !== normalizeKey(ementa)) {
    return {
      texto: cleanOficial,
      origem: 'oficial',
    };
  }

  const ementaNorm = normalizeKey(ementa);
  if (
    ementa.length > 170 ||
    /\b(tem como objetivo|visa promover|justifica|demanda urgente|considerando que|a fim de|tendo em vista)\b/.test(
      ementaNorm
    )
  ) {
    return {
      texto: ementa,
      origem: 'oficial',
    };
  }

  const temaTxt = temas.map((t) => t.label.toLowerCase()).join(', ');
  const lugarTxt = lugares.length > 0 ? ` voltado para ${lugares.join(', ')}` : '';
  const sitTxt = situacao ? ` Situação registrada: ${situacao}.` : '';

  if (categoria === 'pedido') {
    return {
      texto: `${tipoOriginal} de obra ou serviço público na área de ${temaTxt}${lugarTxt}. A justificativa detalhada completa consta no documento oficial em PDF anexado pela Câmara.${sitTxt}`,
      origem: 'resumo',
    };
  }
  if (categoria === 'cobranca') {
    return {
      texto: `${tipoOriginal} de acompanhamento ou pedido de informações ao Executivo na área de ${temaTxt}${lugarTxt}. Consulte os argumentos na íntegra no documento oficial.${sitTxt}`,
      origem: 'resumo',
    };
  }
  if (categoria === 'homenagem') {
    return {
      texto: `Proposição honorífica ou de denominação (${tipoOriginal})${lugarTxt}. Os motivos e a biografia da homenagem constam no documento oficial.${sitTxt}`,
      origem: 'resumo',
    };
  }
  if (categoria === 'lei') {
    return {
      texto: `Matéria normativa (${tipoOriginal}) ligada à área de ${temaTxt}${lugarTxt}.${sitTxt} O texto integral e a exposição de motivos estão no PDF oficial.`,
      origem: 'resumo',
    };
  }

  return {
    texto: `Registro oficial (${tipoOriginal}) vinculado à área de ${temaTxt}${lugarTxt}. Consulte o documento oficial para a íntegra.${sitTxt}`,
    origem: 'resumo',
  };
}

export function classifyProposal({ tipoOriginal = '', ementa = '', places = [] }) {
  const tipoNorm = normalizeKey(tipoOriginal);
  const textNorm = normalizeKey(`${tipoOriginal} ${ementa}`);

  if (HOMENAGEM_RE.test(textNorm)) {
    return {
      categoria: 'homenagem',
      regra: 'Homenagem, título honorífico, moção ou denominação',
    };
  }

  if (COBRANCA_RE.test(textNorm)) {
    return {
      categoria: 'cobranca',
      regra: 'Requerimento de informação, fiscalização ou convocação',
    };
  }

  if (INDICACAO_TYPE_RE.test(tipoNorm)) {
    if (places.length > 0 || PEDIDO_VERBS_RE.test(textNorm)) {
      return {
        categoria: 'pedido',
        regra: 'Indicação/requerimento de obra, serviço ou melhoria local',
      };
    }
    return {
      categoria: 'cobranca',
      regra: 'Requerimento legislativo ao Executivo',
    };
  }

  if (LEI_TYPE_RE.test(tipoNorm)) {
    return {
      categoria: 'lei',
      regra: 'Projeto de lei, lei, resolução ou decreto',
    };
  }

  if (places.length > 0 && PEDIDO_VERBS_RE.test(textNorm)) {
    return {
      categoria: 'pedido',
      regra: 'Solicitação de obra ou serviço com localidade citada',
    };
  }

  return {
    categoria: 'outros',
    regra: 'Ato administrativo ou matéria fora das categorias principais',
  };
}

export function extractPlaces(ementa = '', configuredPlaces = []) {
  const found = new Map();
  const textNorm = normalizeKey(ementa);

  const agrovilaSingle = textNorm.matchAll(/\b(?:agrovilas?|ag)\s*[-]?\s*0?(\d{1,2})\b/g);
  for (const m of agrovilaSingle) {
    const num = String(Number(m[1])).padStart(2, '0');
    const label = `Agrovila ${num}`;
    found.set(normalizeKey(label), label);
  }
  const agrovilaMulti = textNorm.matchAll(/\bagrovilas\s+((?:0?\d{1,2}(?:\s*(?:,|e|a)\s*)?)+)/g);
  for (const m of agrovilaMulti) {
    for (const numMatch of m[1].matchAll(/\b0?(\d{1,2})\b/g)) {
      const num = String(Number(numMatch[1])).padStart(2, '0');
      const label = `Agrovila ${num}`;
      found.set(normalizeKey(label), label);
    }
  }

  for (const place of configuredPlaces) {
    const pNorm = normalizeKey(place);
    if (!pNorm || pNorm.length < 3) continue;
    if (/^agrovila \d+$/.test(pNorm)) continue;
    const regex = new RegExp(`\\b${pNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (regex.test(textNorm)) {
      found.set(pNorm, place);
    }
  }

  const streetPatterns = [
    /\b(Rua|Avenida|Av\.?|Travessa|Praça|Praca|Alameda|Estrada|Rodovia|Bairro|Povoado|Comunidade|Assentamento|Vila)\s+([A-ZÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\sºª°.-]{2,42}?)(?=\s*(?:,|;|\.|\/|\(|\)|-\s|\s+no\s|\s+na\s|\s+do\s|\s+da\s|\s+em\s|\s+para\s|\s+com\s|\s+que\s|\s+e\s+|$))/gi,
  ];

  const stopFragments = new Set([
    'publica', 'publico', 'principal', 'central', 'local', 'desta', 'deste', 'desse', 'dessa',
    'municipio', 'cidade', 'sede', 'rural', 'urbana', 'vicinal', 'vicinais', 'que', 'de', 'da', 'do',
  ]);

  for (const pat of streetPatterns) {
    for (const m of ementa.matchAll(pat)) {
      let prefix = m[1].replace(/\.$/, '');
      if (/^av$/i.test(prefix)) prefix = 'Avenida';
      if (/^praca$/i.test(normalizeKey(prefix))) prefix = 'Praça';
      const rest = cleanWhitespace(m[2]).replace(/[.,;:]+$/, '');
      const restNorm = normalizeKey(rest);
      if (!restNorm || restNorm.length < 3) continue;
      if (stopFragments.has(restNorm)) continue;
      if (/^\d+$/.test(restNorm) && !/agrovila/i.test(prefix)) continue;

      const label = `${toTitleCasePt(prefix)} ${toTitleCasePt(rest)}`;
      const key = normalizeKey(label);
      if (!found.has(key)) {
        found.set(key, label);
      }
    }
  }

  return Array.from(found.entries()).map(([key, label]) => ({ key, label }));
}
