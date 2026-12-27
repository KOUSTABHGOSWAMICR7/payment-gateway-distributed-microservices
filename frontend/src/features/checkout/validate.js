import { parseRupees } from '../../lib/money.js';

function passesLuhn(digits) {
  let sum = 0;
  [...digits].reverse().forEach((char, i) => {
    const n = Number(char) * (i % 2 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  });
  return sum % 10 === 0;
}

const digitsOf = (text) => text.replace(/[\s-]/g, '');

export function checkOrder({ amount, email, name, phone }) {
  const { units, error } = parseRupees(amount);
  const errors = {
    ...(error && { amount: error }),
    ...(email && !/^[^\s@]+@[^\s@]+$/.test(email) && { email: 'Enter an email such as asha@example.com' }),
    // The backend drops the name and phone when there is no email
    ...(!email && (name || phone) && { email: 'Add an email, or clear the name and phone' }),
    ...(name.length > 200 && { name: 'Use 200 characters or fewer' }),
    ...(phone.length > 20 && { phone: 'Use 20 characters or fewer' }),
  };
  const customer = email ? { email, ...(name && { name }), ...(phone && { phone }) } : undefined;
  return { errors, order: { units, customer } };
}

export function checkCard(card, today = new Date()) {
  const pan = digitsOf(card.pan);
  const month = Number(card.expiryMonth);
  const year = Number(card.expiryYear);
  const cardHolderName = card.cardHolderName.trim();
  const errors = {};
  if (!/^\d{13,19}$/.test(pan) || !passesLuhn(pan)) errors.pan = 'Check the card number';
  if (!/^\d{3,4}$/.test(card.cvv)) errors.cvv = '3 or 4 digits';
  if (!/^\d{1,2}$/.test(card.expiryMonth) || month < 1 || month > 12) errors.expiryMonth = '1 to 12';
  if (!/^\d{4}$/.test(card.expiryYear)) errors.expiryYear = '4 digits';
  else if (year < today.getFullYear()) errors.expiryYear = 'In the past';
  else if (!errors.expiryMonth && year === today.getFullYear() && month < today.getMonth() + 1) errors.expiryMonth = 'In the past';
  // Optional in the API, but the vault can't store a card without it
  if (cardHolderName.length < 3) errors.cardHolderName = 'Enter the name on the card, at least 3 letters';
  return { errors, card: { pan, cvv: card.cvv, expiryMonth: month, expiryYear: year, cardHolderName } };
}

export function checkVpa(vpa) {
  return /^[^\s@]+@[^\s@]+$/.test(vpa.trim()) ? null : 'Enter a UPI ID such as name@bank';
}

export function checkBank(bank) {
  return /^[A-Za-z0-9_ ]{2,50}$/.test(bank.trim()) ? null : 'Enter a bank code such as HDFC';
}
