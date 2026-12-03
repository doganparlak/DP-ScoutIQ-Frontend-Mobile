export function matchDate(value: string | undefined, tr: boolean) {
  if (!value) return '';
  const date = new Date(value.replace(' ', 'T') + (/Z$|[+-]\d\d:\d\d$/.test(value) ? '' : 'Z'));
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat(tr ? 'tr-TR' : 'en-GB', {
    timeZone: 'Europe/Istanbul', day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: string) => parts.find(value => value.type === type)?.value;
  return `${part('day')} ${part('month')} ${part('year')} ${part('hour')}:${part('minute')}`;
}
