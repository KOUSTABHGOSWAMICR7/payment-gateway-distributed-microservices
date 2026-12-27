function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // randomUUID is missing when the page is opened over plain http on another machine
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** One per payment attempt. Reuse it only to retry that same attempt. */
export const newIdempotencyKey = uuid;

/** Receipts must be unique for each merchant. */
export const newReceipt = () => `payzen-${uuid()}`;

export const shortId = (id) => (id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);
