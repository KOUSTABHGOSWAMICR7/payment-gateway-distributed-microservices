/** One-click details the backend recognises. "bank" goes on to the simulated bank; the rest are refused at once. */
export const TEST_DETAILS = {
  CARD: [
    ['Goes to the bank', '4111 1111 1111 1111'],
    ['Declined at once', '4000 0000 0000 0002'],
    ['Card expired', '4000 0000 0000 0069'],
  ],
  UPI: [
    ['Goes to the bank', 'demo@okaxis'],
    ['Declined at once', 'fail@okaxis'],
  ],
  NETBANKING: [
    ['Goes to the bank', 'HDFC'],
    ['Declined at once', 'BANK_CODE_FAIL'],
  ],
};

export const testCard = (pan) => ({
  pan,
  cvv: '123',
  expiryMonth: '12',
  expiryYear: String(new Date().getFullYear() + 3),
  cardHolderName: 'Test Customer',
});
export const EMPTY_CARD = { pan: '', cvv: '', expiryMonth: '', expiryYear: '', cardHolderName: '' };
