import { test, expect } from '@playwright/test';
import { paise, parseRupees, mulQty, taxHalfUp, formatINR } from '../../src/domain/money';
import { parseUtc, businessDate, isWithinHours } from '../../src/domain/time';
import { canTransition, ORDER_TRANSITIONS, PAYMENT_TRANSITIONS, REFUND_TRANSITIONS } from '../../src/domain/states';
import { DomainError, toErrorBody } from '../../src/domain/errors';

const throwsCode = (fn: () => unknown, code: string) => {
  try { fn(); } catch (e) { return e instanceof DomainError && e.code === code; }
  return false;
};

test('money: rejects floats, negatives, unsafe and oversized amounts', () => {
  expect(throwsCode(() => paise(1.5), 'INVALID_AMOUNT')).toBe(true);
  expect(throwsCode(() => paise(-1), 'INVALID_AMOUNT')).toBe(true);
  expect(throwsCode(() => paise(Number.NaN), 'INVALID_AMOUNT')).toBe(true);
  expect(throwsCode(() => paise(2_000_000_000), 'INVALID_AMOUNT')).toBe(true);
});

test('money: parseRupees exact paise, rejects bad strings', () => {
  expect(parseRupees('299')).toBe(29900);
  expect(parseRupees('299.5')).toBe(29950);
  expect(parseRupees('299.05')).toBe(29905);
  for (const bad of ['2.555', '1e3', '-1', ' 1', '', 'abc', '1.']) {
    expect(throwsCode(() => parseRupees(bad), 'INVALID_AMOUNT')).toBe(true);
  }
});

test('money: quantity bounds', () => {
  expect(mulQty(paise(29900), 2)).toBe(59800);
  for (const q of [0, 100, 1.5, -1]) expect(throwsCode(() => mulQty(paise(100), q), 'INVALID_QUANTITY')).toBe(true);
});

test('money: tax uses half-up integer rounding (500 bp = 5%)', () => {
  expect(taxHalfUp(paise(10), 500)).toBe(1); // 0.50 -> 1 paisa
  expect(taxHalfUp(paise(9), 500)).toBe(0);  // 0.45 -> 0
  expect(taxHalfUp(paise(29900), 500)).toBe(1495); // demo fixture: 299 at 5%
  expect(formatINR(paise(31400))).toBe('INR 314.00');
});

test('time: rejects local/offset-less times, accepts UTC', () => {
  expect(throwsCode(() => parseUtc('2026-12-07T10:00:00'), 'INVALID_TIME')).toBe(true);
  expect(throwsCode(() => parseUtc('2026-13-07T10:00:00Z'), 'INVALID_TIME')).toBe(true);
  expect(parseUtc('2026-12-07T10:00:00Z').toISOString()).toBe('2026-12-07T10:00:00.000Z');
});

test('time: business date crosses midnight in Asia/Kolkata', () => {
  // 19:00 UTC on 6 Dec is 00:30 on 7 Dec in India
  expect(businessDate(parseUtc('2026-12-06T19:00:00Z'))).toBe('2026-12-07');
  expect(businessDate(parseUtc('2026-12-06T18:00:00Z'))).toBe('2026-12-06');
});

test('time: opening window, closed outside hours, overnight rejected', () => {
  expect(isWithinHours('11:00', '11:00', '23:00')).toBe(true);
  expect(isWithinHours('23:00', '11:00', '23:00')).toBe(false);
  expect(throwsCode(() => isWithinHours('10:00', '23:00', '02:00'), 'INVALID_TIME')).toBe(true);
});

test('states: order transitions allowed and denied', () => {
  expect(canTransition(ORDER_TRANSITIONS, 'SUBMITTED', 'ACCEPTED')).toBe(true);
  expect(canTransition(ORDER_TRANSITIONS, 'COMPLETED', 'ACCEPTED')).toBe(false);
  expect(canTransition(ORDER_TRANSITIONS, 'REJECTED', 'ACCEPTED')).toBe(false);
  expect(canTransition(ORDER_TRANSITIONS, 'READY', 'SERVED')).toBe(true);
});

test('states: payment cannot leave CAPTURED; refund retry path exists', () => {
  expect(canTransition(PAYMENT_TRANSITIONS, 'CAPTURED', 'PENDING')).toBe(false);
  expect(canTransition(PAYMENT_TRANSITIONS, 'PENDING', 'CAPTURED')).toBe(true);
  expect(canTransition(REFUND_TRANSITIONS, 'FAILED', 'PROCESSING')).toBe(true);
  expect(canTransition(REFUND_TRANSITIONS, 'SUCCEEDED', 'PROCESSING')).toBe(false);
});

test('errors: stable body shape with correlation id', () => {
  const body = toErrorBody(new DomainError('INVALID_AMOUNT', 'Bad', 'amount'), 'req-1');
  expect(body).toEqual({ error: { code: 'INVALID_AMOUNT', message: 'Bad', field: 'amount', retryable: false, correlationId: 'req-1' } });
});
