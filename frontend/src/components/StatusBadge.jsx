import { describeStatus } from '../lib/paymentStatus.js';

const TONE = { ok: 'bg-ok-soft text-ok', wait: 'bg-wait-soft text-wait', bad: 'bg-bad-soft text-bad' };

export function StatusBadge({ status }) {
  const { label, tone } = describeStatus(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${TONE[tone]}`}>
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {label}
    </span>
  );
}
