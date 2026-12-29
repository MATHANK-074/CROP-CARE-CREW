const pestKnowledgeV2 = require('../data/pests/krishiguard_pest_knowledge_v2.json');
const { recommendFertilizer } = require('./tnFertilizerEngine');
const { getCropByAlias } = require('./cropKnowledgeService');

const KNOWLEDGE_VERSION = 'tr_unified_v1.0.0';

const DISEASE_RECOVERY_RECORDS = [
  {
    id: 'early-blight',
    cropId: 'tomato',
    nameEn: 'Early Blight',
    nameTa: 'முன்கால இலைக்கருகல்',
    symptomsEn: ['Dark brown concentric rings on older lower leaves', 'Yellow halo around lesions'],
    symptomsTa: ['பழைய கீழ் இலைகளில் அடர் பழுப்பு வட்டப் புள்ளிகள்', 'புள்ளிகளைச் சுற்றி மஞ்சள் வளையம்'],
    culturalEn: ['Remove and destroy severely infected lower leaves', 'Avoid overhead irrigation late in the day', 'Maintain spacing for air circulation'],
    biologicalEn: ['Trichoderma viride seed/soil preventive support per TNAU guidance'],
    preventionEn: ['Use disease-free seed and 2–3 year non-solanaceous crop rotation'],
    monitoringEn: ['Inspect lower leaves every 3 days for new concentric spots'],
    source: 'TNAU Agritech — Tomato Crop Protection',
  },
  {
    id: 'late-blight',
    cropId: 'potato',
    nameEn: 'Late Blight',
    nameTa: 'பின்கால இலைக்கருகல்',
    symptomsEn: ['Water-soaked dark green to brown lesions on leaves', 'White cottony growth on leaf underside in humid weather'],
    symptomsTa: ['இலைகளில் நீர் கோர்த்த அடர் பழுப்பு புள்ளிகள்', 'ஈரப்பதத்தில் இலை அடிப்பகுதியில் வெள்ளை பூஞ்சை'],
    culturalEn: ['Rogue and bury severely infected plants away from field', 'Ensure ridge drainage and avoid waterlogging'],
    biologicalEn: ['Trichoderma-based preventive soil enrichment where advised'],
    preventionEn: ['Plant certified disease-free seed tubers and monitor cool-humid weather'],
    monitoringEn: ['Check foliage daily during cloudy/rainy periods'],
    source: 'ICAR-CPRI / TNAU Potato Protection Guide',
  },
  {
    id: 'purple-blotch',
    cropId: 'onion',
    nameEn: 'Purple Blotch',
    nameTa: 'ஊதா புள்ளி நோய்',
    symptomsEn: ['Small sunken whitish spots turning purplish-brown on leaves', 'Tip dieback on older leaves'],
    symptomsTa: ['இலைகளில் ஊதா-பழுப்பு நிறப் புள்ளிகள்', 'இலை நுனி கருகுதல்'],
    culturalEn: ['Improve field drainage and avoid dense planting', 'Remove crop debris after harvest'],
    biologicalEn: ['Trichoderma viride / Pseudomonas fluorescens soil application as preventive support'],
    preventionEn: ['Rotate onion with non-allium crops'],
    monitoringEn: ['Inspect leaf tips and thrips injury weekly'],
    source: 'TNAU Agritech — Onion Disease Management',
  },
  {
    id: 'rhizome-rot',
    cropId: 'turmeric',
    nameEn: 'Rhizome Rot',
    nameTa: 'கிழங்கு அழுகல்',
    symptomsEn: ['Yellowing of lower leaves progressing upward', 'Soft water-soaked decay at collar and rhizome'],
    symptomsTa: ['கீழ் இலைகள் மஞ்சளாகி மேல் நோக்கி பரவுதல்', 'கிழங்கு மற்றும் தண்டு அடிப்பகுதி அழுகுதல்'],
    culturalEn: ['Provide raised beds and strict drainage channels', 'Remove and destroy affected clumps immediately'],
    biologicalEn: ['Trichoderma viride enriched FYM application around healthy clumps'],
    preventionEn: ['Select healthy seed rhizomes and avoid waterlogged soils'],
    monitoringEn: ['Check collar region after heavy rainfall'],
    source: 'TNAU Agritech / GoI PPQS IPM Package for Turmeric',
  },
  {
    id: 'blast',
    cropId: 'paddy',
    nameEn: 'Rice Blast',
    nameTa: 'நெல் குலை நோய்',
    symptomsEn: ['Spindle-shaped spots with grey center and brown margin on leaves', 'Neck blackening at panicle stage'],
    symptomsTa: ['இலைகளில் சாம்பல் மையம் மற்றும் பழுப்பு ஓரத்துடன் கதிர் வடிவப் புள்ளிகள்'],
    culturalEn: ['Avoid excessive split nitrogen application', 'Maintain proper spacing and clean bunds'],
    biologicalEn: ['Pseudomonas fluorescens seed/foliar preventive support per TNAU'],
    preventionEn: ['Grow tolerant varieties and avoid late planting'],
    monitoringEn: ['Inspect nursery and active tillering leaves twice weekly'],
    source: 'TNAU Agritech — Rice Protection Guide',
  },
  {
    id: 'banana-panama-wilt',
    cropId: 'banana',
    nameEn: 'Fusarium (Panama) Wilt',
    nameTa: 'வாழை பனாமா வாடல்',
    symptomsEn: ['Yellowing of older leaf margins progressing inward', 'Reddish-brown vascular discoloration in pseudostem'],
    symptomsTa: ['பழைய இலை ஓரங்கள் மஞ்சளாதல்', 'தண்டின் உள்ளே செம்பழுப்பு நிறமாற்றம்'],
    culturalEn: ['Uproot and destroy infected mats safely', 'Avoid movement of contaminated soil and suckers'],
    biologicalEn: ['Trichoderma viride / Pseudomonas fluorescens soil drenching around healthy plants'],
    preventionEn: ['Use disease-free tissue culture suckers and maintain field drainage'],
    monitoringEn: ['Inspect neighboring mats weekly for marginal leaf yellowing'],
    source: 'ICAR-NRCB / TNAU Banana Protection Guide',
  },
  {
    id: 'sugarcane-red-rot',
    cropId: 'sugarcane',
    nameEn: 'Red Rot',
    nameTa: 'கரும்பு செவ்வழுகல்',
    symptomsEn: ['Reddening of internal pith with white transverse bands', 'Alcoholic odor from split cane'],
    symptomsTa: ['கரும்பின் உள்பகுதி சிவப்பாகி வெள்ளை பட்டைகள் தோன்றுதல்'],
    culturalEn: ['Rogue affected clumps and avoid ratooning infected fields', 'Drain excess water'],
    biologicalEn: ['Trichoderma harzianum sett/soil preventive support'],
    preventionEn: ['Use disease-free seed setts and rotate with paddy/legumes'],
    monitoringEn: ['Inspect drying crown leaves during grand growth stage'],
    source: 'ICAR-SBI / TNAU Sugarcane Protection Guide',
  },
  {
    id: 'groundnut-tikka',
    cropId: 'groundnut',
    nameEn: 'Tikka Leaf Spot',
    nameTa: 'நிலக்கடலை டிக்கா இலைப்புள்ளி',
    symptomsEn: ['Dark brown to black circular spots on leaves with yellow halo', 'Premature defoliation'],
    symptomsTa: ['இலைகளில் அடர் பழுப்பு/கருப்பு வட்டப் புள்ளிகள்'],
    culturalEn: ['Remove volunteer groundnut plants and crop debris', 'Ensure timely sowing'],
    biologicalEn: ['Neem-based foliar spray / Pseudomonas fluorescens preventive support'],
    preventionEn: ['Intercrop with bajra/sorghum and use tolerant varieties'],
    monitoringEn: ['Check lower canopy from 30 DAS onward'],
    source: 'TNAU Agritech — Groundnut Disease Management',
  },
  {
    id: 'maize-fall-armyworm',
    cropId: 'maize',
    nameEn: 'Maydis Leaf Blight / Whorl Damage Check',
    nameTa: 'மக்காச்சோளம் இலைக்கருகல் / குருத்து சேதம்',
    symptomsEn: ['Elongated tan lesions between leaf veins or whorl feeding damage'],
    symptomsTa: ['இலை நரம்புகளுக்கு இடையே நீள்வட்டப் புள்ளிகள்'],
    culturalEn: ['Deep summer ploughing and timely weed removal', 'Destroy severely damaged residue'],
    biologicalEn: ['Encourage natural parasitoids and Trichoderma preventive support'],
    preventionEn: ['Maintain balanced nutrition and field hygiene'],
    monitoringEn: ['Inspect whorl and mid-canopy leaves twice weekly'],
    source: 'ICAR-IIMR / TNAU Maize Protection Guide',
  },
  {
    id: 'cotton-boll-rot',
    cropId: 'cotton',
    nameEn: 'Bacterial Blight / Boll Rot Check',
    nameTa: 'பருத்தி பாக்டீரியா கருகல் / காய் அழுகல்',
    symptomsEn: ['Angular water-soaked leaf spots and darkened boll lesions'],
    symptomsTa: ['இலைகளில் கோண வடிவ நீர் கோர்த்த புள்ளிகள்'],
    culturalEn: ['Avoid excess nitrogen and improve canopy aeration', 'Remove infected bolls'],
    biologicalEn: ['Pseudomonas fluorescens preventive foliar support'],
    preventionEn: ['Use acid-delinted healthy seed and crop rotation'],
    monitoringEn: ['Inspect squares and lower bolls after rain'],
    source: 'ICAR-CICR / TNAU Cotton Protection Guide',
  },
  {
    id: 'coconut-bud-rot',
    cropId: 'coconut',
    nameEn: 'Bud Rot / Basal Stem Check',
    nameTa: 'தென்னை குருத்து அழுகல்',
    symptomsEn: ['Yellowing and drooping of spindle leaf with foul-smelling soft rot at bud'],
    symptomsTa: ['நடுக்குருத்து மஞ்சளாகி வாடுதல் மற்றும் அழுகல்'],
    culturalEn: ['Clean crown debris before monsoon and ensure basin drainage'],
    biologicalEn: ['Trichoderma enriched neem cake application in palm basin'],
    preventionEn: ['Inspect palms regularly during humid/monsoon periods'],
    monitoringEn: ['Check spindle leaf vigor monthly'],
    source: 'ICAR-CPCRI / TNAU Coconut Protection Guide',
  },
];

