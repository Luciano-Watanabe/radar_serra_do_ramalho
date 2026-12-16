import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, MapPin, Search, Tag } from 'lucide-react';
import { cityConfig, placeArticle, placeLabelPlural, placeLabelSingular } from '../config/city';
import type { Proposta, RadarData } from '../types/radar';
import { getInitials, normalizeSearch } from '../utils/format';
import { ProposalRow } from '../components/ProposalRow';

interface HomePageProps {
  data: RadarData;
  onNavigate: (path: string) => void;
}

export function HomePage({ data, onNavigate }: HomePageProps) {
  const [scope, setScope] = useState<'mandato' | 'historico'>('mandato');
  const [listMode, setListMode] = useState<'pedidos' | 'todas'>('pedidos');
  const [placeQuery, setPlaceQuery] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<string>('');
  const [selectedTheme, setSelectedTheme] = useState<string>('todos');
  const [visibleResults, setVisibleResults] = useState(12);
  const [expandedRepeats, setExpandedRepeats] = useState<Record<string, boolean>>({});
  const [showAllRepeats, setShowAllRepeats] = useState(false);

  const singular = placeLabelSingular();
  const plural = placeLabelPlural();
  const article = placeArticle();

  const resumo = scope === 'mandato' ? data.resumo.mandatoAtual : data.resumo.historico;

  const propostasEscopo = useMemo(
    () => (scope === 'mandato' ? data.propostas.filter((p) => p.legislaturaAtual) : data.propostas),
    [data.propostas, scope]
  );

  const propostaById = useMemo(() => {
    const m = new Map<string, Proposta>();
    for (const p of data.propostas) m.set(p.id, p);
    return m;
  }, [data.propostas]);

  const basePropostas = useMemo(
    () =>
      listMode === 'pedidos'
        ? propostasEscopo.filter((p) => p.categoria === 'pedido' || p.categoria === 'cobranca')
        : propostasEscopo,
    [propostasEscopo, listMode]
  );

  // Contagem dinâmica por tema no escopo/modo atual
  const themeCounts = useMemo(() => {
    const counts = new Map<string, { id: string; label: string; count: number }>();
    for (const p of basePropostas) {
      for (const t of p.temas || []) {
        const prev = counts.get(t.id);
        if (prev) prev.count++;
        else counts.set(t.id, { id: t.id, label: t.label, count: 1 });
      }
    }
    return Array.from(counts.values()).sort((a, b) => {
      if (a.id === 'outros-temas') return 1;
      if (b.id === 'outros-temas') return -1;
      return b.count - a.count || a.label.localeCompare(b.label);
    });
  }, [basePropostas]);

  // Filtered proposals for "O que pediram pelo seu bairro / agrovila?" + theme filter
  const placeMatches = useMemo(() => {
    const q = normalizeSearch(selectedPlace || placeQuery);
    return basePropostas.filter((p) => {
      if (selectedTheme !== 'todos' && !(p.temas || []).some((t) => t.id === selectedTheme)) {
        return false;
      }
      if (!q) return true;
      const hay = normalizeSearch(
        `${p.lugares.join(' ')} ${p.ementa} ${p.justificativa || ''} ${(p.temas || []).map((t) => t.label).join(' ')} ${p.autoresNomes.join(' ')}`
      );
      return hay.includes(q);
    });
  }, [basePropostas, placeQuery, selectedPlace, selectedTheme]);

  // Repeated places computed for the selected scope
  const repetidosEscopo = useMemo(() => {
    if (scope === 'historico') return data.repetidos;
    const buckets = new Map<
      string,
      { key: string; lugar: string; total: number; anos: Set<number>; autores: Set<string>; propostasIds: string[] }
    >();
    for (const prop of propostasEscopo) {
      if (prop.categoria !== 'pedido' && prop.categoria !== 'cobranca') continue;
      for (const lugar of prop.lugares) {
        const key = normalizeSearch(lugar);
        if (!buckets.has(key)) {
          buckets.set(key, { key, lugar, total: 0, anos: new Set(), autores: new Set(), propostasIds: [] });
        }
        const b = buckets.get(key)!;
        b.total++;
        b.propostasIds.push(prop.id);
        if (prop.ano) b.anos.add(prop.ano);
        for (const a of prop.autoresNomes) b.autores.add(a);
      }
    }
    return Array.from(buckets.values())
      .filter((b) => b.total >= 2)
      .map((b) => ({
        key: b.key,
        lugar: b.lugar,
        total: b.total,
        anos: Array.from(b.anos).sort((a, b) => a - b),
        autoresCount: b.autores.size,
        propostasIds: b.propostasIds,
      }))
      .sort((a, b) => b.total - a.total || a.lugar.localeCompare(b.lugar));
  }, [data.repetidos, propostasEscopo, scope]);

  // Current vereadores ranking for "Homenagem ou trabalho?"
  const rankingVereadores = useMemo(() => {
    const atuais = data.vereadores.filter((v) => v.atual);
    const list = atuais.length > 0 ? atuais : data.vereadores;
    return [...list].sort((a, b) => {
      const ta = scope === 'mandato' ? a.totaisMandatoAtual : a.totais;
      const tb = scope === 'mandato' ? b.totaisMandatoAtual : b.totais;
      const workA = ta.pedido + ta.cobranca + ta.lei;
      const workB = tb.pedido + tb.cobranca + tb.lei;
      if (workB !== workA) return workB - workA;
      return tb.total - ta.total;
    });
  }, [data.vereadores, scope]);

  const handleSelectPlace = (place: string) => {
    if (selectedPlace === place) {
      setSelectedPlace('');
    } else {
      setSelectedPlace(place);
      setPlaceQuery(place);
      setVisibleResults(12);
    }
  };

  const handleSelectTheme = (themeId: string) => {
    setSelectedTheme((prev) => (prev === themeId ? 'todos' : themeId));
    setVisibleResults(12);
  };

  const toggleRepeat = (key: string) => {
    setExpandedRepeats((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="hero__top">
          <div>
            <h1>
              O que a Câmara de {cityConfig.cityName} pede, cobra e aprova.
            </h1>
            <p className="hero__lead">
              Todas as propostas públicas da legislatura organizadas por {singular}, com link direto para o documento oficial.
            </p>
            <div className="hero__actions">
              <a
                href="#busca-local"
                className="btn btn--primary"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('busca-local')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <Search size={16} aria-hidden="true" />
                Buscar por {singular}
              </a>
              <a
                href="/vereadores"
                className="btn"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/vereadores');
                }}
              >
                Ver os {data.meta.totalCadeiras} vereadores
              </a>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.5rem' }}>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
              Período exibido nos contadores
            </span>
            <div className="segmented" role="group" aria-label="Período dos dados">
              <button
                type="button"
                className={`segmented__btn${scope === 'mandato' ? ' segmented__btn--active' : ''}`}
                onClick={() => setScope('mandato')}
              >
                Mandato {data.meta.legislaturaLabel}
              </button>
              <button
                type="button"
                className={`segmented__btn${scope === 'historico' ? ' segmented__btn--active' : ''}`}
                onClick={() => setScope('historico')}
              >
                Histórico ({data.meta.anosDisponiveis[data.meta.anosDisponiveis.length - 1]}–{data.meta.anosDisponiveis[0]})
              </button>
            </div>
          </div>
        </div>

        {/* Contadores */}
        <div className="figures-strip" aria-label="Resumo de propostas">
          <div className="figure-cell">
            <span className="figure-cell__value">{resumo.total}</span>
            <span className="figure-cell__label">Propostas</span>
            <span className="figure-cell__hint">registradas na fonte</span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value figure-cell__value--accent">{resumo.pedido}</span>
            <span className="figure-cell__label">Pedidos no local</span>
            <span className="figure-cell__hint">obras e serviços</span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value">{resumo.cobranca}</span>
            <span className="figure-cell__label">Cobranças</span>
            <span className="figure-cell__hint">requerimentos ao Executivo</span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value">{resumo.homenagem}</span>
            <span className="figure-cell__label">Homenagens</span>
            <span className="figure-cell__hint">títulos e moções</span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value">{resumo.lei}</span>
            <span className="figure-cell__label">Leis e projetos</span>
            <span className="figure-cell__hint">leis, decretos e PLs</span>
          </div>
        </div>
      </section>

      {/* Busca por agrovila / bairro */}
      <section className="section" id="busca-local">
        <div className="section__head">
          <div>
            <h2>
              O que pediram pela {article} {singular}?
            </h2>
            <p className="section__sub">
              Digite o nome de uma {singular}, rua, praça ou serviço (ex.: pavimentação, água, escola) para ver quem pediu e abrir o documento oficial.
            </p>
          </div>
          <span className="mono-num" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)' }}>
            {placeMatches.length} {placeMatches.length === 1 ? 'pedido encontrado' : 'pedidos encontrados'}
          </span>
        </div>

        <div className="well">
          <div className="search-bar">
            <input
              type="search"
              className="input input--grow"
              placeholder={`Buscar por ${singular}, rua, tema (ex.: asfalto, saúde, água) ou vereador...`}
              value={placeQuery}
              onChange={(e) => {
                setPlaceQuery(e.target.value);
                setSelectedPlace('');
                setVisibleResults(12);
              }}
              aria-label={`Buscar pedidos por ${singular}, tema ou rua`}
            />

            <div className="segmented" role="group" aria-label="Tipo de matéria">
              <button
                type="button"
                className={`segmented__btn${listMode === 'pedidos' ? ' segmented__btn--active' : ''}`}
                onClick={() => {
                  setListMode('pedidos');
                  setVisibleResults(12);
                }}
              >
                Pedidos e cobranças
              </button>
              <button
                type="button"
                className={`segmented__btn${listMode === 'todas' ? ' segmented__btn--active' : ''}`}
                onClick={() => {
                  setListMode('todas');
                  setVisibleResults(12);
                }}
              >
                Todas (inclui leis)
              </button>
            </div>

            {(placeQuery || selectedPlace || selectedTheme !== 'todos') && (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setPlaceQuery('');
                  setSelectedPlace('');
                  setSelectedTheme('todos');
                  setVisibleResults(12);
                }}
              >
                Limpar filtros
              </button>
            )}
          </div>

          <div className="filter-group">
            <span className="filter-group__label">Filtrar por tema</span>
            <div className="chips" style={{ marginTop: 0 }} aria-label="Filtrar por tema">
              <button
                type="button"
                className={`chip${selectedTheme === 'todos' ? ' chip--active' : ''}`}
                onClick={() => {
                  setSelectedTheme('todos');
                  setVisibleResults(12);
                }}
              >
                <span>Todos os temas</span>
                <span className="chip__count">{basePropostas.length}</span>
              </button>
              {themeCounts.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`chip${selectedTheme === t.id ? ' chip--active' : ''}`}
                  onClick={() => handleSelectTheme(t.id)}
                >
                  <Tag size={11} aria-hidden="true" />
                  <span>{t.label}</span>
                  <span className="chip__count">{t.count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-group__label">Principais {plural} citadas</span>
            <div className="chips" style={{ marginTop: 0 }} aria-label={`Principais ${plural} citadas`}>
              {data.lugaresIndex.slice(0, 14).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`chip${selectedPlace === item.lugar ? ' chip--active' : ''}`}
                  onClick={() => handleSelectPlace(item.lugar)}
                >
                  <MapPin size={12} aria-hidden="true" />
                  <span>{item.lugar}</span>
                  <span className="chip__count">{item.total}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-md)' }}>
          {placeMatches.length === 0 ? (
            <div className="empty-state">
              Nenhuma proposta encontrada para os filtros atuais neste período. Tente limpar um filtro ou alternar para o histórico completo.
            </div>
          ) : (
            <>
              <ul className="ruled">
                {placeMatches.slice(0, visibleResults).map((prop) => (
                  <ProposalRow
                    key={prop.id}
                    proposta={prop}
                    onNavigate={onNavigate}
                    onSelectPlace={handleSelectPlace}
                    onSelectTheme={handleSelectTheme}
                  />
                ))}
              </ul>
              {placeMatches.length > visibleResults && (
                <div style={{ marginTop: 'var(--space-md)', textAlign: 'center' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setVisibleResults((v) => v + 15)}
                  >
                    Carregar mais pedidos ({placeMatches.length - visibleResults} restantes)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* O problema que não some */}
      <section className="section" id="repetidos">
        <div className="section__head">
          <div>
            <h2>O problema que não some</h2>
            <p className="section__sub">
              Locais citados em 2 ou mais pedidos ou cobranças. Pedido repetido não prova omissão da Prefeitura, mas aponta demandas recorrentes da população.
            </p>
          </div>
          <span className="mono-num" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-muted)' }}>
            {repetidosEscopo.length} locais com repetições
          </span>
        </div>

        {repetidosEscopo.length === 0 ? (
          <div className="empty-state">
            Nenhum local com pedidos repetidos neste período.
          </div>
        ) : (
          <>
            <ul className="ruled">
              {(showAllRepeats ? repetidosEscopo : repetidosEscopo.slice(0, 10)).map((item) => {
                const open = !!expandedRepeats[item.key];
                const items = item.propostasIds
                  .map((id) => propostaById.get(id))
                  .filter((p): p is Proposta => Boolean(p));

                return (
                  <li key={item.key} className="repeat-item">
                    <button
                      type="button"
                      className="repeat-item__trigger"
                      aria-expanded={open}
                      onClick={() => toggleRepeat(item.key)}
                    >
                      <span className="repeat-item__count">{item.total}x</span>
                      <div>
                        <div className="repeat-item__title">{item.lugar}</div>
                        <div className="repeat-item__sub">
                          Anos: {item.anos.join(', ')} — {item.autoresCount}{' '}
                          {item.autoresCount === 1 ? 'autor citado' : 'autores citados'}
                        </div>
                      </div>
                      {open ? (
                        <ChevronDown size={18} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={18} aria-hidden="true" />
                      )}
                    </button>

                    {open && (
                      <div className="repeat-item__body">
                        <ul className="ruled" style={{ borderTopColor: 'var(--color-rule)' }}>
                          {items.map((prop) => (
                            <ProposalRow
                              key={prop.id}
                              proposta={prop}
                              onNavigate={onNavigate}
                            />
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {repetidosEscopo.length > 10 && (
              <div style={{ marginTop: 'var(--space-md)', textAlign: 'center' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAllRepeats((s) => !s)}
                >
                  {showAllRepeats
                    ? 'Mostrar apenas os 10 primeiros'
                    : `Ver todos os ${repetidosEscopo.length} locais repetidos`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Homenagem ou trabalho? */}
      <section className="section" id="ranking">
        <div className="section__head">
          <div>
            <h2>Homenagem ou trabalho?</h2>
            <p className="section__sub">
              Composição das propostas protocoladas individualmente por cada vereador da legislatura {data.meta.legislaturaLabel}: pedidos/cobranças em verde-azulado versus homenagens em preto.
            </p>
          </div>
          <a
            href="/vereadores"
            className="btn btn--sm"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/vereadores');
            }}
          >
            Abrir lista completa
          </a>
        </div>

        <ul className="ruled">
          {rankingVereadores.map((v) => {
            const c = scope === 'mandato' ? v.totaisMandatoAtual : v.totais;
            const work = c.pedido + c.cobranca + c.lei;
            const totalBase = work + c.homenagem;
            const workPct = totalBase > 0 ? Math.round((work / totalBase) * 100) : 0;
            const homPct = totalBase > 0 ? 100 - workPct : 0;

            return (
              <li key={v.slug} className="comp-row">
                <div className="comp-row__person">
                  <span className="avatar" aria-hidden="true">
                    {getInitials(v.nome)}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <a
                      href={`/vereadores/${v.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/vereadores/${v.slug}`);
                      }}
                    >
                      {v.nome}
                    </a>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                      {v.partido}
                      {v.agrovilaBase ? ` — ${v.agrovilaBase}` : ''}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="bar-track" aria-hidden="true">
                    <div className="bar-seg--work" style={{ width: `${workPct}%` }} />
                    <div className="bar-seg--tribute" style={{ width: `${homPct}%` }} />
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--color-muted)',
                      marginTop: '4px',
                    }}
                  >
                    <span>
                      <strong className="mono-num">{work}</strong> pedidos/cobranças
                    </span>
                    <span>
                      <strong className="mono-num">{c.homenagem}</strong> homenagens
                    </span>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span className={`tag ${totalBase > 0 ? 'tag--in' : 'tag--out'} mono-num`}>
                    {totalBase > 0 ? `${workPct}% trabalho` : 'sem registro'}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
