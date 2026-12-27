const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const clock = new Intl.DateTimeFormat('en-IN', { timeStyle: 'medium' });

export const formatDateTime = (value) => dateTime.format(new Date(value));
export const formatClock = (value) => clock.format(new Date(value));

/** The backend sends times with no zone. Its containers run in UTC, so read them as UTC. */
export function parseServerTime(value) {
  if (!value) return null;
  const trimmed = value.replace(/(\.\d{3})\d+/, '$1');
  return new Date(/(Z|[+-]\d\d:\d\d)$/.test(trimmed) ? trimmed : `${trimmed}Z`);
}
