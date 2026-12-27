import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { endSession, useSession } from '../lib/session.js';
import { Button } from './Button.jsx';
import { Logo } from './Logo.jsx';

const LINKS = [
  ['/overview', 'Overview'],
  ['/checkout', 'Test checkout'],
  ['/payments', 'Payments'],
  ['/api-keys', 'API keys'],
  ['/webhooks', 'Webhooks'],
];
const ITEM = 'flex min-h-11 w-full items-center rounded-md px-3 text-left no-underline';

/** The signed-in pages. Without a valid token it sends people to log in, then back. */
export function ConsoleLayout() {
  const session = useSession();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const main = useRef(null);
  const lastPath = useRef(location.pathname);

  useEffect(() => {
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    setOpen(false);
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  const merchantId = session?.merchantId;
  useEffect(() => () => queryClient.clear(), [merchantId, queryClient]);

  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[216px_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3">
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between border-b border-line bg-white px-4 py-2.5 lg:block lg:border-r lg:border-b-0 lg:px-3 lg:py-6">
        <Link to="/" className="px-1 no-underline" aria-label="Payzen home">
          <Logo />
        </Link>
        <Button className="lg:hidden" aria-expanded={open} aria-controls="console-nav" onClick={() => setOpen(!open)}>
          Menu
        </Button>
        <nav
          id="console-nav"
          aria-label="Console"
          className={`${open ? 'grid' : 'hidden'} mt-2 w-full gap-0.5 lg:mt-7 lg:grid`}
        >
          {LINKS.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `${ITEM} ${isActive ? 'bg-accent-soft font-semibold text-accent' : 'text-muted hover:bg-ground'}`
              }
            >
              {label}
            </NavLink>
          ))}
          <button type="button" className={`${ITEM} text-muted hover:bg-ground`} onClick={endSession}>
            Log out
          </button>
          <p className="mt-3 border-t border-line px-3 pt-3 text-sm text-muted [overflow-wrap:anywhere]">
            {session.email}
          </p>
        </nav>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="w-full max-w-[1120px] px-4 pt-6 pb-10 sm:px-8 lg:px-10 lg:pt-9">
        <Outlet />
      </main>
    </div>
  );
}
