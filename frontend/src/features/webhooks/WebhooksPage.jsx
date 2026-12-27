import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createWebhook, deleteWebhook, listWebhooks, updateWebhook } from '../../api/webhooks.js';
import { Button } from '../../components/Button.jsx';
import { Dialog } from '../../components/Dialog.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { Card, EmptyState, Loading, Page } from '../../components/Page.jsx';
import { SecretDialog } from '../../components/SecretDialog.jsx';
import { fieldErrorsOf, focusFirstError } from '../../lib/errors.js';

const EVENTS = [
  ['ORDER_CREATED', 'An order is created'],
  ['PAYMENT_CREATED', 'A payment starts'],
  ['PAYMENT_STATUS_CHANGED', 'A payment’s status changes'],
  ['PAYMENT_AUTHORIZATION_COMPENSATED', 'A payment is undone because the vault failed'],
];
// The backend's own dummy receiver, by its address inside the Kubernetes cluster
const DEMO_RECEIVER = 'http://operations-service.razorpay-core.svc.cluster.local/webhook/success';

/** "ALL", null and "" all mean every event. */
function parseEvents(eventTypes) {
  const list = (eventTypes ?? '').split(',').map((e) => e.trim().toUpperCase()).filter(Boolean);
  return list.length === 0 || list.includes('ALL') ? null : list;
}
const describeEvents = (eventTypes) => {
  const list = parseEvents(eventTypes);
  return list ? list.map((e) => EVENTS.find(([code]) => code === e)?.[1] ?? e).join(', ') : 'All events';
};

function WebhookDialog({ webhook, onClose, onDone }) {
  const [targetUrl, setTargetUrl] = useState(webhook?.targetUrl ?? '');
  const [events, setEvents] = useState(parseEvents(webhook?.eventTypes));
  const [errors, setErrors] = useState({});
  const save = useMutation({ mutationFn: webhook ? updateWebhook : createWebhook, onSuccess: onDone, gcTime: 0 });

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const url = targetUrl.trim();
    const found = {
      ...(!/^https?:\/\/.+/.test(url) && { targetUrl: 'Enter an address that starts with http:// or https://' }),
      ...(url.length > 500 && { targetUrl: 'Use 500 characters or fewer' }),
      ...(events?.length === 0 && { eventTypes: 'Choose at least one event' }),
    };
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(form);
    return save.mutate(
      { ...(webhook && { id: webhook.id }), targetUrl: url, eventTypes: events ? events.join(',') : 'ALL' },
      {
        onError: (error) => {
          setErrors(fieldErrorsOf(error));
          focusFirstError(form);
        },
      },
    );
  }

  const toggle = (code) =>
    setEvents(events.includes(code) ? events.filter((e) => e !== code) : [...events, code]);

  return (
    <Dialog title={webhook ? 'Edit webhook' : 'Add a webhook'} onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <Field
          label="Address"
          type="url"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          placeholder="https://your-server.example/webhooks"
          error={errors.targetUrl}
        />
        <Button className="mt-2.5" onClick={() => setTargetUrl(DEMO_RECEIVER)}>Use the demo receiver</Button>
        <p className="mt-1.5 text-sm text-muted">It runs inside the Kubernetes cluster, so events arrive without a server of your own.</p>

        <fieldset className="mt-5" aria-describedby={errors.eventTypes ? 'events-error' : undefined}>
          <legend className="text-sm font-medium">Send</legend>
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="radio" name="scope" className="size-5 accent-accent" checked={!events} onChange={() => setEvents(null)} />
            All events
          </label>
          <label className="flex min-h-11 items-center gap-2.5">
            <input type="radio" name="scope" className="size-5 accent-accent" checked={Boolean(events)} onChange={() => setEvents(events ?? [])} />
            Only some events
          </label>
          {events && (
            <div className="ml-7.5">
              {EVENTS.map(([code, label]) => (
                <label key={code} className="flex min-h-11 items-center gap-2.5">
                  <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={events.includes(code)} onChange={() => toggle(code)} />
                  {label}
                </label>
              ))}
            </div>
          )}
          {errors.eventTypes && <p id="events-error" role="alert" className="text-sm font-medium text-bad">{errors.eventTypes}</p>}
        </fieldset>

        {save.isError && Object.keys(errors).length === 0 && <div className="mt-4"><ErrorNotice error={save.error} /></div>}
        <div className="mt-6 flex justify-end gap-2.5">
          <Button onClick={onClose}>Cancel</Button>
          <Button look="primary" type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : webhook ? 'Save changes' : 'Add webhook'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ webhook, onClose, onDone }) {
  const remove = useMutation({ mutationFn: deleteWebhook, onSuccess: onDone });
  return (
    <Dialog title="Delete this webhook?" onClose={onClose}>
      <p className="mb-4">
        Events will no longer be sent to <span className="font-mono text-[13px] [overflow-wrap:anywhere]">{webhook.targetUrl}</span>.
      </p>
      <ErrorNotice error={remove.error} />
      <div className="mt-5 flex justify-end gap-2.5">
        <Button onClick={onClose}>Cancel</Button>
        <Button look="danger" disabled={remove.isPending} onClick={() => remove.mutate(webhook.id)}>
          {remove.isPending ? 'Deleting…' : 'Delete webhook'}
        </Button>
      </div>
    </Dialog>
  );
}

