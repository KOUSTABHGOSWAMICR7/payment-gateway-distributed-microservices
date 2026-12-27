import { useEffect, useState } from 'react';
import { waitForFinalStatus } from '../../api/payments.js';
import { savePayment } from '../../lib/paymentHistory.js';
import { isFinal } from '../../lib/paymentStatus.js';

// Later than this, we know the result but not when it happened, so no time is shown
const SEEN_LIVE_MS = 75000;

/** Follows a payment until the bank decides, and saves the result. phase: 'checking' | 'stalled' | 'idle' */
export function useLiveStatus(merchantId, payment) {
  const [round, setRound] = useState(0);
  const [stopped, setStopped] = useState(null);
  const id = payment?.id;
  const startedAt = payment?.startedAt;
  const pending = Boolean(payment) && !isFinal(payment.status);
  const run = `${id}:${round}`;

  useEffect(() => {
    if (!pending) return undefined;
    const controller = new AbortController();
    waitForFinalStatus(id, { signal: controller.signal })
      .then((status) => {
        if (controller.signal.aborted) return;
        if (!status) return setStopped({ run, error: null });
        const now = Date.now();
        savePayment(merchantId, { id, status, ...(now - startedAt < SEEN_LIVE_MS && { finishedAt: now }) });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setStopped({ run, error });
      });
    return () => controller.abort();
  }, [merchantId, id, startedAt, pending, run]);

  const isStopped = stopped?.run === run;
  return {
    phase: !pending ? 'idle' : isStopped ? 'stalled' : 'checking',
    error: pending && isStopped ? stopped.error : null,
    checkAgain: () => setRound(round + 1),
  };
}
