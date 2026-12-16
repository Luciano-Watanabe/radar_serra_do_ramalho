import { useEffect, useState } from 'react';
import type { PrefeituraData } from '../types/prefeitura';

interface UsePrefeituraDataState {
  data: PrefeituraData | null;
  loading: boolean;
  error: string | null;
}

export function usePrefeituraData(): UsePrefeituraDataState {
  const [state, setState] = useState<UsePrefeituraDataState>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    fetch('/data/prefeitura.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} ao carregar prefeitura.json`);
        return res.json() as Promise<PrefeituraData>;
      })
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            data: null,
            loading: false,
            error:
              err instanceof Error
                ? err.message
                : 'Erro ao carregar os dados da Prefeitura.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
