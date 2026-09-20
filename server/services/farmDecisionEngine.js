// server/services/farmDecisionEngine.js
const { evaluateSoilAssessment } = require('./soilDecisionEngine');
const { retrieveAgriculturalKnowledge } = require('./ragService');

/**
 * Farm Decision Engine
 * Combines outputs from:
 * 1. Disease Detection (ResNet-50 AI output)
 * 2. Adaptive Soil System (Sensor, Soil Report, Questionnaire, or Skipped)
 * 3. Crop & Growth Stage Context (with Mismatch detection & confirmation)
 * 4. Irrigation Logic
 * 5. Retrieval-Augmented Agricultural Decision Support (RAG Layer)
 */

function evaluateFarmDecision(payload) {
  const {
    diseaseResult = null,
    soilInput = null,
    soilAssessment = null,
    cropSelected = '',
    growthStage = 'Vegetative',
    skipSoil = false,
    confirmedCrop = null
  } = payload;

  // 1. Crop Context & Mismatch Verification
  const diseaseCrop = diseaseResult?.crop ? diseaseResult.crop.trim() : null;
  const rawFarmerCrop = cropSelected ? cropSelected.trim() : (soilAssessment?.crop || 'General Crop');

  let activeCrop = confirmedCrop ? confirmedCrop.trim() : rawFarmerCrop;
  let cropMismatch = false;
  let cropMismatchWarning = null;

  if (!confirmedCrop && diseaseCrop && rawFarmerCrop) {
    const dLower = diseaseCrop.toLowerCase();
    const fLower = rawFarmerCrop.toLowerCase();

    // Equivalent terms check
    const isEquivalent = (dLower.includes('corn') && fLower.includes('maize')) ||
                         (dLower.includes('maize') && fLower.includes('corn')) ||
                         (dLower.includes('pepper') && fLower.includes('chilli')) ||
                         (dLower.includes('chilli') && fLower.includes('pepper'));

    if (!isEquivalent && dLower !== fLower) {
      cropMismatch = true;
      cropMismatchWarning = `The crop selected by the farmer (${rawFarmerCrop}) does not match the crop identified from the image (${diseaseCrop}). Please confirm the crop before generating the final farm advisory.`;
    }
  }

  // 2. RAG Knowledge Retrieval (Retrieval-Augmented Agricultural Decision Support)
  const ragRetrieval = retrieveAgriculturalKnowledge({
    crop: activeCrop,
    growthStage,
    disease: diseaseResult?.disease || null,
    queryText: `${activeCrop} ${growthStage} ${diseaseResult?.disease || ''} nutrient management`
  });

  // 3. Disease Advisory Section
  let diseaseAdvisory = null;
  if (diseaseResult && diseaseResult.disease) {
    const rawConf = diseaseResult.confidence || 0;
    const confidencePercent = rawConf <= 1 ? Math.round(rawConf * 100) : Math.round(rawConf);

    const adv = diseaseResult.advisory || {};
    const symptomsList = Array.isArray(adv.symptoms) ? adv.symptoms : [adv.symptoms].filter(Boolean);
    const actionsList = Array.isArray(adv.immediate_actions) ? adv.immediate_actions : [adv.immediate_actions].filter(Boolean);
    const prevList = Array.isArray(adv.prevention) ? adv.prevention : [adv.prevention].filter(Boolean);
    const treatList = Array.isArray(adv.treatment) ? adv.treatment : [adv.treatment].filter(Boolean);

    diseaseAdvisory = {
      detected: true,
      crop: diseaseResult.crop || activeCrop,
      diseaseName: diseaseResult.disease,
      confidencePercent,
      confidenceLabel: `${confidencePercent}%`,
      whatIsHappening: symptomsList.length > 0 ? symptomsList : [`Signs of ${diseaseResult.disease} detected on plant leaf.`],
      whatShouldIDoNow: actionsList.length > 0 ? actionsList : (treatList.length > 0 ? treatList : ['Isolate affected plant parts and consult agricultural extension guidelines.']),
      howCanIPreventIt: prevList.length > 0 ? prevList : ['Practice crop rotation, use disease-resistant seeds, and maintain field sanitation.'],
      advisoryTamil: diseaseResult.advisory_tamil || null,
      ragReferences: ragRetrieval.documents.filter(d => d.topic === 'disease')
    };
  } else {
    diseaseAdvisory = {
      detected: false,
      message: 'No disease detection image provided or disease detection skipped.'
    };
  }

  // 4. Soil & Nutrient Advisory Section
  let nutrientAdvisory = null;
  let evaluatedSoil = soilAssessment;

  if (cropMismatch && !confirmedCrop) {
    nutrientAdvisory = {
      status: 'unconfirmed_crop',
      message: 'Crop information mismatch unconfirmed. Please confirm the crop above to unlock crop-specific nutrient recommendations.',
      soilDataConfidence: 'Unconfirmed',
      sourceLabel: '⚠️ Pending Crop Confirmation',
      soilTestingRecommended: true
    };
  } else if (skipSoil) {
    nutrientAdvisory = {
      status: 'skipped',
      message: 'Soil nutrient information is unavailable. Nutrient-specific recommendations cannot be determined reliably.',
      soilDataConfidence: 'Unavailable',
      sourceLabel: '⏭ Skipped',
      soilTestingRecommended: true
    };
  } else {
    if (!evaluatedSoil && soilInput) {
      const evalRes = evaluateSoilAssessment({ ...soilInput, crop: activeCrop });
      evaluatedSoil = {
        crop: evalRes.normalizedInput.crop,
        growthStage: evalRes.normalizedInput.growthStage,
        source: evalRes.normalizedInput.source,
        soil: evalRes.normalizedInput.soil,
        fertilizerHistory: evalRes.normalizedInput.fertilizerHistory,
        symptoms: evalRes.normalizedInput.symptoms,
        recommendations: evalRes.recommendations,
        confidence: evalRes.confidence,
        sourceLabel: evalRes.sourceLabel
      };
    }

    if (evaluatedSoil) {
      const recs = evaluatedSoil.recommendations || {};
      const defs = recs.possibleDeficiencies || [];
      const reasons = recs.deficiencyReasons || [];

      // Measured values MUST remain 100% immutable
      const s = evaluatedSoil.soil || {};
      const allNPKNull = (s.nitrogen === null && s.phosphorus === null && s.potassium === null);

      if (allNPKNull && evaluatedSoil.source !== 'questionnaire') {
        nutrientAdvisory = {
          status: 'unmeasured',
          source: evaluatedSoil.source,
          sourceLabel: evaluatedSoil.sourceLabel || '📄 Soil Report',
          soilDataConfidence: 'Unmeasured',
          soilParameters: s,
          labRecommendations: evaluatedSoil.labRecommendations || null,
          soilCondition: recs.soilCondition || 'Soil parameters were not available from current input.',
          possibleDeficiencies: [],
          deficiencyReasons: ['Nitrogen, phosphorus, potassium, and pH were not available from the current soil input.'],
          whatShouldIDoNow: 'Obtain soil nutrient information before making a fertilizer-specific decision. Consider a laboratory soil test.',
          organicAlternatives: recs.organicAlternatives || [],
          soilTestingRecommended: true,
          ragReferences: ragRetrieval.documents.filter(d => d.topic === 'nutrient' || d.topic === 'soil')
        };
      } else {
        nutrientAdvisory = {
          status: 'evaluated',
          source: evaluatedSoil.source,
          sourceLabel: evaluatedSoil.sourceLabel || (evaluatedSoil.source === 'sensor' ? '📡 Sensor Data' : evaluatedSoil.source === 'soil_report' ? '📄 Soil Report' : '📝 Farmer Questionnaire'),
          soilDataConfidence: evaluatedSoil.confidence || 'Limited',
          soilParameters: s,
          labRecommendations: evaluatedSoil.labRecommendations || null,
          soilCondition: recs.soilCondition || '',
          possibleDeficiencies: defs,
          deficiencyReasons: reasons,
          whatShouldIDoNow: recs.fertilizerGuidance || `Provide balanced nutrition suited for ${activeCrop} at the ${growthStage} stage.`,
          organicAlternatives: recs.organicAlternatives || [],
          soilTestingRecommended: recs.soilTestingRecommended || false,
          ragReferences: ragRetrieval.documents.filter(d => d.topic === 'nutrient' || d.topic === 'soil')
        };
      }
    } else {
      nutrientAdvisory = {
        status: 'unavailable',
        message: 'No soil data provided. Consider running a soil assessment or laboratory test.',
        soilDataConfidence: 'Unavailable',
        sourceLabel: 'Not Provided',
        soilTestingRecommended: true
      };
    }
  }

  // 5. Contextual Connection
  let contextNote = null;
  if (diseaseAdvisory?.detected && nutrientAdvisory?.status === 'evaluated') {
    contextNote = `Crop health may be affected by both the detected disease (${diseaseAdvisory.diseaseName}) and current soil nutrient status. Follow disease-management guidance separately and address nutrient management based on the soil assessment.`;
  }

  // 6. Irrigation Advisory Section
  let irrigationGuidance = '';
  const sMoisture = evaluatedSoil?.soil?.moisture;

  if (sMoisture !== null && sMoisture !== undefined) {
    if (sMoisture < 25) {
      irrigationGuidance = `Soil moisture is low (${sMoisture}%). Immediate irrigation is recommended to prevent water stress.`;
    } else if (sMoisture > 65) {
      irrigationGuidance = `Soil moisture is high (${sMoisture}%). Postpone irrigation and ensure field drainage.`;
    } else {
      irrigationGuidance = `Soil moisture (${sMoisture}%) is in the optimal range. Continue regular crop watering schedule.`;
    }
  } else {
    irrigationGuidance = 'Live soil moisture unavailable.';
  }

  // Fungal leaf moisture caution
  if (diseaseAdvisory?.detected && (diseaseAdvisory.diseaseName.toLowerCase().includes('blight') || diseaseAdvisory.diseaseName.toLowerCase().includes('spot') || diseaseAdvisory.diseaseName.toLowerCase().includes('mildew'))) {
    irrigationGuidance += ' Caution: Avoid overhead sprinkler irrigation to keep foliage dry and suppress fungal spore dissemination.';
  }

  // 7. Warnings Consolidation
  const warnings = [];
  if (cropMismatchWarning) {
    warnings.push(cropMismatchWarning);
  }
  if (evaluatedSoil?.recommendations?.warnings) {
    warnings.push(...evaluatedSoil.recommendations.warnings);
  }

  // 8. 🌾 FARMER ACTION PLAN SUMMARY & RAG SOURCES
  let nutrientActionSummary = '';
  if (nutrientAdvisory?.status === 'evaluated') {
    nutrientActionSummary = nutrientAdvisory.whatShouldIDoNow;
  } else if (nutrientAdvisory?.status === 'unconfirmed_crop') {
    nutrientActionSummary = 'Confirm crop above to receive targeted nutrient action.';
  } else {
    nutrientActionSummary = 'Obtain soil nutrient information before making a fertilizer-specific decision.';
  }

  let waterActionSummary = '';
  if (sMoisture !== null && sMoisture !== undefined) {
    waterActionSummary = irrigationGuidance;
  } else {
    waterActionSummary = 'Live soil moisture unavailable.';
  }

  return {
    crop: activeCrop,
    growthStage,
    cropMismatch,
    cropMismatchWarning,
    contextNote,
    diseaseAdvisory,
    nutrientAdvisory,
    irrigationAdvisory: {
      guidance: irrigationGuidance,
      waterDetected: evaluatedSoil?.soil?.waterDetected ?? null
    },
    ragKnowledge: {
      retrieved: ragRetrieval.documents.length > 0,
      documents: ragRetrieval.documents,
      sources: ragRetrieval.sources,
      message: ragRetrieval.message
    },
    warnings,
    simpleSummary: {
      cropHealthStatus: diseaseAdvisory?.detected ? `Disease Detected (${diseaseAdvisory.diseaseName})` : 'No Disease Reported',
      soilNutrientStatus: nutrientAdvisory?.sourceLabel || 'Soil Status Pending',
      waterAction: waterActionSummary,
      diseaseAction: diseaseAdvisory?.detected ? (diseaseAdvisory.whatShouldIDoNow[0] || 'Take disease management actions.') : 'Monitor crop regularly for signs of pest or disease.',
      nutrientAction: nutrientActionSummary
    }
  };
}

module.exports = {
  evaluateFarmDecision
};
