import { useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { ProposalCategory, RadarData } from '../types/radar';
import { CATEGORY_META, getInitials, normalizeSearch } from '../utils/format';
import { ProposalRow } from '../components/ProposalRow';

interface VereadorDetailPageProps {
  slug: string;
  data: RadarData;
  onNavigate: (path: string) => void;
}

export function VereadorDetailPage({ slug, data, onNavigate }: VereadorDetailPageProps) {
  const [catFilter, setCatFilter] = useState<'todas' | ProposalCategory>('todas');
  const [themeFilter, setThemeFilter] = useState<string>('todos');
  const [yearFilter, setYearFilter] = useState<string>('todos');
  const [textQuery, setTextQuery] = useState('');

  const vereador = data.vereadores.find((v) => v.slug === slug);

  const todasPropostas = useMemo(
    () => data.propostas.filter((p) => p.autoresSlugs.includes(slug)),
    [data.propostas, slug]
  );

  const anos = useMemo(
    () => Array.from(new Set(todasPropostas.map((p) => p.ano).filter(Boolean))).sort((a, b) => b - a),
    [todasPropostas]
  );

  const temasDisponiveis = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of todasPropostas) {
      for (const t of p.temas || []) map.set(t.id, t.label);
    }
    return Array.from(map.entries())
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [todasPropostas]);

  const filtradas = useMemo(() => {
    const q = normalizeSearch(textQuery);
    return todasPropostas.filter((p) => {
      if (catFilter !== 'todas' && p.categoria !== catFilter) return false;
      if (themeFilter !== 'todos' && !(p.temas || []).some((t) => t.id === themeFilter)) return false;
      if (yearFilter !== 'todos' && String(p.ano) !== yearFilter) return false;
      if (!q) return true;
      return normalizeSearch(
        `${p.ementa} ${p.justificativa || ''} ${p.numero} ${p.lugares.join(' ')} ${(p.temas || []).map((t) => t.label).join(' ')}`
      ).includes(q);
    });
  }, [todasPropostas, catFilter, themeFilter, yearFilter, textQuery]);

  if (!vereador) {
    return (
      <div className="empty-state">
        <h2>Vereador não encontrado</h2>
        <p style={{ marginTop: 'var(--space-xs)' }}>
          O perfil solicitado não consta nesta coleta.
        </p>
        <div style={{ marginTop: 'var(--space-md)' }}>
          <button type="button" className="btn btn--primary" onClick={() => onNavigate('/vereadores')}>
            Voltar para vereadores
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 'var(--space-md)' }}>
        <a
          href="/vereadores"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/vereadores');
          }}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: 'var(--text-sm)' }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar para vereadores
        </a>
      </div>

      {/* Crachá individual */}
      <section className="well" style={{ marginBottom: 'var(--space-lg)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-md)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
            {vereador.foto ? (
              <img
                src={vereador.foto}
                alt={vereador.nome}
                className="avatar avatar--lg"
                style={{ objectFit: 'cover' }}
              />
            ) : (
              <span className="avatar avatar--lg" aria-hidden="true">
                {getInitials(vereador.nome)}
              </span>
            )}
            <div>
              <h1>{vereador.nome}</h1>
              {vereador.nomeCivil && vereador.nomeCivil !== vereador.nome && (
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)', marginTop: '2px' }}>
                  {vereador.nomeCivil}
                </p>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: 'var(--space-xs)' }}>
                <span className="tag tag--on">{vereador.partido}</span>
                {vereador.atual ? (
                  <span className="tag tag--in">Legislatura {data.meta.legislaturaLabel}</span>
                ) : (
                  <span className="tag tag--out">Mandato anterior</span>
                )}
                {vereador.agrovilaBase && <span className="tag">{vereador.agrovilaBase}</span>}
              </div>
            </div>
          </div>

          {vereador.linkOficial && (
            <a
              href={vereador.linkOficial}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              Ver na fonte oficial <ExternalLink size={15} aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="stats-grid" style={{ marginTop: 'var(--space-md)' }}>
          <div className="stat-well" style={{ background: 'var(--color-paper)' }}>
            <span className="stat-well__value">{vereador.totais.total}</span>
            <span className="stat-well__label">Total registrado</span>
            <span className="stat-well__hint">mandato atual: {vereador.totaisMandatoAtual.total}</span>
          </div>
          <div className="stat-well" style={{ background: 'var(--color-paper)' }}>
            <span className="stat-well__value stat-well__value--accent">{vereador.totais.pedido}</span>
            <span className="stat-well__label">Pedidos no local</span>
            <span className="stat-well__hint">mandato atual: {vereador.totaisMandatoAtual.pedido}</span>
          </div>
          <div className="stat-well" style={{ background: 'var(--color-paper)' }}>
            <span className="stat-well__value">{vereador.totais.cobranca}</span>
            <span className="stat-well__label">Cobranças</span>
            <span className="stat-well__hint">mandato atual: {vereador.totaisMandatoAtual.cobranca}</span>
          </div>
          <div className="stat-well" style={{ background: 'var(--color-paper)' }}>
            <span className="stat-well__value">{vereador.totais.homenagem}</span>
            <span className="stat-well__label">Homenagens</span>
            <span className="stat-well__hint">mandato atual: {vereador.totaisMandatoAtual.homenagem}</span>
          </div>
          <div className="stat-well" style={{ background: 'var(--color-paper)' }}>
            <span className="stat-well__value">{vereador.totais.lei}</span>
            <span className="stat-well__label">Leis / Projetos</span>
            <span className="stat-well__hint">mandato atual: {vereador.totaisMandatoAtual.lei}</span>
          </div>
        </div>
      </section>

      {/* Filtros da ficha */}
      <section>
        <div className="section__head">
          <h2>Propostas assinadas</h2>
          <span className="mono-num" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)' }}>
            {filtradas.length} de {todasPropostas.length}
          </span>
        </div>

        <div className="well" style={{ marginBottom: 'var(--space-md)' }}>
          <div className="search-bar">
            <input
              type="search"
              className="input input--grow"
              placeholder="Filtrar ementa, número ou localidade..."
              value={textQuery}
              onChange={(e) => setTextQuery(e.target.value)}
              aria-label="Filtrar propostas do vereador"
            />

            <select
              className="select"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'todas' | ProposalCategory)}
              aria-label="Filtrar por tipo"
            >
              <option value="todas">Todos os tipos</option>
              {(Object.keys(CATEGORY_META) as ProposalCategory[]).map((k) => (
                <option key={k} value={k}>
                  {CATEGORY_META[k].label}
                </option>
              ))}
            </select>

            <select
              className="select"
              value={themeFilter}
              onChange={(e) => setThemeFilter(e.target.value)}
              aria-label="Filtrar por tema"
            >
              <option value="todos">Todos os temas</option>
              {temasDisponiveis.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <select
              className="select"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Filtrar por ano"
            >
              <option value="todos">Todos os anos</option>
              {anos.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtradas.length === 0 ? (
          <div className="empty-state">
            {todasPropostas.length === 0
              ? 'Não há indicações ou requerimentos com autoria individual publicada no portal oficial para este parlamentar até a última coleta.'
              : 'Nenhuma proposta corresponde aos filtros selecionados.'}
          </div>
        ) : (
          <ul className="ruled">
            {filtradas.map((prop) => (
              <ProposalRow
                key={prop.id}
                proposta={prop}
                onNavigate={onNavigate}
                onSelectTheme={(id) => setThemeFilter((prev) => (prev === id ? 'todos' : id))}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
