import { useRef, useState } from 'react';
import { createOrder } from '../../api/orders.js';
import { startPayment } from '../../api/payments.js';
import { tokenizeCard } from '../../api/vault.js';
import { newIdempotencyKey } from '../../lib/ids.js';
import { savePayment, usePayments } from '../../lib/paymentHistory.js';

/**
 * One checkout, from amount to payment.
 * step: 'amount' -> 'method' -> 'sending' -> 'started', or 'unsure' when no clear answer came back.
 */
export function useCheckout(merchantId) {
  const [state, setState] = useState({ step: 'amount', order: null, paymentId: null, error: null, repeat: null });
  const busy = useRef(false); // state updates are too slow to stop a quick second click
  const attempt = useRef(null);
  const payment = usePayments(merchantId).find((p) => p.id === state.paymentId);
  const update = (change) => setState((old) => ({ ...old, ...change }));

  async function once(work) {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  }

  const placeOrder = (details) =>
    once(async () => {
      update({ creating: true, error: null });
      try {
        const order = await createOrder(details);
        update({ step: 'method', order, creating: false });
      } catch (error) {
        update({ creating: false, error });
      }
    });

  async function send() {
    const { last4, tokenizedAt, ...request } = attempt.current;
    update({ step: 'sending', error: null });
    try {
      const result = await startPayment(request);
      const now = Date.now();
      savePayment(merchantId, {
        id: result.id,
        orderId: result.orderId,
        amountUnits: result.amount.amountUnits,
        method: result.method,
        status: result.status,
        errorCode: result.errorCode,
        errorDescription: result.errorDescription,
        last4,
        tokenizedAt,
        startedAt: now,
        ...(result.status === 'FAILED' && { finishedAt: now }),
      });
      update({ step: 'started', paymentId: result.id });
    } catch (error) {
      // The payment may exist. Asking again with the same key can't create a second one.
      const unsure = error.outcomeUnknown || error.status === 429 || error.code === 'IDEMPOTENCY_CONFLICT';
      update({ step: unsure ? 'unsure' : 'method', error });
    }
  }

  /** choice: { method: 'CARD', card } or { method, methodDetails } */
  const pay = ({ method, card, methodDetails }) =>
    once(async () => {
      update({ step: 'sending', error: null });
      let details = methodDetails;
      let cardInfo = {};
      if (method === 'CARD') {
        try {
          const { token, lastFour } = await tokenizeCard(card);
          details = { token };
          cardInfo = { last4: lastFour, tokenizedAt: Date.now() };
        } catch (error) {
          update({ step: 'method', error });
          return;
        }
      }
      attempt.current = {
        orderId: state.order.id,
        method,
        methodDetails: details,
        idempotencyKey: newIdempotencyKey(),
        ...cardInfo,
      };
      await send();
    });

  /** Sends the last payment request again, unchanged, to show that its key can't start a second payment. */
  const repeatRequest = () =>
    once(async () => {
      update({ repeat: { sending: true } });
      const { last4, tokenizedAt, ...request } = attempt.current;
      try {
        const { id } = await startPayment(request);
        update({ repeat: { paymentId: id } });
      } catch (error) {
        update({ repeat: { error } });
      }
    });

  return {
    ...state,
    payment,
    placeOrder,
    pay,
    resend: () => once(send),
    repeatRequest,
    tryAgain: () => update({ step: 'method', paymentId: null, error: null, repeat: null }),
    startOver: () => update({ step: 'amount', order: null, paymentId: null, error: null, repeat: null }),
  };
}
