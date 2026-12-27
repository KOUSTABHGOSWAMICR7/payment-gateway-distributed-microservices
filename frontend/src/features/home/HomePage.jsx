import { useEffect } from 'react';
import { ButtonLink } from '../../components/Button.jsx';
import { Logo } from '../../components/Logo.jsx';
import { useSession } from '../../lib/session.js';

const GITHUB = 'https://github.com/KOUSTABHGOSWAMICR7/payment-gateway-distributed-microservices';
const LOAD_TEST = 'https://koustabhgoswamicr7.github.io/payment-gateway-loadtest/load-test/';

const JOURNEY = [
  ['API gateway', 'Checks who is calling, then sends the request to the right service.'],
  ['Payment service', 'Saves the order, and records the payment before the bank is contacted.'],
  ['Vault service', 'Encrypts the card number and gives back a token, so no other service sees the card.'],
  ['Bank simulator', 'Approves or declines after a few seconds. About 80% are approved.'],
  ['Kafka and operations service', 'Carry the result to the merchant’s webhooks, with retries.'],
];

export function HomePage() {
  const session = useSession();
  useEffect(() => {
    document.title = 'Payzen: a distributed payment gateway';
  }, []);

  const tryIt = session
    ? { to: '/checkout' }
    : { to: '/signup', state: { from: '/checkout' } };

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 sm:px-8">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <ButtonLink to={session ? '/overview' : '/login'}>{session ? 'Open console' : 'Log in'}</ButtonLink>
      </header>
      <main className="grid gap-12 py-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
        <div>
          <h1 className="max-w-[16ch] text-4xl leading-[1.12] font-semibold tracking-tight text-balance sm:text-[52px]">
            Take a test payment and watch every step
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg text-muted">
            Payzen is a payment gateway built as separate services, the way real gateways are. This console lets you
            sign up as a merchant, take a card, UPI or net banking payment, and follow it to the bank and back.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink look="primary" className="min-h-13 px-6 text-[17px]" {...tryIt}>Try a test payment</ButtonLink>
          </div>
          <p className="mt-4 text-sm text-muted">The bank is simulated, so no money moves.</p>
          <ul className="mt-10 grid gap-1 border-t border-line pt-5">
            {[[GITHUB, 'Read the code on GitHub'], [LOAD_TEST, 'See the load test: 20,000 payments, 0% errors']].map(([href, label]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent underline hover:text-accent-dark">
                  {label}<span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <section aria-labelledby="journey" className="rounded-lg border border-line bg-white p-6 sm:p-7">
          <h2 id="journey" className="mb-5 text-[17px] font-semibold">How a payment travels</h2>
          <ol>
            {JOURNEY.map(([name, text], i) => (
              <li key={name} className="grid grid-cols-[18px_minmax(0,1fr)] gap-3.5">
                <div aria-hidden="true" className="flex flex-col items-center pt-1">
                  <span className="size-4 shrink-0 rounded-full border-[2.5px] border-accent bg-accent" />
                  {i < JOURNEY.length - 1 && <span className="-mb-1 w-0.5 flex-1 bg-line" />}
                </div>
                <div className={i < JOURNEY.length - 1 ? 'pb-5' : ''}>
                  <h3 className="font-semibold">{name}</h3>
                  <p className="text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="border-t border-line py-6 text-sm text-muted">
        A portfolio project. Not a real payment service, and not connected to any company with a similar name.
      </footer>
    </div>
  );
}
