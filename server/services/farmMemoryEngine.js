const crops = require('../data/tnBatch1Crops.json');
const { getZoneForDistrict, recommendCrops } = require('./tnCropRecommendationEngine');
const CultivationCycle = require('../models/CultivationCycle');
const SoilTestRecord = require('../models/SoilTestRecord');
const IrrigationLog = require('../models/IrrigationLog');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const {
  FarmDiaryEntry,
  FertilizerApplication,
  StockMovement,
} = require('../models/FarmOperations');
const DiseaseAlert = require('../models/disease');
const { getFarmCanonicalAcres, roundArea } = require('../utils/areaUnits');

const CROP_TAXONOMY = {
  tomato: { family: 'Solanaceae', category: 'vegetable' },
  potato: { family: 'Solanaceae', category: 'vegetable' },
  brinjal: { family: 'Solanaceae', category: 'vegetable' },
  chilli: { family: 'Solanaceae', category: 'spice' },
  onion: { family: 'Alliaceae', category: 'vegetable' },
  garlic: { family: 'Alliaceae', category: 'spice' },
  turmeric: { family: 'Zingiberaceae', category: 'spice' },
  carrot: { family: 'Apiaceae', category: 'vegetable' },
  groundnut: { family: 'Fabaceae', category: 'oilseed' },
  green_gram: { family: 'Fabaceae', category: 'pulse' },
  black_gram: { family: 'Fabaceae', category: 'pulse' },
  maize: { family: 'Poaceae', category: 'cereal' },
  rice: { family: 'Poaceae', category: 'cereal' },
  sorghum: { family: 'Poaceae', category: 'millet' },
  pearl_millet: { family: 'Poaceae', category: 'millet' },
  finger_millet: { family: 'Poaceae', category: 'millet' },
};

function normalizeCropKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function getBotanicalFamily(cropNameOrId) {
  const key = normalizeCropKey(cropNameOrId);
  return CROP_TAXONOMY[key]?.family || 'Unknown';
}

function getCropCategory(cropNameOrId) {
  const key = normalizeCropKey(cropNameOrId);
  return CROP_TAXONOMY[key]?.category || 'other';
}

