// Order fulfilment and payment state machines (H section). Kept separate on purpose.
export const ORDER_TRANSITIONS: Record<string, readonly string[]> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['SERVED', 'PICKED_UP', 'OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  SERVED: ['COMPLETED'],
  PICKED_UP: ['COMPLETED'],
  DELIVERED: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export const PAYMENT_TRANSITIONS: Record<string, readonly string[]> = {
  CREATED: ['INITIATED'],
  INITIATED: ['PENDING', 'FAILED', 'EXPIRED'],
  PENDING: ['CAPTURED', 'FAILED', 'EXPIRED'],
  CAPTURED: [],
  FAILED: [],
  EXPIRED: [],
};

export const REFUND_TRANSITIONS: Record<string, readonly string[]> = {
  REQUESTED: ['PROCESSING'],
  PROCESSING: ['SUCCEEDED', 'FAILED'],
  SUCCEEDED: [],
  FAILED: ['PROCESSING'], // retry with same idempotency key only
};

export function canTransition(table: Record<string, readonly string[]>, from: string, to: string): boolean {
  return (table[from] ?? []).includes(to);
}
