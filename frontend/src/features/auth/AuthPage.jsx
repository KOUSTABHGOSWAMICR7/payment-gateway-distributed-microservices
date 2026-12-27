import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { logIn, signUp } from '../../api/auth.js';
import { Button } from '../../components/Button.jsx';
import { ErrorNotice } from '../../components/ErrorNotice.jsx';
import { Field } from '../../components/Field.jsx';
import { Logo } from '../../components/Logo.jsx';
import { fieldErrorsOf, focusFirstError } from '../../lib/errors.js';
import { startSession, useSession } from '../../lib/session.js';
import { checkLogin, checkSignup } from './validate.js';

const BUSINESS_TYPES = [
  ['', 'Choose one'],
  ['PROPRIETORSHIP', 'Proprietorship'],
  ['PARTNERSHIP', 'Partnership'],
  ['LLP', 'LLP'],
  ['PRIVATE_LIMITED', 'Private limited'],
  ['PUBLIC_LIMITED', 'Public limited'],
  ['TRUST', 'Trust'],
];

function readForm(form) {
  const values = Object.fromEntries(new FormData(form));
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, k === 'password' ? v : v.trim()]));
}

function AuthForm({ title, intro, check, send, button, busy, footer, children }) {
  const session = useSession();
  const { state } = useLocation();
  const [errors, setErrors] = useState({});
  const mutation = useMutation({ mutationFn: send, gcTime: 0 });

  useEffect(() => {
    document.title = `${title} · Payzen`;
  }, [title]);

  if (session) return <Navigate to={state?.from ?? '/overview'} replace />;

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = readForm(form);
    const found = check(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(form);
    return mutation.mutate(values, {
      onSuccess: ({ accessToken }) => startSession(accessToken),
      onError: (error) => {
        setErrors(fieldErrorsOf(error));
        focusFirstError(form);
      },
    });
  }

  const showNotice = mutation.isError && Object.keys(errors).length === 0;
  return (
    <main className="mx-auto w-full max-w-[440px] px-4 py-10 sm:py-16">
      <Link to="/" className="mb-8 inline-block no-underline" aria-label="Payzen home">
        <Logo />
      </Link>
      <h1 className="text-[28px] leading-tight font-semibold">{title}</h1>
      <p className="mt-1.5 mb-6 text-muted">{intro}</p>
      <form noValidate onSubmit={submit} className="grid gap-4.5 rounded-lg border border-line bg-white p-6">
        {children(errors)}
        {showNotice && <ErrorNotice error={mutation.error} />}
        <Button look="primary" type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? busy : button}
        </Button>
      </form>
      <p className="mt-5">{footer(state)}</p>
    </main>
  );
}

const linkClass = 'font-medium text-accent underline hover:text-accent-dark';

export function LoginPage() {
  return (
    <AuthForm
      title="Log in"
      intro="Use the email and password you signed up with."
      check={checkLogin}
      send={logIn}
      button="Log in"
      busy="Logging in…"
      footer={(state) => (
        <>New here? <Link className={linkClass} to="/signup" state={state}>Create an account</Link></>
      )}
    >
      {(errors) => (
        <>
          <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" error={errors.password} />
        </>
      )}
    </AuthForm>
  );
}

async function signUpAndLogIn({ businessName, businessType, ...rest }) {
  await signUp({ ...rest, ...(businessName && { businessName }), ...(businessType && { businessType }) });
  return logIn(rest);
}

export function SignupPage() {
  return (
    <AuthForm
      title="Create an account"
      intro="This is a demo merchant account. You can make up the details."
      check={checkSignup}
      send={signUpAndLogIn}
      button="Create account"
      busy="Creating your account…"
      footer={(state) => (
        <>Already have an account? <Link className={linkClass} to="/login" state={state}>Log in</Link></>
      )}
    >
      {(errors) => (
        <>
          <Field label="Your name" name="name" autoComplete="name" error={errors.name} />
          <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
          <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 8 characters" error={errors.password} />
          <Field label="Business name (optional)" name="businessName" autoComplete="organization" error={errors.businessName} />
          <Field label="Business type (optional)" name="businessType" as="select" error={errors.businessType}>
            {BUSINESS_TYPES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Field>
        </>
      )}
    </AuthForm>
  );
}
