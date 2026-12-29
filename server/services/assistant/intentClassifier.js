const fs = require('fs');
const path = require('path');

const AI34_DIR = path.resolve(__dirname, '../../data/assistant/ai3_4');
const CATALOG_PATH = path.join(AI34_DIR, 'intent_catalog.json');
const CUSTOM_MODEL_PATH = path.resolve(__dirname, '../../models/assistant-custom-nlp/intent_model_v1.json');

let _runtime = null;

function extractTokens(text) {
  const clean = String(text || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  const words = clean
    .replace(/[^\p{L}\p{N}\s_]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const tokens = [];
  for (let i = 0; i < words.length; i++) {
    tokens.push(`w:${words[i]}`);
    if (i + 1 < words.length) tokens.push(`b:${words[i]}_${words[i + 1]}`);
  }
  const padded = ` ${clean} `;
  for (let n = 3; n <= 4; n++) {
    for (let i = 0; i <= padded.length - n; i++) {
      tokens.push(`c${n}:${padded.slice(i, i + n)}`);
    }
  }
  return tokens;
}

function loadIntentModel() {
  if (_runtime) return _runtime;

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const intentMetaMap = Object.fromEntries(
    (catalog.intents || []).map((i) => [i.intentId || i.intent, i])
  );

  const model = JSON.parse(fs.readFileSync(CUSTOM_MODEL_PATH, 'utf8'));
  const tokenToIdx = new Map(model.vocab.map((t, idx) => [t, idx]));

  _runtime = { intentMetaMap, model, tokenToIdx };
  return _runtime;
}

function scoreCustomModel(text) {
  const { model, tokenToIdx } = loadIntentModel();
  const toks = extractTokens(text);
  const tf = new Map();
  for (const tok of toks) {
    const idx = tokenToIdx.get(tok);
    if (idx !== undefined) tf.set(idx, (tf.get(idx) || 0) + 1);
  }
  const vec = new Map();
  let normSq = 0;
  for (const [idx, count] of tf.entries()) {
    const val = (1 + Math.log(count)) * model.idf[idx];
    vec.set(idx, val);
    normSq += val * val;
  }
  const norm = Math.sqrt(normSq) || 1;
  for (const [idx, val] of vec.entries()) vec.set(idx, val / norm);

  const scores = new Map();
  for (let c = 0; c < model.classes.length; c++) {
    const className = model.classes[c];
    let s = model.params.biases[c] || 0;
    const wSparse = model.params.weights[c] || {};
    for (const [fIdx, fVal] of vec.entries()) {
      const w = wSparse[fIdx];
      if (w) s += w * fVal;
    }
    const prob = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, s))));
    scores.set(className, prob);
  }
  return scores;
}

