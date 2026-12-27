import { Button } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Card } from '../../components/Page.jsx';

function Result({ firstId, secondId }) {
  const same = firstId === secondId;
  return (
    <div className={`mt-4 rounded-md px-4 py-3.5 ${same ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad'}`}>
      <p className="font-semibold">{same ? 'Same payment came back, so no second one was started' : 'The gateway started a second payment'}</p>
      <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)]">
        <dt>First request</dt>
        <dd className="font-mono text-[13px] [overflow-wrap:anywhere]">{firstId}</dd>
        <dt>Second request</dt>
        <dd className="font-mono text-[13px] [overflow-wrap:anywhere]">{secondId}</dd>
      </dl>
    </div>
  );
}

/** Repeats a finished payment's request with its idempotency key, and shows which payment came back. */
export function RepeatCheck({ firstId, repeat, onRepeat }) {
  return (
    <Card className="mt-6 px-5 py-5 sm:px-6">
      <h2 className="text-[17px] font-semibold">What if the shop sends it twice?</h2>
      <p className="mt-1 mb-4 text-muted">
        A dropped connection can make a shop repeat a request. Both carry the same idempotency key, so the gateway should
        return the first payment instead of starting another.
      </p>
      <Button onClick={onRepeat} disabled={repeat?.sending}>
        {repeat?.sending ? 'Sending again…' : 'Send the same request again'}
      </Button>
      <div role="status">{repeat?.paymentId && <Result firstId={firstId} secondId={repeat.paymentId} />}</div>
      {repeat?.error && <div className="mt-4"><ErrorNotice error={repeat.error} /></div>}
    </Card>
  );
}
