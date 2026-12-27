import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logIn, mockGateway, reply } from '../test/helpers.jsx';
import { getPaymentStatus, waitForFinalStatus } from './payments.js';

const CHECK = 'POST /v1/payments/p1/capture';
const refused = (status) =>
  reply(409, {
    errorCode: 'INVALID_STATE_TRANSITION',
    errorDescription: `Invalid transition from ${status} with event CAPTURE_REQUEST`,
  });

beforeEach(() => logIn());

describe('getPaymentStatus', () => {
  it.each(['AUTHORIZING', 'CAPTURED', 'FAILED'])('reads %s out of the refusal', async (status) => {
    mockGateway({ [CHECK]: refused(status) });
    expect(await getPaymentStatus('p1')).toBe(status);
  });

  it('treats a success as captured', async () => {
    mockGateway({ [CHECK]: reply(200, {}) });
    expect(await getPaymentStatus('p1')).toBe('CAPTURED');
  });

  it('passes on any other error', async () => {
    mockGateway({ [CHECK]: reply(404, { errorCode: 'PAYMENT_NOT_FOUND', errorDescription: 'Payment not found' }) });
    await expect(getPaymentStatus('p1')).rejects.toMatchObject({ code: 'PAYMENT_NOT_FOUND' });
  });
});

describe('waitForFinalStatus', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits 3 seconds, then checks every 3 until the bank decides', async () => {
    const calls = mockGateway({ [CHECK]: (n) => refused(n < 3 ? 'AUTHORIZING' : 'CAPTURED')() });
    const result = waitForFinalStatus('p1');
    await vi.advanceTimersByTimeAsync(2900);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(6200);
    expect(await result).toBe('CAPTURED');
    expect(calls).toHaveLength(3);
  });

  it('gives up after 60 seconds', async () => {
    mockGateway({ [CHECK]: refused('AUTHORIZING') });
    const result = waitForFinalStatus('p1');
    await vi.advanceTimersByTimeAsync(61000);
    expect(await result).toBeNull();
  });

  it('keeps checking after a dropped connection', async () => {
    mockGateway({ [CHECK]: (n) => { if (n === 1) throw new TypeError('Failed to fetch'); return refused('FAILED')(); } });
    const result = waitForFinalStatus('p1');
    await vi.advanceTimersByTimeAsync(7000);
    expect(await result).toBe('FAILED');
  });
});
