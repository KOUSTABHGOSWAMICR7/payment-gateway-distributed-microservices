import { useId, useLayoutEffect, useRef } from 'react';

/** A modal window. The browser keeps the keyboard inside it and gives focus back afterwards. */
export function Dialog({ title, onClose, dismissible = true, children }) {
  const ref = useRef(null);
  const titleId = useId();

  // A layout effect closes the dialog before it leaves the page, which is what gives focus back
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      closedby={dismissible ? 'any' : 'none'}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (dismissible) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-lg bg-white p-6 text-ink"
    >
      <h2 id={titleId} className="mb-2 text-xl font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
