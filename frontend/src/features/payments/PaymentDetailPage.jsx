import { useParams } from 'react-router';
import { ButtonLink } from '../../components/Button.jsx';
import { CopyRow } from '../../components/CopyRow.jsx';
import { Card, EmptyState, Page } from '../../components/Page.jsx';
import { usePayments } from '../../lib/paymentHistory.js';
import { describeMethod } from '../../lib/paymentStatus.js';
import { useSession } from '../../lib/session.js';
import { formatDateTime } from '../../lib/time.js';
import { PaymentPanel } from './PaymentPanel.jsx';
import { useLiveStatus } from './useLiveStatus.js';

export function PaymentDetailPage() {
  const { paymentId } = useParams();
  const { merchantId } = useSession();
  const payment = usePayments(merchantId).find((p) => p.id === paymentId);
  const live = useLiveStatus(merchantId, payment);
  const back = <ButtonLink to="/payments">All payments</ButtonLink>;

  if (!payment) {
    return (
      <Page title="Payment">
        <EmptyState title="This payment isn’t in this browser" action={back}>
          Only payments made here, with this account, can be shown.
        </EmptyState>
      </Page>
    );
  }
  return (
    <Page title="Payment" intro={`${describeMethod(payment)}, ${formatDateTime(payment.startedAt)}`} action={back}>
      <div className="grid items-start gap-6 xl:grid-cols-[1.12fr_1fr]">
        <PaymentPanel payment={payment} live={live} />
        <Card className="grid gap-4 p-5 sm:p-6">
          <CopyRow label="Payment ID" value={payment.id} />
          <CopyRow label="Order ID" value={payment.orderId} />
        </Card>
      </div>
    </Page>
  );
}
