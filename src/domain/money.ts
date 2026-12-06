// Money as integer paise (1 INR = 100 paise). No floats in stored or computed money.
import { DomainError } from './errors';

export type Paise = number & { readonly __brand: 'Paise' };

export const MAX_PAISE = 1_000_000_000; // 1 crore INR; sanity limit for demo data

export function paise(n: number): Paise {
  if (!Number.isSafeInteger(n)) throw new DomainError('INVALID_AMOUNT', 'Amount must be an integer number of paise');
  if (n < 0) throw new DomainError('INVALID_AMOUNT', 'Amount cannot be negative');
  if (n > MAX_PAISE) throw new DomainError('INVALID_AMOUNT', 'Amount exceeds limit');
  return n as Paise;
}

// Parses a rupee string such as "299", "299.5" or "299.05" without floats.
// Rejects exponents, signs, spaces and more than two decimals.
export function parseRupees(input: string): Paise {
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(input);
  if (!m) throw new DomainError('INVALID_AMOUNT', 'Enter an amount like 299 or 299.50', 'amount');
  const frac = (m[2] ?? '').padEnd(2, '0');
  return paise(Number(m[1]) * 100 + Number(frac));
}

export function addPaise(a: Paise, b: Paise): Paise {
  return paise(a + b);
}

export function mulQty(unit: Paise, qty: number): Paise {
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > 99) {
    throw new DomainError('INVALID_QUANTITY', 'Quantity must be a whole number from 1 to 99', 'quantity');
  }
  return paise(unit * qty);
}

// Tax in basis points (500 = 5.00%). Half-up rounding using integers only.
export function taxHalfUp(subtotal: Paise, basisPoints: number): Paise {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0 || basisPoints > 10000) {
    throw new DomainError('INVALID_AMOUNT', 'Tax rate out of range', 'taxRate');
  }
  return paise(Math.floor((subtotal * basisPoints + 5000) / 10000));
}

export function formatINR(p: Paise): string {
  return `INR ${Math.floor(p / 100)}.${String(p % 100).padStart(2, '0')}`;
}
