import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { useRadarData } from './hooks/useRadarData';
import { HomePage } from './pages/HomePage';
import { VereadoresPage } from './pages/VereadoresPage';
import { VereadorDetailPage } from './pages/VereadorDetailPage';
import { MetodologiaPage } from './pages/MetodologiaPage';
import { PrefeituraPage } from './pages/PrefeituraPage';

function getPathname() {
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

export function App() {
  const [path, setPath] = useState<string>(getPathname);
  const { data, loading, error } = useRadarData();

  useEffect(() => {
    const onPop = () => setPath(getPathname());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const normalized = nextPath.replace(/\/+$/, '') || '/';
    if (normalized !== getPathname()) {
      window.history.pushState({}, '', normalized);
    }
    setPath(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const renderContent = () => {
    if (loading) {
      return (
        <div className="empty-state">
          Carregando os dados públicos da Câmara...
        </div>
      );
    }

    if (error || !data) {
      return (
        <div className="empty-state">
          <h2>Não foi possível carregar os dados</h2>
          <p style={{ marginTop: 'var(--space-xs)' }}>
            {error || 'Execute o coletor (npm run collect) para gerar public/data/dados.json.'}
          </p>
        </div>
      );
    }

    if (path === '/' || path === '') {
      return <HomePage data={data} onNavigate={navigate} />;
    }

    if (path === '/vereadores') {
      return <VereadoresPage data={data} onNavigate={navigate} />;
    }

    if (path.startsWith('/vereadores/')) {
      const slug = decodeURIComponent(path.slice('/vereadores/'.length));
      return <VereadorDetailPage slug={slug} data={data} onNavigate={navigate} />;
    }

    if (path === '/prefeitura') {
      return <PrefeituraPage />;
    }

    if (path === '/metodologia') {
      return <MetodologiaPage data={data} />;
    }

    return <HomePage data={data} onNavigate={navigate} />;
  };

  return (
    <Layout
      currentPath={path}
      onNavigate={navigate}
      collectedAt={data?.meta.collectedAt}
      legislaturaLabel={data?.meta.legislaturaLabel}
    >
      {renderContent()}
    </Layout>
  );
}

export default App;
