export interface ContextoData {
  meta: {
    cityName: string;
    cityUf: string;
    idMunicipio: string;
    gcpProjectId: string;
    collectedAt: string;
    fonte: string;
  };
  ibge: {
    populacaoAtual: { ano: number; valor: number } | null;
    pibAtual: { ano: number; valorReais: number; perCapitaEstimado: number | null } | null;
    seriePopulacao: { ano: number; populacao: number }[];
  };
  siconfi: {
    ano: number | null;
    despesasPorFuncao: { funcao: string; valorPago: number }[];
  };
  ideb: {
    ano: number;
    ensino: string;
    anosEscolares: string;
    ideb: number | null;
  }[];
  tse: {
    eleitos2024: {
      cargo: string;
      partido: string;
      resultado: string;
      numero: string;
      votos: number;
    }[];
    totalDoadoresAnalisados: number;
    cruzamentoDoadoresContratados: {
      doador: string;
      partido: string;
      cargo: string;
      totalDoado: number;
      licitacao: string;
      valorLicitacao: number;
      vencedor: string;
    }[];
  };
}
