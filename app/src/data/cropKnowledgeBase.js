export const cropKnowledgeBase = {
  rice: {
    growthDays: 120,
    irrigationType: "Flood",
    soilType: "Clayey",
    en: {
      variety: "ADT 43 / IR64 / Ponni / BPT 5204",
      seedSource: "Tamil Nadu Agricultural University (TNAU) / State Dept",
      previousCropRecommendation: "Black Gram or Green Gram (Nitrogen fixation)",
      notes: "Requires continuous standing water for the first 30 days. High priority staple in Cauvery delta region.",
      initialCostDescription: "Includes high-yield seeds and initial nursery setup costs"
    },
    ta: {
      variety: "ஏடிடி 43 / ஐஆர் 64 / பொன்னி / பிபிடி 5204",
      seedSource: "தமிழ்நாடு வேளாண்மைப் பல்கலைக்கழகம் / வேளாண் துறை",
      previousCropRecommendation: "உளுந்து அல்லது பச்சைப்பயறு (நைட்ரஜன் நிலைநிறுத்தம்)",
      notes: "முதல் 30 நாட்களுக்கு தொடர்ந்து நீர் தேங்கியிருக்க வேண்டும். காவிரி டெல்டா பகுதியில் அதிக முன்னுரிமை பெறும் முக்கியப் பயிர்.",
      initialCostDescription: "அதிக மகசூல் தரும் விதைகள் மற்றும் நாற்றங்கால் அமைப்பதற்கான செலவுகள்"
    },
    initialCost: { amount: 8000, category: "seeds" }
  },
  paddy: {
    growthDays: 120,
    irrigationType: "Flood",
    soilType: "Clayey",
    en: {
      variety: "ADT 43 / IR64 / Ponni",
      seedSource: "Tamil Nadu Agricultural University (TNAU) / State Dept",
      previousCropRecommendation: "Black Gram or Green Gram",
      notes: "Requires continuous standing water for the first 30 days. High priority staple in Cauvery delta region.",
      initialCostDescription: "Includes high-yield seeds and initial nursery setup costs"
    },
    ta: {
      variety: "ஏடிடி 43 / ஐஆர் 64 / பொன்னி",
      seedSource: "தமிழ்நாடு வேளாண்மைப் பல்கலைக்கழகம் / வேளாண் துறை",
      previousCropRecommendation: "உளுந்து அல்லது பச்சைப்பயறு",
      notes: "முதல் 30 நாட்களுக்கு தொடர்ந்து நீர் தேங்கியிருக்க வேண்டும். காவிரி டெல்டா பகுதியில் அதிக முன்னுரிமை பெறும் முக்கியப் பயிர்.",
      initialCostDescription: "அதிக மகசூல் தரும் விதைகள் மற்றும் நாற்றங்கால் அமைப்பதற்கான செலவுகள்"
    },
    initialCost: { amount: 8000, category: "seeds" }
  },
  tomato: {
    growthDays: 110,
    irrigationType: "Drip",
    soilType: "Loamy",
    en: {
      variety: "Arka Rakshak / Pusa Ruby",
      seedSource: "Certified Seed Banks",
      previousCropRecommendation: "Marigold or Legumes (Avoid other nightshades)",
      notes: "Stake plants to prevent soil-borne diseases. Spray preventively for Early/Late Blight during humid weather.",
      initialCostDescription: "Hybrid seeds, nursery trays, and staking materials"
    },
    ta: {
      variety: "அர்கா ரக்‌ஷக் / பூசா ரூபி",
      seedSource: "சான்றளிக்கப்பட்ட விதை வங்கிகள்",
      previousCropRecommendation: "சாமந்தி அல்லது பயறு வகைகள் (மற்ற கத்தரி குடும்ப பயிர்களைத் தவிர்க்கவும்)",
      notes: "மண் மூலம் பரவும் நோய்களைத் தடுக்க செடிகளுக்கு முட்டுக்கொடுக்கவும். ஈரப்பதமான காலநிலையில் முன்/பிற்பருவ அழுகல் நோய்க்கு தடுப்பு மருந்து தெளிக்கவும்.",
      initialCostDescription: "வீரிய ஒட்டு விதைகள், நாற்றங்கால் தட்டுகள் மற்றும் முட்டுக்கொடுக்கும் பொருட்கள்"
    },
    initialCost: { amount: 12000, category: "seeds" }
  },
  chilli: {
    growthDays: 150,
    irrigationType: "Drip",
    soilType: "Loamy",
    en: {
      variety: "K 1 / PKM 1 / Hybrid varieties",
      seedSource: "Certified Seed Banks",
      previousCropRecommendation: "Sorghum or Pulses (Avoid Tomato/Brinjal)",
      notes: "Major cash crop in TN. Thrips and leaf curl virus are major threats; manage vectors proactively.",
      initialCostDescription: "Seedlings and mulching materials"
    },
    ta: {
      variety: "கே 1 / பி.கே.எம் 1 / வீரிய ஒட்டு வகைகள்",
      seedSource: "சான்றளிக்கப்பட்ட விதை வங்கிகள்",
      previousCropRecommendation: "சோளம் அல்லது பயறு வகைகள் (தக்காளி/கத்தரியைத் தவிர்க்கவும்)",
      notes: "தமிழகத்தில் முக்கிய பணப்பயிர். இலைப்பேன் மற்றும் இலை சுருட்டு வைரஸ் முக்கிய அச்சுறுத்தல்கள்; முன்கூட்டியே கட்டுப்படுத்தவும்.",
      initialCostDescription: "நாற்றுக்கள் மற்றும் மூடாக்கு பொருட்கள்"
    },
    initialCost: { amount: 15000, category: "seeds" }
  },
  groundnut: {
    growthDays: 105,
    irrigationType: "Sprinkler",
    soilType: "Sandy",
    en: {
      variety: "TMV 7 / VRI 2 / CO 6",
      seedSource: "Agriculture Co-op / TNAU",
      previousCropRecommendation: "Pearl Millet or Sorghum",
      notes: "Major oilseed in TN. Apply gypsum at pegging stage for better pod formation. Avoid heavy soils.",
      initialCostDescription: "Quality pods for seeds and basal gypsum application"
    },
    ta: {
      variety: "டி.எம்.வி 7 / வி.ஆர்.ஐ 2 / கோ 6",
      seedSource: "வேளாண் கூட்டுறவு / தமிழ்நாடு வேளாண்மைப் பல்கலைக்கழகம்",
      previousCropRecommendation: "கம்பு அல்லது சோளம்",
      notes: "தமிழகத்தில் முக்கிய எண்ணெய் வித்து. சிறந்த காய் பிடிப்பிற்கு ஜிப்சம் இடவும். களிமண்ணைத் தவிர்க்கவும்.",
      initialCostDescription: "தரமான விதைக்கடலை மற்றும் அடியுரமாக ஜிப்சம்"
    },
    initialCost: { amount: 12000, category: "seeds" }
  },
  banana: {
    growthDays: 330,
    irrigationType: "Drip",
    soilType: "Alluvial",
    en: {
      variety: "Grand Naine / Poovan / Robusta",
      seedSource: "Tissue Culture Labs (NRCB Trichy)",
      previousCropRecommendation: "Paddy or Sugarcane",
      notes: "Requires heavy potassium fertilization. Provide propping/support during bunch development to prevent wind damage.",
      initialCostDescription: "Tissue culture suckers and heavy basal manure"
    },
    ta: {
      variety: "கிராண்ட் நைன் / பூவன் / ரொபஸ்டா",
      seedSource: "திசு வளர்ப்பு ஆய்வகங்கள் (NRCB திருச்சி)",
      previousCropRecommendation: "நெல் அல்லது கரும்பு",
      notes: "அதிக பொட்டாசியம் உரம் தேவை. காற்று பாதிப்பைத் தடுக்க தார் வரும்போது முட்டுக்கொடுக்கவும்.",
      initialCostDescription: "திசு வளர்ப்பு கன்றுகள் மற்றும் அதிக அடியுரம்"
    },
    initialCost: { amount: 40000, category: "seeds" }
  },
  cotton: {
    growthDays: 160,
    irrigationType: "Drip",
    soilType: "Black Cotton",
    en: {
      variety: "Bt Cotton Hybrids (e.g., RCH 659)",
      seedSource: "Authorized Dealers / Seed Companies",
      previousCropRecommendation: "Soybean or Groundnut",
      notes: "Requires deep soil. Monitor closely for pink bollworm and whitefly. Avoid water stress during flowering.",
      initialCostDescription: "Bt Cotton seeds, basal fertilizers, and land prep"
    },
    ta: {
      variety: "பிடி பருத்தி வீரிய ஒட்டு ரகங்கள் (உ.ம்., ஆர்.சி.எச் 659)",
      seedSource: "அங்கீகரிக்கப்பட்ட விற்பனையாளர்கள் / விதை நிறுவனங்கள்",
      previousCropRecommendation: "சோயாபீன் அல்லது நிலக்கடலை",
      notes: "ஆழமான மண் தேவை. இளஞ்சிவப்பு காய்ப்புழு மற்றும் வெள்ளை ஈக்களை நெருக்கமாகக் கண்காணிக்கவும். பூக்கும் போது தண்ணீர் பற்றாக்குறையைத் தவிர்க்கவும்.",
      initialCostDescription: "பிடி பருத்தி விதைகள், அடியுரம் மற்றும் நிலம் தயாரிப்பு"
    },
    initialCost: { amount: 18000, category: "seeds" }
  },
  sugarcane: {
    growthDays: 365,
    irrigationType: "Flood",
    soilType: "Alluvial",
    en: {
      variety: "Co 0238 / Co 86032",
      seedSource: "Sugar Mill Nurseries",
      previousCropRecommendation: "Green Manure (Dhaincha)",
      notes: "Requires heavy fertilization and high water availability. Tie canes to prevent lodging during high winds.",
      initialCostDescription: "Seed setts, deep plowing, and basal fertilizers"
    },
    ta: {
      variety: "கோ 0238 / கோ 86032",
      seedSource: "சர்க்கரை ஆலை நாற்றங்கால்கள்",
      previousCropRecommendation: "பசுந்தாள் உரம் (தக்கைப்பூண்டு)",
      notes: "அதிக உரமும் அதிக நீரும் தேவை. பலத்த காற்றில் சாய்வதைத் தடுக்க கரும்புகளைக் கட்டவும்.",
      initialCostDescription: "விதைக் கரணைகள், ஆழ உழுதல் மற்றும் அடியுரம்"
    },
    initialCost: { amount: 35000, category: "seeds" }
  }
};

