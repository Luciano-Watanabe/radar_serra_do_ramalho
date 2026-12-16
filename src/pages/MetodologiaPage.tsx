import { ExternalLink } from 'lucide-react';
import { cityConfig, placeLabelPlural } from '../config/city';
import type { RadarData } from '../types/radar';
import { formatDateTimePt } from '../utils/format';

interface MetodologiaPageProps {
  data: RadarData;
}

export function MetodologiaPage({ data }: MetodologiaPageProps) {
  const plural = placeLabelPlural();

  return (
    <div>
      <div style={{ marginBottom: 'var(--space-lg)' }}>
        <h1>Metodologia e transparência</h1>
        <p className="hero__lead">
          Todo número exibido no {cityConfig.siteName} vem direto de fontes oficiais públicas, com regras determinísticas iguais para todos os parlamentares.
        </p>
      </div>

      <div className="prose-grid">
        <section className="well">
          <h3>De onde vêm os dados</h3>
          <p style={{ marginTop: 'var(--space-xs)' }}>
            Os registros são coletados automaticamente dos portais públicos oficiais da{' '}
            <strong>{data.meta.orgaoNome}</strong> ({cityConfig.cityName}/{cityConfig.cityUf}), sem edição manual de conteúdo.
          </p>
          <ul className="note-list">
            {cityConfig.camaraUrl && (
              <li>
                Site oficial da Câmara:{' '}
                <a href={cityConfig.camaraUrl} target="_blank" rel="noreferrer">
                  {cityConfig.camaraUrl} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            )}
            {cityConfig.transparenciaUrl && (
              <li>
                Portal da Transparência:{' '}
                <a href={cityConfig.transparenciaUrl} target="_blank" rel="noreferrer">
                  {cityConfig.transparenciaUrl} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            )}
            {cityConfig.diarioUrl && (
              <li>
                Diário Oficial:{' '}
                <a href={cityConfig.diarioUrl} target="_blank" rel="noreferrer">
                  {cityConfig.diarioUrl} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            )}
            {cityConfig.saplUrl && (
              <li>
                SAPL da Câmara:{' '}
                <a href={cityConfig.saplUrl} target="_blank" rel="noreferrer">
                  {cityConfig.saplUrl} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            )}
            {cityConfig.prefeituraUrl && (
              <li>
                Prefeitura Municipal:{' '}
                <a href={cityConfig.prefeituraUrl} target="_blank" rel="noreferrer">
                  {cityConfig.prefeituraUrl} <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            )}
          </ul>
          <p style={{ marginTop: 'var(--space-sm)', fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
            Última coleta concluída em <strong className="mono-num">{formatDateTimePt(data.meta.collectedAt)}</strong>. Se a fonte oficial ficar temporariamente fora do ar, o site mantém a última coleta válida e exibe a data dela no topo.
          </p>
        </section>

        <section className="well">
          <h3>Ressalvas importantes</h3>
          <ul className="note-list">
            <li>
              <strong>Pedido não é obra feita:</strong> uma indicação ou requerimento registra que o vereador solicitou determinada ação ao Executivo, não que o serviço foi executado.
            </li>
            <li>
              <strong>Pedido repetido não prova omissão da Prefeitura:</strong> diversas solicitações sobre o mesmo local podem refletir demandas novas, manutenção recorrente ou etapas diferentes de uma obra.
            </li>
            <li>
              <strong>Erro na fonte reflete aqui:</strong> qualquer dado incompleto, grafia incorreta ou autoria ausente deve ser corrigido no portal oficial da Câmara; na coleta seguinte, a atualização aparece automaticamente.
            </li>
            <li>
              <strong>Sem coleta de dados pessoais:</strong> este site não exige cadastro, não usa cookies de rastreamento e não armazena dados dos visitantes.
            </li>
          </ul>
        </section>
      </div>

      {/* Regras de classificação */}
      <section className="section">
        <div className="section__head">
          <div>
            <h2>Regras públicas de classificação</h2>
            <p className="section__sub">
              Cada matéria é classificada automaticamente a partir do tipo oficial e do texto da ementa, sem julgamento subjetivo.
            </p>
          </div>
        </div>

        <ul className="ruled">
          <li className="proposal-row">
            <div className="proposal-row__meta">
              <span className="tag tag--in">Pedido no local</span>
            </div>
            <p className="proposal-row__ementa">
              Indicações e requerimentos que citam uma localidade ({plural}, ruas, praças, estradas) ou verbos/termos de obra e serviço público (pavimentação, iluminação, limpeza, reforma, água, saúde, escola, transporte).
            </p>
          </li>
          <li className="proposal-row">
            <div className="proposal-row__meta">
              <span className="tag tag--on">Cobrança</span>
            </div>
            <p className="proposal-row__ementa">
              Requerimentos de informação, fiscalização, prestação de contas, convocação ou solicitação de esclarecimentos ao Poder Executivo.
            </p>
          </li>
          <li className="proposal-row">
            <div className="proposal-row__meta">
              <span className="tag tag--out">Homenagem</span>
            </div>
            <p className="proposal-row__ementa">
              Moções de aplauso ou pesar, títulos de cidadão honorífico, medalhas, comendas e projetos ou decretos que denominam ruas, praças ou prédios públicos.
            </p>
          </li>
          <li className="proposal-row">
            <div className="proposal-row__meta">
              <span className="tag">Lei / Projeto</span>
            </div>
            <p className="proposal-row__ementa">
              Projetos de lei, leis ordinárias, leis complementares, resoluções e decretos normativos que não se enquadram como homenagem.
            </p>
          </li>
          <li className="proposal-row">
            <div className="proposal-row__meta">
              <span className="tag tag--out">Outros</span>
            </div>
            <p className="proposal-row__ementa">
              Matérias que não se encaixam em nenhuma regra acima são exibidas explicitamente como &ldquo;Outros&rdquo;, sem chute.
            </p>
          </li>
        </ul>
      </section>

      {/* Achados locais de transparência */}
      {data.meta.transparenciaNotas.length > 0 && (
        <section className="section">
          <div className="section__head">
            <div>
              <h2>Notas de transparência de {cityConfig.cityName}</h2>
              <p className="section__sub">
                Particularidades técnicas observadas durante o mapeamento dos portais oficiais do município.
              </p>
            </div>
          </div>
          <div className="well">
            <ul className="note-list" style={{ marginTop: 0 }}>
              {data.meta.transparenciaNotas.map((nota, i) => (
                <li key={i}>{nota}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
