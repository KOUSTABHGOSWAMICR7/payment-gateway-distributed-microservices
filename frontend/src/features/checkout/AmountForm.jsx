import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { fieldErrorsOf, focusFirstError } from '../../lib/errors.js';
import { checkOrder } from './validate.js';

// The backend names nested fields "customer.email"
const plainName = ([field, message]) => [field.replace('customer.', ''), message];

export function AmountForm({ amount, onAmount, onSubmit, busy, error }) {
  const [customer, setCustomer] = useState({ email: '', name: '', phone: '' });
  const [errors, setErrors] = useState({});
  const set = (field) => (event) => setCustomer({ ...customer, [field]: event.target.value });
  const shown = { ...Object.fromEntries(Object.entries(fieldErrorsOf(error)).map(plainName)), ...errors };

  function submit(event) {
    event.preventDefault();
    const trimmed = Object.fromEntries(Object.entries(customer).map(([k, v]) => [k, v.trim()]));
    const { errors: found, order } = checkOrder({ amount, ...trimmed });
    setErrors(found);
    if (Object.keys(found).length > 0) focusFirstError(event.currentTarget);
    else onSubmit(order);
  }

  return (
    <form noValidate onSubmit={submit} className="mt-4 grid gap-4">
      <Field
        label="Amount in rupees"
        inputMode="decimal"
        inputClassName="!h-14 !text-2xl !font-medium tabular-nums"
        value={amount}
        onChange={(event) => onAmount(event.target.value)}
        error={shown.amount}
      />
      <Field label="Customer email (optional)" type="email" value={customer.email} onChange={set('email')} error={shown.email} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name (optional)" value={customer.name} onChange={set('name')} error={shown.name} />
        <Field label="Phone (optional)" type="tel" value={customer.phone} onChange={set('phone')} error={shown.phone} />
      </div>
      <p className="text-sm text-muted">The gateway saves the name and phone only when there is an email.</p>
      <ErrorNotice error={error} />
      <Button look="primary" type="submit" disabled={busy}>{busy ? 'Creating the order…' : 'Create order'}</Button>
    </form>
  );
}
