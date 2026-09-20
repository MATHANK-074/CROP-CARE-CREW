// Basic translation dictionary for static task templates
const TA_DICT = {
  // Categories/Descriptions
  "FERTILIZATION SCHEDULED": "உரமிடுதல் திட்டமிடப்பட்டுள்ளது",
  "PEST & DISEASE INSPECTION": "பூச்சி மற்றும் நோய் ஆய்வு",
  "WEED MANAGEMENT": "களை மேலாண்மை",
  "IRRIGATION NEEDED": "நீர்ப்பாசனம் தேவை",
  "HARVEST PREPARATION": "அறுவடை தயாரிப்பு",
  "GENERAL MAINTENANCE": "பொது பராமரிப்பு",
  
  // Titles
  "Weekly pest inspection - ": "வாராந்திர பூச்சி ஆய்வு - ",
  "Remove weeds around ": "களைகளை அகற்றவும் - ",
  "URGENT - Water ": "அவசரம் - தண்ணீர் பாய்ச்சவும் - ",
  "Water ": "தண்ணீர் பாய்ச்சவும் - ",
  "Check soil moisture for ": "மண் ஈரப்பதத்தை சரிபார்க்கவும் - ",
  "Apply fertilizer to ": "உரம் இடவும் - ",
  "Review harvest plans for ": "அறுவடை திட்டங்களை மதிப்பாய்வு செய்யவும் - ",
  
  // Crop Names
  "Brinjal (Eggplant)": "கத்தரிக்காய்",
  "Tomato": "தக்காளி",
  "Corn": "சோளம்",
  "Rice": "அரிசி"
};

function translateString(text, lang) {
  if (!lang || !lang.startsWith('ta') || !text) return text;
  
  // Direct match
  if (TA_DICT[text]) return TA_DICT[text];
  
  // Template match
  let translatedText = text;
  for (const [eng, tam] of Object.entries(TA_DICT)) {
    if (eng.endsWith(" - ") || eng.endsWith(" ")) {
      if (translatedText.startsWith(eng)) {
        let remainder = translatedText.substring(eng.length);
        // Try to translate the crop name in the remainder
        if (TA_DICT[remainder]) {
          remainder = TA_DICT[remainder];
        }
        return tam + remainder;
      }
    }
    // Replace crop names within the string
    if (translatedText.includes(eng) && !eng.endsWith(" ") && !eng.endsWith(" - ")) {
       translatedText = translatedText.replace(new RegExp(eng.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), tam);
    }
  }
  
  return translatedText;
}

export async function translateTaskContent(task, targetLocale, sourceLocale = 'en') {
  if (targetLocale === sourceLocale || !targetLocale.startsWith('ta')) return task;
  
  return {
    ...task,
    displayTitle: translateString(task.title, targetLocale),
    displayDescription: translateString(task.description, targetLocale),
    cropName: translateString(task.crop?.name || task.cropName, targetLocale)
  };
}

export async function translateTasksBatch(tasks, targetLocale, sourceLocale = 'en') {
  if (!Array.isArray(tasks) || tasks.length === 0) return tasks;
  if (targetLocale === sourceLocale || !targetLocale.startsWith('ta')) return tasks;
  
  return tasks.map(task => {
    const displayTitle = translateString(task.title, targetLocale);
    
    // For description, we specifically translate the first line which is used as the category
    let displayDescription = task.description;
    if (displayDescription) {
      const parts = displayDescription.split('\n');
      if (parts.length > 0) {
        // Strip emojis for translation matching
        let cleanFirstLine = parts[0].replace(/[🚿🌱🔍🌾🌿🚜📅📊💡🎯⏰📋]/g, '').trim();
        let translatedFirstLine = translateString(cleanFirstLine, targetLocale);
        // Re-add emoji logic if necessary, or just replace the line
        parts[0] = parts[0].replace(cleanFirstLine, translatedFirstLine);
        displayDescription = parts.join('\n');
      }
    }
    
    return {
      ...task,
      displayTitle,
      displayDescription,
      cropName: translateString(task.crop?.name || task.cropName, targetLocale)
    };
  });
}
