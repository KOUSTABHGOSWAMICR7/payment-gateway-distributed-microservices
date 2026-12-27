import { useEffect, useState } from 'react';
import { errorText } from '../lib/errors.js';
import { Button } from './Button.jsx';

function useCountdown(seconds) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return left;
}

function Notice({ error, onRetry, retryLabel }) {
  const left = useCountdown(error.retryAfter ?? 0);
  return (
    <div role="alert" className="rounded-md bg-bad-soft px-4 py-3.5 text-bad">
      <p className="font-medium">{errorText(error)}</p>
      {onRetry && (
        <Button className="mt-3" onClick={onRetry} disabled={left > 0}>
          {left > 0 ? `${retryLabel} in ${left} s` : retryLabel}
        </Button>
      )}
    </div>
  );
}

const keys = new WeakMap();
let nextKey = 0;

/** Says what went wrong. After a rate limit, Try again waits for the time the gateway asked for. */
export function ErrorNotice({ error, onRetry, retryLabel = 'Try again' }) {
  if (!error) return null;
  if (!keys.has(error)) keys.set(error, (nextKey += 1));
  // a new error starts a new countdown
  return <Notice key={keys.get(error)} error={error} onRetry={onRetry} retryLabel={retryLabel} />;
}
