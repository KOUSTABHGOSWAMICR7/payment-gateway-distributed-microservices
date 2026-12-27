import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { listApiKeys } from '../../api/apiKeys.js';
import { listWebhooks } from '../../api/webhooks.js';
import { ButtonLink } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Card, Page } from '../../components/Page.jsx';
import { usePayments } from '../../lib/paymentHistory.js';
import { isPaid } from '../../lib/paymentStatus.js';
import { useSession } from '../../lib/session.js';
import { PaymentList } from '../payments/PaymentList.jsx';

function Step({ done, loading, title, children, to, action }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-accent bg-accent text-white' : 'border-line-strong'}`}>
        {done && <svg viewBox="0 0 12 12" className="size-3"><path d="M2 6.5 4.8 9 10 3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-medium">{title}<span className="sr-only">{loading ? ', checking' : done ? ', done' : ', not done'}</span></p>
        <p className="text-sm text-muted">{children}</p>
      </div>
      <ButtonLink to={to} look={done || loading ? 'secondary' : 'primary'}>{done ? 'View' : action}</ButtonLink>
    </li>
  );
}

export function OverviewPage() {
  const payments = usePayments(useSession().merchantId);
  const keys = useQuery({ queryKey: ['api-keys'], queryFn: listApiKeys });
  const webhooks = useQuery({ queryKey: ['webhooks'], queryFn: listWebhooks });
  const failed = [keys, webhooks].find((q) => q.isError);
  const paid = payments.some((p) => isPaid(p.status));

  return (
    <Page title="Overview" intro="Three steps to see the whole gateway at work. You can do them in any order.">
      {failed && (
        <div className="mb-5">
          <ErrorNotice error={failed.error} onRetry={() => { keys.refetch(); webhooks.refetch(); }} />
        </div>
      )}
      <Card>
        <h2 className="border-b border-line px-5 py-4 text-[17px] font-semibold">Set up</h2>
        <ul className="divide-y divide-line">
          <Step done={paid} title="Make your first payment" to={paid ? '/payments' : '/checkout'} action="Make a payment">
            Use card, UPI or net banking and watch the status change.
          </Step>
          <Step done={keys.data?.length > 0} loading={keys.isPending} title="Create an API key" to="/api-keys" action="Create key">
            For your own server. Test checkout doesn’t need one.
          </Step>
          <Step done={webhooks.data?.length > 0} loading={webhooks.isPending} title="Add a webhook" to="/webhooks" action="Add webhook">
            The gateway tells this address when a payment changes.
          </Step>
        </ul>
      </Card>

      <div className="mt-9 mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold">Payments made in this browser</h2>
        {payments.length > 5 && <Link className="font-medium text-accent underline" to="/payments">See all {payments.length}</Link>}
      </div>
      {payments.length > 0 ? (
        <PaymentList payments={payments.slice(0, 5)} />
      ) : (
        <p className="text-muted">None yet. Your payments appear here after you make one.</p>
      )}
    </Page>
  );
}
