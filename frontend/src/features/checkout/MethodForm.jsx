import { useRef, useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { fieldErrorsOf, focusFirstError } from '../../lib/errors.js';
import { EMPTY_CARD, TEST_DETAILS, testCard } from './testDetails.js';
import { checkBank, checkCard, checkVpa } from './validate.js';

const METHODS = [['CARD', 'Card'], ['UPI', 'UPI'], ['NETBANKING', 'Net banking']];

export function MethodForm({ amountLabel, onPay, error, hidden }) {
  const [method, setMethod] = useState('CARD');
  const [card, setCard] = useState(EMPTY_CARD);
  const [vpa, setVpa] = useState('');
  const [bank, setBank] = useState('');
  const [errors, setErrors] = useState({});
  const form = useRef(null);
  const shown = { ...fieldErrorsOf(error), ...errors };

  const setCardField = (field) => (event) => setCard({ ...card, [field]: event.target.value });
  const current = { CARD: card.pan, UPI: vpa, NETBANKING: bank }[method];

  function choose(next) {
    setMethod(next);
    setErrors({});
  }

  function fill(value) {
    setErrors({});
    if (method === 'CARD') setCard(testCard(value));
    else if (method === 'UPI') setVpa(value);
    else setBank(value);
  }

  function submit(event) {
    event.preventDefault();
    let found = {};
    let choice;
    if (method === 'CARD') {
      const checked = checkCard(card);
      found = checked.errors;
      choice = { method, card: checked.card };
    } else if (method === 'UPI') {
      const problem = checkVpa(vpa);
      if (problem) found = { vpa: problem };
      choice = { method, methodDetails: { vpa: vpa.trim() } };
    } else {
      const problem = checkBank(bank);
      if (problem) found = { bank: problem };
      choice = { method, methodDetails: { bank: bank.trim() } };
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(form.current);
    onPay(choice);
    // The number and CVV are on their way to the vault, so forget them here
    return setCard({ ...card, pan: '', cvv: '' });
  }

  return (
    <form ref={form} noValidate autoComplete="off" onSubmit={submit} hidden={hidden} className="mt-3.5 grid gap-4.5">
      <fieldset>
        <legend className="sr-only">Payment method</legend>
        <div className="grid grid-cols-3 overflow-hidden rounded-md border border-line-strong">
          {METHODS.map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-11 cursor-pointer items-center justify-center px-1 text-center font-medium not-first:border-l not-first:border-line-strong has-checked:bg-accent has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-[#5c9db8]"
            >
              <input type="radio" name="method" value={value} className="sr-only" checked={method === value} onChange={() => choose(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div role="group" aria-label="Fill in test details">
        <p className="mb-2 text-sm font-medium">Fill in test details</p>
        <div className="flex flex-wrap gap-2">
          {TEST_DETAILS[method].map(([label, value]) => (
            <Button
              key={value}
              aria-pressed={current === value}
              className="!px-3 text-sm aria-pressed:border-accent aria-pressed:bg-accent-soft"
              onClick={() => fill(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">Use test details only. Don’t enter a real card.</p>
      </div>

      {method === 'CARD' && (
        <>
          <Field label="Card number" inputMode="numeric" autoComplete="off" inputClassName="font-mono" value={card.pan} onChange={setCardField('pan')} error={shown.pan} />
          <div className="grid grid-cols-3 gap-3">
            <Field label="Month" placeholder="MM" inputMode="numeric" autoComplete="off" maxLength={2} value={card.expiryMonth} onChange={setCardField('expiryMonth')} error={shown.expiryMonth} />
            <Field label="Year" placeholder="YYYY" inputMode="numeric" autoComplete="off" maxLength={4} value={card.expiryYear} onChange={setCardField('expiryYear')} error={shown.expiryYear} />
            <Field label="CVV" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={card.cvv} onChange={setCardField('cvv')} error={shown.cvv} />
          </div>
          <Field label="Name on card" autoComplete="off" value={card.cardHolderName} onChange={setCardField('cardHolderName')} error={shown.cardHolderName} />
        </>
      )}
      {method === 'UPI' && (
        <Field label="UPI ID" autoComplete="off" autoCapitalize="none" placeholder="name@bank" inputClassName="font-mono" value={vpa} onChange={(e) => setVpa(e.target.value)} error={shown.vpa} />
      )}
      {method === 'NETBANKING' && (
        <Field label="Bank code" autoComplete="off" placeholder="HDFC" inputClassName="font-mono" value={bank} onChange={(e) => setBank(e.target.value)} error={shown.bank} />
      )}

      <p className="text-sm text-muted">
        The simulated bank approves about 80% of the payments it receives, so an occasional decline is expected.
      </p>
      <ErrorNotice error={error} />
      <Button look="primary" type="submit" className="min-h-13 text-[17px] tabular-nums">Pay {amountLabel}</Button>
    </form>
  );
}