function WebhookList({ webhooks, onEdit, onDelete }) {
  return (
    <Card>
      <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_6rem_11rem] gap-5 border-b border-line px-5 py-3 text-[13px] font-medium text-muted md:grid">
        <span>Address</span><span>Events</span><span>State</span><span />
      </div>
      <ul className="divide-y divide-line">
        {webhooks.map((hook) => (
          <li key={hook.id} className="grid gap-2.5 p-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_6rem_11rem] md:items-center md:gap-5 md:px-5">
            <span className="font-mono text-[13px] [overflow-wrap:anywhere]">{hook.targetUrl}</span>
            <span>{describeEvents(hook.eventTypes)}</span>
            <span>{hook.enabled ? 'Enabled' : 'Disabled'}</span>
            <span className="flex gap-2 md:justify-end">
              <Button aria-label={`Edit webhook ${hook.targetUrl}`} onClick={() => onEdit(hook)}>Edit</Button>
              <Button look="danger" aria-label={`Delete webhook ${hook.targetUrl}`} onClick={() => onDelete(hook)}>Delete</Button>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function WebhooksPage() {
  const queryClient = useQueryClient();
  const webhooks = useQuery({ queryKey: ['webhooks'], queryFn: listWebhooks });
  const [dialog, setDialog] = useState(null);
  const [secret, setSecret] = useState(null);

  const addButton = <Button look="primary" onClick={() => setDialog({ kind: 'add' })}>Add webhook</Button>;
  const close = () => setDialog(null);
  const done = (saved) => {
    setDialog(null);
    if (saved?.webhookSecret) setSecret(saved);
    queryClient.invalidateQueries({ queryKey: ['webhooks'] });
  };

  return (
    <Page
      title="Webhooks"
      intro="The gateway sends a signed message to these addresses when something happens to an order or payment."
      action={webhooks.data?.length > 0 && addButton}
    >
      {webhooks.isPending && <Loading label="Loading your webhooks" />}
      {webhooks.isError && <ErrorNotice error={webhooks.error} onRetry={webhooks.refetch} />}
      {webhooks.data?.length === 0 && (
        <EmptyState title="No webhooks yet" action={addButton}>
          Add an address to hear about payments as they happen. If you don’t have a server, use the demo receiver.
        </EmptyState>
      )}
      {webhooks.data?.length > 0 && (
        <WebhookList
          webhooks={webhooks.data}
          onEdit={(webhook) => setDialog({ kind: 'edit', webhook })}
          onDelete={(webhook) => setDialog({ kind: 'delete', webhook })}
        />
      )}

      {dialog?.kind === 'add' && <WebhookDialog onClose={close} onDone={done} />}
      {dialog?.kind === 'edit' && <WebhookDialog webhook={dialog.webhook} onClose={close} onDone={done} />}
      {dialog?.kind === 'delete' && <DeleteDialog webhook={dialog.webhook} onClose={close} onDone={done} />}
      {secret && (
        <SecretDialog
          rows={[['Webhook secret', secret.webhookSecret]]}
          note="This is the only time it is shown. Your server uses it to check that messages really come from the gateway."
          onClose={() => setSecret(null)}
        />
      )}
    </Page>
  );
}
