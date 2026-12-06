import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { RESTAURANT } from './data/menu';
import { taxHalfUp, paise } from './domain/money';

// Cart state is shared by every page. The draft persists in localStorage under a versioned key.
// Only item choices and mode are stored. Kitchen notes and any personal data are never persisted.
export type Mode = 'pickup' | 'dine-in' | 'delivery';
export const MODES: Mode[] = ['pickup', 'dine-in', 'delivery'];
export const STORAGE_KEY = 'amber.cart.v1';
const VERSION = 1;

export interface CartLine {
  key: string;
  slug: string;
  name: string;
  unitPaise: number;
  qty: number;
  detail: string; // variant, modifiers and (in memory only) note
}
export interface NewLine { slug: string; name: string; unitPaise: number; qty: number; detail: string }

interface CartApi {
  lines: CartLine[];
  mode: Mode;
  count: number;
  subtotal: number;
  tax: number;
  total: number;
  notice: string | null;
  dismissNotice: () => void;
  setMode: (m: Mode) => void;
  addLine: (line: NewLine) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartApi | null>(null);
const TAX_BP = RESTAURANT.taxPercent * 100;
const keyOf = (slug: string, detail: string) => `${slug}|${detail}`;
const stripNote = (detail: string) => detail.replace(/;n=.*$/, ';n=');

function isLine(x: unknown): x is Omit<CartLine, 'key'> {
  if (!x || typeof x !== 'object') return false;
  const l = x as Record<string, unknown>;
  return typeof l.slug === 'string' && /^[a-z0-9-]{1,60}$/.test(l.slug) &&
    typeof l.name === 'string' && l.name.length <= 120 &&
    Number.isSafeInteger(l.unitPaise) && (l.unitPaise as number) >= 0 && (l.unitPaise as number) <= 10_000_000 &&
    Number.isInteger(l.qty) && (l.qty as number) >= 1 && (l.qty as number) <= 99 &&
    typeof l.detail === 'string' && (l.detail as string).length <= 300;
}

// Returns a usable draft, or null with a reason when the stored value is unreadable or from another version.
export function loadDraft(raw: string | null): { lines: CartLine[]; mode: Mode; discarded: boolean } {
  const empty = { lines: [], mode: 'pickup' as Mode, discarded: false };
  if (raw === null) return empty;
  try {
    const d = JSON.parse(raw);
    if (!d || d.version !== VERSION || !MODES.includes(d.mode) || !Array.isArray(d.lines) || !d.lines.every(isLine)) {
      return { ...empty, discarded: true };
    }
    const lines: CartLine[] = [];
    for (const l of d.lines as Omit<CartLine, 'key'>[]) {
      const key = keyOf(l.slug, l.detail);
      const hit = lines.find(x => x.key === key);
      if (hit) hit.qty = Math.min(99, hit.qty + l.qty);
      else lines.push({ key, slug: l.slug, name: l.name, unitPaise: l.unitPaise, qty: l.qty, detail: l.detail });
    }
    return { lines, mode: d.mode, discarded: false };
  } catch {
    return { ...empty, discarded: true };
  }
}

function readStorage(): string | null {
  try { return window.localStorage.getItem(STORAGE_KEY); } catch { return null; }
}
function writeStorage(lines: CartLine[], mode: Mode) {
  try {
    const persisted = { version: VERSION, mode, lines: lines.map(l => ({ slug: l.slug, name: l.name, unitPaise: l.unitPaise, qty: l.qty, detail: stripNote(l.detail) })) };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch {
    // Storage unavailable (private mode or quota): the cart still works for this visit.
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [init] = useState(() => {
    const raw = readStorage();
    const draft = loadDraft(raw);
    if (draft.discarded) { try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ } }
    return draft;
  });
  const [lines, setLines] = useState<CartLine[]>(init.lines);
  const [mode, setMode] = useState<Mode>(init.mode);
  const [notice, setNotice] = useState<string | null>(init.discarded ? 'Your saved cart could not be read and was cleared.' : null);

  useEffect(() => { writeStorage(lines, mode); }, [lines, mode]);

  const value = useMemo<CartApi>(() => {
    let count = 0;
    let subtotal = 0;
    for (const l of lines) { count += l.qty; subtotal += l.unitPaise * l.qty; }
    const tax = taxHalfUp(paise(subtotal), TAX_BP);
    return {
      lines, mode, count, subtotal, tax, total: subtotal + tax, notice,
      dismissNotice: () => setNotice(null),
      setMode,
      addLine: input => {
        if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > 99) throw new Error('Quantity must be 1 to 99');
        if (!Number.isSafeInteger(input.unitPaise) || input.unitPaise < 0) throw new Error('Unit price must be whole paise');
        const key = keyOf(input.slug, input.detail);
        setLines(prev => {
          const hit = prev.find(l => l.key === key);
          if (hit) return prev.map(l => (l.key === key ? { ...l, qty: Math.min(99, l.qty + input.qty) } : l));
          return [...prev, { key, slug: input.slug, name: input.name, unitPaise: input.unitPaise, qty: input.qty, detail: input.detail }];
        });
      },
      setQty: (key, qty) => {
        if (!Number.isInteger(qty) || qty < 1 || qty > 99) return;
        setLines(prev => prev.map(l => (l.key === key ? { ...l, qty } : l)));
      },
      removeLine: key => setLines(prev => prev.filter(l => l.key !== key)),
      clear: () => setLines([]),
    };
  }, [lines, mode, notice]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
