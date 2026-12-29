import type { MarketPriceRecord } from '../types/market';

export type DistrictScopeMode = 'my_district' | 'selected_districts' | 'all_tn';
export type ComparisonSortMode = 'high' | 'low' | 'market';
export type QuantityInputUnit = 'kg' | 'quintal';

export interface MarketExpenseInputs {
  transportCost: string;
  loadingCost: string;
  unloadingCost?: string;
  labourCost?: string;
  commissionCost: string;
  otherCost: string;
}

export interface ComparisonSummary {
  highestPrice: number;
  lowestPrice: number;
  priceDifference: number;
  marketCount: number;
  arrivalDate: string;
  priceUnit: string;
  unitVerified: boolean;
  allEqual: boolean;
}

export interface MarketProceedsEstimate {
  enabled: boolean;
  reason?: 'unverified_unit' | 'invalid_quantity';
  quantityInKg: number | null;
  grossProceeds: number | null;
  hasAnyCostEntered: boolean;
  totalSellingCosts: number | null;
  netProceeds: number | null;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isVerifiedComparableUnit(
  record: Pick<MarketPriceRecord, 'unitVerified' | 'priceUnit' | 'displayUnit'> | null | undefined
): boolean {
  if (!record) return false;
  return Boolean(record.unitVerified && (record.displayUnit === 'INR/kg' || record.priceUnit === 'INR/kg'));
}

export function computeQuantityInKg(
  rawQuantity: string,
  unit: QuantityInputUnit
): number | null {
  const cleaned = String(rawQuantity || '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return unit === 'quintal' ? roundCurrency(num * 100) : roundCurrency(num);
}

export function parseExpenseSummary(expenses?: Partial<MarketExpenseInputs>): {
  hasAnyCostEntered: boolean;
  hasInvalidCost: boolean;
  totalSellingCosts: number | null;
} {
  if (!expenses) {
    return { hasAnyCostEntered: false, hasInvalidCost: false, totalSellingCosts: null };
  }
  const fields = [
    expenses.transportCost,
    expenses.loadingCost,
    expenses.unloadingCost,
    expenses.labourCost,
    expenses.commissionCost,
    expenses.otherCost,
  ];
  let hasAnyCostEntered = false;
  let total = 0;

  for (const raw of fields) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) continue;
    hasAnyCostEntered = true;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num < 0) {
      return { hasAnyCostEntered: true, hasInvalidCost: true, totalSellingCosts: null };
    }
    total += num;
  }

  return {
    hasAnyCostEntered,
    hasInvalidCost: false,
    totalSellingCosts: hasAnyCostEntered ? roundCurrency(total) : null,
  };
}

export function computeMarketProceeds(params: {
  record: Pick<MarketPriceRecord, 'modalPrice' | 'unitVerified' | 'priceUnit' | 'displayUnit'> | null | undefined;
  quantityInKg: number | null;
  expenses?: Partial<MarketExpenseInputs>;
  noExpensesConfirmed?: boolean;
}): MarketProceedsEstimate {
  const { record, quantityInKg, expenses, noExpensesConfirmed = false } = params;
  if (!isVerifiedComparableUnit(record) || !record) {
    return {
      enabled: false,
      reason: 'unverified_unit',
      quantityInKg: null,
      grossProceeds: null,
      hasAnyCostEntered: false,
      totalSellingCosts: null,
      netProceeds: null,
    };
  }

  if (quantityInKg === null || !Number.isFinite(quantityInKg) || quantityInKg <= 0) {
    return {
      enabled: true,
      reason: 'invalid_quantity',
      quantityInKg: null,
      grossProceeds: null,
      hasAnyCostEntered: false,
      totalSellingCosts: null,
      netProceeds: null,
    };
  }

  const grossProceeds = roundCurrency(quantityInKg * record.modalPrice);
  const { hasAnyCostEntered: rawHasCost, hasInvalidCost, totalSellingCosts: rawTotal } =
    parseExpenseSummary(expenses);
  const hasAnyCostEntered = noExpensesConfirmed || rawHasCost;
  const totalSellingCosts = noExpensesConfirmed ? 0 : rawTotal;
  const netProceeds =
    hasAnyCostEntered && !hasInvalidCost && totalSellingCosts !== null
      ? roundCurrency(grossProceeds - totalSellingCosts)
      : null;

  return {
    enabled: true,
    quantityInKg,
    grossProceeds,
    hasAnyCostEntered,
    totalSellingCosts,
    netProceeds,
  };
}

