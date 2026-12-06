import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { MENU, RESTAURANT } from './data/menu';

interface CartApi {
  lines: Record<string, number>;
  count: number;
  subtotal: number;
  tax: number;
  total: number;
  add: (id: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Record<string, number>>({});

  const value = useMemo<CartApi>(() => {
    let count = 0;
    let subtotal = 0;
    for (const [id, qty] of Object.entries(lines)) {
      const item = MENU.find(m => m.id === id);
      if (!item) continue;
      count += qty;
      subtotal += qty * item.price;
    }
    const tax = Math.round((subtotal * RESTAURANT.taxPercent) / 100);
    return {
      lines,
      count,
      subtotal,
      tax,
      total: subtotal + tax,
      add: id => setLines(prev => ({ ...prev, [id]: (prev[id] ?? 0) + 1 })),
      clear: () => setLines({}),
    };
  }, [lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