const CHEMICAL_FERTILIZER_SUMMARY = [
  { id: 'urea', nameEn: 'Urea', nameTa: 'யூரியா', group: 'nitrogen', grade: '46-0-0 (46% N)' },
  { id: 'dap', nameEn: 'DAP', nameTa: 'டி.ஏ.பி', group: 'phosphorus', grade: '18-46-0 (18% N, 46% P2O5)' },
  { id: 'mop', nameEn: 'MOP (Muriate of Potash)', nameTa: 'பொட்டாஷ் (MOP)', group: 'potassium', grade: '0-0-60 (60% K2O)' },
  { id: 'ssp', nameEn: 'SSP (Single Super Phosphate)', nameTa: 'சூப்பர் பாஸ்பேட்', group: 'phosphorus', grade: '0-16-0 (16% P2O5, 11% S)' },
  { id: 'npk-19-19-19', nameEn: 'NPK 19:19:19', nameTa: 'NPK 19:19:19', group: 'compound_specialty', grade: '19-19-19' },
];

const ORGANIC_FERTILIZER_SUMMARY = [
  { id: 'vermicompost', nameEn: 'Vermicompost', nameTa: 'மண்புழு உரம்', group: 'organic_manure', source: 'TNAU Organic Farming Portal' },
  { id: 'fym', nameEn: 'Farmyard Manure (FYM)', nameTa: 'தொழு உரம்', group: 'organic_manure', source: 'TNAU Soil & Manure Guide' },
  { id: 'neem-cake', nameEn: 'Neem Cake', nameTa: 'வேப்பம் புண்ணாக்கு', group: 'oil_cake', source: 'TNAU Organic Inputs' },
  { id: 'green-manure', nameEn: 'Green Manure (Daincha / Sunnhemp)', nameTa: 'பசுந்தாள் உரம்', group: 'green_manure', source: 'TNAU Agronomy' },
  { id: 'azospirillum', nameEn: 'Azospirillum / Phosphobacteria', nameTa: 'அசோஸ்பைரில்லம் / பாஸ்போபாக்டீரியா', group: 'biofertilizer', source: 'TNAU Biofertilizer Guide' },
];

