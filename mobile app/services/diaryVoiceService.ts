import { Platform } from 'react-native';
import type { CultivationCycle, DiaryCategory } from './farmModulesService';

export interface VoiceSuggestionResult {
  category: DiaryCategory;
  cycleId: string | null;
  cropName: string;
  dateIso: string;
}

export function isSpeechRecognitionAvailable(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return false;
  }
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface SpeechSessionHandle {
  stop: () => void;
  abort: () => void;
}

export function startWebSpeechRecognition(
  lang: 'en' | 'ta',
  callbacks: {
    onTranscript: (text: string, isFinal: boolean) => void;
    onError: (msg: string) => void;
    onEnd: () => void;
  }
): SpeechSessionHandle | null {
  if (!isSpeechRecognitionAvailable()) return null;
  const w = window as unknown as Record<string, any>;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;

  let accumulated = '';
  recognition.onresult = (event: any) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const res = event.results[i];
      const txt = res[0]?.transcript || '';
      if (res.isFinal) {
        accumulated = `${accumulated} ${txt}`.trim();
      } else {
        interim = `${interim} ${txt}`.trim();
      }
    }
    const combined = `${accumulated} ${interim}`.trim();
    callbacks.onTranscript(combined, !interim);
  };

  recognition.onerror = (event: any) => {
    callbacks.onError(String(event?.error || 'speech_error'));
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  try {
    recognition.start();
  } catch {
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {}
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {}
    },
  };
}

export function suggestDiaryFieldsFromTranscript(
  transcript: string,
  cycles: CultivationCycle[]
): VoiceSuggestionResult {
  const text = transcript.toLowerCase();

  let category: DiaryCategory = 'observation';
  if (
    /irrigat|water|drip|sprinkler|pump|தண்ணீர்|நீர்ப்பாசனம்|பாசனம்|சொட்டு/.test(text)
  ) {
    category = 'irrigation';
  } else if (
    /fertil|urea|npk|compost|manure|dap|potash|உரம்|தொழுவுரம்|யூரியா/.test(text)
  ) {
    category = 'fertilizer';
  } else if (
    /harvest|yield|picked|reap|அறுவடை|மகசூல்/.test(text)
  ) {
    category = 'harvest';
  } else if (
    /plant|sow|seed|transplant|நடவு|விதை|நட்டேன்/.test(text)
  ) {
    category = 'planting';
  } else if (
    /pest|disease|blight|worm|spot|yellow|wilt|issue|problem|பூச்சி|நோய்|புழு|வாடல்|பிரச்சனை/.test(
      text
    )
  ) {
    category = 'issue';
  } else if (
    /memory|photo|sunset|harvest day|நினைவு|புகைப்படம்/.test(text)
  ) {
    category = 'memory';
  } else if (
    /plough|weed|tractor|spray|prune|clean|உழவு|களை|பணி/.test(text)
  ) {
    category = 'activity';
  }

  let matchedCycleId: string | null = null;
  let matchedCropName = '';
  const cropKeywords: Array<{ key: string; pattern: RegExp }> = [
    { key: 'onion', pattern: /onion|வெங்காயம்/ },
    { key: 'tomato', pattern: /tomato|தக்காளி/ },
    { key: 'potato', pattern: /potato|உருளை/ },
    { key: 'turmeric', pattern: /turmeric|மஞ்சள்/ },
    { key: 'carrot', pattern: /carrot|கேரட்/ },
    { key: 'garlic', pattern: /garlic|பூண்டு/ },
  ];

  for (const ck of cropKeywords) {
    if (ck.pattern.test(text)) {
      const match =
        cycles.find(
          (c) =>
            (c.status === 'active' || c.status === 'harvesting') &&
            c.cropName.toLowerCase().includes(ck.key)
        ) || cycles.find((c) => c.cropName.toLowerCase().includes(ck.key));
      if (match) {
        matchedCycleId = match.cycleId;
        matchedCropName = match.cropName;
      } else {
        matchedCropName = ck.key.charAt(0).toUpperCase() + ck.key.slice(1);
      }
      break;
    }
  }

  const now = new Date();
  if (/yesterday|நேற்று/.test(text)) {
    now.setDate(now.getDate() - 1);
  }

  return {
    category,
    cycleId: matchedCycleId,
    cropName: matchedCropName,
    dateIso: now.toISOString(),
  };
}
