import type { SoilAdvisoryItem, SoilParameterKey, SoilSourceCitation } from '../types/soilHealth';

export interface SoilParameterMeta {
  key: SoilParameterKey;
  group: 'physicochemical' | 'macronutrient' | 'secondary' | 'micronutrient';
  nameEn: string;
  nameTa: string;
  canonicalUnit: string;
  acceptedUnits: string[];
  minValid: number;
  maxValid: number;
  plausibleMin: number;
  plausibleMax: number;
}

export interface SoilRuleBand {
  minInclusive?: number;
  minExclusive?: number;
  maxInclusive?: number;
  maxExclusive?: number;
  rating: string;
  labelEn: string;
  labelTa: string;
}

export interface SoilRatingRule {
  ruleId: string;
  parameter: SoilParameterKey;
  unit: string;
  reviewStatus: 'approved' | 'pending_review';
  enabled: boolean;
  sourceId: string;
  bands: SoilRuleBand[];
  ambiguityReasonEn?: string;
  ambiguityReasonTa?: string;
}

export const SOIL_RULE_BUNDLE_VERSION = '1.0.0';

export const SOIL_SOURCES: SoilSourceCitation[] = [
  {
    id: 'shc_da_fw_india',
    nameEn: 'Soil Health Card Scheme — Dept. of Agriculture & Farmers Welfare, Govt. of India',
    nameTa: 'மண் வள அட்டைத் திட்டம் — வேளாண்மை மற்றும் விவசாயிகள் நலத்துறை, இந்திய அரசு',
    shortName: 'Govt. of India SHC',
    url: 'https://soilhealth.dac.gov.in/',
    scope: '12-parameter standard soil testing, sampling protocol, EC/NPK/micronutrient critical limits',
    verified: true,
  },
  {
    id: 'tnau_agritech_soil',
    nameEn: 'TNAU Agritech Portal — Soil Health & Nutrient Management',
    nameTa: 'தமிழ்நாடு வேளாண்மைப் பல்கலைக்கழகம் (TNAU) — மண் வளம் மற்றும் ஊட்டச்சத்து மேலாண்மை',
    shortName: 'TNAU Agritech',
    url: 'https://agritech.tnau.ac.in/agriculture/agri_soil_index.html',
    scope: 'Tamil Nadu soil classification, reclamation principles, organic/biofertilizer & split nutrient guidance',
    verified: true,
  },
  {
    id: 'tn_mannvalam',
    nameEn: 'Tamil Mannvalam — Dept. of Agriculture, Govt. of Tamil Nadu',
    nameTa: 'தமிழ் மண்வளம் — வேளாண்மைத் துறை, தமிழ்நாடு அரசு',
    shortName: 'Tamil Mannvalam',
    url: 'https://tnagriculture.in/',
    scope: 'Tamil Nadu village-level soil fertility reference and soil testing lab network',
    verified: true,
  },
  {
    id: 'icar_iiss_stcr',
    nameEn: 'ICAR-IISS AICRP on Soil Test Crop Response (STCR-IPNS)',
    nameTa: 'ICAR-IISS மண் பரிசோதனை பயிர் விளைச்சல் (STCR-IPNS)',
    shortName: 'ICAR-IISS STCR',
    url: 'https://iiss.icar.gov.in/',
    scope: 'Future STCR-IPNS equation interface (automatic dosage calculation currently disabled)',
    verified: true,
  },
];