export function filterCompatibleObservations(params: {
  records: MarketPriceRecord[];
  variety: string;
  grade: string;
  arrivalDate: string;
  districtScope: DistrictScopeMode;
  myDistrict?: string;
  selectedDistricts?: string[];
  selectedMarkets?: string[];
}): MarketPriceRecord[] {
  const {
    records,
    variety,
    grade,
    arrivalDate,
    districtScope,
    myDistrict,
    selectedDistricts = [],
    selectedMarkets = [],
  } = params;

  let list = records.filter((r) => {
    if (r.variety !== variety) return false;
    if (r.grade !== grade) return false;
    if (arrivalDate && r.arrivalDate !== arrivalDate) return false;

    if (districtScope === 'my_district' && myDistrict) {
      if (r.district.toLowerCase() !== myDistrict.toLowerCase()) return false;
    } else if (districtScope === 'selected_districts' && selectedDistricts.length > 0) {
      const allowed = new Set(selectedDistricts.map((d) => d.toLowerCase()));
      if (!allowed.has(r.district.toLowerCase())) return false;
    }

    if (selectedMarkets.length > 0) {
      const allowedMkts = new Set(selectedMarkets.map((m) => m.toLowerCase()));
      if (!allowedMkts.has(r.market.toLowerCase())) return false;
    }

    return true;
  });

  if (list.length === 0) return [];

  // Enforce single compatible priceType + unit + date across compared observations
  const anchor = list[0];
  list = list.filter(
    (r) =>
      r.marketPriceType === anchor.marketPriceType &&
      r.priceUnit === anchor.priceUnit &&
      r.unitVerified === anchor.unitVerified &&
      r.arrivalDate === anchor.arrivalDate
  );

  return list;
}

export function sortComparisonRecords(
  records: MarketPriceRecord[],
  sortMode: ComparisonSortMode
): MarketPriceRecord[] {
  return [...records].sort((a, b) => {
    if (sortMode === 'high') {
      return b.modalPrice - a.modalPrice || a.market.localeCompare(b.market);
    }
    if (sortMode === 'low') {
      return a.modalPrice - b.modalPrice || a.market.localeCompare(b.market);
    }
    return a.market.localeCompare(b.market);
  });
}

export function computeComparisonSummary(
  compatibleRecords: MarketPriceRecord[]
): ComparisonSummary | null {
  if (compatibleRecords.length === 0) return null;
  const first = compatibleRecords[0];
  for (const r of compatibleRecords) {
    if (
      r.priceUnit !== first.priceUnit ||
      r.unitVerified !== first.unitVerified ||
      r.marketPriceType !== first.marketPriceType ||
      r.arrivalDate !== first.arrivalDate
    ) {
      return null;
    }
  }

  let highest = -Infinity;
  let lowest = Infinity;
  for (const r of compatibleRecords) {
    if (r.modalPrice > highest) highest = r.modalPrice;
    if (r.modalPrice < lowest) lowest = r.modalPrice;
  }

  return {
    highestPrice: highest,
    lowestPrice: lowest,
    priceDifference: roundCurrency(highest - lowest),
    marketCount: compatibleRecords.length,
    arrivalDate: first.arrivalDate,
    priceUnit: first.priceUnit,
    unitVerified: Boolean(first.unitVerified),
    allEqual: highest === lowest,
  };
}

export function computeProceedsDifference(
  proceedsList: Array<MarketProceedsEstimate>
): number | null {
  const valid = proceedsList
    .map((p) => p.grossProceeds)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (valid.length < 2) return null;
  const maxVal = Math.max(...valid);
  const minVal = Math.min(...valid);
  return roundCurrency(maxVal - minVal);
}
