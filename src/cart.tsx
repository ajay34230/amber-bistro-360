import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { RESTAURANT } from './data/menu';
import { taxHalfUp, paise } from './domain/money';

// A cart line is one configured item. Same slug + same variant/modifiers/note merges; anything different is a new line.
export interface CartLine {
  key: string;
  slug: string;
  name: string;
  unitPaise: number;
  qty: number;
  detail: string;
}
export interface NewLine { slug: string; name: string; unitPaise: number; qty: number; detail: string }

interface CartApi {
  lines: CartLine[];
  count: number;
  subtotal: number;
  tax: number;
  total: number;
  addLine: (line: NewLine) => void;
  clear: () => void;
}

const CartContext = createContext<CartApi | null>(null);
const TAX_BP = RESTAURANT.taxPercent * 100;

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);

  const value = useMemo<CartApi>(() => {
    let count = 0;
    let subtotal = 0;
    for (const l of lines) {
      count += l.qty;
      subtotal += l.unitPaise * l.qty;
    }
    const tax = taxHalfUp(paise(subtotal), TAX_BP);
    return {
      lines,
      count,
      subtotal,
      tax,
      total: subtotal + tax,
      addLine: input => {
        if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > 99) throw new Error('Quantity must be 1 to 99');
        if (!Number.isSafeInteger(input.unitPaise) || input.unitPaise < 0) throw new Error('Unit price must be whole paise');
        const key = `${input.slug}|${input.detail}`;
        setLines(prev => {
          const hit = prev.find(l => l.key === key);
          if (hit) return prev.map(l => (l.key === key ? { ...l, qty: Math.min(99, l.qty + input.qty) } : l));
          return [...prev, { key, slug: input.slug, name: input.name, unitPaise: input.unitPaise, qty: input.qty, detail: input.detail }];
        });
      },
      clear: () => setLines([]),
    };
  }, [lines]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
