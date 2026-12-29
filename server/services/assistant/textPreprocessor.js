const fs = require('fs');
const path = require('path');

const GLOSSARY_PATH = path.resolve(__dirname, '../../data/assistant/ai3_4/tamil_tanglish_glossary.json');

let _glossaryTerms = null;
function loadGlossaryTerms() {
  if (_glossaryTerms) return _glossaryTerms;
  try {
    const raw = JSON.parse(fs.readFileSync(GLOSSARY_PATH, 'utf8'));
    _glossaryTerms = Array.isArray(raw.terms) ? raw.terms : [];
  } catch {
    _glossaryTerms = [];
  }
  return _glossaryTerms;
}

const CROP_PATTERNS = [
  { cropId: 'small_onion', re: /\b(chinna vengayam|sinna vengayam|shallot|small onion)\b|சின்ன\s*வெங்காயம்/i },
  { cropId: 'big_onion', re: /\b(periya vengayam|bellary|big onion)\b|பெரிய\s*வெங்காயம்/i },
  { cropId: 'onion', re: /\b(vengayam|vengaya|vengaiyam|onion)\b|வெங்காயம்/i },
  { cropId: 'tomato', re: /\b(thakkali|takkali|thakali|tomato)\b|தக்காளி/i },
  { cropId: 'potato', re: /\b(urulaikilangu|urulaikizhangu|potato)\b|உருளைக்கிழங்/i },
  { cropId: 'carrot', re: /\b(carrot|kerat)\b|கேரட்/i },
  { cropId: 'garlic', re: /\b(poondu|garlic)\b|பூண்டு/i },
  { cropId: 'turmeric', re: /\b(manjal|manjhal|turmeric)\b|மஞ்சள்/i },
  { cropId: 'paddy', re: /\b(nel|nellu|paddy|rice)\b|நெல்/i },
  { cropId: 'maize', re: /\b(makkacholam|makkasolam|maize|corn)\b|மக்காச்சோளம்/i },
  { cropId: 'sorghum', re: /\b(cholam|solam|sorghum)\b|சோளம்/i },
  { cropId: 'groundnut', re: /\b(nilakadalai|verkadalai|verkkadalai|groundnut|peanut)\b|நிலக்கடலை/i },
  { cropId: 'sugarcane', re: /\b(karumbu|karumpu|sugarcane)\b|கரும்பு/i },
];

const ANIMAL_PATTERNS = [
  { species: 'cattle', re: /\b(maadu|madu|cow|cattle|dairy)\b|மாடு|பசு/i },
  { species: 'buffalo', re: /\b(erumai|eruma|buffalo)\b|எருமை/i },
  { species: 'calf', re: /\b(kandru|kanru|calf)\b|கன்று/i },
];

const NUTRIENT_PATTERNS = [
  { nutrient: 'nitrogen', re: /\b(nitrogen|nitrojan|urea|yuria)\b|தழைச்சத்து|யூரியா/i },
  { nutrient: 'phosphorus', re: /\b(phosphorus|pasparas|dap|ssp|phosphate)\b|மணிச்சத்து/i },
  { nutrient: 'potassium', re: /\b(potassium|pottasiyam|mop|sop|potash)\b|சாம்பல்\s*சத்து/i },
  { nutrient: 'zinc', re: /\b(zinc|thuthanagam)\b|துத்தநாகம்/i },
  { nutrient: 'iron', re: /\b(iron|irumbu)\b|இரும்பு/i },
  { nutrient: 'magnesium', re: /\b(magnesium)\b/i },
];

const NEGATION_RE = /\b(no|not|never|illai|illa|illama|venam|vendam|don't|dont|without)\b|இல்லை|வேண்டாம்|இல்லாமல்/i;

function detectLanguage(text) {
  const hasTamilScript = /[\u0B80-\u0BFF]/.test(text);
  if (hasTamilScript) return 'ta';
  const hasTanglishToken =
    /\b(enna|epdi|eppadi|evlo|iruku|irukku|varuma|sollunga|thakkali|vengayam|maadu|mazhai|uram|mann|paasanam|velai|innaiku|naalaiku|sandhai|vilai|paal|kandru|madi|vayiru|thadupoosi|illa|illama|venam|pannalam|podanum)\b/i.test(
      text
    );
  if (hasTanglishToken) return 'tanglish';
  return 'en';
}

function resolveRelativeDate(text, timeZone = 'Asia/Kolkata') {
  const now = new Date();
  const fmt = (d) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);

  if (/\b(tomorrow|naalaiku|nalai)\b|நாளை/i.test(text)) {
    const tmr = new Date(now.getTime() + 86_400_000);
    return { label: 'tomorrow', isoDate: fmt(tmr), timeZone };
  }
  if (/\b(yesterday|nethu)\b|நேற்று/i.test(text)) {
    const yest = new Date(now.getTime() - 86_400_000);
    return { label: 'yesterday', isoDate: fmt(yest), timeZone };
  }
  if (/\b(today|innaiku|indru)\b|இன்று|இன்னைக்கு/i.test(text)) {
    return { label: 'today', isoDate: fmt(now), timeZone };
  }
  return null;
}

