import { Link } from 'react-router';
import { Card } from '../../components/Page.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { formatMoney } from '../../lib/money.js';
import { describeMethod } from '../../lib/paymentStatus.js';
import { formatDateTime } from '../../lib/time.js';

export function PaymentList({ payments }) {
  return (
    <Card>
      <ul className="divide-y divide-line">
        {payments.map((payment) => (
          <li key={payment.id}>
            <Link
              to={`/payments/${payment.id}`}
              className="grid min-h-[72px] grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:gap-x-6 px-4 py-3 text-ink no-underline hover:bg-ground sm:grid-cols-[7rem_1fr_1fr_auto] sm:px-5"
            >
              <span className="text-right font-semibold tabular-nums max-sm:text-left">{formatMoney(payment.amountUnits)}</span>
              <span className="max-sm:order-3 max-sm:text-sm max-sm:text-muted">{describeMethod(payment)}</span>
              <span className="text-muted max-sm:order-4 max-sm:text-sm">{formatDateTime(payment.startedAt)}</span>
              <span className="justify-self-end"><StatusBadge status={payment.status} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
