import { useSyncExternalStore } from 'react';

const KEY = 'payzen.token';
const listeners = new Set();
let cache = { token: undefined, session: null };

function decode(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(part), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    return { token, merchantId: claims.merchant_id, email: claims.sub, expiresAt: claims.exp * 1000 };
  } catch {
    return null;
  }
}

const emit = () => listeners.forEach((fn) => fn());

/** The signed-in merchant, or null. An expired token counts as signed out. */
export function getSession() {
  const token = sessionStorage.getItem(KEY);
  if (token !== cache.token) cache = { token, session: token ? decode(token) : null };
  if (cache.session && cache.session.expiresAt <= Date.now()) return null;
  return cache.session;
}

export function startSession(token) {
  sessionStorage.setItem(KEY, token);
  emit();
}

export function endSession() {
  sessionStorage.removeItem(KEY);
  emit();
}

export function useSession() {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, getSession);
}