const fallbackCropData = {
  growthDays: 120,
  irrigationType: "Drip",
  soilType: "Loamy",
  en: {
    variety: "Standard Commercial Variety",
    seedSource: "Local Agricultural Co-op",
    previousCropRecommendation: "Legumes (for nitrogen fixation)",
    notes: "Monitor moisture levels carefully during early growth. Apply standard NPK fertilizer as per local guidelines.",
    initialCostDescription: "Initial seed and basic soil preparation costs"
  },
  ta: {
    variety: "நிலையான வணிக ரகம்",
    seedSource: "உள்ளூர் வேளாண் கூட்டுறவு",
    previousCropRecommendation: "பயறு வகைகள் (நைட்ரஜன் நிலைநிறுத்தம்)",
    notes: "ஆரம்பகால வளர்ச்சியின் போது ஈரப்பதத்தை கவனமாகக் கண்காணிக்கவும். உள்ளூர் வழிகாட்டுதல்களின்படி நிலையான என்பிகே (NPK) உரம் இடவும்.",
    initialCostDescription: "ஆரம்ப விதை மற்றும் அடிப்படை நிலம் தயாரிப்பு செலவுகள்"
  },
  initialCost: { amount: 5000, category: "seeds" }
};

export const getCropDetailsFromKB = (cropNameInput, language = 'en') => {
  if (!cropNameInput) return formatData(fallbackCropData, language);
  
  const normalizedInput = cropNameInput.toLowerCase().trim();
  const lang = language.startsWith('ta') ? 'ta' : 'en';
  
  if (cropKnowledgeBase[normalizedInput]) {
    return formatData(cropKnowledgeBase[normalizedInput], lang);
  }
  
  for (const key in cropKnowledgeBase) {
    if (normalizedInput.includes(key) || key.includes(normalizedInput)) {
      return formatData(cropKnowledgeBase[key], lang);
    }
  }
  
  return formatData(fallbackCropData, lang);
};

const formatData = (data, lang) => {
  const langData = data[lang] || data['en'];
  return {
    variety: langData.variety,
    growthDays: data.growthDays,
    seedSource: langData.seedSource,
    irrigationType: data.irrigationType, // Keeping this in English as it maps to <select> values in UI
    soilType: data.soilType, // Keeping this in English as it maps to <select> values in UI
    previousCropRecommendation: langData.previousCropRecommendation,
    notes: langData.notes,
    initialCost: {
      amount: data.initialCost.amount,
      category: data.initialCost.category,
      description: langData.initialCostDescription
    }
  };
};