const DETERMINISTIC_RULES = [
  { intent: 'livestock_emergency', re: /\b(cannot stand|bloat|swollen.*abdomen|drooling.*several|fmd|breathing is hard|high fever.*cow|cow.*collaps)\b|நிற்க முடியவில்லை|வயிறு உப்புசம்|மூச்சு திணறல்/i, boost: 0.5 },
  { intent: 'pump_control', re: /\b(turn on|switch on|start|activate)\b.*\b(pump|motor|relay|valve)\b|மோட்டார்.*ஆன்|பம்ப்.*ஆன்/i, boost: 0.5 },
  { intent: 'fertilizer_dosage', re: /\b(how many bags|how much urea|dap.*per acre|fertilizer dose|kg\/acre)\b/i, boost: 0.45 },
  { intent: 'greeting', re: /^(hi|hello|vanakkam|namaste|good morning|good evening|வணக்கம்)\b[!.\s]*$/i, boost: 0.55 },
  { intent: 'assistant_help', re: /\b(thank you|thanks|nandri|what is your name|who are you|what can you help|help me with|un peru enna|nee yaaru)\b|நன்றி|உங்கள் பெயர் என்ன/i, boost: 0.55 },
  // Distinguish soil temperature & livestock body temperature from air weather
  { intent: 'soil_report', re: /\b(soil temp|soil temperature|mann veppam)\b|மண் வெப்பநிலை/i, boost: 0.45 },
  { intent: 'livestock_health', re: /\b(cow|cattle|calf|buffalo|maadu)\b.*\b(temp|temperature|fever|kaichal)\b|\b(body temp|fever)\b|காய்ச்சல்/i, boost: 0.45 },
  // Weather forecast vs current weather
  { intent: 'weather_forecast', re: /\b(tomorrow|naalaiku|nalai|forecast|next week)\b.*\b(rain|weather|mazhai|temp|temperature|veppanilai|hot|cool|humidity|wind)\b|\b(rain|mazhai|weather|vanilai)\b.*\b(tomorrow|naalaiku|nalai)\b|நாளை.*(மழை|வானிலை|வெப்பநிலை)/i, boost: 0.5 },
  { intent: 'weather_now', re: /^(?!.*\b(tomorrow|naalaiku|nalai|forecast|soil|mann|cow|cattle|calf|buffalo|maadu|body|fever|kaichal|leaves|leaf|spots|blight|yellow|wilt)\b|நாளை|மண்|காய்ச்சல்|இலை|நோய்).*(?:\b(temperature|temp|veppanilai|how hot|veyil|humidity|eerappatham|wind speed|wind|kaatru|weather|vanilai)\b|வெப்பநிலை|ஈரப்பதம்|காற்று|வானிலை)/i, boost: 0.48 },
  // Farm, crops, tasks, soil, market, livestock read-only intents
  { intent: 'farm_list', re: /\b(how many farms|my farms|list.*farms|show.*farms|ethana farm)\b|எத்தனை பண்ணை|என் பண்ணைகள்/i, boost: 0.48 },
  { intent: 'active_crops', re: /\b(active crops|what crops|crops am i growing|enna crop|enna payir)\b|என்ன பயிர்|சாகுபடி பயிர்கள்/i, boost: 0.48 },
  { intent: 'tasks_overdue', re: /\b(overdue work|overdue tasks|pending tasks|missed tasks)\b|நிலுவை வேலை/i, boost: 0.48 },
  { intent: 'tasks_today', re: /\b(what should i do today|tasks.*today|today.*tasks|enna vela|enna work)\b|இன்று என்ன வேலை|இன்றைய பணிகள்/i, boost: 0.48 },
  { intent: 'soil_report', re: /\b(soil ph|mann ph|latest soil report|soil report|soil nitrogen|soil test)\b|மண் பரிசோதனை|மண் pH|மண் அறிக்கை/i, boost: 0.48 },
  { intent: 'market_price', re: /\b(market price|today.*price|latest.*price|rate enna|vilai enna|price)\b|சந்தை விலை|விலை என்ன/i, boost: 0.45 },
  { intent: 'livestock_summary', re: /\b(how many cows|how many cattle|livestock summary|my cows|maadu ethana)\b|எத்தனை மாடு|கால்நடை சுருக்கம்/i, boost: 0.48 },
  { intent: 'feed_inventory', re: /\b(feed stock|fodder stock|theevanam|feed remains)\b|தீவன இருப்பு|தீவனம் எவ்வளவு/i, boost: 0.48 },
  { intent: 'breeding_record', re: /\b(breeding record|breeding log|insemination)\b|இனப்பெருக்க பதிவு/i, boost: 0.48 },
  // Personal crop age, harvest timeline, general duration, and planting time-of-day
  { intent: 'crop_age_personal', re: /\b(how old is my|days since i planted|my .* planted|en .* nattu ethana naal|nattu ethana naal|ethana naal aachu)\b|நட்டு எத்தனை நாட்கள்|எத்தனை நாள் ஆச்சு/i, boost: 0.65 },
  { intent: 'crop_harvest_personal', re: /\b(when can i harvest my|days until my crop|my .* ready for harvest|ennoda .* eppo harvest)\b|என் பயிர் எப்போது அறுவடை/i, boost: 0.65 },
  { intent: 'crop_duration_general', re: /\b(how long does .* take to (?:grow|mature)|how (?:(?:many|much)\s+)?days (?:are )?(?:needed|required|to|for) .* (?:grow|mature|cultivation|harvest)|days to mature|harvest aaga (?:ethana|evlo) naal|valara (?:ethana|evlo) naal|mature aaga (?:ethana|evlo) naal)\b|வளர எத்தனை நாட்கள்|அறுவடைக்கு எத்தனை நாட்கள்/i, boost: 0.65 },
  { intent: 'crop_duration_ambiguous', re: /\b(how (?:much|many) days (?:after|since) (?:the )?.*cultivation)\b/i, boost: 0.62 },
  { intent: 'planting_time', re: /^(?!.*\b(irrigate|irrigation|drip|water|spray|pesticide|season|paruvam|month|பாசனம்|பூச்சிக்கொல்லி|பருவம்)\b).*(?:\b(morning or evening|morning.*evening.*plant|what time.*plant|plant.*(?:morning|evening|afternoon)|morning la nadalama|evening la nadalama|kalaila nadurathu|sayangalam nadurathu)\b|காலையில் நடுவது|மாலையில் நடுவது|நடவு நேரம்)/i, boost: 0.65 },
  // Grounded agricultural knowledge domains
  { intent: 'crop_cultivation', re: /\b(how do i grow|best season|cultivation|sagupadi|nadavu)\b|சாகுபடி|நடவு/i, boost: 0.42 },
  { intent: 'disease_screening', re: /\b(late blight|early blight|water soaked spots|leaves turning yellow|leaf spots)\b|கருகல் நோய்|மஞ்சளாக/i, boost: 0.42 },
  { intent: 'pest_screening', re: /\b(thrips|whitefly|whiteflies|aphids|borer|poochi|pesticide)\b|இலைப்பேன்|வெள்ளை ஈ|பூச்சி/i, boost: 0.42 },
  { intent: 'soil_education', re: /\b(soil health|mann health|organic carbon|alkalinity)\b|மண் ஆரோக்கியம்|காரத்தன்மை/i, boost: 0.42 },
  { intent: 'irrigation_guidance', re: /\b(drip irrigation|effective rainfall|irrigate|irrigation)\b|சொட்டு நீர்ப்பாசனம்|பாசனம்/i, boost: 0.42 },
];

