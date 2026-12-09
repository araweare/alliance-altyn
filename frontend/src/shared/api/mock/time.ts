export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** Момент относительно «сейчас»: моки всегда выглядят свежими, когда бы их ни открыли. */
export type Moment =
  { hoursAgo: number } | { daysAgo: number; hour: number } | { hoursAhead: number };

export function resolveMoment(moment: Moment, now: number): string {
  if ('hoursAgo' in moment) return new Date(now - moment.hoursAgo * HOUR).toISOString();
  if ('hoursAhead' in moment) return new Date(now + moment.hoursAhead * HOUR).toISOString();
  const date = new Date(now - moment.daysAgo * DAY);
  date.setHours(moment.hour, 0, 0, 0);
  return date.toISOString();
}
