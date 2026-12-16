import { useEffect, useState } from 'react';
import type { RadarData } from '../types/radar';

interface UseRadarDataState {
  data: RadarData | null;
  loading: boolean;
  error: string | null;
}

export function useRadarData(): UseRadarDataState {
  const [state, setState] = useState<UseRadarDataState>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    fetch('/data/dados.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} ao carregar dados.json`);
        return res.json() as Promise<RadarData>;
      })
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            data: null,
            loading: false,
            error: err instanceof Error ? err.message : 'Erro ao carregar os dados oficiais.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
