// Stable error format (D01). API and UI show `message` only; `code` drives logic.
export type ErrorCode =
  | 'INVALID_AMOUNT'
  | 'INVALID_QUANTITY'
  | 'INVALID_TIME'
  | 'INVALID_TRANSITION'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'VALIDATION_FAILED';

export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly field?: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string; field?: string; retryable: boolean; correlationId: string };
}

export function toErrorBody(err: DomainError, correlationId: string): ErrorBody {
  return {
    error: { code: err.code, message: err.message, field: err.field, retryable: err.retryable, correlationId },
  };
}
