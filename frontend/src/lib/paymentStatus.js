const STATUS = {
  CREATED: { label: 'Created', tone: 'wait' },
  AUTHORIZING: { label: 'Waiting for the bank', tone: 'wait' },
  AUTHORIZED: { label: 'Authorized', tone: 'wait' },
  CAPTURING: { label: 'Capturing', tone: 'wait' },
  CAPTURED: { label: 'Captured', tone: 'ok', final: true },
  SETTLED: { label: 'Settled', tone: 'ok', final: true },
  FAILED: { label: 'Failed', tone: 'bad', final: true },
  CANCELLED: { label: 'Cancelled', tone: 'bad', final: true },
  AUTH_EXPIRED: { label: 'Expired', tone: 'bad', final: true },
  PARTIALLY_REFUNDED: { label: 'Partly refunded', tone: 'ok', final: true },
  REFUNDED: { label: 'Refunded', tone: 'ok', final: true },
};

export const describeStatus = (status) => STATUS[status] ?? { label: status, tone: 'wait' };
export const isFinal = (status) => Boolean(STATUS[status]?.final);
export const isPaid = (status) => STATUS[status]?.tone === 'ok';

const METHODS = { CARD: 'Card', UPI: 'UPI', NETBANKING: 'Net banking' };
export const describeMethod = ({ method, last4 }) =>
  last4 ? `Card ending ${last4}` : (METHODS[method] ?? method);

const REASONS = {
  CARD_DECLINED: 'The bank declined this card',
  CARD_EXPIRED: 'This card has expired',
  UPI_REJECTED: 'The bank rejected this UPI ID',
  BANK_REJECTED: 'The bank rejected this payment',
  PAYMENT_GATEWAY_ROUTER_UNREACHABLE: 'The payment service got no usable answer from the vault',
};

/** Why a payment failed, in plain words, with the backend's code when it gave one. */
export function describeFailure({ errorCode, errorDescription }) {
  if (!errorCode) {
    // Only an instant refusal carries a reason. The gateway has no endpoint that returns a later one.
    return {
      title: 'The bank declined this payment',
      detail: 'The gateway doesn’t pass on the bank’s reason for a later decline.',
    };
  }
  return {
    title: REASONS[errorCode] ?? errorDescription ?? 'The payment could not be completed',
    detail: `Code ${errorCode}`,
  };
}
