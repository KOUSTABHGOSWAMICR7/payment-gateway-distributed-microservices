import { Button } from './Button.jsx';
import { CopyRow } from './CopyRow.jsx';
import { Dialog } from './Dialog.jsx';

/** Shows a secret the backend returns only once. It lives in memory until this window closes. */
export function SecretDialog({ rows, note, onClose }) {
  return (
    <Dialog title="Copy your secret now" onClose={onClose} dismissible={false}>
      <p className="mb-5">{note}</p>
      <div className="grid gap-4">
        {rows.map(([label, value]) => (
          <CopyRow key={label} label={label} value={value} />
        ))}
      </div>
      <Button look="primary" className="mt-6 w-full" onClick={onClose}>
        I’ve saved the secret
      </Button>
    </Dialog>
  );
}
