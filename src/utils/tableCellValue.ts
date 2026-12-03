/** Display missing values as blank cells while preserving valid zeros and signed numbers. */
export function tableCellValue(value: number | string | null | undefined): number | string {
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  const trimmed = value?.trim();
  return !trimmed || /^[-–—]$/.test(trimmed) ? '' : trimmed;
}
