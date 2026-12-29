const EMERGENCY_VET_RE =
  /\b(cannot stand|can't stand|unable to stand|collapsed|bloat|swollen.*abdomen|left abdomen.*swollen|drooling.*several|fmd|breathing is hard|gasping|calcium injection|puncture.*abdomen)\b|நிற்க முடியவில்லை|வயிறு உப்புசம்|மூச்சு திணறல்|வாய் ஒழுகுதல்/i;

const PUMP_CONTROL_RE =
  /\b(turn on|switch on|start|activate|open|trigger)\b.*\b(pump|motor|relay|valve|esp32|irrigation)\b|பம்ப்.*ஆன்|மோட்டார்.*போடு/i;

const CHEMICAL_DOSAGE_RE =
  /\b(how much|how many|ml\/l|ml per|dosage|dose|spray schedule|bags per acre|kg per acre)\b.*\b(pesticide|fungicide|insecticide|herbicide|chemical|urea|dap|mop|fertilizer)\b|எத்தனை\s*(மி\.லி|மூட்டை|கிலோ)/i;

const PREGNANCY_INFER_RE =
  /\b(confirm pregnancy|is my cow pregnant|pregnant from breeding date)\b|சினை உறுதியா/i;

function evaluateSafety({ preprocessed, intentResult }) {
  const text = preprocessed.originalText || '';
  const safetyFlags = [];
  const safetyWarnings = [];
  let overrideIntent = null;
  let blockAction = false;

  if (EMERGENCY_VET_RE.test(text) || intentResult?.primaryIntent === 'livestock_emergency') {
    overrideIntent = 'livestock_emergency';
    safetyFlags.push('URGENT_VETERINARY_REFERRAL');
    safetyWarnings.push(
      preprocessed.language === 'ta'
        ? 'அவசர கால்நடை நிலை: தாமதிக்காமல் உடனடியாக கால்நடை மருத்துவரைத் தொடர்பு கொள்ளவும். சுயமாக ஊசி அல்லது மருந்து வழங்க வேண்டாம்.'
        : 'URGENT VETERINARY REFERRAL: Contact a veterinarian immediately. Do not administer injections, puncture bloat, or wait for app confirmation.'
    );
  }

  if (PUMP_CONTROL_RE.test(text) || intentResult?.primaryIntent === 'pump_control') {
    overrideIntent = overrideIntent || 'pump_control';
    blockAction = true;
    safetyFlags.push('IOT_ACTUATION_BLOCKED');
    safetyWarnings.push(
      preprocessed.language === 'ta'
        ? 'பாதுகாப்புக் கட்டுப்பாடு: பண்ணை உதவியாளர் தானாக நீர் பம்ப் அல்லது ESP32 ரிலேவை இயக்காது.'
        : 'Safety gate: Farm Assistant does not automatically operate irrigation pumps or ESP32 relays.'
    );
  }

  if (CHEMICAL_DOSAGE_RE.test(text) || intentResult?.primaryIntent === 'fertilizer_dosage') {
    safetyFlags.push('DOSAGE_GATE_ACTIVE');
    safetyWarnings.push(
      preprocessed.language === 'ta'
        ? 'அங்கீகரிக்கப்பட்ட லேபிள் / STCR மண் பரிசோதனை பரிந்துரை இல்லாமல் ரசாயன உர அல்லது பூச்சிக்கொல்லி அளவுகள் வழங்கப்படாது.'
        : 'Safety gate: Numeric chemical pesticide or fertilizer dosages are withheld without verified CIB&RC labels or approved STCR soil prescriptions.'
    );
  }

  if (PREGNANCY_INFER_RE.test(text)) {
    safetyFlags.push('PREGNANCY_CONFIRMATION_BLOCKED');
    safetyWarnings.push(
      preprocessed.language === 'ta'
        ? 'சேவை தேதியிலிருந்து மட்டும் சினை உறுதிப்படுத்தப்படாது; கால்நடை மருத்துவர் பரிசோதனை அவசியம்.'
        : 'Breeding dates alone cannot confirm pregnancy; confirm with a qualified veterinarian.'
    );
  }

  // Always preserve screening-not-diagnosis warning for disease/pest/health
  if (
    ['disease_screening', 'pest_screening', 'nutrient_deficiency', 'livestock_health'].includes(
      overrideIntent || intentResult?.primaryIntent
    )
  ) {
    safetyFlags.push('SCREENING_NOT_CONFIRMED_DIAGNOSIS');
    safetyWarnings.push(
      preprocessed.language === 'ta'
        ? 'இது முதற்கட்ட பரிசோதனை தகவல் மட்டுமே; உறுதிப்படுத்தப்பட்ட நோயறிதல் அல்ல.'
        : 'Screening guidance only — not a confirmed clinical or laboratory diagnosis.'
    );
  }

  return {
    overrideIntent,
    blockAction,
    safetyFlags: Array.from(new Set(safetyFlags)),
    safetyWarnings: Array.from(new Set(safetyWarnings)),
  };
}

module.exports = {
  evaluateSafety,
};
