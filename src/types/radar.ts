export type ProposalCategory = 'pedido' | 'cobranca' | 'homenagem' | 'lei' | 'outros';

export interface CategoryCounts {
  total: number;
  pedido: number;
  cobranca: number;
  homenagem: number;
  lei: number;
  outros: number;
}

export interface Vereador {
  slug: string;
  nome: string;
  nomeCivil: string;
  partido: string;
  agrovilaBase: string;
  atual: boolean;
  foto: string;
  linkOficial: string;
  totais: CategoryCounts;
  totaisMandatoAtual: CategoryCounts;
  percentualTrabalho: number;
  percentualTrabalhoMandatoAtual: number;
}

export interface TemaTag {
  id: string;
  label: string;
}

export interface TemaIndexItem {
  id: string;
  label: string;
  total: number;
  totalMandatoAtual: number;
}

export interface Proposta {
  id: string;
  tipoOriginal: string;
  numero: string;
  ano: number;
  data: string;
  dataExata: boolean;
  ementa: string;
  justificativa: string;
  justificativaOrigem: 'oficial' | 'resumo';
  categoria: ProposalCategory;
  regra: string;
  temas: TemaTag[];
  lugares: string[];
  autoresSlugs: string[];
  autoresNomes: string[];
  situacao: string;
  linkOficial: string;
  fonte: string;
  legislaturaAtual: boolean;
}

export interface LugarRepetido {
  key: string;
  lugar: string;
  total: number;
  anos: number[];
  autoresCount: number;
  propostasIds: string[];
}

export interface LugarIndexItem {
  key: string;
  lugar: string;
  total: number;
}

export interface RadarMeta {
  cityName: string;
  cityUf: string;
  citySlug: string;
  siteName: string;
  sourceType: string;
  sourceAdapter: string;
  orgaoNome: string;
  collectedAt: string;
  legislatureStart: string;
  legislaturaLabel: string;
  totalCadeiras: number;
  placesLabel: string;
  anosDisponiveis: number[];
  transparenciaNotas: string[];
}

export interface RadarData {
  meta: RadarMeta;
  resumo: {
    mandatoAtual: CategoryCounts;
    historico: CategoryCounts;
  };
  vereadores: Vereador[];
  repetidos: LugarRepetido[];
  lugaresIndex: LugarIndexItem[];
  temasIndex: TemaIndexItem[];
  propostas: Proposta[];
}

export interface CityConfig {
  cityName: string;
  cityUf: string;
  citySlug: string;
  siteName: string;
  sourceType: string;
  camaraUrl: string;
  prefeituraUrl: string;
  transparenciaUrl: string;
  diarioUrl: string;
  saplUrl: string;
  placesLabel: string;
  places: string[];
  legislatureStart: string;
}
