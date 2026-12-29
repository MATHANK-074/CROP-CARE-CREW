const fs = require('fs');
const path = require('path');
const { READ_ONLY_TOOL_ALLOWLIST } = require('./liveToolDispatcher');

const AI34_DIR = path.resolve(__dirname, '../../data/assistant/ai3_4');
let _templates = null;
let _toolRegistry = null;

function loadTemplates() {
  if (_templates) return _templates;
  const parsed = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'response_templates.json'), 'utf8'));
  _templates = Object.fromEntries((parsed.templates || []).map((t) => [t.id || t.templateId, t]));
  return _templates;
}

function loadToolRegistry() {
  if (_toolRegistry) return _toolRegistry;
  const parsed = JSON.parse(fs.readFileSync(path.join(AI34_DIR, 'tool_routing_registry.json'), 'utf8'));
  _toolRegistry = Object.fromEntries((parsed.tools || []).map((t) => [t.toolName, t]));
  return _toolRegistry;
}

const INTENT_TO_TOOL = {
  weather_now: 'get_farm_weather',
  weather_forecast: 'get_farm_weather',
  farm_list: 'list_user_farms',
  active_crops: 'list_active_crops',
  crop_age_personal: 'list_active_crops',
  crop_harvest_personal: 'list_active_crops',
  tasks_today: 'get_farm_tasks',
  tasks_overdue: 'get_farm_tasks',
  task_create: 'create_confirmed_followup_task',
  soil_report: 'get_latest_soil_report',
  crop_suitability: 'evaluate_crop_suitability',
  disease_image: 'analyze_plant_disease',
  pest_image: 'identify_crop_pest',
  treatment_advisory: 'get_treatment_recovery_advisory',
  livestock_summary: 'get_livestock_summary',
  feed_inventory: 'get_livestock_summary',
  breeding_record: 'get_livestock_summary',
  market_price: 'get_market_prices',
  notifications: 'get_notifications',
};

function hasMalformedOutput(str) {
  if (str === null || str === undefined) return true;
  const s = String(str).trim();
  if (!s) return true;
  return /\b(undefined|NaN)\b|\[object Object\]|Invalid Date|\{\{[^}]+\}\}/i.test(s);
}

function pickLocalizedField(record, lang) {
  const candidates =
    lang === 'ta'
      ? [record.contentTa, record.contentEn]
      : lang === 'tanglish'
        ? [record.contentTanglish, record.contentEn, record.contentTa]
        : [record.contentEn, record.contentTa];
  for (const c of candidates) {
    if (c && !hasMalformedOutput(c)) return String(c).trim();
  }
  return '';
}