function getRegistrySummary() {
  return {
    knowledgeVersion: KNOWLEDGE_VERSION,
    counts: {
      chemicalFertilizersCatalogue: 30,
      organicFertilizersCatalogue: 15,
      diseaseAdvisoriesCatalogue: 10,
      cropProtectionReferencesCatalogue: 10,
      pestKnowledgeV2Records: Array.isArray(pestKnowledgeV2.records) ? pestKnowledgeV2.records.length : 0,
      beneficialOrganismGroups: Array.isArray(pestKnowledgeV2.beneficialOrganisms)
        ? pestKnowledgeV2.beneficialOrganisms.length
        : 0,
      pestV2Sources: Object.keys(pestKnowledgeV2.sources || {}).length,
    },
    chemicalGuidancePolicy: 'CIB&RC / TNAU label verification required before chemical dosage output',
    stcrPolicy: 'Soil-test & verified STCR equation required; never subtract soil NPK directly from fertilizer rates',
  };
}

function generateDiseaseRecoveryAdvisory({
  cropId,
  diseaseId,
  confidence = null,
  growthStage = null,
  observedSymptoms = [],
  severity = null,
}) {
  const normCrop = String(cropId || '').trim().toLowerCase() === 'rice' ? 'paddy' : String(cropId || '').trim().toLowerCase();
  const normDisease = String(diseaseId || '').trim().toLowerCase();

  const match = DISEASE_RECOVERY_RECORDS.find(
    (d) =>
      (normDisease && (d.id === normDisease || d.nameEn.toLowerCase().includes(normDisease))) &&
      (!normCrop || d.cropId === normCrop)
  );

  const isLowConfidence = typeof confidence === 'number' && confidence < 0.7;
  const verificationStatus = !match
    ? 'INSUFFICIENT_EVIDENCE'
    : isLowConfidence
      ? 'AMBIGUOUS_EXPERT_CONFIRMATION_REQUIRED'
      : 'AI_SCREENED_SUSPECTED';

  if (!match) {
    return {
      knowledgeVersion: KNOWLEDGE_VERSION,
      advisoryType: 'DISEASE_RECOVERY',
      cropId: normCrop || null,
      verificationStatus,
      recommendations: {
        suspectedCondition: diseaseId || null,
        immediateInspection: [
          'Inspect upper and lower leaf surfaces, stem base, and roots in daylight.',
          'Consult local Krishi Vigyan Kendra (KVK) or agricultural officer before treatment.',
        ],
        culturalControl: [],
        biologicalControl: [],
        prevention: [],
        recoveryMonitoringCriteria: ['Track whether new leaves emerge free of lesions over 7 days.'],
      },
      reasoning: [
        'Requested crop/disease combination is not matched to a verified recovery protocol in the current registry.',
      ],
      evidenceSources: [],
      missingInformation: ['verified_disease_recovery_record'],
      safetyLimitations: [
        'Model predictions are screening aids only, not confirmed diagnoses.',
        'Do not apply unverified chemical fungicides without expert confirmation.',
      ],
      suggestedFollowUpTasks: [
        { title: 'Inspect crop again and record leaf symptoms', category: 'inspection' },
        { title: 'Monitor disease progression', category: 'monitoring' },
      ],
    };
  }

  return {
    knowledgeVersion: KNOWLEDGE_VERSION,
    advisoryType: 'DISEASE_RECOVERY',
    cropId: match.cropId,
    verificationStatus,
    recommendations: {
      suspectedCondition: `${match.nameEn} (${match.nameTa})`,
      growthStage: growthStage || null,
      severity: severity || null,
      observedSymptoms,
      matchingSymptoms: match.symptomsEn,
      immediateInspection: [
        'Verify symptoms on at least 5–10 plants across different parts of the field.',
        ...(isLowConfidence
          ? ['Screening confidence is moderate/low; confirm symptoms with an agronomist before treatment.']
          : []),
      ],
      culturalControl: match.culturalEn,
      biologicalControl: match.biologicalEn,
      prevention: match.preventionEn,
      recoveryMonitoringCriteria: match.monitoringEn,
    },
    reasoning: [
      `Matched ${match.nameEn} guidance for ${match.cropId}.`,
      'Prioritizes sanitation, cultural management, and biological support without promising cure or fixed recovery duration.',
    ],
    evidenceSources: [match.source],
    missingInformation: [
      ...(!growthStage ? ['growthStage'] : []),
      ...(!severity ? ['severity'] : []),
    ],
    safetyLimitations: [
      'AI screening is not a confirmed laboratory diagnosis.',
      'Chemical fungicides are not auto-prescribed; verify registered label and PHI if needed.',
    ],
    suggestedFollowUpTasks: [
      { title: `Inspect ${match.cropId} plants for ${match.nameEn} spread`, category: 'inspection' },
      { title: `Monitor ${match.cropId} recovery progress`, category: 'monitoring' },
    ],
  };
}