function extractQuestionAttribute(text) {
  const s = String(text || '');
  if (/\b(how old is my|days since i planted|my .* planted|en .* nattu ethana naal|nattu ethana naal|ethana naal aachu)\b|நட்டு எத்தனை நாட்கள்|எத்தனை நாள் ஆச்சு/i.test(s)) {
    return 'personal_crop_age';
  }
  if (/\b(when can i harvest my|days until my crop|my .* ready for harvest|ennoda .* eppo harvest)\b|என் பயிர் எப்போது அறுவடை/i.test(s)) {
    return 'personal_harvest_estimate';
  }
  if (/\b(harvest.*(?:duration|days)|days.*harvest|harvest aaga .* naal)\b|அறுவடைக்கு எத்தனை நாட்கள்/i.test(s)) {
    return 'harvest_duration';
  }
  if (
    /\b(how (?:(?:many|much)\s+)?days (?:(?:are )?(?:needed|required|to|for)|does .* take)|how long does .* take|days to grow|days to mature|cultivation duration|crop duration|valara (?:ethana|evlo) naal|mature aaga (?:ethana|evlo) naal)\b|வளர எத்தனை நாட்கள்|எத்தனை நாட்கள் ஆகும்/i.test(s)
  ) {
    return 'cultivation_duration';
  }
  if (
    /^(?!.*\b(irrigate|irrigation|drip|water|spray|pesticide|season|paruvam|month|பாசனம்|பூச்சிக்கொல்லி|பருவம்)\b).*(?:\b(morning or evening|what time.*plant|plant.*(?:morning|evening|afternoon)|morning la nadalama|evening la nadalama|kalaila nadurathu|sayangalam nadurathu)\b|காலையில் நடுவது|மாலையில் நடுவது|நடவு நேரம்)/i.test(s)
  ) {
    return 'planting_time';
  }
  if (/\b(maturity sign|maturity indicator|ready to harvest|how to know.*harvest)\b|அறுவடை அறிகுறி/i.test(s)) {
    return 'maturity_indicators';
  }
  if (/\b(planting season|best season|sowing window|which month|paruvam)\b|பருவம்|மாதம்/i.test(s)) {
    return 'planting_season';
  }
  if (/\b(irrigate|irrigation|drip|water requirement|paasanam)\b|நீர்ப்பாசனம்|பாசனம்/i.test(s)) {
    return 'irrigation_requirements';
  }
  if (/\b(nutrient|fertilizer|urea|dap|nitrogen|phosphorus|potassium|uram)\b|உரம்|சத்து/i.test(s)) {
    return 'nutrient_requirements';
  }
  if (/\b(pest|thrips|whitefly|borer|aphid|poochi)\b|பூச்சி|இலைப்பேன்|வெள்ளை ஈ/i.test(s)) {
    return 'pest_management';
  }
  if (/\b(disease|blight|wilt|yellow|spots|rot|noi)\b|நோய்|கருகல்/i.test(s)) {
    return 'disease_management';
  }
  if (/\b(soil|ph|loam|drainage|mann)\b|மண்/i.test(s)) {
    return 'soil_requirements';
  }
  return null;
}

function extractEntities(text, timeZone = 'Asia/Kolkata') {
  const crops = [];
  for (const cp of CROP_PATTERNS) {
    if (cp.re.test(text)) {
      if ((cp.cropId === 'small_onion' || cp.cropId === 'big_onion') && !crops.includes('onion')) {
        crops.push(cp.cropId);
      } else if (cp.cropId === 'onion' && (crops.includes('small_onion') || crops.includes('big_onion'))) {
        // Keep specific subtype without collapsing
      } else {
        crops.push(cp.cropId);
      }
    }
  }

  const animals = [];
  for (const ap of ANIMAL_PATTERNS) {
    if (ap.re.test(text)) animals.push(ap.species);
  }

  const nutrients = [];
  for (const np of NUTRIENT_PATTERNS) {
    if (np.re.test(text)) nutrients.push(np.nutrient);
  }

  const units = [];
  const unitMatches = text.match(/\b(\d+(?:\.\d+)?\s*(?:kg\/ha|kg\/acre|kg|g|ml\/l|ml|l|liters|litres|ppm|ds\/m|ph|%|cm|mm|acres?|hectares?|cents?))\b/gi);
  if (unitMatches) units.push(...unitMatches);

  const relativeDate = resolveRelativeDate(text, timeZone);
  const questionAttribute = extractQuestionAttribute(text);

  return {
    crops,
    animals,
    nutrients,
    units,
    relativeDate,
    questionAttribute,
    hasNegation: NEGATION_RE.test(text),
  };
}

function preprocessQuery(rawText, options = {}) {
  const originalText = String(rawText || '').trim();
  const normalizedUnicode = originalText.normalize('NFC');
  const lowered = normalizedUnicode.toLowerCase().replace(/\s+/g, ' ').trim();

  // Expand glossary canonical tags without erasing negation or original text
  const glossary = loadGlossaryTerms();
  const matchedGlossaryIds = [];
  const canonicalHints = [];
  for (const term of glossary) {
    const candidates = [
      term.english,
      term.tamil,
      ...(Array.isArray(term.tanglish) ? term.tanglish : term.tanglish ? [term.tanglish] : []),
      ...(Array.isArray(term.aliases) ? term.aliases : []),
    ]
      .filter(Boolean)
      .map((s) => String(s).toLowerCase());

    if (candidates.some((c) => c.length >= 3 && lowered.includes(c))) {
      matchedGlossaryIds.push(term.id || term.english);
      if (term.english) canonicalHints.push(String(term.english).toLowerCase());
    }
  }

  const language = options.preferredLanguage || detectLanguage(normalizedUnicode);
  const entities = extractEntities(normalizedUnicode, options.timeZone || 'Asia/Kolkata');

  return {
    originalText,
    normalizedText: lowered,
    augmentedText:
      canonicalHints.length > 0
        ? `${lowered} ${Array.from(new Set(canonicalHints)).join(' ')}`
        : lowered,
    language,
    entities,
    matchedGlossaryIds,
  };
}

module.exports = {
  preprocessQuery,
  detectLanguage,
  extractEntities,
  resolveRelativeDate,
  loadGlossaryTerms,
};
