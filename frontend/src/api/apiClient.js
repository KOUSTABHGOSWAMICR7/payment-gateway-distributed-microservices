import { endSession, getSession } from '../lib/session.js';

export class ApiError extends Error {
  constructor({ status, code, message, fieldErrors = [], retryAfter = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.retryAfter = retryAfter;
  }

  /** True when the server may have acted on the request although no clear answer came back. */
  get outcomeUnknown() {
    return this.status === 0 || this.status >= 500;
  }
}

const unreachable = (status) =>
  new ApiError({ status, code: 'GATEWAY_UNREACHABLE', message: 'Can’t reach the payment gateway' });

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/** Every call to the gateway goes through here. */
export async function apiClient(path, { method = 'GET', body, headers = {}, auth = true, signal } = {}) {
  const session = auth ? getSession() : null;
  if (auth && !session) {
    endSession();
    throw new ApiError({ status: 401, code: 'UNAUTHORIZED', message: 'Please log in again' });
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(session && { Authorization: `Bearer ${session.token}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw unreachable(0);
  }

  if (response.status === 204) return null;
  const data = await readJson(response);
  if (response.ok) return data;

  if (response.status === 401 && auth) endSession();
  // The proxy answers with no JSON when the gateway itself is down
  if (response.status >= 500 && !data?.errorCode) throw unreachable(response.status);
  throw new ApiError({
    status: response.status,
    code: data?.errorCode ?? 'UNKNOWN',
    message: data?.errorDescription ?? 'The request was not accepted',
    fieldErrors: data?.fieldErrors ?? [],
    retryAfter: response.status === 429 ? Number(response.headers.get('Retry-After')) || 1 : null,
  });
}
