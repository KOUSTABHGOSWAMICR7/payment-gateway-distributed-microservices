// The backend stores amounts as a Java int, in paise.
export const MAX_UNITS = 2147483647;
const MIN_UNITS = 100;

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 12500000 paise -> "₹1,25,000.00" */
export function formatMoney(units) {
  return rupees.format(units / 100);
}

/** Turns what someone typed into paise, without floating point: "1,250.5" -> { units: 125050 } */
export function parseRupees(text) {
  const clean = String(text).replace(/[₹,\s]/g, '');
  const match = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(clean);
  if (!match) return { error: 'Enter an amount in rupees, such as 1250 or 1250.50' };
  const units = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (units < MIN_UNITS) return { error: 'Enter at least ₹1.00' };
  if (units > MAX_UNITS) return { error: `Enter ${formatMoney(MAX_UNITS)} or less` };
  return { units };
}
