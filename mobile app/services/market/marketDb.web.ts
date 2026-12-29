import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  MarketCommoditySummary,
  MarketDirectoryDistrict,
  MarketPriceRecord,
  MarketQueryParams,
  MarketQueryResult,
  MarketSyncState,
} from '../../types/market';

const PRICES_KEY = '@krishiguard/market_prices_v1';
const SYNC_STATE_KEY = '@krishiguard/market_sync_state_v1';
const DEFAULT_SCOPE_KEY = 'tamil_nadu:data.gov.in';

// Keep multi-page staged imports in memory on web so localStorage stays well under 5 MB.
const stagedBuffers = new Map<string, Map<string, MarketPriceRecord>>();

function normKey(v?: string | null): string {
  return String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

interface CompactWebRecord {
  k: string; // recordKey
  d: string; // district
  dk: string; // districtKey
  m: string; // market
  mk: string; // marketKey
  c: string; // commodity
  ck: string; // commodityKey
  ct?: string | null; // commodityTa
  ci?: string | null; // cropId
  v: string; // variety
  vk: string; // varietyKey
  g: string; // grade
  mn: number | null; // minPrice
  mx: number | null; // maxPrice
  mp: number; // modalPrice
  omn?: number | null; // originalMinPrice
  omx?: number | null; // originalMaxPrice
  omp?: number | null; // originalModalPrice
  su?: string; // sourceUnit
  du?: string; // displayUnit
  cf?: number | null; // conversionFactor
  pu: string; // priceUnit
  uv: 0 | 1; // unitVerified
  uc?: 0 | 1; // unitConverted
  ad: string; // arrivalDate
  sr: string; // snapshotRunId
  pc: MarketPriceRecord['productCategory'];
  pt: MarketPriceRecord['marketPriceType'];
}

function toCompact(r: MarketPriceRecord, snapshotRunId: string): CompactWebRecord {
  return {
    k: r.recordKey,
    d: r.district,
    dk: r.districtKey || normKey(r.district),
    m: r.market,
    mk: r.marketKey || normKey(r.market),
    c: r.commodity,
    ck: r.commodityKey || normKey(r.commodity),
    ct: r.commodityTa ?? null,
    ci: r.cropId ?? null,
    v: r.variety || '',
    vk: r.varietyKey || normKey(r.variety),
    g: r.grade || '',
    mn: r.minPrice ?? null,
    mx: r.maxPrice ?? null,
    mp: r.modalPrice,
    omn: r.originalMinPrice ?? r.minPrice ?? null,
    omx: r.originalMaxPrice ?? r.maxPrice ?? null,
    omp: r.originalModalPrice ?? r.modalPrice,
    su: r.sourceUnit || 'unverified',
    du: r.displayUnit || r.priceUnit || 'unverified',
    cf: r.conversionFactor ?? null,
    pu: r.priceUnit || 'unverified',
    uv: r.unitVerified ? 1 : 0,
    uc: r.unitConverted ? 1 : 0,
    ad: r.arrivalDate,
    sr: snapshotRunId,
    pc: r.productCategory || 'crop',
    pt: r.marketPriceType || 'wholesale_mandi',
  };
}

function fromCompact(c: CompactWebRecord, cachedAt: string): MarketPriceRecord {
  return {
    recordKey: c.k,
    sourceId: 'data.gov.in',
    sourceAttribution: 'Data.gov.in AGMARKNET',
    resourceId: '9ef84268-d588-465a-a308-a864a43d0070',
    productCategory: c.pc || 'crop',
    marketPriceType: c.pt || 'wholesale_mandi',
    state: 'Tamil Nadu',
    district: c.d,
    districtKey: c.dk,
    market: c.m,
    marketKey: c.mk,
    commodity: c.c,
    commodityKey: c.ck,
    commodityTa: c.ct ?? null,
    cropId: c.ci ?? null,
    variety: c.v,
    varietyKey: c.vk,
    grade: c.g,
    minPrice: c.mn,
    maxPrice: c.mx,
    modalPrice: c.mp,
    originalMinPrice: c.omn ?? c.mn,
    originalMaxPrice: c.omx ?? c.mx,
    originalModalPrice: c.omp ?? c.mp,
    sourceUnit: c.su || 'unverified',
    displayUnit: c.du || c.pu || 'unverified',
    conversionFactor: c.cf ?? null,
    priceUnit: c.pu,
    unitVerified: c.uv === 1,
    unitConverted: c.uc === 1,
    arrivalDate: c.ad,
    arrivalDateRaw: c.ad,
    cachedAt,
    revision: 1,
    snapshotRunId: c.sr,
  };
}

async function readAllWebRecords(cachedAt: string): Promise<MarketPriceRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(PRICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<CompactWebRecord | MarketPriceRecord>;
    return parsed.map((item) =>
      'k' in item ? fromCompact(item as CompactWebRecord, cachedAt) : (item as MarketPriceRecord)
    );
  } catch {
    return [];
  }
}

