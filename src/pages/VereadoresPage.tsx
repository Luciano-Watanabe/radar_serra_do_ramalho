import { useMemo, useState } from 'react';
import type { RadarData } from '../types/radar';
import { getInitials, normalizeSearch } from '../utils/format';

interface VereadoresPageProps {
  data: RadarData;
  onNavigate: (path: string) => void;
}

type SortKey = 'total' | 'pedidos' | 'homenagens' | 'trabalho' | 'nome';

export function VereadoresPage({ data, onNavigate }: VereadoresPageProps) {
  const [query, setQuery] = useState('');
  const [partido, setPartido] = useState('todos');
  const [sortBy, setSortBy] = useState<SortKey>('total');
  const [onlyCurrent, setOnlyCurrent] = useState(true);

  const partidos = useMemo(() => {
    const set = new Set<string>();
    for (const v of data.vereadores) {
      if (onlyCurrent && !v.atual) continue;
      if (v.partido) set.add(v.partido);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [data.vereadores, onlyCurrent]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    return data.vereadores
      .filter((v) => {
        if (onlyCurrent && !v.atual) return false;
        if (partido !== 'todos' && v.partido !== partido) return false;
        if (!q) return true;
        return normalizeSearch(`${v.nome} ${v.nomeCivil} ${v.partido} ${v.agrovilaBase}`).includes(q);
      })
      .sort((a, b) => {
        const ca = onlyCurrent ? a.totaisMandatoAtual : a.totais;
        const cb = onlyCurrent ? b.totaisMandatoAtual : b.totais;
        const pa = onlyCurrent ? a.percentualTrabalhoMandatoAtual : a.percentualTrabalho;
        const pb = onlyCurrent ? b.percentualTrabalhoMandatoAtual : b.percentualTrabalho;

        if (sortBy === 'nome') return a.nome.localeCompare(b.nome);
        if (sortBy === 'pedidos') return cb.pedido - ca.pedido || cb.total - ca.total;
        if (sortBy === 'homenagens') return cb.homenagem - ca.homenagem || cb.total - ca.total;
        if (sortBy === 'trabalho') return pb - pa || cb.total - ca.total;
        return cb.total - ca.total || a.nome.localeCompare(b.nome);
      });
  }, [data.vereadores, query, partido, sortBy, onlyCurrent]);

  return (
    <div>
      <div className="section__head" style={{ marginBottom: 'var(--space-lg)' }}>
        <div>
          <h1>Vereadores</h1>
          <p className="section__sub">
            Clique em qualquer parlamentar para abrir a ficha individual com todas as propostas, filtros por tipo e ano e link para o portal oficial.
          </p>
        </div>

        <div className="segmented" role="group" aria-label="Legislatura">
          <button
            type="button"
            className={`segmented__btn${onlyCurrent ? ' segmented__btn--active' : ''}`}
            onClick={() => {
              setOnlyCurrent(true);
              setPartido('todos');
            }}
          >
            Legislatura {data.meta.legislaturaLabel}
          </button>
          <button
            type="button"
            className={`segmented__btn${!onlyCurrent ? ' segmented__btn--active' : ''}`}
            onClick={() => {
              setOnlyCurrent(false);
              setPartido('todos');
            }}
          >
            Todos os registros
          </button>
        </div>
      </div>

      <div className="well" style={{ marginBottom: 'var(--space-lg)' }}>
        <div className="search-bar">
          <input
            type="search"
            className="input input--grow"
            placeholder="Buscar vereador por nome, partido ou localidade..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar vereador por nome"
          />

          <select
            className="select"
            value={partido}
            onChange={(e) => setPartido(e.target.value)}
            aria-label="Filtrar por partido"
          >
            <option value="todos">Todos os partidos</option>
            {partidos.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Ordenar vereadores"
          >
            <option value="total">Ordenar por total</option>
            <option value="pedidos">Ordenar por pedidos</option>
            <option value="homenagens">Ordenar por homenagens</option>
            <option value="trabalho">Ordenar por % trabalho</option>
            <option value="nome">Ordem alfabética</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">Nenhum vereador encontrado com esses filtros.</div>
      ) : (
        <div className="vereadores-grid">
          {filtered.map((v) => {
            const c = onlyCurrent ? v.totaisMandatoAtual : v.totais;
            const pct = onlyCurrent ? v.percentualTrabalhoMandatoAtual : v.percentualTrabalho;

            return (
              <a
                key={v.slug}
                href={`/vereadores/${v.slug}`}
                className="vereador-card"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/vereadores/${v.slug}`);
                }}
              >
                <div className="vereador-card__head">
                  {v.foto ? (
                    <img
                      src={v.foto}
                      alt={v.nome}
                      className="avatar"
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <span className="avatar" aria-hidden="true">
                      {getInitials(v.nome)}
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div className="vereador-card__name">{v.nome}</div>
                    {v.nomeCivil && v.nomeCivil !== v.nome && (
                      <div className="vereador-card__civil">{v.nomeCivil}</div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '4px' }}>
                      <span className="tag tag--out">{v.partido}</span>
                      {v.agrovilaBase && <span className="tag">{v.agrovilaBase}</span>}
                    </div>
                  </div>
                </div>

                <div className="vereador-card__stats">
                  <div>
                    <div className="mini-stat__num">{c.total}</div>
                    <div className="mini-stat__lbl">propostas</div>
                  </div>
                  <div>
                    <div className="mini-stat__num">{c.pedido}</div>
                    <div className="mini-stat__lbl">pedidos</div>
                  </div>
                  <div>
                    <div className="mini-stat__num">{c.total > 0 ? `${pct}%` : '—'}</div>
                    <div className="mini-stat__lbl">trabalho</div>
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