async function buildUnifiedFarmMemory({ farm, userId }) {
  const [
    cycles,
    soilTests,
    irrigationLogs,
    fertilizerApps,
    finances,
    diaryEntries,
    usageMovements,
    diseaseAlerts,
  ] = await Promise.all([
    CultivationCycle.find({ farmId: farm.farmId, userId })
      .sort({ plantingDate: -1 })
      .lean(),
    SoilTestRecord.find({ farmId: farm.farmId, userId })
      .sort({ sampleDate: -1 })
      .lean(),
    IrrigationLog.find({ farmId: farm.farmId, userId })
      .sort({ date: -1 })
      .lean(),
    FertilizerApplication.find({ farmId: farm.farmId, userId })
      .sort({ date: -1 })
      .lean(),
    FarmFinanceEntry.find({ farmId: farm.farmId, userId })
      .sort({ date: -1 })
      .lean(),
    FarmDiaryEntry.find({ farmId: farm.farmId, userId })
      .sort({ date: -1 })
      .lean(),
    StockMovement.find({ farmId: farm.farmId, userId, movementType: 'usage' })
      .sort({ date: -1 })
      .lean(),
    DiseaseAlert.find({ user: userId }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);

  const diaryCountByCycle = new Map();
  for (const d of diaryEntries) {
    if (d.cycleId) {
      diaryCountByCycle.set(d.cycleId, (diaryCountByCycle.get(d.cycleId) || 0) + 1);
    }
  }

  const cultivationTimeline = cycles.map((c) => {
    const areaAcres = Number.isFinite(c.canonicalAreaAcres)
      ? c.canonicalAreaAcres
      : Number.isFinite(c.area)
      ? c.area
      : null;
    return {
      cycleId: c.cycleId,
      cropName: c.cropName,
      variety: c.variety || '',
      botanicalFamily: getBotanicalFamily(c.cropName),
      status: c.status,
      plantingDate: c.plantingDate,
      actualHarvestDate: c.actualHarvestDate || null,
      area: c.area ?? null,
      areaUnit: c.areaUnit || 'acres',
      canonicalAreaAcres: areaAcres,
      stage: c.stage || 'germination',
      harvestCount: Array.isArray(c.harvestRecords) ? c.harvestRecords.length : 0,
      totalYieldQty: c.totalYieldQty || 0,
      totalRevenueInr: c.totalRevenueInr || 0,
      diaryEntryCount: diaryCountByCycle.get(c.cycleId) || 0,
      harvestRecords: Array.isArray(c.harvestRecords) ? c.harvestRecords : [],
    };
  });

  const currentCrops = cultivationTimeline.filter(
    (c) => c.status === 'active' || c.status === 'harvesting'
  );
  const completedCrops = cultivationTimeline.filter((c) => c.status === 'completed');
  const lastCompletedCrop = completedCrops[0] || null;

  const totalHarvestRecords = cultivationTimeline.reduce(
    (sum, c) => sum + c.harvestCount,
    0
  );

  // Disease & pest memory: combine farmer-recorded diary 'issue' notes + user DiseaseAlerts
  const diseaseRecords = [];
  const seenDiseaseIds = new Set();

  for (const d of diaryEntries) {
    if (d.category === 'issue') {
      const id = `diary_issue:${d.diaryId}`;
      if (seenDiseaseIds.has(id)) continue;
      seenDiseaseIds.add(id);
      diseaseRecords.push({
        recordId: id,
        sourceType: 'farmer_observation',
        cropName: d.cropName || 'General Farm',
        cycleId: d.cycleId || null,
        label: d.title,
        description: d.observation,
        date: d.date,
        photos: Array.isArray(d.photos) ? d.photos : [],
        confidence: null,
        confirmedByFarmer: true,
        treatment: '',
        outcome: '',
      });
    }
  }

  for (const al of diseaseAlerts) {
    const id = `disease_alert:${al._id}`;
    if (seenDiseaseIds.has(id)) continue;
    seenDiseaseIds.add(id);
    diseaseRecords.push({
      recordId: id,
      sourceType: 'ai_prediction',
      cropName: 'Recorded Alert',
      cycleId: null,
      label: al.bilingualData?.english?.disease || al.disease || 'Disease Alert',
      labelTamil: al.bilingualData?.tamil?.disease || '',
      description: al.bilingualData?.english?.description || al.description || '',
      date: al.createdAt,
      photos: [],
      confidence: null,
      confirmedByFarmer: Boolean(al.read),
      treatment: '',
      outcome: '',
    });
  }
  diseaseRecords.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Seasonal comparison metrics
  let totalIncomeInr = 0;
  let totalExpenseInr = 0;
  for (const f of finances) {
    const amt = Number(f.amountInr) || 0;
    if (f.type === 'income') totalIncomeInr += amt;
    else if (f.type === 'expense') totalExpenseInr += amt;
  }
  const netCashSurplusInr = roundArea(totalIncomeInr - totalExpenseInr);
  const farmAreaAcres = getFarmCanonicalAcres(farm);

  let measuredWaterLiters = 0;
  let estimatedWaterLiters = 0;
  let totalIrrigationMinutes = 0;
  for (const log of irrigationLogs) {
    totalIrrigationMinutes += Number(log.durationMinutes) || 0;
    const vol = Number(log.waterVolumeLiters) || 0;
    if (log.measurementType === 'measured') measuredWaterLiters += vol;
    else estimatedWaterLiters += vol;
  }

  const cycleMetrics = cultivationTimeline.map((c) => {
    const cycleFinances = finances.filter((f) => f.cycleId === c.cycleId);
    const income = cycleFinances
      .filter((f) => f.type === 'income')
      .reduce((s, f) => s + (Number(f.amountInr) || 0), 0);
    const expense = cycleFinances
      .filter((f) => f.type === 'expense')
      .reduce((s, f) => s + (Number(f.amountInr) || 0), 0);
    const surplus = roundArea(income - expense);
    const yieldPerAcre =
      c.canonicalAreaAcres && c.canonicalAreaAcres > 0 && c.totalYieldQty > 0
        ? roundArea(c.totalYieldQty / c.canonicalAreaAcres)
        : null;
    const surplusPerAcre =
      c.canonicalAreaAcres && c.canonicalAreaAcres > 0
        ? roundArea(surplus / c.canonicalAreaAcres)
        : null;

    return {
      cycleId: c.cycleId,
      cropName: c.cropName,
      status: c.status,
      plantingDate: c.plantingDate,
      actualHarvestDate: c.actualHarvestDate,
      canonicalAreaAcres: c.canonicalAreaAcres,
      totalYieldQty: c.totalYieldQty,
      yieldPerAcre,
      harvestCount: c.harvestCount,
      incomeInr: roundArea(income),
      expenseInr: roundArea(expense),
      netCashSurplusInr: surplus,
      cashSurplusPerAcreInr: surplusPerAcre,
    };
  });

  const waterSources = farm.waterResources?.waterSources || [];
  const waterAvail = farm.waterResources?.waterAvailability || null;
  const farmingMethod = farm.farmingPreferences?.farmingMethod || null;
  const latestSoil = soilTests[0] || null;

  return {
    farmId: farm.farmId,
    farmName: farm.name,
    farmAreaAcres,
    summary: {
      totalRecordedCycles: cultivationTimeline.length,
      diaryEntryCount: diaryEntries.length,
      soilTestCount: soilTests.length,
      harvestRecordCount: totalHarvestRecords,
      irrigationLogCount: irrigationLogs.length,
      fertilizerLogCount: fertilizerApps.length,
      diseaseRecordCount: diseaseRecords.length,
      inventoryUsageCount: usageMovements.length,
    },
    currentCrops,
    lastCompletedCrop,
    cultivationTimeline,
    soilHistory: soilTests,
    latestSoilTest: latestSoil,
    diseaseMemory: {
      totalDiagnoses: diseaseRecords.length,
      affectedCrops: Array.from(
        new Set(diseaseRecords.map((r) => r.cropName).filter((n) => n && n !== 'Recorded Alert'))
      ),
      records: diseaseRecords,
    },
    seasonalComparison: {
      harvest: cycleMetrics,
      finances: {
        totalIncomeInr: roundArea(totalIncomeInr),
        totalExpenseInr: roundArea(totalExpenseInr),
        netCashSurplusInr,
        cashSurplusPerAcreInr:
          farmAreaAcres && farmAreaAcres > 0
            ? roundArea(netCashSurplusInr / farmAreaAcres)
            : null,
        byCycle: cycleMetrics,
      },
      water: {
        totalEvents: irrigationLogs.length,
        totalDurationMinutes: totalIrrigationMinutes,
        measuredWaterLiters: roundArea(measuredWaterLiters),
        estimatedWaterLiters: roundArea(estimatedWaterLiters),
      },
      activities: {
        fertilizerApplications: fertilizerApps.length,
        soilTests: soilTests.length,
        diaryEntries: diaryEntries.length,
        diseaseObservations: diseaseRecords.length,
      },
    },
    plannerContext: {
      previousCrop: lastCompletedCrop || currentCrops[0] || null,
      latestSoilSummary: latestSoil
        ? {
            ph: latestSoil.ph ?? null,
            nitrogen: latestSoil.nitrogen ?? null,
            phosphorus: latestSoil.phosphorus ?? null,
            potassium: latestSoil.potassium ?? null,
            sampleDate: latestSoil.sampleDate,
            source: latestSoil.source,
          }
        : null,
      waterAvailability: waterAvail,
      waterSources,
      district: farm.district || farm.administrativeLocation?.districtName || null,
      agroClimaticZone: getZoneForDistrict(
        farm.district || farm.administrativeLocation?.districtName || null
      ),
      diseaseCount: diseaseRecords.length,
      farmingMethod,
    },
  };
}

function generateCropRotationRecommendations({
  farm,
  memory,
  sowingMonth,
  intendedAreaAcres,
  waterAvailability,
  preferredCategory,
  farmingMethod,
}) {
  const prevCrop = memory.lastCompletedCrop || memory.currentCrops[0] || null;
  const prevFamily = prevCrop ? getBotanicalFamily(prevCrop.cropName) : null;
  const prevKey = prevCrop ? normalizeCropKey(prevCrop.cropName) : null;

  const latestSoil = memory.latestSoilTest;
  const syntheticSoilContext = latestSoil
    ? { availableMeasurements: { ph: { value: latestSoil.ph ?? null } } }
    : { availableMeasurements: {} };

  const mappedWater =
    waterAvailability === 'year_round' || waterAvailability === 'HIGH'
      ? 'HIGH'
      : waterAvailability === 'limited' || waterAvailability === 'LOW'
      ? 'LOW'
      : 'MEDIUM';

  const baseResult = recommendCrops({
    farm,
    soilContext: syntheticSoilContext,
    sowingMonth,
    waterAvailability: mappedWater,
  });

  const recs = [];
  for (const c of crops) {
    const family = getBotanicalFamily(c.cropId);
    const category = getCropCategory(c.cropId);
    if (preferredCategory && preferredCategory !== 'all' && category !== preferredCategory) {
      continue;
    }

    const engineMatch = baseResult.recommendations.find((r) => r.cropId === c.cropId);
    const reasons = [];
    const supportingRecords = [];
    const missingInfo = [...(baseResult.missingInformation || [])];
    const risks = [];

    if (prevCrop) {
      supportingRecords.push(
        `Previous crop: ${prevCrop.cropName} (${prevFamily} family)`
      );
      if (prevFamily !== 'Unknown' && family === prevFamily) {
        risks.push(
          `Same botanical family (${family}) as previous ${prevCrop.cropName}; increases soil-borne pest and disease carryover risk.`
        );
      } else if (prevFamily !== 'Unknown' && family !== 'Unknown') {
        reasons.push(
          `Rotates botanical family from ${prevFamily} (${prevCrop.cropName}) to ${family}.`
        );
      }
    } else {
      missingInfo.push('previous_cultivation_history');
    }

    if (engineMatch) {
      reasons.push(...engineMatch.reasons);
      risks.push(...engineMatch.limitingFactors);
    }

    if (latestSoil) {
      supportingRecords.push(
        `Latest soil test (${new Date(latestSoil.sampleDate).toLocaleDateString()}): pH ${
          latestSoil.ph ?? 'N/A'
        }`
      );
    }
    if (memory.farmAreaAcres !== null) {
      supportingRecords.push(`Registered farm area: ${memory.farmAreaAcres.toFixed(2)} acres`);
      if (intendedAreaAcres && intendedAreaAcres > memory.farmAreaAcres) {
        risks.push(
          `Intended area (${intendedAreaAcres} ac) exceeds registered farm area (${memory.farmAreaAcres.toFixed(
            2
          )} ac).`
        );
      }
    }
    if (farmingMethod) {
      supportingRecords.push(`Farming method: ${farmingMethod.replace(/_/g, ' ')}`);
    }

    let assessmentLabel = 'More Information Required';
    if (prevKey === c.cropId || (prevFamily !== 'Unknown' && family === prevFamily)) {
      assessmentLabel = 'Not Recommended';
    } else if (c.waterNeed === 'HIGH' && mappedWater === 'LOW') {
      assessmentLabel = 'Not Recommended';
      risks.push('High water requirement incompatible with limited water availability.');
    } else if (engineMatch?.suitabilityCategory === 'SUITABLE' && risks.length === 0) {
      assessmentLabel = 'Supported Candidate';
    } else if (reasons.length > 0 && missingInfo.length <= 3) {
      assessmentLabel = 'Potential Candidate';
    }

    recs.push({
      cropId: c.cropId,
      englishName: c.englishName,
      tamilName: c.tamilName,
      scientificName: c.scientificName,
      botanicalFamily: family,
      category,
      assessmentLabel,
      reasons:
        reasons.length > 0
          ? reasons
          : ['General Tamil Nadu crop catalog candidate; verify local soil and water conditions.'],
      supportingFarmRecords: supportingRecords,
      evidenceReferences: [
        {
          source: 'TNAU / KrishiGuard Batch-1 Validated Crop Matrix',
          ruleVersion: 'tn-batch1-v1.0',
          url: c.sourceUrl || null,
        },
      ],
      missingInformation: Array.from(new Set(missingInfo)),
      potentialRisks: risks,
      waterNeed: c.waterNeed,
      durationDays: c.durationDays,
      sowingMonths: c.sowingMonths,
      limitationNote:
        missingInfo.length > 0
          ? 'Recommendation confidence is limited by missing farm soil, drainage, or seasonal inputs.'
          : null,
    });
  }

  const order = {
    'Supported Candidate': 0,
    'Potential Candidate': 1,
    'More Information Required': 2,
    'Not Recommended': 3,
  };
  recs.sort((a, b) => (order[a.assessmentLabel] ?? 9) - (order[b.assessmentLabel] ?? 9));

  return {
    generatedAt: new Date().toISOString(),
    ruleVersion: 'tn-batch1-v1.0',
    zone: baseResult.zone,
    missingInformation: baseResult.missingInformation,
    recommendations: recs.slice(0, 8),
  };
}

function answerFarmAdvisorQuestion({ farm, memory, question, language = 'en' }) {
  const q = String(question || '').trim().toLowerCase();
  const isTa = language === 'ta' || /[\u0B80-\u0BFF]/.test(q);
  const links = [];

  // 1. Last season / cultivated crop
  if (/last season|previous crop|cultivat|கடைசி|முந்தைய|பயிரிட/.test(q) && !/next|அடுத்த/.test(q)) {
    const last = memory.lastCompletedCrop || memory.currentCrops[0];
    links.push({ label: isTa ? 'சாகுபடி வரலாறு' : 'Cultivation History', screen: 'crops' });
    if (!last) {
      return {
        answer: isTa
          ? `${farm.name} பண்ணையில் இதுவரை சாகுபடிப் பதிவுகள் எதுவும் இல்லை.`
          : `No cultivation cycles have been recorded for ${farm.name} yet.`,
        supportingRecords: [],
        links,
      };
    }
    const dateStr = new Date(last.plantingDate).toLocaleDateString();
    return {
      answer: isTa
        ? `${farm.name} பண்ணையில் கடைசியாகப் பதிவு செய்யப்பட்ட பயிர் ${last.cropName} (${last.status}, நடவு தேதி: ${dateStr}).`
        : `The most recent recorded crop on ${farm.name} is ${last.cropName} (${last.status}, planted ${dateStr}).`,
      supportingRecords: [`${last.cropName} (${last.status}) — ${dateStr}`],
      links,
    };
  }

  // 2. Highest cash surplus
  if (/surplus|profit|income|revenue|earning|வருமானம்|லாபம்/.test(q)) {
    links.push({ label: isTa ? 'பண்ணை நிதி' : 'Farm Finances', screen: 'finances' });
    const withFin = memory.seasonalComparison.finances.byCycle.filter(
      (c) => c.incomeInr > 0 || c.expenseInr > 0
    );
    if (withFin.length === 0) {
      return {
        answer: isTa
          ? `${farm.name} பண்ணையில் பயிர் வாரியான வருமானம் அல்லது செலவுப் பதிவுகள் இல்லை.`
          : `No crop-linked financial records were found for ${farm.name}.`,
        supportingRecords: [],
        links,
      };
    }
    const best = [...withFin].sort((a, b) => b.netCashSurplusInr - a.netCashSurplusInr)[0];
    return {
      answer: isTa
        ? `பதிவுசெய்யப்பட்ட தரவின்படி ${best.cropName} அதிகபட்ச நிகர பண உபரியாக ₹${best.netCashSurplusInr} தந்துள்ளது (வருமானம் ₹${best.incomeInr}, செலவு ₹${best.expenseInr}).`
        : `Based on recorded transactions, ${best.cropName} had the highest net cash surplus at ₹${best.netCashSurplusInr} (Income ₹${best.incomeInr}, Expenses ₹${best.expenseInr}).`,
      supportingRecords: [`${best.cropName}: Net Cash Surplus ₹${best.netCashSurplusInr}`],
      links,
    };
  }

  // 3. Last irrigation
  if (/irrigat|water|நீர்ப்பாசனம்|தண்ணீர்|பாசனம்/.test(q)) {
    links.push({ label: isTa ? 'நீர்ப்பாசனப் பதிவு' : 'Water & Irrigation', screen: 'water' });
    if (memory.seasonalComparison.water.totalEvents === 0) {
      return {
        answer: isTa
          ? `${farm.name} பண்ணையில் நீர்ப்பாசனப் பதிவுகள் எதுவும் இல்லை.`
          : `No irrigation logs have been recorded for ${farm.name} yet.`,
        supportingRecords: [],
        links,
      };
    }
    return {
      answer: isTa
        ? `${farm.name} பண்ணையில் மொத்தம் ${memory.seasonalComparison.water.totalEvents} நீர்ப்பாசன நிகழ்வுகள் (${memory.seasonalComparison.water.totalDurationMinutes} நிமிடங்கள்) பதிவு செய்யப்பட்டுள்ளன.`
        : `${farm.name} has ${memory.seasonalComparison.water.totalEvents} recorded irrigation event(s) totaling ${memory.seasonalComparison.water.totalDurationMinutes} minutes.`,
      supportingRecords: [
        `Measured: ${memory.seasonalComparison.water.measuredWaterLiters} L`,
        `Estimated: ${memory.seasonalComparison.water.estimatedWaterLiters} L`,
      ],
      links,
    };
  }

  // 4. Diseases recorded
  if (/disease|pest|blight|நோய்|பூச்சி/.test(q)) {
    links.push({ label: isTa ? 'பண்ணை நாட்குறிப்பு' : 'Farm Diary', screen: 'diary' });
    const recs = memory.diseaseMemory.records;
    if (recs.length === 0) {
      return {
        answer: isTa
          ? `${farm.name} பண்ணையில் நோய் அல்லது பூச்சிப் பதிவுகள் எதுவும் இல்லை.`
          : `No disease or pest observations have been recorded for ${farm.name}.`,
        supportingRecords: [],
        links,
      };
    }
    const summaryList = recs
      .slice(0, 3)
      .map((r) => `${r.label} (${new Date(r.date).toLocaleDateString()})`)
      .join('; ');
    return {
      answer: isTa
        ? `மொத்தம் ${recs.length} நோய்/பூச்சிப் பதிவுகள் உள்ளன: ${summaryList}.`
        : `${recs.length} disease/pest record(s) found: ${summaryList}.`,
      supportingRecords: recs.slice(0, 3).map((r) => r.label),
      links,
    };
  }

  // 5. Soil measurements
  if (/soil|ph|nitrogen|phosphorus|potassium|மண்/.test(q)) {
    links.push({ label: isTa ? 'மண் வளம்' : 'Soil Intelligence', screen: 'soil' });
    const tests = memory.soilHistory;
    if (tests.length === 0) {
      return {
        answer: isTa
          ? `${farm.name} பண்ணைக்கு மண் பரிசோதனைப் பதிவுகள் இல்லை.`
          : `No soil test records are available for ${farm.name} yet.`,
        supportingRecords: [],
        links,
      };
    }
    const latest = tests[0];
    return {
      answer: isTa
        ? `சமீபத்திய மண் பரிசோதனை (${new Date(latest.sampleDate).toLocaleDateString()}): pH ${
            latest.ph ?? '—'
          }, N ${latest.nitrogen ?? '—'}, P ${latest.phosphorus ?? '—'}, K ${
            latest.potassium ?? '—'
          }.`
        : `Latest soil test (${new Date(latest.sampleDate).toLocaleDateString()}): pH ${
            latest.ph ?? 'N/A'
          }, N ${latest.nitrogen ?? 'N/A'}, P ${latest.phosphorus ?? 'N/A'}, K ${
            latest.potassium ?? 'N/A'
          }.`,
      supportingRecords: [`Soil test (${latest.source}) on ${new Date(latest.sampleDate).toLocaleDateString()}`],
      links,
    };
  }

  // 6. Next season crop rotation recommendation
  const rot = generateCropRotationRecommendations({
    farm,
    memory,
    sowingMonth: new Date().getMonth() + 1,
    waterAvailability: farm.waterResources?.waterAvailability || 'seasonal',
    farmingMethod: farm.farmingPreferences?.farmingMethod || null,
  });
  const top = rot.recommendations.filter((r) => r.assessmentLabel !== 'Not Recommended').slice(0, 3);
  links.push({ label: isTa ? 'பயிர் சுழற்சி' : 'Crop Rotation Planner', screen: 'rotation' });
  if (top.length === 0) {
    return {
      answer: isTa
        ? `மண் மற்றும் நீர் விவரங்கள் குறைவாக உள்ளதால், பரிந்துரைகளைப் பெற திட்டமிடுதலில் விவரங்களைப் பூர்த்தி செய்யவும்.`
        : `Insufficient validated crop rules matched the current farm inputs. Review missing soil/water details in the Crop Rotation Planner.`,
      supportingRecords: [],
      links,
    };
  }
  const listText = top
    .map((r) =>
      isTa
        ? `• ${r.tamilName || r.englishName} (${r.assessmentLabel}) — ${r.reasons[0] || ''}`
        : `• ${r.englishName} (${r.assessmentLabel}) — ${r.reasons[0] || ''}`
    )
    .join('\n');
  return {
    answer: isTa
      ? `${farm.name} பண்ணையின் வரலாறு மற்றும் சுழற்சி விதிகளின் அடிப்படையில் அடுத்த பருவத்திற்குப் பரிசீலிக்கக்கூடிய பயிர்கள்:\n${listText}`
      : `Based on ${farm.name}'s history and validated crop rotation rules, you can consider:\n${listText}`,
    supportingRecords: top.map((r) => `${r.englishName}: ${r.assessmentLabel}`),
    links,
  };
}

module.exports = {
  buildUnifiedFarmMemory,
  generateCropRotationRecommendations,
  answerFarmAdvisorQuestion,
  getBotanicalFamily,
};
