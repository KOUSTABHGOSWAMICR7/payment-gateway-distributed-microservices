import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { newQueryClient } from '../lib/queryClient.js';
import { startSession } from '../lib/session.js';
import { AppRoutes } from '../routes.jsx';

const encode = (value) => btoa(JSON.stringify(value)).replace(/=+$/, '');

export function logIn({ expiresIn = 3600 } = {}) {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  startSession(`${encode({ alg: 'HS256' })}.${encode({ merchant_id: 'm-1', sub: 'asha@example.com', exp })}.signature`);
}

export const reply = (status, body, headers = {}) => () =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers });

/** Answers calls by "METHOD /path"; every call made is kept in the returned list. */
export function mockGateway(answers) {
  const calls = [];
  vi.stubGlobal('fetch', async (path, { method, body, headers }) => {
    calls.push({ key: `${method} ${path}`, body: body && JSON.parse(body), headers });
    const answer = answers[`${method} ${path}`];
    if (!answer) throw new Error(`No answer set for ${method} ${path}`);
    return answer(calls.filter((c) => c.key === `${method} ${path}`).length);
  });
  return calls;
}

export function renderApp(path) {
  return render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
