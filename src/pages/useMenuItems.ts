import { useEffect, useState } from 'react';
import { fallbackViews, toViews, type MenuView } from './MenuPage';

// Same data source as the standard menu (live API, demo copy when unreachable), so the 3D tour and the 2D menu always agree.
export function useMenuItems(): { items: MenuView[]; loading: boolean; fallback: boolean } {
  const [state, setState] = useState<{ items: MenuView[]; loading: boolean; fallback: boolean }>({ items: [], loading: true, fallback: false });
  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/menu')
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(data => { if (!cancelled) setState({ items: toViews(data), loading: false, fallback: false }); })
      .catch(() => { if (!cancelled) setState({ items: fallbackViews(), loading: false, fallback: true }); });
    return () => { cancelled = true; };
  }, []);
  return state;
}
