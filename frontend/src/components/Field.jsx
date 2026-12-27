import { useId } from 'react';

const CONTROL =
  'h-11 w-full rounded-md border bg-white px-3 text-[15px] font-normal aria-invalid:border-bad border-line-strong';

/** A labelled input or select, with its error or hint read out with it. */
export function Field({ label, error, hint, as: Control = 'input', className = '', inputClassName = '', ...props }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Control
        id={id}
        className={`${CONTROL} ${inputClassName}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={`text-sm ${error ? 'font-medium text-bad' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
}