export const SOIL_PARAMETERS: SoilParameterMeta[] = [
  { key: 'ph', group: 'physicochemical', nameEn: 'Soil pH', nameTa: 'மண் pH (அமில காரத் தன்மை)', canonicalUnit: 'pH', acceptedUnits: ['pH'], minValid: 0, maxValid: 14, plausibleMin: 3.5, plausibleMax: 10.5 },
  { key: 'ec', group: 'physicochemical', nameEn: 'Electrical Conductivity (EC)', nameTa: 'மின்கடத்துத் திறன் (EC)', canonicalUnit: 'dS/m', acceptedUnits: ['dS/m', 'mS/cm'], minValid: 0, maxValid: 50, plausibleMin: 0, plausibleMax: 16 },
  { key: 'oc', group: 'physicochemical', nameEn: 'Organic Carbon (OC)', nameTa: 'அங்கக கரிமம் (OC)', canonicalUnit: '%', acceptedUnits: ['%'], minValid: 0, maxValid: 100, plausibleMin: 0.05, plausibleMax: 5.0 },
  { key: 'n', group: 'macronutrient', nameEn: 'Available Nitrogen (N)', nameTa: 'கிடைக்கும் தழைச்சத்து (N)', canonicalUnit: 'kg/ha', acceptedUnits: ['kg/ha', 'ppm', 'mg/kg'], minValid: 0, maxValid: 5000, plausibleMin: 20, plausibleMax: 1500 },
  { key: 'p', group: 'macronutrient', nameEn: 'Available Phosphorus (P)', nameTa: 'கிடைக்கும் மணிச்சத்து (P)', canonicalUnit: 'kg/ha', acceptedUnits: ['kg/ha', 'ppm', 'mg/kg'], minValid: 0, maxValid: 1000, plausibleMin: 1, plausibleMax: 300 },
  { key: 'k', group: 'macronutrient', nameEn: 'Available Potassium (K)', nameTa: 'கிடைக்கும் சாம்பல் சத்து (K)', canonicalUnit: 'kg/ha', acceptedUnits: ['kg/ha', 'ppm', 'mg/kg'], minValid: 0, maxValid: 5000, plausibleMin: 10, plausibleMax: 1500 },
  { key: 's', group: 'secondary', nameEn: 'Available Sulphur (S)', nameTa: 'கிடைக்கும் கந்தகம் (S)', canonicalUnit: 'ppm', acceptedUnits: ['ppm', 'mg/kg'], minValid: 0, maxValid: 2000, plausibleMin: 0.5, plausibleMax: 500 },
  { key: 'zn', group: 'micronutrient', nameEn: 'Available Zinc (Zn)', nameTa: 'கிடைக்கும் துத்தநாகம் (Zn)', canonicalUnit: 'ppm', acceptedUnits: ['ppm', 'mg/kg'], minValid: 0, maxValid: 500, plausibleMin: 0.05, plausibleMax: 50 },
  { key: 'b', group: 'micronutrient', nameEn: 'Available Boron (B)', nameTa: 'கிடைக்கும் போரான் (B)', canonicalUnit: 'ppm', acceptedUnits: ['ppm', 'mg/kg'], minValid: 0, maxValid: 100, plausibleMin: 0.02, plausibleMax: 20 },
  { key: 'fe', group: 'micronutrient', nameEn: 'Available Iron (Fe)', nameTa: 'கிடைக்கும் இரும்புச்சத்து (Fe)', canonicalUnit: 'ppm', acceptedUnits: ['ppm', 'mg/kg'], minValid: 0, maxValid: 1000, plausibleMin: 0.1, plausibleMax: 200 },
  { key: 'mn', group: 'micronutrient', nameEn: 'Available Manganese (Mn)', nameTa: 'கிடைக்கும் மாங்கனீசு (Mn)', canonicalUnit: 'ppm', acceptedUnits: ['ppm', 'mg/kg'], minValid: 0, maxValid: 1000, plausibleMin: 0.1, plausibleMax: 200 },
  { key: 'cu', group: 'micronutrient', nameEn: 'Available Copper (Cu)', nameTa: 'கிடைக்கும் தாமிரம் (Cu)', canonicalUnit: 'ppm', acceptedUnits: ['ppm', 'mg/kg'], minValid: 0, maxValid: 500, plausibleMin: 0.05, plausibleMax: 100 },
];

