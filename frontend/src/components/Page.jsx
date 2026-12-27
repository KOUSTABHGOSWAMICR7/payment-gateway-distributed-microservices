import { useEffect } from 'react';

export function Page({ title, intro, action, children }) {
  useEffect(() => {
    document.title = `${title} · Payzen`;
  }, [title]);
  return (
    <>
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold">{title}</h1>
          {intro && <p className="mt-1.5 max-w-[72ch] text-muted">{intro}</p>}
        </div>
        {action}
      </div>
      {children}
    </>
  );
}

export const Card = ({ className = '', ...props }) => (
  <div className={`rounded-lg border border-line bg-white ${className}`} {...props} />
);

export function EmptyState({ title, children, action }) {
  return (
    <Card className="px-6 py-9 sm:px-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 mb-5 max-w-[56ch] text-muted">{children}</p>
      {action}
    </Card>
  );
}

export function Loading({ label, rows = 3 }) {
  return (
    <Card role="status" className="divide-y divide-line">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex h-[72px] items-center gap-6 px-5">
          <span className="h-3.5 w-2/5 rounded bg-line" />
          <span className="h-3.5 w-1/6 rounded bg-line" />
        </div>
      ))}
    </Card>
  );
}
