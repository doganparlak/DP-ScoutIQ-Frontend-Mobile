export function reportLanguage(language: string | null | undefined, fallback: 'en' | 'tr'): 'en' | 'tr' {
  const base = language?.trim().toLowerCase().split(/[-_]/)[0];
  return base === 'tr' || base === 'en' ? base : fallback;
}

export function formatReportNumber(value: number | null | undefined, tr: boolean, options?: Intl.NumberFormatOptions): string {
  return value == null || !Number.isFinite(value) ? '' : value.toLocaleString(tr ? 'tr-TR' : 'en-GB', {
    maximumFractionDigits: 2,
    ...options,
  });
}

export function formatReportPercent(value: number | null | undefined, tr: boolean, options?: Intl.NumberFormatOptions): string {
  if (value == null) return '';
  return formatReportNumber(value / 100, tr, { ...options, style: 'percent' });
}

export function formatMatchPlayerMetric(value: number, tr: boolean, percentage: boolean): string {
  const precision = value !== 0 && Math.abs(value) < 0.01 ? { maximumSignificantDigits: 2 } : undefined;
  return percentage ? formatReportPercent(value, tr, precision) : formatReportNumber(value, tr, precision);
}

export function formatStoredReportMetric(value: string, tr: boolean): string {
  const raw = value.trim();
  const percent = raw.startsWith('%') || raw.endsWith('%');
  const numeric = raw.replace(/^%\s*|\s*%$/g, '');
  if (!/^[-+]?\d+(?:\.\d+|,\d{1,2})?$/.test(numeric)) return value;
  const number = Number(numeric.replace(',', '.'));
  return percent ? formatReportPercent(number, tr) : formatReportNumber(number, tr);
}
