export type ApiSuccess<T> = {
  data: T;
  serverTime: string;
};

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNPROCESSABLE_ENTITY'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR';

export type ApiError = {
  error: {
    code: ApiErrorCode;
    message: string;
  };
};

export class AppHttpError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'AppHttpError';
    this.status = status;
    this.code = code;
  }
}

export function ok<T>(data: T, now: Date = new Date()): ApiSuccess<T> {
  return {
    data,
    serverTime: now.toISOString(),
  };
}

export function fail(code: ApiErrorCode, message: string): ApiError {
  return {
    error: {
      code,
      message,
    },
  };
}