export const SOIL_RATING_RULES: SoilRatingRule[] = [
  {
    ruleId: 'n_alkaline_permanganate_kg_ha',
    parameter: 'n',
    unit: 'kg/ha',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'tnau_agritech_soil',
    bands: [
      { maxExclusive: 280, rating: 'low', labelEn: 'Low', labelTa: 'குறைவு' },
      { minInclusive: 280, maxInclusive: 450, rating: 'medium', labelEn: 'Medium', labelTa: 'நடுத்தரம்' },
      { minExclusive: 450, rating: 'high', labelEn: 'High', labelTa: 'அதிகம்' },
    ],
  },
  {
    ruleId: 'p_olsen_bray_kg_ha',
    parameter: 'p',
    unit: 'kg/ha',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'tnau_agritech_soil',
    bands: [
      { maxExclusive: 11, rating: 'low', labelEn: 'Low', labelTa: 'குறைவு' },
      { minInclusive: 11, maxInclusive: 22, rating: 'medium', labelEn: 'Medium', labelTa: 'நடுத்தரம்' },
      { minExclusive: 22, rating: 'high', labelEn: 'High', labelTa: 'அதிகம்' },
    ],
  },
  {
    ruleId: 'k_neutral_nh4oac_kg_ha',
    parameter: 'k',
    unit: 'kg/ha',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'tnau_agritech_soil',
    bands: [
      { maxExclusive: 118, rating: 'low', labelEn: 'Low', labelTa: 'குறைவு' },
      { minInclusive: 118, maxInclusive: 280, rating: 'medium', labelEn: 'Medium', labelTa: 'நடுத்தரம்' },
      { minExclusive: 280, rating: 'high', labelEn: 'High', labelTa: 'அதிகம்' },
    ],
  },
  {
    ruleId: 'ec_salinity_ds_m',
    parameter: 'ec',
    unit: 'dS/m',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'shc_da_fw_india',
    bands: [
      { maxExclusive: 1.0, rating: 'normal', labelEn: 'Normal (Non-Saline)', labelTa: 'சாதாரணம் (உப்பு இல்லை)' },
      { minInclusive: 1.0, maxInclusive: 2.0, rating: 'critical', labelEn: 'Slightly Saline (Critical)', labelTa: 'மிதமான உப்புத் தன்மை' },
      { minExclusive: 2.0, rating: 'high_saline', labelEn: 'Saline (Action Needed)', labelTa: 'அதிக உப்புத் தன்மை' },
    ],
  },
  {
    ruleId: 's_available_ppm',
    parameter: 's',
    unit: 'ppm',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'shc_da_fw_india',
    bands: [
      { maxExclusive: 10, rating: 'deficient', labelEn: 'Deficient', labelTa: 'குறைபாடு' },
      { minInclusive: 10, rating: 'sufficient', labelEn: 'Sufficient', labelTa: 'போதுமானது' },
    ],
  },
  {
    ruleId: 'zn_dtpa_ppm',
    parameter: 'zn',
    unit: 'ppm',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'tnau_agritech_soil',
    bands: [
      { maxExclusive: 1.2, rating: 'deficient', labelEn: 'Deficient', labelTa: 'குறைபாடு' },
      { minInclusive: 1.2, rating: 'sufficient', labelEn: 'Sufficient', labelTa: 'போதுமானது' },
    ],
  },
  {
    ruleId: 'b_hot_water_ppm',
    parameter: 'b',
    unit: 'ppm',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'shc_da_fw_india',
    bands: [
      { maxExclusive: 0.5, rating: 'deficient', labelEn: 'Deficient', labelTa: 'குறைபாடு' },
      { minInclusive: 0.5, rating: 'sufficient', labelEn: 'Sufficient', labelTa: 'போதுமானது' },
    ],
  },
  {
    ruleId: 'fe_dtpa_ppm',
    parameter: 'fe',
    unit: 'ppm',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'tnau_agritech_soil',
    bands: [
      { maxExclusive: 3.7, rating: 'deficient', labelEn: 'Deficient (Non-Calcareous Limit)', labelTa: 'குறைபாடு (சாதாரண மண் எல்லை)' },
      { minInclusive: 3.7, rating: 'sufficient', labelEn: 'Sufficient (General DTPA)', labelTa: 'போதுமானது (பொது DTPA)' },
    ],
  },
  {
    ruleId: 'mn_dtpa_ppm',
    parameter: 'mn',
    unit: 'ppm',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'shc_da_fw_india',
    bands: [
      { maxExclusive: 2.0, rating: 'deficient', labelEn: 'Deficient', labelTa: 'குறைபாடு' },
      { minInclusive: 2.0, rating: 'sufficient', labelEn: 'Sufficient', labelTa: 'போதுமானது' },
    ],
  },
  {
    ruleId: 'cu_dtpa_ppm',
    parameter: 'cu',
    unit: 'ppm',
    reviewStatus: 'approved',
    enabled: true,
    sourceId: 'tnau_agritech_soil',
    bands: [
      { maxExclusive: 1.2, rating: 'deficient', labelEn: 'Deficient', labelTa: 'குறைபாடு' },
      { minInclusive: 1.2, rating: 'sufficient', labelEn: 'Sufficient', labelTa: 'போதுமானது' },
    ],
  },
  {
    ruleId: 'oc_tnau_ambiguous',
    parameter: 'oc',
    unit: '%',
    reviewStatus: 'pending_review',
    enabled: false,
    sourceId: 'tnau_agritech_soil',
    bands: [],
    ambiguityReasonEn: 'Source table discrepancy: medium upper bound is printed as 7.5% while high starts above 0.75%. Automated rating is disabled pending agronomist confirmation.',
    ambiguityReasonTa: 'மூல அட்டவணை முரண்பாடு: நடுத்தர மேல் எல்லை 7.5% எனவும் அதிக எல்லை 0.75% எனவும் உள்ளது. வேளாண் வல்லுநர் உறுதிப்படுத்தும் வரை தானியங்கி மதிப்பீடு நிறுத்தப்பட்டுள்ளது.',
  },
  {
    ruleId: 'ph_tnau_ambiguous',
    parameter: 'ph',
    unit: 'pH',
    reviewStatus: 'pending_review',
    enabled: false,
    sourceId: 'tnau_agritech_soil',
    bands: [],
    ambiguityReasonEn: 'Source table gap: pH values between 8.5 and 8.9 are unmapped in the reference table. Automated pH band classification is disabled pending agronomist confirmation.',
    ambiguityReasonTa: 'மூல அட்டவணை இடைவெளி: pH 8.5 முதல் 8.9 வரை உள்ள மதிப்புகள் தெளிவாக வரையறுக்கப்படவில்லை. வேளாண் வல்லுநர் உறுதிப்படுத்தும் வரை தானியங்கி pH பிரிவு நிறுத்தப்பட்டுள்ளது.',
  },
];

