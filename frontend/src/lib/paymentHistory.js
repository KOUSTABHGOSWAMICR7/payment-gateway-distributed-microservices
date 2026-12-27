import { useSyncExternalStore } from 'react';

// The backend has no endpoint that lists payments, so this browser remembers the ones it made.
// Only IDs, amounts, methods, statuses and times are kept: never card data, tokens or UPI IDs.
const FIELDS = [
  'id', 'orderId', 'amountUnits', 'method', 'last4', 'status', 'errorCode', 'errorDescription',
  'tokenizedAt', 'startedAt', 'finishedAt',
];
const EMPTY = [];
const listeners = new Set();
const cache = new Map();
const keyFor = (merchantId) => `payzen.payments.${merchantId}`;

export function getPayments(merchantId) {
  const raw = localStorage.getItem(keyFor(merchantId));
  const hit = cache.get(merchantId);
  if (hit && hit.raw === raw) return hit.list;
  let list = EMPTY;
  try {
    const parsed = JSON.parse(raw ?? '[]');
    if (Array.isArray(parsed)) list = parsed;
  } catch {
    // unreadable history is treated as empty
  }
  cache.set(merchantId, { raw, list });
  return list;
}

/** Adds a payment, or updates the one with the same id. */
export function savePayment(merchantId, payment) {
  const list = getPayments(merchantId);
  const old = list.find((p) => p.id === payment.id);
  const merged = { ...old, ...payment };
  const clean = Object.fromEntries(FIELDS.filter((f) => merged[f] != null).map((f) => [f, merged[f]]));
  const next = old ? list.map((p) => (p.id === clean.id ? clean : p)) : [clean, ...list];
  try {
    localStorage.setItem(keyFor(merchantId), JSON.stringify(next.slice(0, 200)));
  } catch {
    // storage is full: remember it until the page closes, so the payment still works
    cache.set(merchantId, { raw: localStorage.getItem(keyFor(merchantId)), list: next });
  }
  listeners.forEach((fn) => fn());
  return clean;
}

function subscribe(fn) {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
}

export function usePayments(merchantId) {
  return useSyncExternalStore(subscribe, () => getPayments(merchantId));
}
