import { state } from './state.js';

let refreshPromise = null;

export async function refreshSession() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = fetch('/api/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include'
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const payload = await response.json();
      state.authenticated = true;
      state.user = payload.user;
      state.csrfToken = payload.csrfToken;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const method = String(options.method || 'GET').toUpperCase();
  const isSafeMethod = ['GET', 'HEAD', 'OPTIONS'].includes(method);

  if (!isSafeMethod && state.csrfToken) {
    headers['X-CSRF-Token'] = state.csrfToken;
  }

  let response = await fetch(`/api${path}`, { ...options, headers, credentials: 'include' });
  const cannotRefresh = ['/auth/login', '/auth/register', '/auth/forgot-password',
    '/auth/reset-password', '/auth/refresh'].includes(path);

  if (response.status === 401 && !cannotRefresh && await refreshSession()) {
    if (!isSafeMethod) headers['X-CSRF-Token'] = state.csrfToken;
    response = await fetch(`/api${path}`, { ...options, headers, credentials: 'include' });
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'Request failed');
  }
  if (response.status === 204) return null;
  return response.json();
}