export const SOIL_ADVISORIES: SoilAdvisoryItem[] = [
  {
    id: 'adv_low_nitrogen',
    triggerCondition: 'n:low',
    category: 'nutrient_management',
    priority: 'high',
    titleEn: 'Low Available Nitrogen — Split & Organic Support',
    titleTa: 'தழைச்சத்து (N) குறைவு — பிரித்து இடுதல் & அங்கக உர ஆதரவு',
    summaryEn: 'Available nitrogen is below the standard 280 kg/ha threshold. Apply nitrogen in split doses synchronized with crop growth stages and pair with organic matter.',
    summaryTa: 'கிடைக்கும் தழைச்சத்து 280 kg/ha-க்குக் கீழே உள்ளது. பயிர் வளர்ச்சி நிலைகளுக்கு ஏற்ப பிரித்து இடவும் மற்றும் அங்கக உரங்களுடன் இணைத்துப் பயன்படுத்தவும்.',
    actionStepsEn: [
      'Incorporate well-decomposed Farmyard Manure (FYM) or vermicompost before planting.',
      'Apply nitrogenous fertilizer in 2–3 split doses rather than a single heavy basal dose.',
      'Use neem-coated urea or biofertilizers (Azospirillum / Rhizobium as crop-appropriate).',
    ],
    actionStepsTa: [
      'நன்கு மக்கிய தொழுஉரம் அல்லது மண்புழு உரத்தை அடியுரமாக இடவும்.',
      'தழைச்சத்து உரத்தை ஒரே நேரத்தில் இடாமல் 2–3 முறை பிரித்து இடவும்.',
      'வேப்பம் புண்ணாக்கு பூசப்பட்ட யூரியா அல்லது உயிர் உரங்களைப் பயன்படுத்தவும்.',
    ],
    precautionsEn: 'Do not broadcast urea on dry soil or standing floodwater during peak heat.',
    precautionsTa: 'வறண்ட மண்ணில் அல்லது அதிக வெயிலில் தேங்கிய நீரில் யூரியாவைத் தூவ வேண்டாம்.',
    sourceId: 'tnau_agritech_soil',
  },
  {
    id: 'adv_low_phosphorus',
    triggerCondition: 'p:low',
    category: 'nutrient_management',
    priority: 'high',
    titleEn: 'Low Available Phosphorus — Root-Zone Basal Placement',
    titleTa: 'மணிச்சத்து (P) குறைவு — வேர்ப்பகுதியில் அடியுரமாக இடுதல்',
    summaryEn: 'Available phosphorus is below 11 kg/ha. Place phosphatic fertilizer near the root zone at planting along with organic matter or phosphobacteria.',
    summaryTa: 'கிடைக்கும் மணிச்சத்து 11 kg/ha-க்குக் கீழே உள்ளது. விதைப்பு/நடவு நேரத்தில் வேர்ப்பகுதி அருகே பாஸ்போபாக்டீரியாவுடன் இட வேண்டும்.',
    actionStepsEn: [
      'Place basal phosphatic fertilizer (SSP or DAP) in bands near the root zone.',
      'Apply Phosphobacteria / PSB biofertilizer mixed with compost.',
      'Check soil pH on your lab card; extreme acidity or alkalinity reduces P availability.',
    ],
    actionStepsTa: [
      'மணிச்சத்து உரத்தை (SSP அல்லது DAP) வேர்ப்பகுதி அருகே வரிசையில் இடவும்.',
      'பாஸ்போபாக்டீரியா உயிர் உரத்தை மக்கிய உரத்துடன் கலந்து இடவும்.',
      'ஆய்வக அறிக்கையில் pH மதிப்பை சரிபார்க்கவும்.',
    ],
    precautionsEn: 'Avoid mixing phosphatic fertilizers directly with lime or wood ash.',
    precautionsTa: 'மணிச்சத்து உரங்களை சுண்ணாம்பு அல்லது சாம்பலுடன் நேரடியாகக் கலக்க வேண்டாம்.',
    sourceId: 'tnau_agritech_soil',
  },
  {
    id: 'adv_low_potassium',
    triggerCondition: 'k:low',
    category: 'nutrient_management',
    priority: 'medium',
    titleEn: 'Low Available Potassium — Improve Stress & Quality Support',
    titleTa: 'சாம்பல் சத்து (K) குறைவு — வறட்சி மற்றும் தர மேம்பாடு',
    summaryEn: 'Available potassium is below 118 kg/ha. Adequate potassium strengthens stems and improves tolerance to drought and disease.',
    summaryTa: 'கிடைக்கும் சாம்பல் சத்து 118 kg/ha-க்குக் கீழே உள்ளது. இது தண்டு வலிமை மற்றும் நோய் எதிர்ப்புத் திறனை மேம்படுத்தும்.',
    actionStepsEn: [
      'Include basal or split potassic fertilizer (MOP) as advised by your local agriculture officer.',
      'Recycle crop residues and apply enriched FYM.',
    ],
    actionStepsTa: [
      'வேளாண் அலுவலர் ஆலோசனைப்படி பொட்டாஷ் (MOP) உரத்தை இடவும்.',
      'பயிர் கழிவுகள் மற்றும் செறிவூட்டப்பட்ட தொழுஉரத்தை மண்ணில் சேர்க்கவும்.',
    ],
    precautionsEn: 'If soil EC is high (>2.0 dS/m), prefer Sulphate of Potash (SOP) under officer guidance.',
    precautionsTa: 'மண் உப்புத்தன்மை (EC > 2.0 dS/m) அதிகமாக இருந்தால் SOP பயன்படுத்துவது குறித்து ஆலோசிக்கவும்.',
    sourceId: 'tnau_agritech_soil',
  },
  {
    id: 'adv_saline_ec',
    triggerCondition: 'ec:high_saline',
    category: 'salinity_management',
    priority: 'high',
    titleEn: 'Elevated Soil Salinity (EC > 2.0 dS/m) — Leaching & Drainage',
    titleTa: 'அதிக மண் உப்புத் தன்மை (EC > 2.0 dS/m) — வடிகால் & உப்பு வெளியேற்றம்',
    summaryEn: 'Electrical conductivity exceeds 2.0 dS/m, indicating soluble salt buildup that can stress germinating seeds and roots.',
    summaryTa: 'மின்கடத்துத் திறன் 2.0 dS/m-க்கு மேல் உள்ளதால் வேர்ப்பகுதியில் உப்பு அழுத்தம் ஏற்பட வாய்ப்புள்ளது.',
    actionStepsEn: [
      'Ensure good field drainage channels before leaching salts with good-quality irrigation water.',
      'Incorporate bulky organic matter (FYM, green leaf manure, composted coir pith).',
      'Avoid heavy single doses of high-salt-index chemical fertilizers near young seedlings.',
    ],
    actionStepsTa: [
      'நல்ல நீரால் உப்பைக் கழுவி வெளியேற்ற வயலில் முறையான வடிகால் வசதியை ஏற்படுத்தவும்.',
      'தொழுஉரம், பசுந்தாள் உரம் அல்லது மக்கிய தென்னை நார் கழிவு இடவும்.',
      'இளம் நாற்றுகள் அருகே அதிக உப்புத் திறன் கொண்ட ரசாயன உரங்களை ஒரே நேரத்தில் இட வேண்டாம்.',
    ],
    precautionsEn: 'Do not apply gypsum blindly without checking soil pH and sodium/ESP status on a verified lab report.',
    precautionsTa: 'ஆய்வக அறிக்கையில் pH மற்றும் சோடியம் நிலை சரிபார்க்காமல் ஜிப்சத்தை தன்னிச்சையாக இட வேண்டாம்.',
    sourceId: 'shc_da_fw_india',
  },
  {
    id: 'adv_ec_critical',
    triggerCondition: 'ec:critical',
    category: 'salinity_management',
    priority: 'medium',
    titleEn: 'Slightly Elevated EC (1.0–2.0 dS/m) — Monitor Irrigation Water',
    titleTa: 'மிதமான உப்புத் தன்மை (EC 1.0–2.0 dS/m) — பாசன நீர் கண்காணிப்பு',
    summaryEn: 'EC is in the critical range (1.0–2.0 dS/m). Sensitive crops may experience mild salt stress if irrigation water is also saline.',
    summaryTa: 'EC அளவு 1.0–2.0 dS/m இடையே உள்ளது. பாசன நீரிலும் உப்பு இருந்தால் மென்மையான பயிர்கள் பாதிக்கப்படலாம்.',
    actionStepsEn: [
      'Test irrigation borewell/open-well water EC before planting salt-sensitive crops.',
      'Maintain uniform soil moisture with organic mulching.',
    ],
    actionStepsTa: [
      'கிணறு/ஆழ்துளைக் கிணற்றுப் பாசன நீரின் EC அளவையும் பரிசோதிக்கவும்.',
      'அங்கக மூடாக்கு (Mulching) அமைத்து ஈரப்பதத்தைத் தக்கவைக்கவும்.',
    ],
    precautionsEn: 'Avoid letting the root zone dry out completely between irrigations.',
    precautionsTa: 'பாசனங்களுக்கு இடையே வேர்ப்பகுதி முற்றிலும் காயாமல் பார்த்துக்கொள்ளவும்.',
    sourceId: 'shc_da_fw_india',
  },
  {
    id: 'adv_low_zinc',
    triggerCondition: 'zn:deficient',
    category: 'micronutrient_management',
    priority: 'medium',
    titleEn: 'Zinc Deficiency (< 1.2 ppm) — Basal or Foliar Correction',
    titleTa: 'துத்தநாகக் குறைபாடு (< 1.2 ppm) — அடியுரம் அல்லது இலைவழித் தெளிப்பு',
    summaryEn: 'DTPA Zinc is below the 1.2 ppm TNAU critical limit.',
    summaryTa: 'DTPA துத்தநாகம் 1.2 ppm-க்குக் கீழே உள்ளது.',
    actionStepsEn: [
      'Apply Zinc Sulphate mixed with well-decomposed FYM or use foliar spray as recommended.',
      'Avoid mixing zinc sulphate directly with DAP in the same tank.',
    ],
    actionStepsTa: [
      'துத்தநாக சல்பேட்டை மக்கிய தொழுஉரத்துடன் செறிவூட்டி இடவும் அல்லது இலைவழித் தெளிப்பு செய்யவும்.',
      'துத்தநாக சல்பேட்டை DAP உடன் நேரடியாகக் கலக்க வேண்டாம்.',
    ],
    precautionsEn: 'Follow exact officer/label dilution for foliar sprays.',
    precautionsTa: 'பரிந்துரைக்கப்பட்ட அளவில் மட்டுமே இலைவழித் தெளிப்பு செய்யவும்.',
    sourceId: 'tnau_agritech_soil',
  },
  {
    id: 'adv_low_boron',
    triggerCondition: 'b:deficient',
    category: 'micronutrient_management',
    priority: 'medium',
    titleEn: 'Boron Deficiency (< 0.5 ppm) — Careful Micro-Dose Correction',
    titleTa: 'போரான் குறைபாடு (< 0.5 ppm) — கவனமான நுண்ணூட்ட மேலாண்மை',
    summaryEn: 'Hot-water soluble Boron is below 0.5 ppm.',
    summaryTa: 'போரான் அளவு 0.5 ppm-க்குக் கீழே உள்ளது.',
    actionStepsEn: ['Use Borax or Solubor strictly within soil-test-recommended limits under officer guidance.'],
    actionStepsTa: ['வேளாண் அலுவலர் வழிகாட்டுதலின்படி போராக்ஸ் உரத்தைத் துல்லிய அளவில் மட்டும் இடவும்.'],
    precautionsEn: 'Boron has a narrow safety margin — never over-apply.',
    precautionsTa: 'போரான் அதிகமானால் பயிருக்கு நச்சாக மாறும்; அளவை மீற வேண்டாம்.',
    sourceId: 'shc_da_fw_india',
  },
  {
    id: 'adv_low_sulphur',
    triggerCondition: 's:deficient',
    category: 'secondary_nutrient',
    priority: 'medium',
    titleEn: 'Sulphur Deficiency (< 10 ppm)',
    titleTa: 'கந்தகக் குறைபாடு (< 10 ppm)',
    summaryEn: 'Available Sulphur is below 10 ppm.',
    summaryTa: 'கிடைக்கும் கந்தகம் 10 ppm-க்குக் கீழே உள்ளது.',
    actionStepsEn: ['Prefer Single Super Phosphate (SSP, ~11% S) when phosphorus is also needed.'],
    actionStepsTa: ['மணிச்சத்தும் தேவைப்படும்போது SSP (11% கந்தகம்) பயன்படுத்துவதைப் பரிசீலிக்கவும்.'],
    precautionsEn: 'Check soil pH before selecting acidifying sulphur sources.',
    precautionsTa: 'அமிலத் தன்மையை அதிகரிக்கும் உரங்களைத் தேர்ந்தெடுக்கும் முன் மண் pH-ஐ சரிபார்க்கவும்.',
    sourceId: 'shc_da_fw_india',
  },
  {
    id: 'adv_low_iron',
    triggerCondition: 'fe:deficient',
    category: 'micronutrient_management',
    priority: 'medium',
    titleEn: 'Iron Deficiency (< 3.7 ppm)',
    titleTa: 'இரும்புச்சத்து குறைபாடு (< 3.7 ppm)',
    summaryEn: 'Available Iron is below 3.7 ppm.',
    summaryTa: 'இரும்புச்சத்து 3.7 ppm-க்குக் கீழே உள்ளது.',
    actionStepsEn: ['Apply Ferrous Sulphate foliar spray or Fe-chelate as advised by your local extension office.'],
    actionStepsTa: ['வேளாண் அலுவலர் ஆலோசனைப்படி பெரஸ் சல்பேட் இலைவழித் தெளிப்பு பயன்படுத்தவும்.'],
    precautionsEn: 'Avoid spraying under harsh midday sun.',
    precautionsTa: 'மதிய வெயிலில் தெளிப்பதைத் தவிர்க்கவும்.',
    sourceId: 'tnau_agritech_soil',
  },
  {
    id: 'adv_no_soil_test_guide',
    triggerCondition: 'mode:no_soil_test',
    category: 'soil_sampling_guidance',
    priority: 'high',
    titleEn: 'How to Collect a Soil Sample & Get Your Soil Health Card',
    titleTa: 'மண் மாதிரி சேகரிக்கும் முறை & மண் வள அட்டை பெறுவது எப்படி',
    summaryEn: 'Accurate nutrient planning requires a laboratory soil test. Collect a representative composite sample and submit it to your nearest Tamil Nadu Soil Testing Laboratory.',
    summaryTa: 'சரியான உரப் பரிந்துரைக்கு ஆய்வக மண் பரிசோதனை அவசியம். உங்கள் வயலில் சரியான முறையில் மண் மாதிரி எடுத்து அருகிலுள்ள மண் பரிசோதனை நிலையத்தில் கொடுங்கள்.',
    actionStepsEn: [
      'Divide your field into uniform plots based on soil colour, slope, and previous crop.',
      'Dig a V-shaped cut to 15 cm depth at 8–10 zig-zag spots per plot.',
      'Mix all sub-samples cleanly, quarter it, and retain ~500 g in a clean bag.',
      'Submit at your nearest KVK or State Soil Testing Lab (Tamil Mannvalam / SHC).',
    ],
    actionStepsTa: [
      'மண் நிறம், சரிவு மற்றும் முந்தைய பயிர் அடிப்படையில் வயலைப் பிரிக்கவும்.',
      'ஒரு பகுதிக்கு 8–10 இடங்களில் V வடிவக் குழி தோண்டி 15 செ.மீ ஆழத்தில் மண் எடுக்கவும்.',
      'மண் மாதிரிகளைக் கலந்து சுமார் 500 கிராம் மண்ணை சுத்தமான பையில் சேகரிக்கவும்.',
      'அருகிலுள்ள KVK அல்லது அரசு மண் பரிசோதனை நிலையத்தில் சமர்ப்பிக்கவும்.',
    ],
    precautionsEn: 'Do not sample near bunds, manure heaps, or within 3 months of heavy fertilizer application.',
    precautionsTa: 'வரப்பு ஓரம், எருக்குழி அல்லது உரம் இட்ட 3 மாதங்களுக்குள் மண் மாதிரி எடுக்க வேண்டாம்.',
    sourceId: 'shc_da_fw_india',
  },
];

