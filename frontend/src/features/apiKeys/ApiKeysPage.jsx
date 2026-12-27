import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createApiKey, listApiKeys, rotateApiKey } from '../../api/apiKeys.js';
import { Button } from '../../components/Button.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Card, EmptyState, Loading, Page } from '../../components/Page.jsx';
import { SecretDialog } from '../../components/SecretDialog.jsx';
import { formatDateTime, parseServerTime } from '../../lib/time.js';

const MODES = { TEST: 'Test', LIVE: 'Live' };

function CreateKeyDialog({ onClose, onDone }) {
  const [environment, setEnvironment] = useState('TEST');
  const create = useMutation({ mutationFn: createApiKey, onSuccess: onDone, gcTime: 0 });
  return (
    <Dialog title="Create an API key" onClose={onClose}>
      <fieldset className="mb-4">
        <legend className="font-medium">Mode</legend>
        {Object.entries(MODES).map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2.5">
            <input
              type="radio"
              name="environment"
              className="size-5 accent-accent"
              checked={environment === value}
              onChange={() => setEnvironment(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <ErrorNotice error={create.error} />
      <div className="mt-5 flex justify-end gap-2.5">
        <Button onClick={onClose}>Cancel</Button>
        <Button look="primary" disabled={create.isPending} onClick={() => create.mutate(environment)}>
          {create.isPending ? 'Creating…' : 'Create key'}
        </Button>
      </div>
    </Dialog>
  );
}

function RotateKeyDialog({ apiKey, onClose, onDone }) {
  const rotate = useMutation({ mutationFn: rotateApiKey, onSuccess: onDone, gcTime: 0 });
  return (
    <Dialog title="Rotate this key?" onClose={onClose}>
      <p className="mb-3 font-mono text-[13px] [overflow-wrap:anywhere]">{apiKey.keyId}</p>
      <p className="mb-4">
        You get a new secret and the key ID stays the same. The old secret keeps working for 24 hours, so your
        server has time to switch.
      </p>
      <ErrorNotice error={rotate.error} />
      <div className="mt-5 flex justify-end gap-2.5">
        <Button onClick={onClose}>Cancel</Button>
        <Button look="primary" disabled={rotate.isPending} onClick={() => rotate.mutate(apiKey.id)}>
          {rotate.isPending ? 'Rotating…' : 'Rotate key'}
        </Button>
      </div>
    </Dialog>
  );
}

function KeyList({ keys, onRotate }) {
  const rows = keys.map((key) => ({
    ...key,
    mode: MODES[key.environment] ?? key.environment,
    state: key.enabled ? 'Enabled' : 'Disabled',
    created: key.createdAt ? formatDateTime(parseServerTime(key.createdAt)) : 'Not known',
  }));
  const rotate = (key) =>
    key.enabled && (
      <Button aria-label={`Rotate key ${key.keyId}`} onClick={() => onRotate(key)}>
        Rotate
      </Button>
    );
  return (
    <Card>
      <table className="hidden w-full text-left md:table">
        <thead className="text-[13px] text-muted">
          <tr className="border-b border-line">
            {['Key ID', 'Mode', 'State', 'Created'].map((name) => (
              <th key={name} scope="col" className="px-5 py-3 font-medium">{name}</th>
            ))}
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((key) => (
            <tr key={key.id}>
              <th scope="row" className="px-5 py-3.5 font-mono text-[13px] font-normal [overflow-wrap:anywhere]">{key.keyId}</th>
              <td className="px-5">{key.mode}</td>
              <td className="px-5">{key.state}</td>
              <td className="px-5">{key.created}</td>
              <td className="px-5 text-right">{rotate(key)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-line md:hidden">
        {rows.map((key) => (
          <li key={key.id} className="p-4">
            <p className="font-mono text-[13px] [overflow-wrap:anywhere]">{key.keyId}</p>
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {key.mode}, {key.state.toLowerCase()}
                <br />
                Created {key.created}
              </p>
              {rotate(key)}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ApiKeysPage() {
  const queryClient = useQueryClient();
  const keys = useQuery({ queryKey: ['api-keys'], queryFn: listApiKeys });
  const [dialog, setDialog] = useState(null);
  const [secret, setSecret] = useState(null);

  const createButton = (
    <Button look="primary" onClick={() => setDialog({ kind: 'create' })}>Create key</Button>
  );
  const close = () => setDialog(null);
  const done = (created) => {
    setDialog(null);
    setSecret(created);
    queryClient.invalidateQueries({ queryKey: ['api-keys'] });
  };

  return (
    <Page
      title="API keys"
      intro="Your server uses a key to create orders and take payments. Keep the secret on the server, never in a browser."
      action={keys.data?.length > 0 && createButton}
    >
      {keys.isPending && <Loading label="Loading your API keys" />}
      {keys.isError && <ErrorNotice error={keys.error} onRetry={keys.refetch} />}
      {keys.data?.length === 0 && (
        <EmptyState title="No keys yet" action={createButton}>
          Create one to connect your own server. You don’t need a key to use Test checkout, because it runs on
          your login.
        </EmptyState>
      )}
      {keys.data?.length > 0 && <KeyList keys={keys.data} onRotate={(apiKey) => setDialog({ kind: 'rotate', apiKey })} />}

      {dialog?.kind === 'create' && <CreateKeyDialog onClose={close} onDone={done} />}
      {dialog?.kind === 'rotate' && <RotateKeyDialog apiKey={dialog.apiKey} onClose={close} onDone={done} />}
      {secret && (
        <SecretDialog
          rows={[['Key ID', secret.keyId], ['Key secret', secret.keySecret]]}
          note="This is the only time it is shown. If you lose it, rotate the key to get a new one."
          onClose={() => setSecret(null)}
        />
      )}
    </Page>
  );
}
