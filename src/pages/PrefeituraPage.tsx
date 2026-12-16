import { useMemo, useState } from 'react';
import { Calendar, ExternalLink, FileText, Link2, Newspaper } from 'lucide-react';
import { usePrefeituraData } from '../hooks/usePrefeituraData';
import { useContextoData } from '../hooks/useContextoData';
import { formatDateTimePt, normalizeSearch } from '../utils/format';

type TabKey = 'licitacoes' | 'contratacoes' | 'diario' | 'despesas' | 'contexto' | 'portais';
type LicFilter = 'todas' | 'vinculadas' | 'completa';

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 2,
});

const brlCompact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function PrefeituraPage() {
  const { data, loading, error } = usePrefeituraData();
  const { data: contexto } = useContextoData();
  const [tab, setTab] = useState<TabKey>('licitacoes');
  const [licFilter, setLicFilter] = useState<LicFilter>('todas');
  const [ctrTypeFilter, setCtrTypeFilter] = useState<string>('todos');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);

  const q = normalizeSearch(query);

  const licitacoes = useMemo(() => {
    if (!data) return [];
    return data.licitacoes.filter((l) => {
      const hasCtr = (l.contratacoesVinculadas?.length || 0) > 0;
      const hasDiario = (l.diarioVinculado?.length || 0) > 0;
      if (licFilter === 'vinculadas' && !hasCtr && !hasDiario) return false;
      if (licFilter === 'completa' && !(hasCtr && hasDiario)) return false;
      if (!q) return true;
      const hay = normalizeSearch(
        `${l.numero} ${l.modalidade} ${l.objeto} ${l.situacao} ${l.unidade} ${(l.contratacoesVinculadas || []).map((c) => `${c.numero} ${c.titulo}`).join(' ')} ${(l.diarioVinculado || []).map((d) => `${d.edicao} ${d.trecho}`).join(' ')}`
      );
      return hay.includes(q);
    });
  }, [data, q, licFilter]);

  const contratacoes = useMemo(() => {
    const list = data?.contratacoes || [];
    return list.filter((c) => {
      if (ctrTypeFilter !== 'todos' && c.tipoDoc !== ctrTypeFilter) return false;
      if (!q) return true;
      const hay = normalizeSearch(
        `${c.numero} ${c.tipoDoc} ${c.titulo} ${c.chavesProcesso.join(' ')} ${c.licitacoesVinculadas.map((l) => l.numero).join(' ')}`
      );
      return hay.includes(q);
    });
  }, [data, q, ctrTypeFilter]);

  const diarioEdicoes = useMemo(() => {
    const list = data?.diarioEdicoes || [];
    if (!q) return list;
    return list.filter((ed) =>
      normalizeSearch(
        `edicao ${ed.edicao} ${ed.data} ${ed.resumoCurto} ${ed.atosLicitatorios.join(' ')} ${ed.licitacoesVinculadas.map((l) => l.numero).join(' ')}`
      ).includes(q)
    );
  }, [data, q]);

  const despesas = useMemo(() => {
    if (!data) return [];
    if (!q) return data.despesas;
    return data.despesas.filter((d) =>
      normalizeSearch(`${d.numero} ${d.fornecedor} ${d.documento} ${d.historico} ${d.unidade}`).includes(q)
    );
  }, [data, q]);

  if (loading) {
    return <div className="empty-state">Carregando dados oficiais da Prefeitura...</div>;
  }

  if (error || !data) {
    return (
      <div className="empty-state">
        <h2>Dados da Prefeitura ainda não coletados</h2>
        <p style={{ marginTop: 'var(--space-xs)' }}>
          {error || 'Execute npm run collect:prefeitura para gerar public/data/prefeitura.json.'}
        </p>
      </div>
    );
  }

  const { resumo, meta } = data;
  const totalContratacoes = data.contratacoes?.length || resumo.totalContratos || 0;
  const totalDiario = data.diarioEdicoes?.length || resumo.totalDiarioEdicoes || 0;

  return (
    <div>
      <section className="hero">
        <div className="hero__top">
          <div>
            <h1>{meta.orgao}</h1>
            <p className="hero__lead">
              Licitações cruzadas automaticamente com contratos, extratos, dispensas e publicações do Diário Oficial no exercício {meta.anoReferencia}.
            </p>
            <p style={{ marginTop: 'var(--space-xs)', fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
              {meta.cnpj ? `CNPJ ${meta.cnpj} — ` : ''}
              Coleta em <strong className="mono-num">{formatDateTimePt(meta.collectedAt)}</strong>
              {meta.portalAtualizadoEm ? ` (Fator atualizado em ${meta.portalAtualizadoEm})` : ''}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-xs)' }}>
            {resumo.obras.url && (
              <a href={resumo.obras.url} target="_blank" rel="noreferrer" className="btn btn--primary">
                Painel de Obras ({resumo.obras.total}) <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            <a
              href={meta.linksOficiais[0]?.url || '#'}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              Portal Fator Sistemas <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Execução orçamentária (3 colunas amplas) */}
        <div className="figures-strip figures-strip--3" aria-label="Execução orçamentária da Prefeitura">
          <div className="figure-cell">
            <span className="figure-cell__value" title={brl.format(resumo.empenhado)}>
              {resumo.empenhado > 0 ? brl.format(resumo.empenhado) : '—'}
            </span>
            <span className="figure-cell__label">Empenhado ({meta.anoReferencia})</span>
            <span className="figure-cell__hint">
              {resumo.empenhado > 0 ? `${brlCompact.format(resumo.empenhado)} reservados no orçamento` : 'ver portal oficial'}
            </span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value" title={brl.format(resumo.liquidado)}>
              {resumo.liquidado > 0 ? brl.format(resumo.liquidado) : '—'}
            </span>
            <span className="figure-cell__label">Liquidado</span>
            <span className="figure-cell__hint">
              {resumo.liquidado > 0 ? `${brlCompact.format(resumo.liquidado)} em serviços/bens entregues` : 'ver portal oficial'}
            </span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value figure-cell__value--accent" title={brl.format(resumo.pago)}>
              {resumo.pago > 0 ? brl.format(resumo.pago) : '—'}
            </span>
            <span className="figure-cell__label">Pago ({meta.anoReferencia})</span>
            <span className="figure-cell__hint">
              {resumo.pago > 0 ? `${brlCompact.format(resumo.pago)} efetivamente pagos` : 'ver portal oficial'}
            </span>
          </div>
        </div>

        {/* Cruzamento Licitações ↔ Contratações ↔ Diário Oficial */}
        <div className="figures-strip figures-strip--3" style={{ borderTop: 0, marginTop: 0 }} aria-label="Cruzamento de contratações">
          <div className="figure-cell">
            <span className="figure-cell__value">{resumo.totalLicitacoes}</span>
            <span className="figure-cell__label">Licitações ({meta.anoReferencia})</span>
            <span className="figure-cell__hint">
              {resumo.cadeiaCompleta || 0} com cadeia completa (contrato + Diário Oficial)
            </span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value">{totalContratacoes}</span>
            <span className="figure-cell__label">Contratos, Extratos e Dispensas</span>
            <span className="figure-cell__hint">
              {resumo.licitacoesComContrato || 0} licitações já vinculadas a contratos/extratos
            </span>
          </div>
          <div className="figure-cell">
            <span className="figure-cell__value">{totalDiario}</span>
            <span className="figure-cell__label">Edições do Diário Oficial</span>
            <span className="figure-cell__hint">
              {resumo.licitacoesComDiario || 0} licitações rastreadas no Diário + {resumo.obras.total} obras
            </span>
          </div>
        </div>
      </section>

      {/* Navegação por abas */}
      <section className="section">
        <div className="tab-strip" role="tablist" aria-label="Dados da Prefeitura">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'licitacoes'}
            className={`tab-strip__btn${tab === 'licitacoes' ? ' tab-strip__btn--active' : ''}`}
            onClick={() => {
              setTab('licitacoes');
              setVisibleCount(20);
            }}
          >
            <span>Licitações</span>
            <span className="tab-strip__count">{resumo.totalLicitacoes}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'contratacoes'}
            className={`tab-strip__btn${tab === 'contratacoes' ? ' tab-strip__btn--active' : ''}`}
            onClick={() => {
              setTab('contratacoes');
              setVisibleCount(20);
            }}
          >
            <span>Contratações e Contratos</span>
            <span className="tab-strip__count">{totalContratacoes}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'diario'}
            className={`tab-strip__btn${tab === 'diario' ? ' tab-strip__btn--active' : ''}`}
            onClick={() => {
              setTab('diario');
              setVisibleCount(20);
            }}
          >
            <span>Diário Oficial</span>
            <span className="tab-strip__count">{totalDiario}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'despesas'}
            className={`tab-strip__btn${tab === 'despesas' ? ' tab-strip__btn--active' : ''}`}
            onClick={() => {
              setTab('despesas');
              setVisibleCount(20);
            }}
          >
            <span>Receitas / Execução</span>
            <span className="tab-strip__count">{resumo.totalDespesas}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'contexto'}
            className={`tab-strip__btn${tab === 'contexto' ? ' tab-strip__btn--active' : ''}`}
            onClick={() => setTab('contexto')}
          >
            <span>Raio-X (Base dos Dados)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'portais'}
            className={`tab-strip__btn${tab === 'portais' ? ' tab-strip__btn--active' : ''}`}
            onClick={() => setTab('portais')}
          >
            <span>Todos os portais</span>
            <span className="tab-strip__count">{meta.linksOficiais.length}</span>
          </button>
        </div>

        {tab !== 'portais' && tab !== 'contexto' && (
          <div className="search-bar" style={{ marginBottom: 'var(--space-md)' }}>
            <input
              type="search"
              className="input input--grow"
              placeholder="Buscar por processo (ex.: PE034, CE021), empresa, contrato, objeto ou edição do Diário..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(20);
              }}
              aria-label="Filtrar registros da Prefeitura"
            />

            {tab === 'licitacoes' && (
              <div className="segmented" role="group" aria-label="Filtro de vínculo">
                <button
                  type="button"
                  className={`segmented__btn${licFilter === 'todas' ? ' segmented__btn--active' : ''}`}
                  onClick={() => setLicFilter('todas')}
                >
                  Todas
                </button>
                <button
                  type="button"
                  className={`segmented__btn${licFilter === 'vinculadas' ? ' segmented__btn--active' : ''}`}
                  onClick={() => setLicFilter('vinculadas')}
                >
                  Com vínculo
                </button>
                <button
                  type="button"
                  className={`segmented__btn${licFilter === 'completa' ? ' segmented__btn--active' : ''}`}
                  onClick={() => setLicFilter('completa')}
                >
                  Cadeia completa ({resumo.cadeiaCompleta || 0})
                </button>
              </div>
            )}

            {tab === 'contratacoes' && (
              <select
                className="select"
                value={ctrTypeFilter}
                onChange={(e) => setCtrTypeFilter(e.target.value)}
                aria-label="Filtrar por tipo de contratação"
              >
                <option value="todos">Todos os tipos</option>
                <option value="Contrato">Contratos</option>
                <option value="Extrato de Contrato">Extratos de Contrato</option>
                <option value="Dispensa / Inexigibilidade">Dispensas e Inexigibilidades</option>
              </select>
            )}

            {query && (
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setQuery('');
                  setVisibleCount(20);
                }}
              >
                Limpar
              </button>
            )}
          </div>
        )}

        {/* ABA 1: Licitações com ligação para Contratos e Diário Oficial */}
        {tab === 'licitacoes' && (
          licitacoes.length === 0 ? (
            <div className="empty-state">Nenhuma licitação encontrada para os filtros atuais.</div>
          ) : (
            <>
              <ul className="ruled">
                {licitacoes.slice(0, visibleCount).map((lic) => {
                  const ctrs = lic.contratacoesVinculadas || [];
                  const diarios = lic.diarioVinculado || [];
                  const hasChain = ctrs.length > 0 || diarios.length > 0;

                  return (
                    <li key={lic.id} className="ledger-row">
                      <div className="ledger-row__main">
                        <div className="proposal-row__meta">
                          <span className="tag tag--in">{lic.modalidade}</span>
                          <span className="proposal-row__num">{lic.numero}</span>
                          {lic.data && (
                            <span className="proposal-row__date">
                              <Calendar size={13} aria-hidden="true" />
                              {lic.data}
                            </span>
                          )}
                          {lic.situacao && <span className="tag tag--out">{lic.situacao}</span>}
                          {ctrs.length > 0 && (
                            <span className="tag tag--on">
                              <FileText size={11} aria-hidden="true" />
                              {ctrs.length} {ctrs.length === 1 ? 'contrato/extrato' : 'contratos/extratos'}
                            </span>
                          )}
                          {diarios.length > 0 && (
                            <span className="tag tag--in">
                              <Newspaper size={11} aria-hidden="true" />
                              {diarios.length} {diarios.length === 1 ? 'edição no Diário' : 'edições no Diário'}
                            </span>
                          )}
                        </div>

                        <p className="proposal-row__ementa">{lic.objeto}</p>
                        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                          {lic.unidade}
                        </span>

                        {hasChain && (
                          <div className="chain-box">
                            {ctrs.length > 0 && (
                              <div className="chain-box__group">
                                <span className="chain-box__title">
                                  <Link2 size={12} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                                  Contratações e extratos vinculados ({ctrs.length})
                                </span>
                                {ctrs.slice(0, 4).map((c) => (
                                  <div key={c.id} className="chain-item">
                                    <span className="chain-item__text">
                                      <strong>{c.tipoDoc}</strong> ({c.data}) — {c.titulo}
                                    </span>
                                    {c.arquivoPdf && (
                                      <a href={c.arquivoPdf} target="_blank" rel="noreferrer">
                                        PDF do contrato <ExternalLink size={11} aria-hidden="true" />
                                      </a>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {diarios.length > 0 && (
                              <div className="chain-box__group">
                                <span className="chain-box__title">
                                  <Newspaper size={12} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                                  Publicações no Diário Oficial ({diarios.length})
                                </span>
                                {diarios.slice(0, 4).map((d) => (
                                  <div key={d.id} className="chain-item">
                                    <span className="chain-item__text">
                                      <strong>Ed. {d.edicao}</strong> ({d.data}) — {d.trecho}
                                    </span>
                                    {d.pdfUrl && (
                                      <a href={d.pdfUrl} target="_blank" rel="noreferrer">
                                        PDF do Diário <ExternalLink size={11} aria-hidden="true" />
                                      </a>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="ledger-row__aside">
                        {lic.valor > 0 && (
                          <span className="ledger-row__amount">{brl.format(lic.valor)}</span>
                        )}
                        <a
                          href={lic.linkOficial}
                          target="_blank"
                          rel="noreferrer"
                          style={{ fontSize: 'var(--text-xs)' }}
                        >
                          Portal Fator <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {licitacoes.length > visibleCount && (
                <div style={{ marginTop: 'var(--space-md)', textAlign: 'center' }}>
                  <button type="button" className="btn" onClick={() => setVisibleCount((v) => v + 25)}>
                    Carregar mais ({licitacoes.length - visibleCount} restantes)
                  </button>
                </div>
              )}
            </>
          )
        )}

        {/* ABA 2: Contratações (Contratos, Extratos e Dispensas) ligadas às Licitações e ao Diário */}
        {tab === 'contratacoes' && (
          contratacoes.length === 0 ? (
            <div className="empty-state">Nenhuma contratação encontrada para este filtro.</div>
          ) : (
            <>
              <ul className="ruled">
                {contratacoes.slice(0, visibleCount).map((ctr) => (
                  <li key={ctr.id} className="ledger-row">
                    <div className="ledger-row__main">
                      <div className="proposal-row__meta">
                        <span className="tag tag--on">{ctr.tipoDoc}</span>
                        <span className="proposal-row__num">{ctr.numero}</span>
                        {ctr.data && (
                          <span className="proposal-row__date">
                            <Calendar size={13} aria-hidden="true" />
                            {ctr.data}
                          </span>
                        )}
                        {ctr.chavesProcesso.slice(0, 3).map((k) => (
                          <span key={k} className="tag tag--out mono-num">{k}</span>
                        ))}
                      </div>

                      <p className="proposal-row__ementa">{ctr.titulo}</p>

                      {(ctr.licitacoesVinculadas.length > 0 || ctr.diarioVinculado.length > 0) && (
                        <div className="chain-box">
                          {ctr.licitacoesVinculadas.map((l) => (
                            <div key={l.id} className="chain-item">
                              <span className="chain-item__text">
                                <strong>Licitação vinculada:</strong> {l.numero} ({l.modalidade}) — {l.vencedor}
                              </span>
                              {l.valor && l.valor > 0 && (
                                <strong className="mono-num">{brl.format(l.valor)}</strong>
                              )}
                            </div>
                          ))}
                          {ctr.diarioVinculado.slice(0, 3).map((d) => (
                            <div key={d.id} className="chain-item">
                              <span className="chain-item__text">
                                <strong>Diário Oficial Ed. {d.edicao}</strong> ({d.data}) — {d.trecho}
                              </span>
                              {d.pdfUrl && (
                                <a href={d.pdfUrl} target="_blank" rel="noreferrer">
                                  PDF do Diário <ExternalLink size={11} aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="ledger-row__aside">
                      {ctr.arquivoPdf && (
                        <a
                          href={ctr.arquivoPdf}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn--sm"
                        >
                          Ver PDF oficial <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {contratacoes.length > visibleCount && (
                <div style={{ marginTop: 'var(--space-md)', textAlign: 'center' }}>
                  <button type="button" className="btn" onClick={() => setVisibleCount((v) => v + 25)}>
                    Carregar mais ({contratacoes.length - visibleCount} restantes)
                  </button>
                </div>
              )}
            </>
          )
        )}

        {/* ABA 3: Diário Oficial */}
        {tab === 'diario' && (
          diarioEdicoes.length === 0 ? (
            <div className="empty-state">Nenhuma edição do Diário Oficial encontrada para este filtro.</div>
          ) : (
            <>
              <ul className="ruled">
                {diarioEdicoes.slice(0, visibleCount).map((ed) => (
                  <li key={ed.id} className="ledger-row">
                    <div className="ledger-row__main">
                      <div className="proposal-row__meta">
                        <span className="tag tag--in">Edição nº {ed.edicao}</span>
                        <span className="proposal-row__date">
                          <Calendar size={13} aria-hidden="true" />
                          {ed.data}
                        </span>
                        <span className="tag tag--out">{ed.totalAtos} atos no sumário</span>
                        {ed.licitacoesVinculadas.length > 0 && (
                          <span className="tag tag--on">
                            {ed.licitacoesVinculadas.length} licitações vinculadas
                          </span>
                        )}
                      </div>

                      {ed.atosLicitatorios.length > 0 ? (
                        <div className="chain-box">
                          <span className="chain-box__title">
                            Atos de licitações e contratações nesta edição
                          </span>
                          {ed.atosLicitatorios.slice(0, 5).map((ato, idx) => (
                            <div key={idx} className="chain-item">
                              <span className="chain-item__text">{ato}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-ink-2)' }}>
                          {ed.resumoCurto}
                        </p>
                      )}
                    </div>

                    <div className="ledger-row__aside">
                      {ed.pdfUrl && (
                        <a
                          href={ed.pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn--sm"
                        >
                          Abrir PDF da edição <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {diarioEdicoes.length > visibleCount && (
                <div style={{ marginTop: 'var(--space-md)', textAlign: 'center' }}>
                  <button type="button" className="btn" onClick={() => setVisibleCount((v) => v + 25)}>
                    Carregar mais ({diarioEdicoes.length - visibleCount} restantes)
                  </button>
                </div>
              )}
            </>
          )
        )}

        {/* ABA 4: Receitas / Execução */}
        {tab === 'despesas' && (
          despesas.length === 0 ? (
            <div className="empty-state">Nenhum registro encontrado para este filtro.</div>
          ) : (
            <ul className="ruled">
              {despesas.slice(0, visibleCount).map((d) => (
                <li key={d.id} className="ledger-row">
                  <div className="ledger-row__main">
                    <div className="proposal-row__meta">
                      <span className="tag tag--in">{d.fase || 'Execução'}</span>
                      {d.data && (
                        <span className="proposal-row__date">
                          <Calendar size={13} aria-hidden="true" />
                          {d.data}
                        </span>
                      )}
                    </div>
                    <p className="proposal-row__ementa">{d.historico}</p>
                  </div>
                  <div className="ledger-row__aside">
                    {d.pago > 0 && <span className="ledger-row__amount">{brl.format(d.pago)}</span>}
                    <a
                      href={d.linkOficial}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: 'var(--text-xs)' }}
                    >
                      Portal oficial <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}

        {/* ABA 5: Raio-X (Base dos Dados — IBGE, SICONFI, IDEB e TSE) */}
        {tab === 'contexto' && (
          !contexto ? (
            <div className="well">
              <h3>Raio-X via Base dos Dados (BigQuery)</h3>
              <p style={{ marginTop: 'var(--space-xs)' }}>
                O projeto GCP <code>autoantigravity</code> e o código IBGE <code>2930154</code> já estão configurados no <code>.env</code>. Para carregar População/PIB (IBGE), Gastos por Função (SICONFI), IDEB (INEP) e cruzamento de Doadores TSE × Licitações, autentique no terminal e rode:
              </p>
              <pre style={{ marginTop: 'var(--space-sm)', padding: 'var(--space-sm)', background: 'var(--color-paper)', border: '1px solid var(--color-rule)', borderRadius: '8px', overflowX: 'auto', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-outlier)' }}>
{`gcloud auth application-default login
gcloud auth application-default set-quota-project autoantigravity
npm run collect:bd`}
              </pre>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 'var(--space-lg)' }}>
              <div className="figures-strip figures-strip--3" style={{ marginTop: 0 }}>
                <div className="figure-cell">
                  <span className="figure-cell__value">
                    {contexto.ibge.populacaoAtual
                      ? contexto.ibge.populacaoAtual.valor.toLocaleString('pt-BR')
                      : '—'}
                  </span>
                  <span className="figure-cell__label">
                    População IBGE ({contexto.ibge.populacaoAtual?.ano || '—'})
                  </span>
                  <span className="figure-cell__hint">
                    {contexto.ibge.populacaoAtual && resumo.pago > 0
                      ? `Gasto pago 2026: ${brl.format(resumo.pago / contexto.ibge.populacaoAtual.valor)} / hab.`
                      : 'Cód. IBGE ' + contexto.meta.idMunicipio}
                  </span>
                </div>
                <div className="figure-cell">
                  <span className="figure-cell__value">
                    {contexto.ibge.pibAtual
                      ? brlCompact.format(contexto.ibge.pibAtual.valorReais)
                      : '—'}
                  </span>
                  <span className="figure-cell__label">
                    PIB Municipal ({contexto.ibge.pibAtual?.ano || '—'})
                  </span>
                  <span className="figure-cell__hint">
                    {contexto.ibge.pibAtual?.perCapitaEstimado
                      ? `PIB per capita: ${brl.format(contexto.ibge.pibAtual.perCapitaEstimado)}`
                      : 'Base IBGE'}
                  </span>
                </div>
                <div className="figure-cell">
                  <span className="figure-cell__value figure-cell__value--accent">
                    {contexto.tse.cruzamentoDoadoresContratados.length}
                  </span>
                  <span className="figure-cell__label">Doadores TSE × Licitações</span>
                  <span className="figure-cell__hint">
                    {contexto.tse.totalDoadoresAnalisados} doadores de 2024 cruzados
                  </span>
                </div>
              </div>

              {contexto.siconfi.despesasPorFuncao.length > 0 && (
                <div>
                  <h3 style={{ marginBottom: 'var(--space-sm)' }}>
                    Despesas pagas por área (SICONFI {contexto.siconfi.ano})
                  </h3>
                  <ul className="ruled">
                    {contexto.siconfi.despesasPorFuncao.map((f) => (
                      <li key={f.funcao} className="ledger-row">
                        <div className="ledger-row__main">
                          <strong>{f.funcao}</strong>
                        </div>
                        <div className="ledger-row__aside">
                          <span className="ledger-row__amount">{brl.format(f.valorPago)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {contexto.ideb.length > 0 && (
                <div>
                  <h3 style={{ marginBottom: 'var(--space-sm)' }}>IDEB — Rede Municipal (INEP)</h3>
                  <ul className="ruled">
                    {contexto.ideb.map((item, idx) => (
                      <li key={idx} className="ledger-row">
                        <div className="ledger-row__main">
                          <strong>{item.ensino} — {item.anosEscolares}</strong>
                          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-muted)' }}>
                            Ano {item.ano}
                          </span>
                        </div>
                        <div className="ledger-row__aside">
                          <span className="ledger-row__amount">
                            {item.ideb != null ? item.ideb.toFixed(1) : '—'}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )
        )}

        {/* ABA 6: Todos os portais oficiais */}
        {tab === 'portais' && (
          <ul className="ruled">
            {meta.linksOficiais.map((link) => (
              <li key={link.url} className="proposal-row">
                <div className="proposal-row__footer">
                  <strong style={{ color: 'var(--color-ink)', fontSize: 'var(--text-base)' }}>
                    {link.label}
                  </strong>
                  <a href={link.url} target="_blank" rel="noreferrer">
                    Acessar fonte oficial <ExternalLink size={13} aria-hidden="true" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
