import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { logIn, mockGateway, renderApp, reply } from '../../test/helpers.jsx';

const ORDER = 'POST /v1/orders';
const PAY = 'POST /v1/payments';
const TOKENIZE = 'POST /v1/vault/tokenize';
const CHECK = 'POST /v1/payments/pay-1/capture';
const amount = { amountUnits: 125000, currency: 'INR' };
const order = reply(201, { id: 'order-1', amount });
const payment = (extra) => reply(201, { id: 'pay-1', orderId: 'order-1', amount, method: 'UPI', status: 'AUTHORIZING', ...extra });
const captured = reply(409, { errorCode: 'INVALID_STATE_TRANSITION', errorDescription: 'Invalid transition from CAPTURED with event CAPTURE_REQUEST' });

async function reachPay(method, details = 'Goes to the bank') {
  const user = userEvent.setup();
  renderApp('/checkout');
  await user.click(screen.getByRole('button', { name: 'Create order' }));
  await user.click(await screen.findByRole('radio', { name: method }));
  await user.click(screen.getByRole('button', { name: details }));
  return { user, pay: screen.getByRole('button', { name: 'Pay ₹1,250.00' }) };
}
const callsTo = (calls, key) => calls.filter((c) => c.key === key);

beforeEach(() => logIn());

describe('Test checkout', () => {
  it('starts one payment when Pay is clicked twice', async () => {
    const calls = mockGateway({ [ORDER]: order, [PAY]: payment(), [CHECK]: captured });
    const { pay } = await reachPay('UPI');
    fireEvent.click(pay);
    fireEvent.click(pay);
    expect(await screen.findByText('Waiting for the bank')).toBeInTheDocument();
    expect(callsTo(calls, PAY)).toHaveLength(1);
    expect(pay).not.toBeVisible();
  });

  it('sends the card number only to the vault, then forgets it', async () => {
    const log = vi.spyOn(console, 'log');
    const calls = mockGateway({
      [ORDER]: order,
      [TOKENIZE]: reply(201, { token: 'tok_abc', lastFour: '1111' }),
      [PAY]: payment({ method: 'CARD' }),
      [CHECK]: captured,
    });
    const { user, pay } = await reachPay('Card');
    await user.click(pay);
    await screen.findByText('Card ending 1111');

    const withCard = calls.filter((c) => JSON.stringify(c.body ?? '').includes('4111111111111111'));
    expect(withCard.map((c) => c.key)).toEqual([TOKENIZE]);
    expect(callsTo(calls, PAY)[0].body.methodDetails).toEqual({ token: 'tok_abc' });
    expect(screen.getByLabelText('Card number')).toHaveValue('');
    expect(screen.getByLabelText('CVV')).toHaveValue('');
    const stored = JSON.stringify([{ ...localStorage }, { ...sessionStorage }]);
    expect(stored).not.toMatch(/4111111111111111|tok_abc|cvv/i);
    expect(log).not.toHaveBeenCalled();
  });

  it('shows the reason for a decline, and tries again with a new key on the same order', async () => {
    const calls = mockGateway({
      [ORDER]: order,
      [PAY]: payment({ status: 'FAILED', errorCode: 'UPI_REJECTED', errorDescription: 'UPI rejected' }),
    });
    const { user, pay } = await reachPay('UPI', 'Declined at once');
    await user.click(pay);
    expect(await screen.findByText('The bank rejected this UPI ID')).toBeInTheDocument();
    expect(screen.getByText('Code UPI_REJECTED')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await user.click(pay);
    await waitFor(() => expect(callsTo(calls, PAY)).toHaveLength(2));
    const [first, second] = callsTo(calls, PAY);
    expect(second.body.orderId).toBe(first.body.orderId);
    expect(second.headers['X-Idempotency-Key']).not.toBe(first.headers['X-Idempotency-Key']);
  });

  it.each([
    ['pay-1', 'Same payment came back, so no second one was started'],
    ['pay-2', 'The gateway started a second payment'],
  ])('sends the same request twice and reports what the gateway really returned: %s', async (secondId, message) => {
    const calls = mockGateway({
      [ORDER]: order,
      [PAY]: (n) => payment({ id: n === 1 ? 'pay-1' : secondId, status: 'FAILED', errorCode: 'UPI_REJECTED' })(),
    });
    const { user, pay } = await reachPay('UPI', 'Declined at once');
    await user.click(pay);
    await user.click(await screen.findByRole('button', { name: 'Send the same request again' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    const [first, second] = callsTo(calls, PAY);
    expect(second.body).toEqual(first.body);
    expect(second.headers['X-Idempotency-Key']).toBe(first.headers['X-Idempotency-Key']);
  });

  it('checks again with the same key when no answer came back', async () => {
    const calls = mockGateway({
      [ORDER]: order,
      [PAY]: (n) => { if (n === 1) throw new TypeError('Failed to fetch'); return payment()(); },
      [CHECK]: captured,
    });
    const { user, pay } = await reachPay('UPI');
    await user.click(pay);
    await user.click(await screen.findByRole('button', { name: 'Check again' }));
    await screen.findByText('Waiting for the bank');
    const [first, second] = callsTo(calls, PAY);
    expect(second.headers['X-Idempotency-Key']).toBe(first.headers['X-Idempotency-Key']);
  });
});
