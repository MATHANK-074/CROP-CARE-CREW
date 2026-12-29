export interface ExternalLivestockSource {
  id: 'namakkal_egg' | 'tn_broiler';
  url: string;
  officialReferenceUrl?: string;
  sourceNameEn: string;
  sourceNameTa: string;
  sourceTypeEn: string;
  sourceTypeTa: string;
  coverageEn: string;
  coverageTa: string;
}

export interface AavinProcurementRateRecord {
  cowMilkRate: number | null;
  buffaloMilkRate: number | null;
  currency: 'INR';
  unit: 'L';
  effectiveDate: string | null;
  sourceUrl: string;
  verificationStatus: 'verified' | 'verification_pending';
  qualityConditionsEn: string;
  qualityConditionsTa: string;
  lastVerifiedDate: string | null;
}

export const NAMAKKAL_EGG_SOURCE: ExternalLivestockSource = {
  id: 'namakkal_egg',
  url: 'https://www.poultrymall.com/egg-rates/namakkal',
  officialReferenceUrl: 'https://www.e2necc.com/',
  sourceNameEn: 'PoultryMall Namakkal',
  sourceNameTa: 'பவுல்ட்ரிமால் நாமக்கல்',
  sourceTypeEn: 'Secondary price source',
  sourceTypeTa: 'துணை விலை ஆதாரம்',
  coverageEn: 'Namakkal',
  coverageTa: 'நாமக்கல்',
};

export const TN_BROILER_SOURCE: ExternalLivestockSource = {
  id: 'tn_broiler',
  url: 'https://marketrates.in/chicken-rate-today-tamil-nadu',
  sourceNameEn: 'MarketRates Tamil Nadu',
  sourceNameTa: 'மார்க்கெட்ரேட்ஸ் தமிழ்நாடு',
  sourceTypeEn: 'Third-party regional market source',
  sourceTypeTa: 'மூன்றாம் தரப்பு பிராந்திய சந்தை ஆதாரம்',
  coverageEn: 'Tamil Nadu',
  coverageTa: 'தமிழ்நாடு',
};

/**
 * Configurable Aavin milk procurement rate record.
 * Previously reported reference rates (₹44/L Cow, ₹53/L Buffalo, 1 Sep 2026)
 * remain unpublished until verified against an official Tamil Nadu / Aavin
 * government order.
 */
export const AAVIN_PROCUREMENT_CONFIG: AavinProcurementRateRecord = {
  cowMilkRate: 44,
  buffaloMilkRate: 53,
  currency: 'INR',
  unit: 'L',
  effectiveDate: '1 Sep 2026',
  sourceUrl: 'https://aavin.tn.gov.in/',
  verificationStatus: 'verification_pending',
  qualityConditionsEn:
    'Actual farmer payments depend on milk quality, fat %, SNF %, incentives, and society deductions.',
  qualityConditionsTa:
    'விவசாயிகளுக்கான உண்மையான தொகை பாலின் தரம், கொழுப்பு (Fat), SNF, ஊக்கத்தொகை மற்றும் கழிவுகளைப் பொறுத்தது.',
  lastVerifiedDate: null,
};