export async function initializeMarketDb(): Promise<{ version: number }> {
  return { version: 2 };
}

export async function upsertTargetedMarketPrices(
  records: MarketPriceRecord[]
): Promise<number> {
  if (!Array.isArray(records) || records.length === 0) return 0;
  try {
    const nowIso = new Date().toISOString();
    const existing = await readAllWebRecords(nowIso);
    const byKey = new Map(existing.map((r) => [r.recordKey, r]));
    for (const r of records) {
      byKey.set(r.recordKey, { ...r, cachedAt: nowIso });
    }
    const compact = Array.from(byKey.values()).map((r) =>
      toCompact(r, r.snapshotRunId || 'targeted')
    );
    await AsyncStorage.setItem(PRICES_KEY, JSON.stringify(compact));
    return records.length;
  } catch {
    return 0;
  }
}

export async function getMarketSyncState(scopeKey = DEFAULT_SCOPE_KEY): Promise<MarketSyncState> {
  try {
    const raw = await AsyncStorage.getItem(SYNC_STATE_KEY);
    if (raw) return JSON.parse(raw) as MarketSyncState;
  } catch {
    // Ignore storage read errors
  }
  return {
    scopeKey,
    activeSnapshotRunId: null,
    stagedSnapshotRunId: null,
    latestSourceArrivalDate: null,
    lastSyncedAt: null,
    lastAttemptedAt: null,
    nextEligibleRefreshAt: null,
    syncCursor: null,
    watermark: null,
    lastSyncStatus: 'idle',
    totalRecords: 0,
    recordsDownloaded: 0,
    recordsChanged: 0,
    lastError: null,
  };
}

export async function upsertStagedMarketPrices(
  records: MarketPriceRecord[],
  snapshotRunId: string
): Promise<number> {
  if (!records.length) return 0;
  let buf = stagedBuffers.get(snapshotRunId);
  if (!buf) {
    buf = new Map();
    stagedBuffers.set(snapshotRunId, buf);
  }
  for (const r of records) {
    buf.set(r.recordKey, { ...r, snapshotRunId });
  }
  return records.length;
}

function identityKey(r: MarketPriceRecord): string {
  return [
    r.districtKey || normKey(r.district),
    r.marketKey || normKey(r.market),
    r.commodityKey || normKey(r.commodity),
    r.varietyKey || normKey(r.variety),
    normKey(r.grade),
  ].join('|');
}

function mergePreferringNewerDate(
  existing: MarketPriceRecord[],
  incoming: MarketPriceRecord[],
  invalidatedKeys: string[] = []
): MarketPriceRecord[] {
  const invalidatedSet = new Set(invalidatedKeys);
  const byRecordKey = new Map<string, MarketPriceRecord>();
  for (const r of existing) {
    if (!invalidatedSet.has(r.recordKey)) byRecordKey.set(r.recordKey, r);
  }
  for (const r of incoming) {
    byRecordKey.set(r.recordKey, r);
  }

  // Keep the newest arrivalDate per (district, market, commodity, variety, grade) identity
  // so web localStorage stays well under 5MB and older prices never shadow newer ones.
  const byIdentity = new Map<string, MarketPriceRecord>();
  for (const r of byRecordKey.values()) {
    const idKey = identityKey(r);
    const prev = byIdentity.get(idKey);
    if (!prev || (r.arrivalDate || '') >= (prev.arrivalDate || '')) {
      byIdentity.set(idKey, r);
    }
  }
  return Array.from(byIdentity.values());
}

