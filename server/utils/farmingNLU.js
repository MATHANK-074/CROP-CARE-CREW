/**
 * Farming NLU Engine - Offline Natural Language Understanding
 * 
 * A lightweight, fully offline intent detection and response generation engine
 * for the farming assistant chatbot. Uses keyword scoring, pattern matching,
 * and entity extraction — no external API or model required.
 * 
 * Supports:
 * - Intent classification with confidence scoring
 * - Entity extraction (crop names, locations, quantities)
 * - Contextual response generation
 * - Tamil keyword fallback support
 */

// ─── INTENT DEFINITIONS ──────────────────────────────────────────────
// Each intent has keywords (weighted), patterns (regex), and response templates.

const INTENTS = {
  ADD_CROP: {
    keywords: ['add', 'plant', 'grow', 'start', 'sow', 'begin', 'new crop', 'cultivate'],
    patterns: [
      /(?:add|plant|grow|sow|start|cultivate)\s+(?:a\s+)?(\w+)/i,
      /(?:add|plant|grow|sow)\s+(?:a\s+)?(\w+)\s+(?:crop|plant|variety)/i,
      /(?:i\s+want\s+to\s+)?(?:add|plant|grow)\s+(\w+)/i,
    ],
    entityName: 'cropName',
    responses: {
      needInput: "🌱 I'd love to help you add a crop! Which crop would you like to plant? For example: 'Add tomato' or 'Plant rice'.",
      confirm: (crop) => `🌱 Sure! I'll add **${crop}** to your farm right away.`,
    }
  },

  REMOVE_CROP: {
    keywords: ['remove', 'delete', 'harvest', 'stop', 'get rid', 'clear'],
    patterns: [
      /(?:remove|delete|harvest|clear)\s+(?:the\s+)?(?:my\s+)?(\w+)/i,
      /(?:get\s+rid\s+of)\s+(?:my\s+)?(\w+)/i,
    ],
    entityName: 'cropName',
    responses: {
      needInput: "🗑️ Which crop would you like to remove from your farm?",
      confirm: (crop) => `🗑️ I'll remove **${crop}** from your farm.`,
    }
  },

  LIST_CROPS: {
    keywords: ['show', 'list', 'my crops', 'all crops', 'what crops', 'current crops', 'farm status', 'view crops'],
    patterns: [
      /(?:show|list|view|display|get)\s+(?:me\s+)?(?:all\s+)?(?:my\s+)?crops/i,
      /what\s+(?:crops|plants)\s+(?:do\s+i\s+have|are\s+on)/i,
      /my\s+(?:crops|farm|plants)/i,
      /farm\s+status/i,
    ],
    entityName: null,
    responses: {
      confirm: () => "📋 Let me fetch your crop list...",
    }
  },

  GET_WEATHER: {
    keywords: ['weather', 'rain', 'temperature', 'forecast', 'climate', 'humidity', 'sunny', 'cloudy'],
    patterns: [
      /weather\s+(?:in|for|at|of)\s+([\w\s]+)/i,
      /(?:in|for|at)\s+([\w\s]+)\s+weather/i,
      /(?:what(?:'s| is)?\s+the\s+)?weather/i,
      /(?:will|is)\s+it\s+rain/i,
      /(?:temperature|forecast|humidity)\s+(?:in|for|at)?\s*([\w\s]*)/i,
    ],
    entityName: 'location',
    responses: {
      needInput: "🌤️ I can check the weather for you! Please specify a location, e.g., 'Weather in Mumbai'.",
      confirm: (loc) => `🌤️ Checking weather for **${loc}**...`,
    }
  },

  CREATE_TASK: {
    keywords: ['create task', 'add task', 'new task', 'remind', 'reminder', 'schedule', 'todo', 'to-do', 'to do'],
    patterns: [
      /(?:create|add|new|make)\s+(?:a\s+)?task\s+(?:to\s+)?(.+)/i,
      /(?:remind|reminder)\s+(?:me\s+)?(?:to\s+)?(.+)/i,
      /(?:schedule|plan)\s+(.+)/i,
    ],
    entityName: 'taskTitle',
    responses: {
      needInput: "📝 What task would you like to create? For example: 'Create task to water tomatoes'.",
      confirm: (task) => `📝 Creating task: **${task}**`,
    }
  },

  LIST_TASKS: {
    keywords: ['show tasks', 'my tasks', 'list tasks', 'pending tasks', 'today tasks', 'upcoming tasks', 'task list'],
    patterns: [
      /(?:show|list|view|get|display)\s+(?:me\s+)?(?:my\s+)?(?:all\s+)?tasks/i,
      /(?:what|which)\s+tasks/i,
      /tasks?\s+(?:for\s+)?(?:today|upcoming|pending|all)/i,
      /(?:today(?:'s)?|upcoming|pending)\s+tasks/i,
    ],
    entityName: 'status',
    responses: {
      confirm: (status) => `📋 Fetching your ${status || 'all'} tasks...`,
    }
  },

  COMPLETE_TASK: {
    keywords: ['complete task', 'done task', 'finish task', 'mark done', 'mark complete', 'completed'],
    patterns: [
      /(?:complete|finish|done|mark\s+(?:as\s+)?(?:done|complete))\s+task\s+(\w+)/i,
      /task\s+(\w+)\s+(?:is\s+)?(?:done|complete|finished)/i,
    ],
    entityName: 'taskId',
    responses: {
      needInput: "✅ Which task did you complete? You can say the task number or name.",
      confirm: (id) => `✅ Marking task **${id}** as complete...`,
    }
  },

  LIST_ACTIVITIES: {
    keywords: ['activities', 'activity log', 'show activities', 'farming activities', 'activity history'],
    patterns: [
      /(?:show|list|view|get)\s+(?:me\s+)?activities?\s+(?:for\s+)?(\w+)?/i,
      /(\w+)\s+activities/i,
      /activity\s+(?:log|history|list)/i,
    ],
    entityName: 'cropName',
    responses: {
      confirm: (crop) => `📊 Fetching activities${crop ? ` for **${crop}**` : ''}...`,
    }
  },

  ADD_ACTIVITY: {
    keywords: ['record activity', 'add activity', 'applied fertilizer', 'watered', 'sprayed', 'pruned'],
    patterns: [
      /(?:record|add|log|create)\s+(?:an?\s+)?activity\s+(.+)\s+for\s+(\w+)/i,
      /(?:applied|used)\s+(.+)\s+(?:to|on|for)\s+(?:my\s+)?(\w+)/i,
      /(?:watered|sprayed|pruned|fertilized)\s+(?:my\s+)?(\w+)/i,
    ],
    entityName: 'activityInfo',
    responses: {
      needInput: "📊 What activity would you like to record? For example: 'Applied NPK fertilizer to tomatoes'.",
      confirm: (info) => `📊 Recording activity: **${info}**`,
    }
  },

  GET_MARKET_PRICES: {
    keywords: ['price', 'prices', 'market', 'cost', 'rate', 'selling price', 'market price', 'mandi'],
    patterns: [
      /(?:price|market|cost|rate)s?\s+(?:of|for)\s+(\w+)/i,
      /(\w+)\s+(?:price|market|cost|rate)s?/i,
      /(?:check|get|show|what(?:'s| is| are)?)\s+(?:the\s+)?(?:market\s+)?(?:price|rate)s?\s+(?:of|for)\s+(\w+)/i,
      /(?:how\s+much\s+(?:is|are|does))\s+(\w+)/i,
    ],
    entityName: 'cropName',
    responses: {
      needInput: "💰 Which crop's market price would you like to check? For example: 'Price of tomato'.",
      confirm: (crop) => `💰 Checking market prices for **${crop}**...`,
    }
  },

  GREETING: {
    keywords: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'namaste', 'vanakkam'],
    patterns: [
      /^(?:hi|hello|hey|namaste|vanakkam)[\s!.]*$/i,
      /good\s+(?:morning|afternoon|evening|day)/i,
    ],
    entityName: null,
    responses: {
      confirm: () => {
        const greetings = [
          "🌱 Hello! I'm your farming assistant. How can I help you today?\n\nYou can ask me to:\n• 🌾 Show your crops\n• ➕ Add a new crop\n• 🌤️ Check weather\n• 📝 Manage tasks\n• 💰 Check market prices\n• 📊 Record activities",
          "👋 Hi there, farmer! Ready to help you with your farm. What would you like to do?",
          "🌾 Welcome! I'm here to assist with all your farming needs. Try asking 'show my crops' or 'weather in your city'.",
        ];
        return greetings[Math.floor(Math.random() * greetings.length)];
      }
    }
  },

  HELP: {
    keywords: ['help', 'what can you do', 'commands', 'how to', 'guide', 'options', 'menu', 'features'],
    patterns: [
      /(?:what\s+can\s+you\s+do|help\s+me|how\s+(?:to|do\s+i)|show\s+(?:me\s+)?(?:commands|options|menu|features))/i,
      /^help[\s!?]*$/i,
    ],
    entityName: null,
    responses: {
      confirm: () => `🤖 Here's what I can help you with:\n
🌱 **Crop Management**
• "Add tomato to my farm"
• "Show me all my crops"
• "Remove corn from my farm"

🌤️ **Weather**
• "What's the weather in Mumbai?"
• "Will it rain today?"

📝 **Task Management**
• "Create task to water plants"
• "Show my tasks for today"
• "Complete task 1"

📊 **Activities**
• "Record fertilizer activity for tomatoes"
• "Show activities for rice"

💰 **Market Prices**
• "Check tomato prices"
• "What are current market rates?"

💬 Just type naturally — I'll understand!`
    }
  },

  FARMING_ADVICE: {
    keywords: ['advice', 'tip', 'suggest', 'recommend', 'best', 'when to', 'how to grow', 'soil', 'pest', 'disease', 'irrigat', 'fertiliz', 'organic'],
    patterns: [
      /(?:how\s+(?:to|do\s+i))\s+(?:grow|plant|care|protect|irrigate|fertilize)\s+(\w+)/i,
      /(?:best|good|ideal)\s+(?:time|season|soil|method)\s+(?:to|for)\s+(\w+)/i,
      /(?:pest|disease|insect|weed)\s+(?:control|management|problem)/i,
      /(?:tips?|advice|suggest(?:ion)?s?)\s+(?:for|on|about)\s+(?:farming|agriculture|(\w+))/i,
    ],
    entityName: 'topic',
    responses: {
      confirm: (topic) => {
        const tips = {
          default: "🌾 **General Farming Tips:**\n\n1. 💧 Water early morning or late evening to reduce evaporation\n2. 🧪 Test your soil pH regularly (ideal: 6.0-7.0 for most crops)\n3. 🐛 Inspect crops weekly for pests — early detection saves harvests\n4. 🌿 Rotate crops each season to maintain soil health\n5. 📅 Keep a farming journal to track what works\n\nAsk me about a specific crop for tailored advice!",
          tomato: "🍅 **Tomato Growing Tips:**\n\n• Plant in well-drained soil with pH 6.0-6.8\n• Need 6-8 hours of direct sunlight\n• Water deeply but avoid wetting leaves\n• Stake or cage plants for support\n• Apply NPK fertilizer every 2 weeks\n• Watch for early blight and hornworms",
          rice: "🌾 **Rice Growing Tips:**\n\n• Requires standing water (5-10 cm) during growing\n• Ideal temperature: 25-35°C\n• Transplant seedlings at 20-25 days\n• Apply nitrogen fertilizer in 3 splits\n• Drain field 2 weeks before harvest\n• Watch for stem borers and blast disease",
          wheat: "🌾 **Wheat Growing Tips:**\n\n• Sow in October-November (Rabi season)\n• Ideal soil: well-drained loamy\n• Irrigation at crown root, tillering, flowering stages\n• Apply DAP at sowing, urea in splits\n• Harvest when grains are hard and golden\n• Watch for rust and loose smut",
        };
        const key = topic ? topic.toLowerCase() : 'default';
        return tips[key] || tips.default;
      }
    }
  },

  THANK_YOU: {
    keywords: ['thank', 'thanks', 'thankyou', 'thank you', 'great', 'awesome', 'perfect', 'nice', 'good job', 'well done'],
    patterns: [
      /(?:thank|thanks|thankyou|thank\s+you)/i,
      /(?:great|awesome|perfect|excellent|wonderful)\s*(?:job|work|thanks)?/i,
    ],
    entityName: null,
    responses: {
      confirm: () => {
        const replies = [
          "😊 You're welcome! Happy farming! 🌱",
          "🙏 Glad I could help! Let me know if you need anything else.",
          "😊 Always here to help! Happy to assist with your farm anytime.",
          "🌾 My pleasure! Wishing you a great harvest!",
        ];
        return replies[Math.floor(Math.random() * replies.length)];
      }
    }
  },
};

// ─── TAMIL KEYWORD MAP ───────────────────────────────────────────────
// Maps common Tamil farming words to English equivalents for intent matching

const TAMIL_KEYWORDS = {
  'பயிர்': 'crop', 'பண்ணை': 'farm', 'நீர்': 'water', 'மண்': 'soil',
  'வானிலை': 'weather', 'வேலை': 'task', 'செடி': 'plant', 'விதை': 'seed',
  'உரம்': 'fertilizer', 'அறுவடை': 'harvest', 'தக்காளி': 'tomato',
  'வெங்காயம்': 'onion', 'நெல்': 'rice', 'கோதுமை': 'wheat',
  'சோளம்': 'corn', 'காட்டு': 'show', 'செய்': 'do',
  'சேர்க்க': 'add', 'நீக்கு': 'remove', 'விலை': 'price',
  'என்ன': 'what', 'எப்படி': 'how', 'எங்கே': 'where',
  'உதவி': 'help', 'வணக்கம்': 'hello',
};

// ─── CROP NAME DICTIONARY ────────────────────────────────────────────
// Common crop names for entity extraction

const KNOWN_CROPS = [
  'tomato', 'rice', 'wheat', 'corn', 'maize', 'potato', 'onion', 'cotton',
  'sugarcane', 'soybean', 'groundnut', 'peanut', 'sunflower', 'mustard',
  'brinjal', 'eggplant', 'chili', 'pepper', 'okra', 'ladyfinger',
  'cauliflower', 'cabbage', 'carrot', 'radish', 'spinach', 'peas',
  'beans', 'lentil', 'chickpea', 'mango', 'banana', 'coconut',
  'turmeric', 'ginger', 'garlic', 'cucumber', 'watermelon', 'pumpkin',
  'lettuce', 'beetroot', 'coriander', 'mint', 'basil', 'tea', 'coffee',
  'cashew', 'rubber', 'jute', 'tobacco', 'sesame', 'millet', 'ragi',
  'jowar', 'bajra', 'barley', 'oats', 'apple', 'grape', 'guava', 'papaya',
  'pomegranate', 'strawberry', 'lemon', 'orange', 'drumstick', 'moringa',
];

// ─── STOPWORDS ───────────────────────────────────────────────────────
const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'am', 'be', 'been',
  'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'could', 'should', 'may', 'might', 'shall', 'can', 'to', 'of', 'in',
  'for', 'on', 'at', 'by', 'with', 'from', 'up', 'about', 'into',
  'through', 'during', 'before', 'after', 'above', 'below', 'between',
  'out', 'off', 'over', 'under', 'again', 'further', 'then', 'once',
  'here', 'there', 'when', 'where', 'why', 'how', 'all', 'each',
  'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such',
  'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too',
  'very', 's', 't', 'just', 'don', 'now', 'i', 'me', 'my', 'mine',
  'we', 'our', 'you', 'your', 'he', 'she', 'it', 'they', 'them',
  'this', 'that', 'these', 'those', 'and', 'but', 'or', 'if', 'while',
  'as', 'until', 'because', 'also', 'please', 'want', 'need', 'like',
]);


// ─── CORE NLU FUNCTIONS ──────────────────────────────────────────────

/**
 * Classify user message into an intent with confidence score
 * @param {string} message - The user's message (already translated if Tamil)
 * @returns {{ intent: string, confidence: number, entities: Object }}
 */
function classifyIntent(message) {
  const lowerMessage = message.toLowerCase().trim();
  const words = lowerMessage.split(/\s+/).filter(w => !STOPWORDS.has(w));

  let bestIntent = null;
  let bestScore = 0;

  for (const [intentName, intentDef] of Object.entries(INTENTS)) {
    let score = 0;

    // 1. Keyword matching (each keyword hit = +2 points)
    for (const keyword of intentDef.keywords) {
      if (lowerMessage.includes(keyword.toLowerCase())) {
        score += 2;
        // Bonus for multi-word keyword matches
        if (keyword.includes(' ')) score += 1;
      }
    }

    // 2. Pattern matching (regex hit = +5 points, strongest signal)
    for (const pattern of intentDef.patterns) {
      if (pattern.test(lowerMessage)) {
        score += 5;
        break; // One pattern match is enough
      }
    }

    // 3. Word overlap with keywords (partial matches = +0.5 each)
    for (const word of words) {
      for (const keyword of intentDef.keywords) {
        if (keyword.includes(word) || word.includes(keyword.split(' ')[0])) {
          score += 0.5;
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIntent = intentName;
    }
  }

  // Normalize confidence to 0-1 range
  const confidence = Math.min(bestScore / 10, 1.0);

  // Extract entities
  const entities = bestIntent ? extractEntities(lowerMessage, bestIntent) : {};

  return {
    intent: bestScore >= 1.5 ? bestIntent : 'UNKNOWN',
    confidence,
    entities,
    rawScore: bestScore,
  };
}

/**
 * Extract entities from the message based on the detected intent
 */
function extractEntities(message, intentName) {
  const entities = {};
  const intentDef = INTENTS[intentName];
  if (!intentDef) return entities;

  // Try pattern-based extraction
  for (const pattern of intentDef.patterns) {
    const match = message.match(pattern);
    if (match && match[1]) {
      let value = match[1].trim();
      // Clean out stop/noise words from extracted entity
      value = value.replace(/\b(crop|plant|variety|please|farm|my|the|a|an)\b/gi, '').trim();
      if (value && value.length > 1) {
        entities[intentDef.entityName || 'value'] = value;
        break;
      }
    }
  }

  // Crop name extraction from known dictionary
  if (['ADD_CROP', 'REMOVE_CROP', 'GET_MARKET_PRICES', 'LIST_ACTIVITIES', 'ADD_ACTIVITY'].includes(intentName)) {
    if (!entities.cropName) {
      for (const crop of KNOWN_CROPS) {
        if (message.toLowerCase().includes(crop)) {
          entities.cropName = crop;
          break;
        }
      }
    }
  }

  // Location extraction for weather
  if (intentName === 'GET_WEATHER') {
    const locPatterns = [
      /(?:in|for|at|of)\s+([\w\s]{2,25}?)(?:\?|$|\.)/i,
      /weather\s+([\w\s]{2,25}?)(?:\?|$|\.)/i,
    ];
    for (const p of locPatterns) {
      const m = message.match(p);
      if (m && m[1]) {
        let loc = m[1].trim().replace(/\b(weather|forecast|today|tomorrow)\b/gi, '').trim();
        if (loc.length > 1) {
          entities.location = loc.charAt(0).toUpperCase() + loc.slice(1);
          break;
        }
      }
    }
  }

  // Task status extraction
  if (intentName === 'LIST_TASKS') {
    if (message.includes('today')) entities.status = 'today';
    else if (message.includes('upcoming')) entities.status = 'upcoming';
    else if (message.includes('completed') || message.includes('done') || message.includes('finished')) entities.status = 'completed';
    else entities.status = 'all';
  }

  return entities;
}

/**
 * Generate the appropriate action string and response for detected intent
 * @param {{ intent: string, confidence: number, entities: Object }} classification
 * @returns {{ actionString: string|null, message: string }}
 */
function generateResponse(classification) {
  const { intent, confidence, entities } = classification;
  const intentDef = INTENTS[intent];

  // Unknown / low confidence
  if (!intentDef || intent === 'UNKNOWN' || confidence < 0.15) {
    return {
      actionString: null,
      message: "🌱 I'm your farming assistant! I can help you with:\n\n" +
        "• 🌾 **Crops**: 'show my crops', 'add tomato'\n" +
        "• 🌤️ **Weather**: 'weather in Delhi'\n" +
        "• 📝 **Tasks**: 'show my tasks', 'create task'\n" +
        "• 💰 **Prices**: 'tomato price'\n" +
        "• 📊 **Activities**: 'show activities'\n\n" +
        "Just type naturally — I'll understand! 😊"
    };
  }

  // Intents that don't produce backend actions (greeting, help, thanks, advice)
  if (['GREETING', 'HELP', 'THANK_YOU', 'FARMING_ADVICE'].includes(intent)) {
    const topicOrEntity = entities.topic || entities.cropName || null;
    return {
      actionString: null,
      message: intentDef.responses.confirm(topicOrEntity)
    };
  }

  // Intents that map to backend actions
  let actionString = null;
  let responseMessage = '';

  switch (intent) {
    case 'ADD_CROP': {
      const crop = entities.cropName || entities.value;
      if (crop) {
        actionString = `ADD_CROP(${crop})`;
        responseMessage = intentDef.responses.confirm(crop);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    case 'REMOVE_CROP': {
      const crop = entities.cropName || entities.value;
      if (crop) {
        actionString = `REMOVE_CROP(${crop})`;
        responseMessage = intentDef.responses.confirm(crop);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    case 'LIST_CROPS': {
      actionString = 'LIST_CROPS()';
      responseMessage = intentDef.responses.confirm();
      break;
    }
    case 'GET_WEATHER': {
      const loc = entities.location || entities.value || '';
      actionString = `GET_WEATHER(${loc})`;
      if (loc) {
        responseMessage = intentDef.responses.confirm(loc);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    case 'CREATE_TASK': {
      const title = entities.taskTitle || entities.value;
      if (title) {
        actionString = `CREATE_TASK(${title})`;
        responseMessage = intentDef.responses.confirm(title);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    case 'LIST_TASKS': {
      const status = entities.status || 'all';
      actionString = `LIST_TASKS(${status})`;
      responseMessage = intentDef.responses.confirm(status);
      break;
    }
    case 'COMPLETE_TASK': {
      const id = entities.taskId || entities.value;
      if (id) {
        actionString = `COMPLETE_TASK(${id})`;
        responseMessage = intentDef.responses.confirm(id);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    case 'LIST_ACTIVITIES': {
      const crop = entities.cropName || entities.value || '';
      actionString = `LIST_ACTIVITIES(${crop})`;
      responseMessage = intentDef.responses.confirm(crop);
      break;
    }
    case 'ADD_ACTIVITY': {
      const info = entities.activityInfo || entities.value;
      const crop = entities.cropName;
      if (info && crop) {
        actionString = `ADD_ACTIVITY(${crop}, ${info})`;
        responseMessage = intentDef.responses.confirm(`${info} for ${crop}`);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    case 'GET_MARKET_PRICES': {
      const crop = entities.cropName || entities.value || '';
      actionString = `GET_MARKET_PRICES(${crop})`;
      if (crop) {
        responseMessage = intentDef.responses.confirm(crop);
      } else {
        responseMessage = intentDef.responses.needInput;
      }
      break;
    }
    default:
      responseMessage = intentDef.responses.confirm ? intentDef.responses.confirm() : "I'll try to help with that.";
  }

  return { actionString, message: responseMessage };
}

/**
 * Main entry point — process a message and return NLU result
 * @param {string} message - User message (English or translated)
 * @returns {{ intent: string, confidence: number, entities: Object, actionString: string|null, message: string }}
 */
function processMessage(message) {
  const classification = classifyIntent(message);
  const response = generateResponse(classification);

  return {
    ...classification,
    ...response,
  };
}

module.exports = {
  processMessage,
  classifyIntent,
  generateResponse,
  extractEntities,
  KNOWN_CROPS,
  TAMIL_KEYWORDS,
};
