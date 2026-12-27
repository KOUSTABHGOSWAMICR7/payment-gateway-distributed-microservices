import { useEffect, useRef, useState } from 'react';
import { Button, ButtonLink } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Card, Page } from '../../components/Page.jsx';
import { shortId } from '../../lib/ids.js';
import { formatMoney, parseRupees } from '../../lib/money.js';
import { describeMethod, isPaid } from '../../lib/paymentStatus.js';
import { useSession } from '../../lib/session.js';
import { PaymentPanel } from '../payments/PaymentPanel.jsx';
import { useLiveStatus } from '../payments/useLiveStatus.js';
import { AmountForm } from './AmountForm.jsx';
import { MethodForm } from './MethodForm.jsx';
import { RepeatCheck } from './RepeatCheck.jsx';
import { useCheckout } from './useCheckout.js';

function WaitingPanel({ units, title, children }) {
  return (
    <Card>
      <div className="border-b border-line px-5 py-5 sm:px-6">
        <h2 className="text-[15px] font-medium text-muted">Payment status</h2>
        <p className="text-[32px] leading-tight font-semibold tabular-nums">{units ? formatMoney(units) : '₹ –'}</p>
      </div>
      <div role="status" className="px-5 py-6 sm:px-6">
        <p className="font-medium">{title}</p>
        <div className="mt-1 text-muted">{children}</div>
      </div>
    </Card>
  );
}

export function CheckoutPage() {
  const { merchantId } = useSession();
  const checkout = useCheckout(merchantId);
  const { step, order, payment, error } = checkout;
  const live = useLiveStatus(merchantId, payment);
  const [amount, setAmount] = useState('1250.00');
  const amountHeading = useRef(null);
  const methodHeading = useRef(null);
  const status = useRef(null);
  const lastStep = useRef(step);

  // Move the keyboard, and the view on a phone, to the part that comes next
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    const next = { amount: amountHeading, method: methodHeading, started: status, unsure: status }[step];
    next?.current?.focus();
  }, [step]);

  const units = order?.amount.amountUnits ?? parseRupees(amount).units;
  const actions =
    payment && isPaid(payment.status) ? (
      <>
        <Button look="primary" onClick={checkout.startOver}>Make another payment</Button>
        <ButtonLink to="/payments">See all payments</ButtonLink>
      </>
    ) : (
      <>
        <Button look="primary" onClick={checkout.tryAgain}>Try again</Button>
        <Button onClick={checkout.startOver}>Start over</Button>
      </>
    );

  return (
    <Page title="Test checkout" intro="Take a payment through the real gateway. The bank is simulated, so no money moves.">
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
        <Card>
          <section className="border-b border-line px-5 py-5.5 sm:px-6">
            <h2 ref={amountHeading} tabIndex={-1} className="text-[17px] font-semibold">1. Amount and customer</h2>
            {order ? (
              <p className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1">
                <span className="font-medium tabular-nums">{formatMoney(units)}</span>
                <span className="font-mono text-[13px] text-muted" title={order.id}>Order {shortId(order.id)}</span>
              </p>
            ) : (
              <AmountForm amount={amount} onAmount={setAmount} onSubmit={checkout.placeOrder} busy={checkout.creating} error={error} />
            )}
          </section>
          <section className="px-5 py-5.5 sm:px-6">
            <h2 ref={methodHeading} tabIndex={-1} className="text-[17px] font-semibold">2. Payment method</h2>
            {step === 'amount' && <p className="mt-2 text-muted">Create the order first, then choose card, UPI or net banking.</p>}
            {(step === 'sending' || step === 'unsure') && <p className="mt-2 text-muted">Sent to the gateway.</p>}
            {payment && <p className="mt-2 font-medium">{describeMethod(payment)}</p>}
            {order && <MethodForm key={order.id} hidden={step !== 'method'} amountLabel={formatMoney(units)} onPay={checkout.pay} error={step === 'method' ? error : null} />}
          </section>
        </Card>

        <div ref={status} tabIndex={-1} aria-label="Payment status" role="region">
          {payment && <PaymentPanel payment={payment} live={live} actions={actions} />}
          {payment && live.phase === 'idle' && (
            <RepeatCheck firstId={payment.id} repeat={checkout.repeat} onRepeat={checkout.repeatRequest} />
          )}
          {step === 'unsure' && (
            <WaitingPanel units={units} title="We don’t know yet if this payment started">
              <p className="mb-3">Checking again is safe. It can’t create a second payment.</p>
              <ErrorNotice error={error} onRetry={checkout.resend} retryLabel="Check again" />
            </WaitingPanel>
          )}
          {step === 'sending' && <WaitingPanel units={units} title="Sending the payment…" />}
          {(step === 'amount' || step === 'method') && (
            <WaitingPanel units={units} title="No payment yet">
              Press Pay and each step appears here as it happens, with what the gateway did.
            </WaitingPanel>
          )}
        </div>
      </div>
    </Page>
  );
}
