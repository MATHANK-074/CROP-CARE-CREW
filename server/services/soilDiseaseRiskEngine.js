const RULES = [
  {
    ruleId: 'TNAU_TURMERIC_RHIZOME_ROT_01',
    cropId: 'turmeric',
    diseaseId: 'turmeric_rhizome_rot',
    pathogen: 'Pythium aphanidermatum',
    sourceUrl: 'https://agritech.tnau.ac.in/crop_protection/crop_prot_crop%20diseases_spices_turmeric.html',
    verificationStatus: 'VERIFIED_TNAU',
    enabled: true,
    check: ({ drainage }) => drainage === 'poor',
    actionEn: 'Inspect field drainage and avoid waterlogging around turmeric rhizomes.',
    actionTa: 'மஞ்சள் வயலில் நீர் தேங்காமல் வடிகால் வசதியை சரிபார்க்கவும்.',
  },
  {
    ruleId: 'TNAU_RICE_BLAST_01',
    cropId: 'rice',
    diseaseId: 'rice_leaf_blast',
    pathogen: 'Magnaporthe oryzae',
    sourceUrl: 'https://agritech.tnau.ac.in/crop_protection/crop_prot_crop%20diseases_cereals_paddy.html',
    verificationStatus: 'VERIFIED_TNAU',
    enabled: true,
    check: ({ highHumidity, excessNitrogen }) => Boolean(highHumidity || excessNitrogen),
    actionEn: 'Monitor rice leaves for spindle-shaped blast lesions and avoid excess nitrogen.',
    actionTa: 'நெல் இலைகளில் குலைநோய் அறிகுறிகளைக் கண்காணித்து அதிக தழைச்சத்து இடாதீர்கள்.',
  },
  {
    ruleId: 'TNAU_SUGARCANE_RED_ROT_01',
    cropId: 'sugarcane',
    diseaseId: 'sugarcane_red_rot',
    pathogen: 'Colletotrichum falcatum',
    sourceUrl: 'https://agritech.tnau.ac.in/crop_protection/crop_prot_crop%20diseases_cash_sugarcane.html',
    verificationStatus: 'VERIFIED_TNAU',
    enabled: true,
    check: ({ drainage }) => drainage === 'poor',
    actionEn: 'Improve drainage and inspect sugarcane clumps for red rot symptoms.',
    actionTa: 'கரும்பு வயலில் வடிகாலை மேம்படுத்தி செவ்வழுகல் அறிகுறிகளைச் சரிபார்க்கவும்.',
  },
];

function assessSoilDiseaseRisk({ farm, cropId, mode = 'PREVENTIVE', highHumidity = false, excessNitrogen = false, diseasePrediction = null }) {
  const normCrop = String(cropId || '').trim().toLowerCase();
  const drainage = (farm?.drainageCondition || 'unknown').toLowerCase();
  const cropRules = RULES.filter((r) => r.enabled && r.cropId === normCrop);

  if (cropRules.length === 0) {
    return {
      status: 'RULE_NOT_AVAILABLE',
      cropId: normCrop,
      mode,
      matchedRules: [],
      recommendedActions: ['Consult local agricultural officer for crop-specific monitoring.'],
      missingInformation: [],
      warnings: ['No verified soil-disease risk rules enabled for this crop.'],
    };
  }

  const matched = [];
  const actions = [];
  const missing = [];
  if (drainage === 'unknown') missing.push('drainageCondition');

  for (const r of cropRules) {
    if (r.check({ drainage, highHumidity, excessNitrogen })) {
      matched.push({
        ruleId: r.ruleId,
        diseaseId: r.diseaseId,
        pathogen: r.pathogen,
        sourceUrl: r.sourceUrl,
        verificationStatus: r.verificationStatus,
      });
      actions.push({ en: r.actionEn, ta: r.actionTa });
    }
  }

  const status = matched.length > 0
    ? 'RISK_FACTORS_PRESENT'
    : (missing.length > 0 ? 'INSUFFICIENT_DATA' : 'NO_MATCHING_RISK_FACTORS');

  return {
    status,
    cropId: normCrop,
    mode,
    matchedRules: matched,
    recommendedActions: actions,
    missingInformation: missing,
    diseaseScreeningReference: diseasePrediction || null,
    warnings: ['Environmental risk factors do not confirm pathogen infection.'],
  };
}

module.exports = { assessSoilDiseaseRisk, RULES };