function generateChemicalFertilizerAdvisory({
  farm = null,
  cropId,
  soilContext = null,
  targetYieldQHa = null,
}) {
  const normCrop = String(cropId || '').trim().toLowerCase();
  const engineOut = recommendFertilizer({
    farm: farm || { area: null, areaUnit: 'acres' },
    soilContext: soilContext || { availableMeasurements: {}, missingParameters: ['ph', 'n', 'p', 'k'] },
    cropId: normCrop,
    mode: 'CHEMICAL',
    targetYieldQHa,
  });

  const unitWarnings = soilContext?.unitWarnings || [];
  const hasSoilTest = Boolean(soilContext?.sourceModel);
  const cropKnowledge = getCropByAlias(normCrop);

  return {
    knowledgeVersion: KNOWLEDGE_VERSION,
    advisoryType: 'CHEMICAL_FERTILIZER',
    cropId: normCrop || null,
    verificationStatus: engineOut.planAvailable
      ? 'VERIFIED_STCR_PLAN'
      : hasSoilTest
        ? 'SOIL_TEST_EVALUATED_NO_STCR_EQUATION'
        : 'INSUFFICIENT_EVIDENCE',
    planAvailable: Boolean(engineOut.planAvailable),
    status: engineOut.status,
    recommendations: {
      educationalNote: engineOut.educationalNote,
      referenceGrades: CHEMICAL_FERTILIZER_SUMMARY,
      oxideDistinctionNote:
        'Soil tests report elemental available P and K; fertilizer grades specify P2O5 and K2O. Never subtract soil NPK directly from fertilizer application rates.',
      informationalCropReference: cropKnowledge?.fertilizer_dose_npk || null,
    },
    reasoning: [
      engineOut.message || 'Checked soil test availability and verified STCR equation registry.',
      ...(unitWarnings.length > 0 ? unitWarnings : []),
    ],
    evidenceSources: engineOut.sources || [],
    missingInformation: [
      ...(!hasSoilTest ? ['soil_test_record'] : []),
      ...(engineOut.planAvailable ? [] : ['verified_tnau_stcr_equation']),
    ],
    safetyLimitations: [
      ...(engineOut.warnings || []),
      'Numeric fertilizer doses are withheld until verified TNAU STCR crop-soil equations are integrated.',
    ],
    suggestedFollowUpTasks: [
      { title: 'Review latest farm soil test report', category: 'soil' },
    ],
  };
}

