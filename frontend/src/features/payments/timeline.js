import { isFinal, isPaid } from '../../lib/paymentStatus.js';

/** The steps a payment went through, and which part of the backend did each one. */
export function buildTimeline(payment) {
  const { status, errorCode, tokenizedAt, startedAt, finishedAt } = payment;
  const steps = [];
  const add = (name, at, text, part, tone = 'done') => steps.push({ name, at, text, part, tone });

  if (tokenizedAt) {
    add('Card secured', tokenizedAt, 'The card number was encrypted and swapped for a token. Only the token goes further.', 'Vault service');
  }
  add('Created', startedAt, 'The payment was recorded before the bank was contacted.', 'Payment service');

  const refusedAtOnce = Boolean(errorCode);
  if (!refusedAtOnce) {
    add(
      'Authorizing',
      startedAt,
      isFinal(status)
        ? 'The simulated bank decided whether to approve the payment.'
        : 'The simulated bank is deciding. It usually answers within 10 seconds.',
      'Bank simulator',
      isFinal(status) ? 'done' : 'wait',
    );
  }
  if (isPaid(status)) {
    add('Captured', finishedAt, 'The bank approved and the money was captured automatically. Kafka then carries the event to any webhooks you have set up.', 'Payment service, then operations service', 'ok');
  } else if (isFinal(status)) {
    const text =
      errorCode === 'PAYMENT_GATEWAY_ROUTER_UNREACHABLE'
        ? 'The payment service got no usable answer from the vault, so it closed the payment. The order can still be paid.'
        : refusedAtOnce
          ? 'Refused straight away. The order can still be paid.'
          : 'The bank declined, so the payment was closed. The order can still be paid.';
    add('Failed', finishedAt, text, 'Payment service', 'bad');
  }
  return steps;
}
