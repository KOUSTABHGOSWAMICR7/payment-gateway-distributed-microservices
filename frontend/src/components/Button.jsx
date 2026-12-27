import { Link } from 'react-router';

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4.5 font-semibold no-underline ' +
  'disabled:cursor-not-allowed disabled:opacity-60';
const LOOK = {
  primary: 'border-accent bg-accent text-white enabled:hover:bg-accent-dark',
  secondary: 'border-line-strong bg-white text-ink enabled:hover:bg-ground',
  danger: 'border-bad bg-white text-bad enabled:hover:bg-bad-soft',
};

export function Button({ look = 'secondary', className = '', type = 'button', ...props }) {
  return <button type={type} className={`${BASE} ${LOOK[look]} ${className}`} {...props} />;
}

export function ButtonLink({ look = 'secondary', className = '', ...props }) {
  const hover = look === 'primary' ? 'hover:bg-accent-dark' : 'hover:bg-ground';
  return <Link className={`${BASE} ${LOOK[look]} ${hover} ${className}`} {...props} />;
}
