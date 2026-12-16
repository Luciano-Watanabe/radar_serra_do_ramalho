export interface VinculoContratacao {
  id: string;
  tipoDoc: string;
  numero: string;
  titulo: string;
  data: string;
  arquivoPdf: string;
  chaveComum: string;
}

export interface VinculoDiario {
  id: string;
  edicao: number;
  data: string;
  pdfUrl: string;
  trecho: string;
  chaveComum: string;
}

export interface VinculoLicitacao {
  id: string;
  numero: string;
  modalidade?: string;
  valor?: number;
  vencedor?: string;
  chaveComum: string;
}

export interface PrefeituraLicitacao {
  id: string;
  numero: string;
  modalidade: string;
  objeto: string;
  situacao: string;
  data: string;
  valor: number;
  unidade: string;
  linkOficial: string;
  chavesProcesso?: string[];
  contratacoesVinculadas?: VinculoContratacao[];
  diarioVinculado?: VinculoDiario[];
}

export interface PrefeituraContratacao {
  id: string;
  tipoDoc: string;
  numero: string;
  titulo: string;
  data: string;
  dataIso: string;
  arquivoPdf: string;
  chavesProcesso: string[];
  licitacoesVinculadas: VinculoLicitacao[];
  diarioVinculado: VinculoDiario[];
}

export interface PrefeituraDiarioEdicao {
  id: string;
  edicao: number;
  data: string;
  pdfUrl: string;
  totalAtos: number;
  resumoCurto: string;
  atosLicitatorios: string[];
  licitacoesVinculadas: VinculoLicitacao[];
  contratacoesVinculadas: {
    id: string;
    tipoDoc: string;
    numero: string;
    chaveComum: string;
  }[];
}

export interface PrefeituraDespesa {
  id: string;
  numero: string;
  fornecedor: string;
  documento: string;
  historico: string;
  data: string;
  fase: string;
  unidade: string;
  empenhado: number;
  liquidado: number;
  pago: number;
  linkOficial: string;
}

export interface PrefeituraData {
  meta: {
    orgao: string;
    cityName: string;
    cityUf: string;
    cnpj: string;
    anoReferencia: number;
    collectedAt: string;
    portalAtualizadoEm: string;
    fonte: string;
    linksOficiais: { label: string; url: string }[];
  };
  resumo: {
    empenhado: number;
    liquidado: number;
    pago: number;
    valorContratos: number;
    totalLicitacoes: number;
    totalContratos: number;
    totalDespesas: number;
    totalDiarioEdicoes?: number;
    licitacoesComContrato?: number;
    licitacoesComDiario?: number;
    cadeiaCompleta?: number;
    obras: {
      andamento: number;
      concluidas: number;
      paralisadas: number;
      total: number;
      url: string;
    };
  };
  licitacoes: PrefeituraLicitacao[];
  contratacoes?: PrefeituraContratacao[];
  diarioEdicoes?: PrefeituraDiarioEdicao[];
  despesas: PrefeituraDespesa[];
}
