import { isFinal } from '../lib/paymentStatus.js';
import { apiClient } from './apiClient.js';

export const startPayment = ({ orderId, method, methodDetails, idempotencyKey }) =>
  apiClient('/v1/payments', {
    method: 'POST',
    headers: { 'X-Idempotency-Key': idempotencyKey },
    body: { orderId, method, methodDetails },
  });

/**
 * The backend has no endpoint that reads a payment's status. Payments are captured
 * automatically, so asking to capture one is refused with 409 and the message names the
 * current status: "Invalid transition from CAPTURED with event CAPTURE_REQUEST".
 * If a real status endpoint is added, only this function has to change.
 */
export async function getPaymentStatus(paymentId, { signal } = {}) {
  try {
    await apiClient(`/v1/payments/${paymentId}/capture`, { method: 'POST', signal });
    return 'CAPTURED';
  } catch (error) {
    const status = error.status === 409 && /\bfrom ([A-Z_]+)/.exec(error.message)?.[1];
    if (!status) throw error;
    return status;
  }
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

/** Checks every 3 seconds for up to 60. Resolves to the final status, or null if the bank is still deciding. */
export async function waitForFinalStatus(paymentId, { signal, everyMs = 3000, forMs = 60000 } = {}) {
  const deadline = Date.now() + forMs;
  let pause = everyMs;
  while (Date.now() + pause <= deadline) {
    await wait(pause, signal);
    pause = everyMs;
    try {
      const status = await getPaymentStatus(paymentId, { signal });
      if (isFinal(status)) return status;
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      if (error.status === 429) pause = Math.max(everyMs, error.retryAfter * 1000);
      else if (!error.outcomeUnknown) throw error; // a dropped connection is worth another try
    }
  }
  return null;
}