function generateOrganicFertilizerAdvisory({
  farm = null,
  cropId,
  soilContext = null,
  growthStage = null,
}) {
  const normCrop = String(cropId || '').trim().toLowerCase();
  const engineOut = recommendFertilizer({
    farm: farm || { area: null, areaUnit: 'acres' },
    soilContext: soilContext || { availableMeasurements: {} },
    cropId: normCrop,
    mode: 'ORGANIC',
  });

  return {
    knowledgeVersion: KNOWLEDGE_VERSION,
    advisoryType: 'ORGANIC_FERTILIZER',
    cropId: normCrop || null,
    verificationStatus: 'VERIFIED_REFERENCE_ONLY',
    planAvailable: false,
    recommendations: {
      generalGuidance: engineOut.educationalNote,
      organicInputOptions: ORGANIC_FERTILIZER_SUMMARY,
      growthStage: growthStage || null,
      soilConditionNote: soilContext?.availableMeasurements?.organicCarbon
        ? `Recorded Organic Carbon: ${soilContext.availableMeasurements.organicCarbon.value}%`
        : 'Organic carbon not recorded; organic matter inputs support long-term soil structure.',
    },
    reasoning: [
      'Organic manure nutrient composition varies by feedstock, moisture, and composting maturity.',
      'Traditional and organic practices are provided as reference options without fabricated constant NPK percentages or unverified quotes.',
    ],
    evidenceSources: [
      ...(engineOut.sources || []),
      ...ORGANIC_FERTILIZER_SUMMARY.map((o) => o.source),
    ],
    missingInformation: [
      ...(!soilContext?.availableMeasurements?.organicCarbon ? ['organic_carbon'] : []),
      ...(!growthStage ? ['growthStage'] : []),
    ],
    safetyLimitations: [
      'Do not apply uncomposted raw manure directly near tender roots.',
      'Exact nutrient contributions cannot be calculated without lab compost analysis.',
    ],
    suggestedFollowUpTasks: [
      { title: `Review organic soil inputs for ${normCrop || 'crop'}`, category: 'soil' },
    ],
  };
}

