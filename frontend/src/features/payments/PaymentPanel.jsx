import { Button } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Card } from '../../components/Page.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { Timeline } from '../../components/Timeline.jsx';
import { shortId } from '../../lib/ids.js';
import { formatMoney } from '../../lib/money.js';
import { describeFailure, isFinal, isPaid } from '../../lib/paymentStatus.js';
import { buildTimeline } from './timeline.js';

/** The amount, status, timeline and "What just happened" for one payment. */
export function PaymentPanel({ payment, live, actions }) {
  const failed = isFinal(payment.status) && !isPaid(payment.status);
  const failure = failed && describeFailure(payment);
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line px-5 py-5 sm:px-6">
        <div>
          <h2 className="text-[15px] font-medium text-muted">Payment status</h2>
          <p className="text-[32px] leading-tight font-semibold tabular-nums">{formatMoney(payment.amountUnits)}</p>
        </div>
        <div role="status"><StatusBadge status={payment.status} /></div>
      </div>
      <div className="px-5 pt-5 pb-1 sm:px-6">
        <h3 className="font-semibold">What just happened</h3>
        <p className="mb-4 text-sm text-muted">An explanation of the gateway’s design. Your browser can’t see inside its services.</p>
        <Timeline steps={buildTimeline(payment)} />
      </div>
      {failure && (
        <div className="mx-5 mb-5 rounded-md bg-bad-soft px-4 py-3.5 text-bad sm:mx-6">
          <p className="font-semibold">{failure.title}</p>
          <p>{failure.detail}</p>
        </div>
      )}
      {live.phase === 'stalled' && (
        <div className="mx-5 mb-5 sm:mx-6">
          {live.error ? (
            <ErrorNotice error={live.error} onRetry={live.checkAgain} retryLabel="Check again" />
          ) : (
            <div role="alert" className="rounded-md bg-wait-soft px-4 py-3.5 text-wait">
              <p className="font-medium">Still waiting for the bank</p>
              <Button className="mt-3" onClick={live.checkAgain}>Check again</Button>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2.5 border-t border-line px-5 py-4 sm:px-6">
        {live.phase === 'checking' && <p className="text-muted">Checking every 3 seconds.</p>}
        {live.phase === 'idle' && actions}
        <p className="ml-auto font-mono text-[13px] text-muted" title={payment.id}>Payment {shortId(payment.id)}</p>
      </div>
    </Card>
  );
}
