import { describe, expect, it } from 'vitest';
import { TEST_DETAILS, testCard } from './testDetails.js';
import { checkCard, checkOrder } from './validate.js';

describe('checkCard', () => {
  it.each(TEST_DETAILS.CARD)('accepts the "%s" test card', (_, pan) =>
    expect(checkCard(testCard(pan)).errors).toEqual({}));

  it('refuses a wrong digit, a past date and a missing name', () => {
    const { errors } = checkCard(
      { ...testCard('4111111111111112'), expiryMonth: '5', expiryYear: '2026', cardHolderName: '' },
      new Date(2026, 5, 1),
    );
    expect(Object.keys(errors).sort()).toEqual(['cardHolderName', 'expiryMonth', 'pan']);
  });
});

it('asks for an email when only a name is given, because the backend would drop the name', () => {
  expect(checkOrder({ amount: '10', email: '', name: 'Asha', phone: '' }).errors.email).toBeTruthy();
});
