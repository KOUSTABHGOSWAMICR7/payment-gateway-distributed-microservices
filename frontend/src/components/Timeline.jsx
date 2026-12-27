import { formatClock } from '../lib/time.js';

const DOT = {
  done: 'border-accent bg-accent',
  wait: 'border-wait bg-white',
  ok: 'border-ok bg-ok',
  bad: 'border-bad bg-bad',
};

export function Timeline({ steps }) {
  return (
    <ol>
      {steps.map((step, i) => (
        <li key={step.name} className="grid grid-cols-[18px_minmax(0,1fr)] gap-3.5">
          <div aria-hidden="true" className="flex flex-col items-center pt-1">
            <span className={`size-4 shrink-0 rounded-full border-[2.5px] ${DOT[step.tone]}`} />
            {i < steps.length - 1 && <span className="timeline-line -mb-1 w-0.5 flex-1 bg-line" />}
          </div>
          <div className="pb-5">
            <div className="flex justify-between gap-3">
              <strong className="font-semibold">{step.name}</strong>
              {step.at && <time className="font-mono text-[13px] whitespace-nowrap text-muted" dateTime={new Date(step.at).toISOString()}>{formatClock(step.at)}</time>}
            </div>
            <p className="mt-0.5">{step.text}</p>
            <p className="mt-0.5 text-[13px] text-muted">{step.part}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