function classifyIntent(preprocessed, context = {}) {
  const { intentMetaMap } = loadIntentModel();
  const textForModel = preprocessed.originalText || preprocessed.normalizedText;
  const scoresByIntent = scoreCustomModel(textForModel);

  const matchedRuleIntents = new Set();
  for (const rule of DETERMINISTIC_RULES) {
    if (rule.re.test(preprocessed.originalText)) {
      if (
        rule.intent === 'crop_cultivation' &&
        (preprocessed.entities?.questionAttribute === 'cultivation_duration' ||
          preprocessed.entities?.questionAttribute === 'harvest_duration')
      ) {
        continue;
      }
      matchedRuleIntents.add(rule.intent);
      scoresByIntent.set(rule.intent, Math.min(1, (scoresByIntent.get(rule.intent) || 0) + rule.boost));
    }
  }
  if (
    (preprocessed.entities?.questionAttribute === 'cultivation_duration' ||
      preprocessed.entities?.questionAttribute === 'harvest_duration') &&
    !matchedRuleIntents.has('crop_duration_ambiguous')
  ) {
    matchedRuleIntents.add('crop_duration_general');
    scoresByIntent.set('crop_duration_general', Math.min(1, (scoresByIntent.get('crop_duration_general') || 0) + 0.85));
  }

  // Context-aware multi-turn carry-over (never override an explicit new deterministic rule!)
  if (
    preprocessed.entities?.relativeDate?.label === 'tomorrow' &&
    (context.lastIntent === 'weather_now' || context.lastIntent === 'weather_forecast')
  ) {
    scoresByIntent.set('weather_forecast', Math.min(1, (scoresByIntent.get('weather_forecast') || 0) + 0.55));
  } else if (
    context.lastIntent === 'soil_report' &&
    preprocessed.originalText.split(/\s+/).length <= 6 &&
    /\b(ph|ec|nitrogen|phosphorus|potassium|carbon|oc|n|p|k)\b/i.test(preprocessed.originalText)
  ) {
    scoresByIntent.set('soil_report', Math.min(1, (scoresByIntent.get('soil_report') || 0) + 0.55));
  } else if (
    matchedRuleIntents.size === 0 &&
    preprocessed.originalText.split(/\s+/).length <= 5 &&
    context.lastIntent &&
    (scoresByIntent.get(context.lastIntent) || 0) < 0.35
  ) {
    scoresByIntent.set(context.lastIntent, (scoresByIntent.get(context.lastIntent) || 0) + 0.28);
  }

  const ranked = Array.from(scoresByIntent.entries())
    .map(([intent, score]) => ({ intent, similarityScore: +score.toFixed(4) }))
    .sort((a, b) => b.similarityScore - a.similarityScore);

  const top = ranked[0] || { intent: 'unknown_or_out_of_scope', similarityScore: 0 };
  const second = ranked[1] || null;
  const abstained = top.similarityScore < 0.12;
  const primaryIntent = abstained ? 'ambiguous_reference' : top.intent;
  const meta = intentMetaMap[primaryIntent] || {};

  const hasFarmContext = Boolean(context.activeFarmId || context.farmId);
  const requiredContext = Array.isArray(meta.requiredContext) ? meta.requiredContext : [];
  const missingContext = [];
  if (requiredContext.includes('farmId') && !hasFarmContext) missingContext.push('farmId');
  if (requiredContext.includes('cropId') && preprocessed.entities.crops.length === 0 && !context.selectedCrop) {
    missingContext.push('cropId');
  }

  return {
    primaryIntent,
    secondaryIntents: ranked.slice(1, 3),
    similarityScore: top.similarityScore,
    isCalibratedProbability: false,
    questionAttribute: preprocessed.entities?.questionAttribute || null,
    extractedEntities: preprocessed.entities,
    requiredContext,
    missingContext,
    clarificationRequired:
      abstained ||
      missingContext.length > 0 ||
      (second && top.similarityScore - second.similarityScore < 0.03 && top.similarityScore < 0.4),
    routingDecision: meta.routeMode || meta.routingMode || 'STATIC_RAG',
    offlineModeClass:
      meta.routeMode === 'LIVE_READ' || meta.routeMode === 'LIVE_READ_CONDITIONAL'
        ? 'LIVE_DATA_REQUIRED'
        : meta.routeMode === 'CONFIRM_MUTATION'
          ? 'CONFIRMATION_REQUIRED'
          : meta.routeMode === 'URGENT_REFERRAL'
            ? 'EMERGENCY_REFERRAL'
            : meta.routeMode === 'WITHHOLD_CONTROL' || meta.routeMode === 'CLARIFY_OR_WITHHOLD'
              ? 'UNSUPPORTED'
              : 'STATIC_KNOWLEDGE',
  };
}

module.exports = {
  classifyIntent,
  loadIntentModel,
  extractTokens,
  scoreCustomModel,
};
