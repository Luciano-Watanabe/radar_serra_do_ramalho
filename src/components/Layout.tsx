import type { ReactNode } from 'react';
import { Clock, ExternalLink, Radar } from 'lucide-react';
import { cityConfig } from '../config/city';
import { formatDateTimePt } from '../utils/format';

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  collectedAt?: string;
  legislaturaLabel?: string;
  children: ReactNode;
}

export function Layout({
  currentPath,
  onNavigate,
  collectedAt,
  legislaturaLabel,
  children,
}: LayoutProps) {
  const navItems = [
    { path: '/', label: 'Câmara' },
    { path: '/vereadores', label: 'Vereadores' },
    { path: '/prefeitura', label: 'Prefeitura' },
    { path: '/metodologia', label: 'Metodologia' },
  ];

  const isActive = (path: string) => {
    if (path === '/') return currentPath === '/';
    return currentPath === path || currentPath.startsWith(`${path}/`);
  };

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="shell">
      <header className="site-header">
        <div className="container site-header__inner">
          <a
            href="/"
            className="wordmark"
            onClick={(e) => handleLink(e, '/')}
            aria-label={`${cityConfig.siteName} — Página inicial`}
          >
            <Radar size={20} strokeWidth={2.2} aria-hidden="true" />
            <span>{cityConfig.siteName}</span>
            <span className="wordmark__uf">{cityConfig.cityUf}</span>
          </a>

          <nav className="nav" aria-label="Navegação principal">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className={`nav__link${isActive(item.path) ? ' nav__link--active' : ''}`}
                aria-current={isActive(item.path) ? 'page' : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="sync-bar">
          <div className="container sync-bar__inner">
            <span className="sync-bar__meta">
              <Clock size={14} aria-hidden="true" />
              <span>
                Última coleta oficial:{' '}
                <strong className="mono-num">
                  {collectedAt ? formatDateTimePt(collectedAt) : 'carregando...'}
                </strong>
              </span>
            </span>
            <span>
              Câmara Municipal de {cityConfig.cityName}/{cityConfig.cityUf}
              {legislaturaLabel ? ` (${legislaturaLabel})` : ''}
            </span>
          </div>
        </div>
      </header>

      <main className="main">
        <div className="container">{children}</div>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <div>
            <strong>{cityConfig.siteName}</strong> — dados públicos oficiais da Câmara Municipal de{' '}
            {cityConfig.cityName}/{cityConfig.cityUf}. Sem login, sem anúncios, sem rastreamento.
          </div>
          <div className="site-footer__links">
            {cityConfig.camaraUrl && (
              <a href={cityConfig.camaraUrl} target="_blank" rel="noreferrer">
                Site da Câmara <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
            {cityConfig.transparenciaUrl && (
              <a href={cityConfig.transparenciaUrl} target="_blank" rel="noreferrer">
                Portal da Transparência <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
            {cityConfig.diarioUrl && (
              <a href={cityConfig.diarioUrl} target="_blank" rel="noreferrer">
                Diário Oficial <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
            {cityConfig.saplUrl && (
              <a href={cityConfig.saplUrl} target="_blank" rel="noreferrer">
                SAPL <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