export const FERTILIZER_GUIDANCE_MAPPINGS = [
  { condition: 'n:low', organicCandidateIds: ['fym', 'vermicompost', 'green-manure', 'azospirillum', 'rhizobium'], chemicalCandidateIds: ['urea', 'ammonium-sulphate', 'can'], guidanceEn: 'Combine basal organic manure/biofertilizers with split nitrogen applications.', guidanceTa: 'அடியுரமாக அங்கக/உயிர் உரங்களுடன் தழைச்சத்தை பிரித்து இடவும்.', excludeWhen: [] as string[] },
  { condition: 'p:low', organicCandidateIds: ['phosphobacteria', 'fym', 'vermicompost'], chemicalCandidateIds: ['ssp', 'dap'], guidanceEn: 'Prefer root-zone basal placement with Phosphobacteria; choose SSP if sulphur is also low.', guidanceTa: 'வேர்ப்பகுதியில் பாஸ்போபாக்டீரியாவுடன் அடியுரமாக இடவும்; கந்தகம் குறைவாக இருந்தால் SSP சிறந்தது.', excludeWhen: [] as string[] },
  { condition: 'k:low', organicCandidateIds: ['fym', 'vermicompost'], chemicalCandidateIds: ['mop'], guidanceEn: 'Apply potassic fertilizer as basal or split dose; avoid chloride-based MOP on high-EC saline soils.', guidanceTa: 'பொட்டாஷ் உரத்தை அடியுரமாகவோ பிரித்தோ இடவும்; உப்பு மண்ணில் எச்சரிக்கை தேவை.', excludeWhen: ['ec:high_saline'] },
  { condition: 's:deficient', organicCandidateIds: ['fym', 'vermicompost'], chemicalCandidateIds: ['ssp', 'ammonium-sulphate'], guidanceEn: 'Sulphur-bearing fertilizers such as SSP or Ammonium Sulphate help correct S deficiency.', guidanceTa: 'கந்தகச் சத்துள்ள SSP அல்லது அம்மோனியம் சல்பேட் கந்தகக் குறைபாட்டைச் சரிசெய்ய உதவும்.', excludeWhen: [] as string[] },
  { condition: 'zn:deficient', organicCandidateIds: ['fym', 'vermicompost'], chemicalCandidateIds: ['zinc-sulphate'], guidanceEn: 'Use Zinc Sulphate enriched with FYM or foliar spray as advised by TNAU/SHC.', guidanceTa: 'தொழுஉரத்துடன் செறிவூட்டப்பட்ட துத்தநாக சல்பேட் அல்லது இலைவழித் தெளிப்பு பயன்படுத்தவும்.', excludeWhen: [] as string[] },
  { condition: 'b:deficient', organicCandidateIds: ['vermicompost'], chemicalCandidateIds: ['borax'], guidanceEn: 'Apply Borax strictly at soil-test-verified micro-rates under officer guidance.', guidanceTa: 'வேளாண் அலுவலர் வழிகாட்டுதலின்படி போராக்ஸ் உரத்தைத் துல்லிய அளவில் மட்டும் இடவும்.', excludeWhen: [] as string[] },
];

export const STCR_STATUS_DEFAULT = {
  automaticDosageGenerationEnabled: false,
  status: 'DISABLED_REQUIRES_VALIDATED_COEFFICIENTS',
  descriptionEn: 'STCR-IPNS quantitative target-yield equations are disabled until verified ICAR/TNAU coefficients are approved. Any lab Soil Health Card prescription you enter is preserved verbatim.',
  descriptionTa: 'சரிபார்க்கப்பட்ட ICAR/TNAU குணகங்கள் அங்கீகரிக்கப்படும் வரை தானியங்கி உர அளவு கணக்கீடு நிறுத்தி வைக்கப்பட்டுள்ளது. உங்கள் ஆய்வக அட்டையில் உள்ள பரிந்துரை அப்படியே பாதுகாக்கப்படும்.',
};

