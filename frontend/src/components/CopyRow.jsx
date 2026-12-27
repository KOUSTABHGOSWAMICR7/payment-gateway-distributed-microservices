import { useRef, useState } from 'react';
import { Button } from './Button.jsx';

export function CopyRow({ label, value }) {
  const [state, setState] = useState('idle');
  const text = useRef(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      getSelection()?.selectAllChildren(text.current);
      setState('selected');
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium">{label}</p>
      <div className="flex items-stretch gap-2">
        <code
          ref={text}
          className="min-w-0 flex-1 rounded-md border border-line bg-ground px-3 py-2.5 font-mono text-[13px] [overflow-wrap:anywhere]"
        >
          {value}
        </code>
        <Button onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          {state === 'copied' ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p role="status" className="text-sm text-muted">
        {state === 'selected' && 'Your browser blocked copying. The text is selected, so copy it yourself.'}
        {state === 'copied' && <span className="sr-only">{label} copied</span>}
      </p>
    </div>
  );
}