export async function commitStagedMarketSnapshot(params: {
  snapshotRunId: string;
  latestSourceArrivalDate: string | null;
  totalRecords: number;
  syncCursor?: string | null;
  watermark?: string | null;
  nextEligibleRefreshAt?: string | null;
}): Promise<MarketSyncState> {
  const nowIso = new Date().toISOString();
  const buf = stagedBuffers.get(params.snapshotRunId);
  const rawRows = buf ? Array.from(buf.values()) : [];
  stagedBuffers.delete(params.snapshotRunId);
  const rows = mergePreferringNewerDate([], rawRows);

  try {
    const compact = rows.map((r) => toCompact(r, params.snapshotRunId));
    await AsyncStorage.setItem(PRICES_KEY, JSON.stringify(compact));
    const nextState: MarketSyncState = {
      scopeKey: DEFAULT_SCOPE_KEY,
      activeSnapshotRunId: params.snapshotRunId,
      stagedSnapshotRunId: null,
      latestSourceArrivalDate: params.latestSourceArrivalDate,
      lastSyncedAt: nowIso,
      lastAttemptedAt: nowIso,
      nextEligibleRefreshAt: params.nextEligibleRefreshAt ?? null,
      syncCursor: params.syncCursor ?? null,
      watermark: params.watermark ?? null,
      lastSyncStatus: 'complete',
      totalRecords: compact.length,
      recordsDownloaded: compact.length,
      recordsChanged: compact.length,
      lastError: null,
    };
    await AsyncStorage.setItem(SYNC_STATE_KEY, JSON.stringify(nextState));
    return nextState;
  } catch {
    return getMarketSyncState();
  }
}

export async function commitIncrementalMarketChanges(params: {
  snapshotRunId: string;
  stagingRunId?: string;
  invalidatedKeys: string[];
  syncCursor: string | null;
  watermark: string | null;
  latestSourceArrivalDate: string | null;
  nextEligibleRefreshAt: string | null;
  recordsDownloaded: number;
  recordsChanged: number;
}): Promise<MarketSyncState> {
  const nowIso = new Date().toISOString();
  const prev = await getMarketSyncState();
  const stageKey = params.stagingRunId || params.snapshotRunId;
  const buf = stagedBuffers.get(stageKey);
  const staged = buf ? Array.from(buf.values()) : [];
  stagedBuffers.delete(stageKey);

  try {
    const existing = await readAllWebRecords(prev.lastSyncedAt || nowIso);
    const allRows = mergePreferringNewerDate(existing, staged, params.invalidatedKeys);
    const compact = allRows.map((r) => toCompact(r, params.snapshotRunId || r.snapshotRunId));
    await AsyncStorage.setItem(PRICES_KEY, JSON.stringify(compact));

    const nextState: MarketSyncState = {
      scopeKey: DEFAULT_SCOPE_KEY,
      activeSnapshotRunId: params.snapshotRunId || prev.activeSnapshotRunId,
      stagedSnapshotRunId: null,
      latestSourceArrivalDate: params.latestSourceArrivalDate ?? prev.latestSourceArrivalDate,
      lastSyncedAt: nowIso,
      lastAttemptedAt: nowIso,
      nextEligibleRefreshAt: params.nextEligibleRefreshAt,
      syncCursor: params.syncCursor ?? prev.syncCursor ?? null,
      watermark: params.watermark ?? prev.watermark ?? null,
      lastSyncStatus: 'complete',
      totalRecords: compact.length,
      recordsDownloaded: params.recordsDownloaded,
      recordsChanged: params.recordsChanged,
      lastError: null,
    };
    await AsyncStorage.setItem(SYNC_STATE_KEY, JSON.stringify(nextState));
    return nextState;
  } catch {
    return prev;
  }
}

export async function markMarketSyncAttempt(params: {
  lastAttemptedAt: string;
  lastError?: string | null;
  status?: 'idle' | 'importing' | 'complete' | 'failed';
}): Promise<void> {
  const prev = await getMarketSyncState();
  try {
    await AsyncStorage.setItem(
      SYNC_STATE_KEY,
      JSON.stringify({
        ...prev,
        lastAttemptedAt: params.lastAttemptedAt,
        lastSyncStatus: params.status || 'failed',
        lastError: params.lastError ?? null,
      })
    );
  } catch {
    // Ignore
  }
}

export async function rollbackStagedMarketSnapshot(snapshotRunId: string): Promise<void> {
  stagedBuffers.delete(snapshotRunId);
}

