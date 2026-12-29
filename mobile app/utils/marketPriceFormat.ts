import type { MarketPriceRecord } from '../types/market';

export function isVerifiedKgUnit(record: Pick<MarketPriceRecord, 'unitVerified' | 'priceUnit' | 'displayUnit'> | null | undefined): boolean {
  if (!record) return false;
  return Boolean(record.unitVerified && (record.displayUnit === 'INR/kg' || record.priceUnit === 'INR/kg'));
}

export function formatRupeeAmount(
  amount: number | null | undefined,
  options?: { isKg?: boolean }
): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return '—';
  }
  const num = Number(amount);
  const formatted = options?.isKg
    ? num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return `₹${formatted}`;
}

export function getUnitSuffix(
  record: Pick<MarketPriceRecord, 'unitVerified' | 'priceUnit' | 'displayUnit'> | null | undefined,
  isTamil: boolean
): string {
  if (!isVerifiedKgUnit(record)) return '';
  return isTamil ? '/கிலோ' : '/kg';
}

export function getUnitLabel(
  record: Pick<MarketPriceRecord, 'unitVerified' | 'priceUnit' | 'displayUnit'> | null | undefined,
  isTamil: boolean
): string {
  if (isVerifiedKgUnit(record)) {
    return isTamil ? '₹ / கிலோ' : 'INR/kg';
  }
  return isTamil ? 'அலகு சரிபார்க்கப்படவில்லை' : 'Unit unverified';
}

export function formatMarketPriceWithUnit(
  amount: number | null | undefined,
  record: Pick<MarketPriceRecord, 'unitVerified' | 'priceUnit' | 'displayUnit'> | null | undefined,
  isTamil: boolean
): string {
  const isKg = isVerifiedKgUnit(record);
  const base = formatRupeeAmount(amount, { isKg });
  if (base === '—') return base;
  return `${base}${getUnitSuffix(record, isTamil)}`;
}
