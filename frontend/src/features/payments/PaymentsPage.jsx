import { ButtonLink } from '../../components/Button.jsx';
import { EmptyState, Page } from '../../components/Page.jsx';
import { usePayments } from '../../lib/paymentHistory.js';
import { useSession } from '../../lib/session.js';
import { PaymentList } from './PaymentList.jsx';

export function PaymentsPage() {
  const payments = usePayments(useSession().merchantId);
  const start = <ButtonLink look="primary" to="/checkout">Make a test payment</ButtonLink>;
  return (
    <Page
      title="Payments made in this browser"
      intro="The gateway has no endpoint that lists payments, so this page shows only the ones you made here."
      action={payments.length > 0 && start}
    >
      {payments.length > 0 ? (
        <PaymentList payments={payments} />
      ) : (
        <EmptyState title="No payments yet" action={start}>
          Make one in Test checkout and it appears here with its status.
        </EmptyState>
      )}
    </Page>
  );
}