export async function queryLocalMarketPrices(
  params: MarketQueryParams = {}
): Promise<MarketQueryResult> {
  const state = await getMarketSyncState();
  const all = await readAllWebRecords(state.lastSyncedAt || new Date().toISOString());

  const filtered = all.filter((r) => {
    if (params.district && r.districtKey !== normKey(params.district)) return false;
    if (params.market && r.marketKey !== normKey(params.market)) return false;
    if (params.commodity && r.commodityKey !== normKey(params.commodity)) return false;
    if (params.cropId && normKey(r.cropId) !== normKey(params.cropId)) return false;
    if (params.variety && r.varietyKey !== normKey(params.variety)) return false;
    if (params.grade && normKey(r.grade) !== normKey(params.grade)) return false;
    if (params.productCategory && r.productCategory !== params.productCategory) return false;
    if (params.arrivalDate && r.arrivalDate !== params.arrivalDate.trim()) return false;
    if (params.search && params.search.trim()) {
      const q = normKey(params.search);
      const hay = `${r.commodityKey} ${r.marketKey} ${r.districtKey} ${r.varietyKey}`;
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const dateCmp = String(b.arrivalDate || '').localeCompare(String(a.arrivalDate || ''));
    if (dateCmp !== 0) return dateCmp;
    const mktCmp = String(a.market || '').localeCompare(String(b.market || ''));
    if (mktCmp !== 0) return mktCmp;
    return String(a.commodity || '').localeCompare(String(b.commodity || ''));
  });

  const safeLimit = Math.max(1, Math.min(Number(params.limit) || 25, 100));
  const safePage = Math.max(1, Number(params.page) || 1);
  const start = (safePage - 1) * safeLimit;

  return {
    records: filtered.slice(start, start + safeLimit),
    total: filtered.length,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.ceil(filtered.length / safeLimit),
    isOfflineCache: true,
    freshnessStatus: filtered.length > 0 ? 'latest_available' : 'empty_cache',
    latestSourceArrivalDate: state.latestSourceArrivalDate,
    lastSyncedAt: state.lastSyncedAt,
    activeSnapshotRunId: state.activeSnapshotRunId,
    storageEngine: 'async_storage',
  };
}

export async function getLocalMarketDirectory(district?: string): Promise<MarketDirectoryDistrict[]> {
  const state = await getMarketSyncState();
  const all = await readAllWebRecords(state.lastSyncedAt || new Date().toISOString());
  const map = new Map<string, Set<string>>();
  const names = new Map<string, string>();
  const targetDist = district ? normKey(district) : null;

  for (const r of all) {
    if (targetDist && r.districtKey !== targetDist) continue;
    if (!map.has(r.districtKey)) {
      map.set(r.districtKey, new Set());
      names.set(r.districtKey, r.district);
    }
    map.get(r.districtKey)!.add(r.market);
  }
  return Array.from(map.entries())
    .map(([k, set]) => ({
      district: names.get(k) || k,
      districtKey: k,
      markets: Array.from(set).sort(),
      marketCount: set.size,
    }))
    .sort((a, b) => a.district.localeCompare(b.district));
}

export async function getLocalMarketCommodities(
  _customDb?: unknown,
  options?: { district?: string }
): Promise<MarketCommoditySummary[]> {
  const state = await getMarketSyncState();
  const all = await readAllWebRecords(state.lastSyncedAt || new Date().toISOString());
  const districtKey = options?.district ? normKey(options.district) : '';
  const filtered = districtKey ? all.filter((r) => r.districtKey === districtKey) : all;
  const map = new Map<string, { item: MarketCommoditySummary; markets: Set<string> }>();
  for (const r of filtered) {
    if (!map.has(r.commodityKey)) {
      map.set(r.commodityKey, {
        item: {
          commodity: r.commodity,
          commodityKey: r.commodityKey,
          commodityTa: r.commodityTa ?? null,
          cropId: r.cropId ?? null,
          mappingStatus: r.cropId ? 'mapped' : 'unmapped',
          marketCount: 0,
        },
        markets: new Set(),
      });
    }
    map.get(r.commodityKey)!.markets.add(r.marketKey);
  }
  return Array.from(map.values())
    .map(({ item, markets }) => ({ ...item, marketCount: markets.size }))
    .sort((a, b) => a.commodity.localeCompare(b.commodity));
}
