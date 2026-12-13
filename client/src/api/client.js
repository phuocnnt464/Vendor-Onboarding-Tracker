// Wrapper fetch duy nhất: gắn token, timeout 10s, chuẩn hoá lỗi.

const TOKEN_KEY = 'vot.token';
const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isNetwork() {
    return this.status === 0 || this.status >= 500;
  }
}

export const tokenStorage = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

let unauthorizedHandler = null;
/** AuthContext đăng ký hàm này để về màn login khi nhận 401. */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

const NETWORK_MESSAGE = 'Could not connect to the server. Please try again.';

async function request(method, path, body, { skipAuthRedirect = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const headers = { Accept: 'application/json' };
  const token = tokenStorage.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: NETWORK_MESSAGE });
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch {
    // body rỗng hoặc không phải JSON (vd. proxy lỗi khi server tắt)
  }

  if (!res.ok) {
    const err = new ApiError({
      status: res.status,
      code: data?.error?.code ?? (res.status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN'),
      message: res.status >= 500 ? NETWORK_MESSAGE : data?.error?.message ?? `Request failed (${res.status})`,
      details: data?.error?.details,
    });
    if (res.status === 401 && !skipAuthRedirect) {
      tokenStorage.clear();
      unauthorizedHandler?.();
    }
    throw err;
  }
  return data;
}

export const api = {
  login: (username, password) => request('POST', '/login', { username, password }, { skipAuthRedirect: true }),
  logout: () => request('POST', '/logout', undefined, { skipAuthRedirect: true }),
  me: () => request('GET', '/me', undefined, { skipAuthRedirect: true }),
  listVendors: () => request('GET', '/vendors'),
  getEvents: (id) => request('GET', `/vendors/${id}/events`),
  changeStage: (id, { toStage, expectedVersion, note }) =>
    request('POST', `/vendors/${id}/stage`, { toStage, expectedVersion, note: note || undefined }),
  changeStatus: (id, { toStatus, expectedVersion, note }) =>
    request('POST', `/vendors/${id}/status`, { toStatus, expectedVersion, note: note || undefined }),
};
