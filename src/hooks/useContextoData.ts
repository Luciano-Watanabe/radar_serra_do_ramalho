import { useEffect, useState } from 'react';
import type { ContextoData } from '../types/contexto';

export function useContextoData() {
  const [data, setData] = useState<ContextoData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/data/contexto.json')
      .then((res) => (res.ok ? (res.json() as Promise<ContextoData>) : null))
      .then((json) => {
        if (active) {
          setData(json);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) {
          setData(null);
          setLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { data, loaded };
}
