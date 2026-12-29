import type { DistrictRecord, TalukRecord, VillageRecord } from '../../types/location';

/**
 * Offline Tamil Nadu Local Government Directory (LGD) dataset service.
 * Lazily indexes 38 districts, 317 taluks, and 18,681 villages in memory
 * so lookups are O(1) without blocking initial app startup.
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const districtsRaw = require('../../assets/data/locations/districts.json') as DistrictRecord[];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const taluksRaw = require('../../assets/data/locations/taluks.json') as TalukRecord[];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const villagesRaw = require('../../assets/data/locations/villages.json') as VillageRecord[];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const metadataRaw = require('../../assets/data/locations/metadata.json') as {
  stateCode: string;
  stateName: string;
  exportDate: string;
};

let sortedDistrictsCache: DistrictRecord[] | null = null;
let districtByCodeCache: Map<string, DistrictRecord> | null = null;
let taluksByDistrictCache: Map<string, TalukRecord[]> | null = null;
let talukByCodeCache: Map<string, TalukRecord> | null = null;
let villagesByTalukCache: Map<string, VillageRecord[]> | null = null;
let villageByCodeCache: Map<string, VillageRecord> | null = null;

/**
 * LGD canonical district names vs legacy FarmPlot.js TAMIL_NADU_DISTRICTS enum spellings.
 */
const LGD_TO_FARM_ENUM_MAP: Record<string, string> = {
  Kancheepuram: 'Kanchipuram',
  Kanniyakumari: 'Kanyakumari',
  'The Nilgiris': 'Nilgiris',
  Thiruvallur: 'Tiruvallur',
  Thiruvarur: 'Tiruvarur',
  Tirupathur: 'Tirupattur',
  Viluppuram: 'Villupuram',
};

const FARM_ENUM_TO_LGD_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(LGD_TO_FARM_ENUM_MAP).map(([lgd, enumVal]) => [enumVal.toLowerCase(), lgd])
);

const TAMIL_CHAR_REGEX = /[\u0B80-\u0BFF]/;

function ensureDistrictIndex(): void {
  if (sortedDistrictsCache && districtByCodeCache) return;
  districtByCodeCache = new Map();
  for (const d of districtsRaw) {
    districtByCodeCache.set(d.code, d);
  }
  sortedDistrictsCache = [...districtsRaw].sort((a, b) => a.name.localeCompare(b.name));
}

function ensureTalukIndex(): void {
  if (taluksByDistrictCache && talukByCodeCache) return;
  taluksByDistrictCache = new Map();
  talukByCodeCache = new Map();
  for (const t of taluksRaw) {
    talukByCodeCache.set(t.code, t);
    const list = taluksByDistrictCache.get(t.districtCode);
    if (list) {
      list.push(t);
    } else {
      taluksByDistrictCache.set(t.districtCode, [t]);
    }
  }
  for (const list of taluksByDistrictCache.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
}

function ensureVillageIndex(): void {
  if (villagesByTalukCache && villageByCodeCache) return;
  villagesByTalukCache = new Map();
  villageByCodeCache = new Map();
  for (const v of villagesRaw) {
    villageByCodeCache.set(v.code, v);
    const list = villagesByTalukCache.get(v.talukCode);
    if (list) {
      list.push(v);
    } else {
      villagesByTalukCache.set(v.talukCode, [v]);
    }
  }
  for (const list of villagesByTalukCache.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
}

export function getDatasetVersion(): string {
  return metadataRaw.exportDate || '2026-12-22';
}

export function getDistricts(): DistrictRecord[] {
  ensureDistrictIndex();
  return sortedDistrictsCache!;
}

export function getDistrictByCode(code: string): DistrictRecord | undefined {
  ensureDistrictIndex();
  return districtByCodeCache!.get(code);
}

export function getTaluksByDistrict(districtCode: string): TalukRecord[] {
  if (!districtCode) return [];
  ensureTalukIndex();
  return taluksByDistrictCache!.get(districtCode) ?? [];
}

export function getTalukByCode(code: string): TalukRecord | undefined {
  ensureTalukIndex();
  return talukByCodeCache!.get(code);
}

export function getVillagesByTaluk(talukCode: string): VillageRecord[] {
  if (!talukCode) return [];
  ensureVillageIndex();
  return villagesByTalukCache!.get(talukCode) ?? [];
}

export function getVillageByCode(code: string): VillageRecord | undefined {
  ensureVillageIndex();
  return villageByCodeCache!.get(code);
}

export function searchDistricts(query: string): DistrictRecord[] {
  const q = query.trim().toLowerCase();
  const all = getDistricts();
  if (!q) return all;
  return all.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      (d.nameTa ? d.nameTa.toLowerCase().includes(q) : false)
  );
}

export function searchTaluks(districtCode: string, query: string): TalukRecord[] {
  const list = getTaluksByDistrict(districtCode);
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      (t.nameTa ? t.nameTa.toLowerCase().includes(q) : false)
  );
}

export function searchVillages(talukCode: string, query: string): VillageRecord[] {
  const list = getVillagesByTaluk(talukCode);
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (v) =>
      v.name.toLowerCase().includes(q) ||
      (v.nameTa ? v.nameTa.toLowerCase().includes(q) : false)
  );
}

/**
 * Returns the localized display name for an administrative record.
 * Falls back to clean English title-case if Tamil script is missing or only ASCII uppercase.
 */
export function getLocationDisplayName(
  record: { name: string; nameTa?: string | null } | undefined | null,
  language: 'en' | 'ta' | string
): string {
  if (!record) return '';
  if (language === 'ta' && record.nameTa && TAMIL_CHAR_REGEX.test(record.nameTa)) {
    return record.nameTa.trim();
  }
  return record.name;
}

/**
 * Validates that selected District -> Taluk -> Village codes are consistent.
 */
export function validateAdministrativeSelection(
  districtCode: string,
  talukCode?: string | null,
  villageCode?: string | null
): { valid: boolean; reason?: string } {
  const district = getDistrictByCode(districtCode);
  if (!district) {
    return { valid: false, reason: 'Invalid district code' };
  }

  if (talukCode) {
    const taluk = getTalukByCode(talukCode);
    if (!taluk || taluk.districtCode !== district.code) {
      return { valid: false, reason: 'Taluk does not belong to selected district' };
    }

    if (villageCode) {
      const village = getVillageByCode(villageCode);
      if (!village || village.talukCode !== taluk.code || village.districtCode !== district.code) {
        return { valid: false, reason: 'Village does not belong to selected taluk/district' };
      }
    }
  } else if (villageCode) {
    return { valid: false, reason: 'Taluk must be selected before village' };
  }

  return { valid: true };
}

/**
 * Maps canonical LGD district name to the legacy FarmPlot.js TAMIL_NADU_DISTRICTS enum value.
 */
export function mapLgdDistrictToFarmEnum(lgdDistrictName: string): string {
  const trimmed = lgdDistrictName.trim();
  return LGD_TO_FARM_ENUM_MAP[trimmed] ?? trimmed;
}

/**
 * Finds an LGD district record from either a canonical LGD name or a legacy FarmPlot enum name.
 */
export function findDistrictByName(name: string): DistrictRecord | undefined {
  const trimmed = name.trim();
  if (!trimmed) return undefined;
  const normalized = FARM_ENUM_TO_LGD_MAP[trimmed.toLowerCase()] ?? trimmed;
  return getDistricts().find(
    (d) => d.name.toLowerCase() === normalized.toLowerCase()
  );
}
