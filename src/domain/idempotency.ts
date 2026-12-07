// A fresh random key for one submit attempt. Reused only when the same attempt is retried.
export function newKey(): string {
  const c: Crypto = crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  return Array.from(c.getRandomValues(new Uint8Array(16)), (x: number) => x.toString(16).padStart(2, '0')).join('');
}
