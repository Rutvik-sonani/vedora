export type ApiSuccess<T> = {
  ok: true;
  data: T;
};

export type ApiFailure = {
  ok: false;
  message: string;
  errors?: Record<string, string>;
};

export function apiSuccess<T>(data: T): ApiSuccess<T> {
  return { ok: true, data };
}

export function apiFailure(message: string, errors?: Record<string, string>): ApiFailure {
  return errors ? { ok: false, message, errors } : { ok: false, message };
}