function generateCropProtectionAdvisory({
  cropId,
  pestId = null,
  growthStage = null,
  observedSymptoms = [],
  severity = null,
}) {
  const normCrop = String(cropId || '').trim().toLowerCase();
  const pests = (pestKnowledgeV2.records || []).filter((p) => {
    const cropMatch = !normCrop || p.cropId === normCrop;
    if (!cropMatch) return false;
    if (!pestId) return true;
    const q = String(pestId).trim().toLowerCase();
    const qSpace = q.replace(/_/g, ' ');
    const nameEn = (p.name?.en || '').toLowerCase();
    return (
      p.id.toLowerCase() === q ||
      p.id.toLowerCase().includes(q) ||
      nameEn.includes(q) ||
      nameEn.includes(qSpace) ||
      (p.scientificName || '').toLowerCase().includes(q)
    );
  });

  const primaryPest = pests[0] || null;
  const beneficialGroups = pestKnowledgeV2.beneficialOrganisms || [];

  return {
    knowledgeVersion: KNOWLEDGE_VERSION,
    advisoryType: 'CROP_PROTECTION',
    cropId: normCrop || null,
    verificationStatus: 'PENDING_LABEL_REVIEW',
    recommendations: {
      ipmPriorityOrder: [
        '1. Inspection & pest confirmation',
        '2. Cultural control & field sanitation',
        '3. Mechanical control (traps, hand-picking)',
        '4. Biological control (protect natural enemies)',
        '5. Chemical options (withheld pending CIB&RC / TNAU label verification)',
      ],
      matchedPest: primaryPest
        ? {
            id: primaryPest.id,
            nameEn: primaryPest.name?.en || primaryPest.id,
            nameTa: primaryPest.name?.ta || '',
            scientificName: primaryPest.scientificName,
            culturalAndOrganic: [
              ...(Array.isArray(primaryPest.management?.culturalMechanical) ? primaryPest.management.culturalMechanical : []),
              ...(Array.isArray(primaryPest.management?.biological) ? primaryPest.management.biological : []),
            ],
            ipmNoteEn: primaryPest.management?.ipm?.en || '',
            inspectionGuidance: primaryPest.inspection?.en || '',
          }
        : null,
      beneficialOrganismsToProtect: beneficialGroups.slice(0, 4).map((b) => ({
        id: b.id,
        nameEn: b.name?.en || b.id,
        nameTa: b.name?.ta || '',
      })),
      chemicalGuidanceStatus: 'WITHHELD_PENDING_LABEL_VERIFICATION',
      growthStage: growthStage || null,
      severity: severity || null,
      observedSymptoms,
    },
    reasoning: [
      primaryPest
        ? `Matched ${primaryPest.name?.en || primaryPest.id} (${primaryPest.scientificName}) from 62-record Pest Knowledge V2.`
        : `Loaded general IPM hierarchy for ${normCrop || 'crop'}.`,
      'Chemical pesticide prescriptions are withheld because product-specific CIB&RC label, PPE, PHI, and REI verification is required.',
    ],
    evidenceSources: primaryPest?.sourceIds || ['TNAU / ICAR-NCIPM / GoI CIB&RC IPM Principles'],
    missingInformation: [
      'cibrc_verified_product_label',
      ...(!severity ? ['pest_severity'] : []),
    ],
    safetyLimitations: [
      'Never mix or apply unverified chemical pesticides.',
      'Protect beneficial pollinators and natural enemies.',
    ],
    suggestedFollowUpTasks: [
      { title: `Record pest observations for ${normCrop || 'crop'}`, category: 'monitoring' },
      { title: 'Review IPM cultural control effectiveness', category: 'inspection' },
    ],
  };
}

function generateTreatmentAdvisory(params) {
  const type = String(params?.advisoryType || '').toUpperCase();
  if (type === 'DISEASE_RECOVERY') return generateDiseaseRecoveryAdvisory(params);
  if (type === 'CHEMICAL_FERTILIZER') return generateChemicalFertilizerAdvisory(params);
  if (type === 'ORGANIC_FERTILIZER') return generateOrganicFertilizerAdvisory(params);
  if (type === 'CROP_PROTECTION') return generateCropProtectionAdvisory(params);
  throw new Error(`Unsupported advisoryType: ${params?.advisoryType}`);
}

module.exports = {
  KNOWLEDGE_VERSION,
  DISEASE_RECOVERY_RECORDS,
  CHEMICAL_FERTILIZER_SUMMARY,
  ORGANIC_FERTILIZER_SUMMARY,
  getRegistrySummary,
  generateTreatmentAdvisory,
  generateDiseaseRecoveryAdvisory,
  generateChemicalFertilizerAdvisory,
  generateOrganicFertilizerAdvisory,
  generateCropProtectionAdvisory,
};