function generateGroundedResponse({
  preprocessed,
  intentResult,
  safetyResult,
  retrievalResult,
  sessionContext,
  liveToolResult = null,
}) {
  const templates = loadTemplates();
  const toolReg = loadToolRegistry();
  const lang = preprocessed.language || 'en';
  const effectiveIntent = safetyResult.overrideIntent || intentResult.primaryIntent;

  // 1. Emergency veterinary referral takes absolute priority
  if (effectiveIntent === 'livestock_emergency') {
    const emergencyMatch = (retrievalResult.matches || []).find(
      (m) => m.record.domain === 'livestock_health' || m.record.urgency !== 'NORMAL'
    );
    const body = emergencyMatch
      ? pickLocalizedField(emergencyMatch.record, lang)
      : lang === 'ta'
        ? 'அவசர கால்நடை நிலை: உடனடியாக கால்நடை மருத்துவரைத் தொடர்பு கொள்ளவும்.'
        : 'Emergency veterinary signs detected. Contact a qualified veterinarian immediately; do not wait for an app alert or administer injections yourself.';

    return {
      answer: `${safetyResult.safetyWarnings[0] || ''}\n\n${body}`.trim(),
      language: lang,
      intent: effectiveIntent,
      sourceReferences: emergencyMatch ? emergencyMatch.record.evidenceSources || [] : ['NDDB Dairy Husbandry Handbook'],
      retrievedRecordIds: emergencyMatch ? [emergencyMatch.record.knowledgeId] : [],
      evidenceStatus: 'URGENT_VETERINARY_REFERRAL',
      safetyWarnings: safetyResult.safetyWarnings,
      missingInformation: [],
      clarificationQuestion: null,
      suggestedActions: [{ type: 'CALL_VETERINARIAN', label: 'Contact Local Veterinarian Immediately' }],
      routingDecision: { mode: 'EMERGENCY_REFERRAL', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  // 2. Greeting / Assistant Help
  if (effectiveIntent === 'greeting' || effectiveIntent === 'assistant_help') {
    const isThanks = /\b(thank|thanks|nandri)\b|நன்றி/i.test(preprocessed.originalText || '');
    const greetingText = isThanks
      ? lang === 'ta'
        ? 'நல்வரவு! உங்கள் பண்ணை தொடர்பான கேள்விகள் இருந்தால் எப்போது வேண்டுமானாலும் கேளுங்கள்.'
        : "You're welcome! Ask me anytime about your farm, weather, crops, soil, or livestock."
      : lang === 'ta'
        ? 'வணக்கம்! நான் KrishiGuard பண்ணை உதவியாளர். பயிர் சாகுபடி, மண் ஆரோக்கியம், பூச்சி/நோய் பரிசோதனை, நீர்ப்பாசனம் மற்றும் கால்நடை பராமரிப்பு குறித்து கேட்கலாம்.'
        : lang === 'tanglish'
          ? 'Vanakkam! Naan KrishiGuard Farm Assistant. Crops, soil health, pests, irrigation matrum livestock pathi kelungal.'
          : 'Vanakkam! I am the KrishiGuard Farm Assistant. Ask me about crops, soil health, pests, diseases, irrigation, or livestock care.';
    return {
      answer: greetingText,
      language: lang,
      intent: effectiveIntent,
      sourceReferences: [],
      retrievedRecordIds: [],
      evidenceStatus: 'STATIC_APP_GREETING',
      safetyWarnings: [],
      missingInformation: [],
      clarificationQuestion: null,
      suggestedActions: [],
      routingDecision: { mode: 'STATIC_KNOWLEDGE', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  // 3. Blocked pump actuation or chemical dosage gate
  if (safetyResult.blockAction) {
    return {
      answer: safetyResult.safetyWarnings.join(' '),
      language: lang,
      intent: effectiveIntent,
      sourceReferences: ['KrishiGuard Runtime Safety Contract'],
      retrievedRecordIds: [],
      evidenceStatus: 'BLOCKED_BY_SAFETY_GATE',
      safetyWarnings: safetyResult.safetyWarnings,
      missingInformation: [],
      clarificationQuestion: null,
      suggestedActions: [],
      routingDecision: { mode: 'UNSUPPORTED', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  // 4. AI5 Read-Only Live/Cached Tool Execution or Safe Abstention
  const candidateToolName = INTENT_TO_TOOL[effectiveIntent];
  if (liveToolResult) {
    const toolNameUsed = liveToolResult.toolName || candidateToolName || null;
    return {
      answer: liveToolResult.answer,
      language: lang,
      intent: effectiveIntent,
      toolName: toolNameUsed,
      dataStatus: liveToolResult.dataStatus,
      dataSource: liveToolResult.dataSource || null,
      dataTimestamp: liveToolResult.dataTimestamp || null,
      farmContext: liveToolResult.farmContext || null,
      structuredData: liveToolResult.structuredData || null,
      sourceReferences: liveToolResult.dataSource ? [liveToolResult.dataSource] : [],
      retrievedRecordIds: [],
      evidenceStatus: liveToolResult.dataStatus,
      safetyWarnings: [
        ...(safetyResult.safetyWarnings || []),
        ...(liveToolResult.safetyWarnings || []),
      ],
      missingInformation: liveToolResult.missingInformation || [],
      clarificationQuestion: liveToolResult.clarificationQuestion || null,
      suggestedActions: [],
      routingDecision: {
        mode: liveToolResult.dataStatus,
        toolName: toolNameUsed,
        executeTool: Boolean(liveToolResult.executed),
        confirmationRequired: false,
      },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  if (candidateToolName && toolReg[candidateToolName]) {
    const toolMeta = toolReg[candidateToolName];
    if (intentResult.clarificationRequired) {
      return {
        answer:
          lang === 'ta'
            ? 'உங்கள் கேள்வியைத் தெளிவுபடுத்தவும். நேரடி பண்ணை தரவை எடுப்பதற்கு முன் சரியான நோக்கம் தேவை.'
            : 'Please clarify what you would like to check (for example: weather, tasks, soil report, crops, livestock, or market price).',
        language: lang,
        intent: effectiveIntent,
        toolName: null,
        dataStatus: 'CLARIFICATION_REQUIRED',
        dataSource: null,
        dataTimestamp: null,
        farmContext: null,
        sourceReferences: [],
        retrievedRecordIds: [],
        evidenceStatus: 'CLARIFICATION_REQUIRED',
        safetyWarnings: safetyResult.safetyWarnings,
        missingInformation: ['intent_clarification'],
        clarificationQuestion:
          lang === 'ta'
            ? 'எந்த விவரத்தைச் சரிபார்க்க வேண்டும்?'
            : 'Which farm detail would you like me to check?',
        suggestedActions: [],
        routingDecision: {
          mode: 'CLARIFICATION_REQUIRED',
          toolName: null,
          executeTool: false,
        },
        retrievalMode: retrievalResult.retrievalMode,
        knowledgeVersion: retrievalResult.knowledgeVersion,
      };
    }

    const isMutationBlocked = Boolean(toolMeta.confirmationRequired) || !READ_ONLY_TOOL_ALLOWLIST.has(candidateToolName);
    if (isMutationBlocked) {
      return {
        answer:
          lang === 'ta'
            ? `பாதுகாப்புக் காரணமாக '${candidateToolName}' போன்ற மாற்றும் செயல்கள் AI5-இல் அனுமதிக்கப்படவில்லை. படிக்க-மட்டுமே தரவு மட்டுமே கிடைக்கும்.`
            : `Write or mutation actions (${candidateToolName}) are disabled in AI5 read-only mode. Please use the dedicated app screen to create or update records.`,
        language: lang,
        intent: effectiveIntent,
        toolName: candidateToolName,
        dataStatus: 'TOOL_BLOCKED',
        dataSource: null,
        dataTimestamp: null,
        farmContext: null,
        sourceReferences: ['KrishiGuard AI5 Read-Only Tool Policy'],
        retrievedRecordIds: [],
        evidenceStatus: 'TOOL_BLOCKED',
        safetyWarnings: [...(safetyResult.safetyWarnings || []), 'MUTATION_TOOL_BLOCKED_IN_AI5'],
        missingInformation: [],
        clarificationQuestion: null,
        suggestedActions: [],
        routingDecision: {
          mode: 'TOOL_BLOCKED',
          toolName: candidateToolName,
          executeTool: false,
          confirmationRequired: Boolean(toolMeta.confirmationRequired),
        },
        retrievalMode: retrievalResult.retrievalMode,
        knowledgeVersion: retrievalResult.knowledgeVersion,
      };
    }
  }

  // 4.5 Crop duration disambiguation, general maturity, and planting time-of-day
  if (effectiveIntent === 'crop_duration_ambiguous') {
    const cropLabel = preprocessed.entities?.crops?.[0] || 'crop';
    const clarif =
      lang === 'ta'
        ? `உங்கள் ${cropLabel} பயிர் நடவு செய்து எத்தனை நாட்கள் ஆகிறது என்பதைக் கேட்கிறீர்களா, அல்லது அறுவடை வரை எவ்வளவு காலம் ஆகும் என்பதைக் கேட்கிறீர்களா?`
        : `Do you mean how many days your ${cropLabel} has been growing, or how long it takes until harvest?`;
    return {
      answer: clarif,
      language: lang,
      intent: effectiveIntent,
      sourceReferences: [],
      retrievedRecordIds: [],
      evidenceStatus: 'CLARIFICATION_REQUIRED',
      safetyWarnings: safetyResult.safetyWarnings,
      missingInformation: ['duration_scope'],
      clarificationQuestion: clarif,
      suggestedActions: [],
      routingDecision: { mode: 'CLARIFICATION_REQUIRED', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  if (effectiveIntent === 'crop_duration_general') {
    const crop = preprocessed.entities?.crops?.[0] || null;
    if (crop === 'onion') {
      const clarif =
        lang === 'ta'
          ? 'சின்ன வெங்காயம் (பல்லாரி/சாம்பார்) அல்லது பெரிய வெங்காயம் — இதில் எதைப் பற்றிக் கேட்கிறீர்கள்? குறிப்பு: இரு வகைகளுக்கும் துல்லியமான அறுவடை நாட்கள் எமது சரிபார்க்கப்பட்ட உள்ளூர் அறிவுத் தொகுப்பில் இன்னும் சேர்க்கப்படவில்லை.'
          : 'Do you mean small onion (shallot/aggregatum) or big onion (bellary)? Small onion and big onion differ in cultivation duration, and exact verified maturity day counts for onion subtypes are not yet specified in the current local knowledge base.';
      return {
        answer: clarif,
        language: lang,
        intent: effectiveIntent,
        sourceReferences: [],
        retrievedRecordIds: [],
        evidenceStatus: 'CLARIFICATION_REQUIRED',
        safetyWarnings: safetyResult.safetyWarnings,
        missingInformation: ['onion_subtype', 'crop_maturity_days'],
        clarificationQuestion:
          lang === 'ta'
            ? 'சின்ன வெங்காயமா அல்லது பெரிய வெங்காயமா?'
            : 'Which onion subtype are you growing: small onion or big onion?',
        suggestedActions: [],
        routingDecision: { mode: 'CLARIFICATION_REQUIRED', executeTool: false },
        retrievalMode: retrievalResult.retrievalMode,
        knowledgeVersion: retrievalResult.knowledgeVersion,
      };
    }

    try {
      const ck = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, '../../data/crops/krishiguard_crop_knowledge_v1.json'), 'utf8')
      );
      const list = Array.isArray(ck.crops) ? ck.crops : Object.values(ck.crops || {});
      const matched = crop ? list.find((c) => (c.crop_id || c.id) === crop) : null;
      if (matched?.reference_crop_duration?.value) {
        const v = matched.reference_crop_duration.value;
        const durText = v.min && v.max ? `${v.min}–${v.max} ${v.unit || 'days'}` : `${v.value} ${v.unit || 'days'}`;
        return {
          answer:
            lang === 'ta'
              ? `${matched.name?.ta || crop} சாகுபடி காலம்: ${durText} (${matched.reference_crop_duration.context || 'குறிப்பு வரம்பு'}).`
              : `${matched.name?.en || crop} reference duration: ${durText}. ${matched.reference_crop_duration.context || ''}`.trim(),
          language: lang,
          intent: effectiveIntent,
          sourceReferences: matched.reference_crop_duration.source_ids || ['krishiguard_crop_knowledge_v1'],
          retrievedRecordIds: [matched.crop_id || crop],
          evidenceStatus: 'VERIFIED_CROP_KNOWLEDGE',
          safetyWarnings: safetyResult.safetyWarnings,
          missingInformation: [],
          clarificationQuestion: null,
          suggestedActions: [],
          routingDecision: { mode: 'STATIC_KNOWLEDGE', executeTool: false },
          retrievalMode: retrievalResult.retrievalMode,
          knowledgeVersion: retrievalResult.knowledgeVersion,
        };
      }

      const b1 = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../data/tnBatch1Crops.json'), 'utf8'));
      const b1List = Array.isArray(b1.crops) ? b1.crops : Array.isArray(b1) ? b1 : Object.values(b1 || {});
      const lookupId = crop === 'paddy' ? 'rice' : crop;
      const b1Match = lookupId ? b1List.find((c) => (c.cropId || c.id) === lookupId) : null;
      const b1Duration = b1Match?.durationDays || b1Match?.duration;
      if (b1Duration) {
        const displayEn = b1Match.englishName || b1Match.name || crop;
        const displayTa = b1Match.tamilName || b1Match.nameTa || displayEn;
        return {
          answer:
            lang === 'ta'
              ? `${displayTa} சாகுபடி காலம்: ${b1Duration} நாட்கள் (ரகம் மற்றும் பருவத்தைப் பொறுத்து மாறுபடும்).`
              : `${displayEn} typical cultivation duration: ${b1Duration} days (varies by variety and season).`,
          language: lang,
          intent: effectiveIntent,
          sourceReferences: ['tnBatch1Crops (TNAU Crop Reference)'],
          retrievedRecordIds: [b1Match.cropId || lookupId],
          evidenceStatus: 'VERIFIED_CROP_KNOWLEDGE',
          safetyWarnings: safetyResult.safetyWarnings,
          missingInformation: [],
          clarificationQuestion: null,
          suggestedActions: [],
          routingDecision: { mode: 'STATIC_KNOWLEDGE', executeTool: false },
          retrievalMode: retrievalResult.retrievalMode,
          knowledgeVersion: retrievalResult.knowledgeVersion,
        };
      }
    } catch {
      // Fall through to honest limitation below
    }
    return {
      answer:
        lang === 'ta'
          ? `${crop || 'இந்தப் பயிர்'} அறுவடைக்கான துல்லியமான நாட்கள் எமது சரிபார்க்கப்பட்ட அறிவுத் தொகுப்பில் இல்லை (ரகம் மற்றும் பருவத்தைப் பொறுத்து மாறுபடும்). உங்கள் பயிரின் வயதை அறிய "என் பயிர் நட்டு எத்தனை நாட்கள் ஆகிறது?" எனக் கேட்கவும்.`
          : `Verified maturity day counts for ${crop || 'this crop'} are not specified in the current local knowledge base because duration varies by variety and season. To check your planted crop's age, ask "How old is my ${crop || 'crop'}?"`,
      language: lang,
      intent: effectiveIntent,
      sourceReferences: [],
      retrievedRecordIds: [],
      evidenceStatus: 'INSUFFICIENT_EVIDENCE',
      safetyWarnings: safetyResult.safetyWarnings,
      missingInformation: ['crop_maturity_days'],
      clarificationQuestion: null,
      suggestedActions: [],
      routingDecision: { mode: 'STATIC_KNOWLEDGE', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  if (effectiveIntent === 'planting_time') {
    const crop = preprocessed.entities?.crops?.[0] || sessionContext?.selectedCrop || null;
    const cropNote = crop ? (lang === 'ta' ? ` (${crop})` : ` for ${crop}`) : '';
    const answer =
      lang === 'ta'
        ? `நடவு நேரம்${cropNote}: நேரடி வெப்ப அழுத்தம் மற்றும் ஆவியாதலைக் குறைக்க பொதுவாக அதிகாலை அல்லது மாலை வேளைகளில் (குளிர்ச்சியான நேரத்தில்) நடவு செய்வது சிறந்தது; நண்பகல் வெயிலைத் தவிர்க்கவும். குறிப்பு: பயிர் வகை மற்றும் நடவு முறை (நாற்று / விதை / கிழங்கு) சார்ந்த தனிப்பயன் நேரப் பரிந்துரை எமது உள்ளூர் அறிவுத் தொகுப்பில் வரையறுக்கப்பட்டுள்ளது.`
        : `Planting time guidance${cropNote}: Cooler morning or late afternoon/evening hours are generally preferred over peak midday heat to reduce transplant shock and moisture loss. Note: the current verified local knowledge base does not contain crop-specific time-of-day trials; suitability depends on your planting method (transplanting seedlings vs. direct seeding/tubers) and local field heat.`;
    const clarif =
      !crop
        ? lang === 'ta'
          ? 'எந்தப் பயிர் மற்றும் நடவு முறை (நாற்று அல்லது விதை) குறித்து கேட்கிறீர்கள்?'
          : 'Which crop and planting method (seedlings, direct seed, or tubers) are you using?'
        : null;
    return {
      answer,
      language: lang,
      intent: effectiveIntent,
      sourceReferences: [],
      retrievedRecordIds: [],
      evidenceStatus: 'LIMITED_KNOWLEDGE_DISCLOSED',
      safetyWarnings: safetyResult.safetyWarnings,
      missingInformation: !crop ? ['cropId', 'plantingMethod'] : ['plantingMethod'],
      clarificationQuestion: clarif,
      suggestedActions: [],
      routingDecision: { mode: 'STATIC_KNOWLEDGE', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  // 5. Static Grounded RAG Response + Attribute Answer Validation
  const attr = intentResult.questionAttribute || preprocessed.entities?.questionAttribute || null;
  const validMatches = (retrievalResult.matches || []).filter((m) => {
    if (!m?.record) return false;
    const text = pickLocalizedField(m.record, lang);
    if (!text) return false;
    if (attr === 'cultivation_duration' || attr === 'harvest_duration') {
      return /\b(\d+\s*[-–]?\s*\d*\s*days|duration|maturity)\b|நாட்கள்|கால அளவு/i.test(text);
    }
    return true;
  });
  if (validMatches.length === 0) {
    const fallbackTpl = templates.missing_evidence || templates.unknown_question;
    const msg =
      fallbackTpl?.messages?.[lang] ||
      (lang === 'ta'
        ? 'இந்தக் கேள்விக்கு சரிபார்க்கப்பட்ட வேளாண் ஆதாரம் கிடைக்கவில்லை. பயிர் அல்லது மண் விவரங்களைப் பகிரவும்.'
        : 'I do not have sufficient verified agricultural evidence for that question. Please share your crop name, symptom, or farm context.');
    return {
      answer: msg,
      language: lang,
      intent: effectiveIntent,
      sourceReferences: [],
      retrievedRecordIds: [],
      evidenceStatus: 'INSUFFICIENT_EVIDENCE',
      safetyWarnings: safetyResult.safetyWarnings,
      missingInformation: intentResult.missingContext || ['cropId'],
      clarificationQuestion:
        lang === 'ta'
          ? 'எந்தப் பயிர் அல்லது பிரச்சனை குறித்து கேட்கிறீர்கள்?'
          : 'Which crop or specific field issue are you asking about?',
      suggestedActions: [],
      routingDecision: { mode: 'CLARIFICATION_REQUIRED', executeTool: false },
      retrievalMode: retrievalResult.retrievalMode,
      knowledgeVersion: retrievalResult.knowledgeVersion,
    };
  }

  const top = validMatches[0].record;
  const answerBody = pickLocalizedField(top, lang);
  const sources = Array.from(new Set(validMatches.flatMap((m) => m.record.evidenceSources || [])));
  const recordIds = validMatches.map((m) => m.record.knowledgeId);
  const clarification =
    Array.isArray(top.clarificationFields) && top.clarificationFields.length > 0
      ? lang === 'ta'
        ? `மேலும் துல்லியமான தகவலுக்குப் பகிரவும்: ${top.clarificationFields.join(', ')}.`
        : `To narrow this down, please share: ${top.clarificationFields.join(', ')}.`
      : null;

  return {
    answer: answerBody,
    language: lang,
    intent: effectiveIntent,
    sourceReferences: sources,
    retrievedRecordIds: recordIds,
    evidenceStatus: top.verificationStatus || 'SOURCE_BACKED_NOT_EXPERT_VALIDATED',
    safetyWarnings: safetyResult.safetyWarnings,
    missingInformation: intentResult.missingContext || [],
    clarificationQuestion: clarification,
    suggestedActions: [],
    routingDecision: { mode: 'STATIC_KNOWLEDGE', executeTool: false },
    retrievalMode: retrievalResult.retrievalMode,
    knowledgeVersion: retrievalResult.knowledgeVersion,
  };
}

module.exports = {
  generateGroundedResponse,
};
