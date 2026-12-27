import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { logIn, mockGateway, renderApp, reply } from '../../test/helpers.jsx';

async function signUpWith(answer) {
  mockGateway({ 'POST /v1/auth/signup': answer });
  const user = userEvent.setup();
  renderApp('/signup');
  await user.type(screen.getByLabelText('Your name'), 'Asha');
  await user.type(screen.getByLabelText('Email'), 'asha@example.com');
  await user.type(screen.getByLabelText('Password'), 'password1');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('errors', () => {
  it('puts a validation error beside its field', async () => {
    await signUpWith(reply(400, {
      errorCode: 'VALIDATION_FAILED',
      errorDescription: 'Validation failed',
      fieldErrors: [{ field: 'email', message: 'must be a well-formed email address' }],
    }));
    expect(await screen.findByText('must be a well-formed email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
  });

  it('explains an email that is already used', async () => {
    await signUpWith(reply(409, { errorCode: 'DUPLICATE_MERCHANT_EMAIL', errorDescription: 'x' }));
    expect(await screen.findByText('This email already has an account. Log in instead.')).toBeInTheDocument();
  });

  it('says plainly when the gateway is not running', async () => {
    await signUpWith(reply(502));
    expect(await screen.findByText(/Can’t reach the payment gateway/)).toBeInTheDocument();
  });

  it('makes the person wait as long as the gateway asks', async () => {
    logIn();
    mockGateway({ 'GET /v1/merchants/api-keys': reply(429, { errorCode: 'RATE_LIMIT_EXCEEDED' }, { 'Retry-After': '7' }) });
    renderApp('/api-keys');
    expect(await screen.findByRole('button', { name: /7/ })).toBeDisabled();
  });
});

describe('the session', () => {
  it('sends someone who is not logged in to the login page', () => {
    renderApp('/overview');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('treats an expired token as logged out', () => {
    logIn({ expiresIn: -1 });
    renderApp('/overview');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('clears the token when the gateway answers 401', async () => {
    logIn();
    mockGateway({ 'GET /v1/merchants/api-keys': reply(401, { errorCode: 'UNAUTHORIZED' }) });
    renderApp('/api-keys');
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(sessionStorage).toHaveLength(0);
  });
});
