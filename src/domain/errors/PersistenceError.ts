export type PersistenceErrorCode =
  | 'VALIDATION_ERROR'
  | 'FUTURE_DATE_ERROR'
  | 'NOT_FOUND'
  | 'STORAGE_ERROR'
  | 'INTEGRITY_ERROR'
  | 'CONFLICT_ERROR';

export class PersistenceError extends Error {
  readonly code: PersistenceErrorCode;

  constructor(code: PersistenceErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'PersistenceError';
    this.code = code;
  }
}
