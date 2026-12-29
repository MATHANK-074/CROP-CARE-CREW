import type { CultivationCycle, IrrigationLog, SoilTestRecord } from './farmModulesService';
import type { FarmRecord } from '../types/location';
import type { FarmWeatherSnapshot } from '../types/weather';

export const LITERS_PER_MM_PER_ACRE = 4046.8564224;
export const LITERS_PER_CUBIC_METER = 1000;

export function cubicMetersToLiters(m3: number): number {
  return Math.round(m3 * LITERS_PER_CUBIC_METER * 100) / 100;
}

export function mmDepthOverAcresToLiters(mm: number, acres: number): number {
  return Math.round(mm * acres * LITERS_PER_MM_PER_ACRE * 100) / 100;
}

export type IrrigationAssessmentState =
  | 'recommended'
  | 'not_required'
  | 'rain_expected'
  | 'moisture_required'
  | 'insufficient';

export interface CropIrrigationAssessment {
  state: IrrigationAssessmentState;
  labelEn: string;
  labelTa: string;
  reasonEn: string;
  reasonTa: string;
  weatherNoteEn: string;
  weatherNoteTa: string;
  missingInfoEn: string | null;
  missingInfoTa: string | null;
  evidenceSource: string;
  lastIrrigationDate: string | null;
}

export function assessCropIrrigation(params: {
  cycle: CultivationCycle;
  farm: FarmRecord | null;
  logs: IrrigationLog[];
  latestSoil: SoilTestRecord | null;
  weather: FarmWeatherSnapshot | null;
}): CropIrrigationAssessment {
  const { cycle, farm, logs, latestSoil, weather } = params;

  const cropLogs = logs.filter(
    (l) =>
      l.cycleId === cycle.cycleId ||
      (l.cropName && l.cropName.toLowerCase() === cycle.cropName.toLowerCase())
  );
  const lastLog = cropLogs[0] || null;
  const lastIrrigationDate = lastLog?.date || null;

  const rainToday = weather?.todayForecast?.precipMm ?? null;
  const rainProb = weather?.todayForecast?.rainChancePct ?? null;
  const tempC = weather?.current?.tempC ?? null;
  const moisture = typeof latestSoil?.moisturePercent === 'number' ? latestSoil.moisturePercent : null;

  const hoursSinceLast = lastIrrigationDate
    ? (Date.now() - new Date(lastIrrigationDate).getTime()) / 3_600_000
    : null;

  // 1. Rain expected in forecast -> reassessment needed
  if ((rainToday !== null && rainToday >= 5) || (rainProb !== null && rainProb >= 60)) {
    return {
      state: 'rain_expected',
      labelEn: 'Rain expected — reassessment needed',
      labelTa: 'மழை எதிர்பார்க்கப்படுகிறது — மறுபரிசீலனை தேவை',
      reasonEn:
        'Forecast indicates significant rainfall today. Check field drainage and soil moisture before watering.',
      reasonTa:
        'இன்று மழை பெய்ய வாய்ப்புள்ளதால் நீர்ப்பாசனம் செய்வதற்கு முன் மண் ஈரப்பதத்தைச் சரிபார்க்கவும்.',
      weatherNoteEn: `Forecast rain: ${rainToday ?? 0} mm (${rainProb ?? '—'}% probability)`,
      weatherNoteTa: `மழை கணிப்பு: ${rainToday ?? 0} மி.மீ (${rainProb ?? '—'}%)`,
      missingInfoEn: moisture === null ? 'No recent soil moisture measurement recorded.' : null,
      missingInfoTa: moisture === null ? 'சமீபத்திய மண் ஈரப்பதம் பதிவு செய்யப்படவில்லை.' : null,
      evidenceSource: 'TNAU Agritech Portal — Weather-based Irrigation Advisory',
      lastIrrigationDate,
    };
  }

  // 2. Irrigated very recently (< 24h) -> may not be required
  if (hoursSinceLast !== null && hoursSinceLast < 24) {
    return {
      state: 'not_required',
      labelEn: 'Irrigation may not be required',
      labelTa: 'தற்போது நீர்ப்பாசனம் தேவையில்லாமல் இருக்கலாம்',
      reasonEn: `Watering was recorded within the last ${Math.max(1, Math.round(hoursSinceLast))} hours.`,
      reasonTa: `கடந்த ${Math.max(1, Math.round(hoursSinceLast))} மணி நேரத்திற்குள் நீர்ப்பாசனம் பதிவு செய்யப்பட்டுள்ளது.`,
      weatherNoteEn:
        tempC != null
          ? `Current temperature: ${Math.round(tempC)}°C`
          : 'Weather snapshot unavailable.',
      weatherNoteTa:
        tempC != null
          ? `தற்போதைய வெப்பநிலை: ${Math.round(tempC)}°C`
          : 'வானிலை தகவல் இல்லை.',
      missingInfoEn: null,
      missingInfoTa: null,
      evidenceSource: 'Farm Irrigation History & TNAU Moisture Conservation Guidance',
      lastIrrigationDate,
    };
  }

  // 3. Soil moisture measurement available
  if (moisture !== null) {
    if (moisture >= 55) {
      return {
        state: 'not_required',
        labelEn: 'Irrigation may not be required',
        labelTa: 'தற்போது நீர்ப்பாசனம் தேவையில்லாமல் இருக்கலாம்',
        reasonEn: `Recorded soil moisture (${moisture}%) indicates adequate moisture at last check.`,
        reasonTa: `பதிவான மண் ஈரப்பதம் (${moisture}%) போதுமான ஈரப்பதம் உள்ளதைக் காட்டுகிறது.`,
      weatherNoteEn: tempC != null ? `Temp: ${Math.round(tempC)}°C` : 'Weather unavailable',
      weatherNoteTa: tempC != null ? `வெப்பநிலை: ${Math.round(tempC)}°C` : 'வானிலை தகவல் இல்லை',
        missingInfoEn: null,
        missingInfoTa: null,
        evidenceSource: 'Recorded Soil Moisture & ICAR Irrigation Guidelines',
        lastIrrigationDate,
      };
    }
    if (moisture <= 25) {
      return {
        state: 'recommended',
        labelEn: 'Irrigation recommended',
        labelTa: 'நீர்ப்பாசனம் பரிந்துரைக்கப்படுகிறது',
        reasonEn: `Recorded soil moisture (${moisture}%) is low and no significant rain is forecast.`,
        reasonTa: `பதிவான மண் ஈரப்பதம் (${moisture}%) குறைவாக உள்ளது; மழை வாய்ப்பும் குறைவு.`,
      weatherNoteEn: tempC != null ? `Temp: ${Math.round(tempC)}°C` : 'Weather unavailable',
      weatherNoteTa: tempC != null ? `வெப்பநிலை: ${Math.round(tempC)}°C` : 'வானிலை தகவல் இல்லை',
        missingInfoEn:
          !farm?.waterResources?.irrigationMethods?.length
            ? 'Set irrigation method in farm water profile for efficiency guidance.'
            : null,
        missingInfoTa:
          !farm?.waterResources?.irrigationMethods?.length
            ? 'பண்ணை நீர் சுயவிவரத்தில் நீர்ப்பாசன முறையைச் சேர்க்கவும்.'
            : null,
        evidenceSource: 'TNAU Water Technology Centre — Critical Stage & Moisture Thresholds',
        lastIrrigationDate,
      };
    }
  }

  // 4. Missing soil moisture & no recent irrigation -> never mark urgent blindly; request assessment
  if (moisture === null && lastLog === null) {
    return {
      state: 'insufficient',
      labelEn: 'Insufficient information',
      labelTa: 'போதுமான தகவல் இல்லை',
      reasonEn:
        'No irrigation history or soil moisture measurement is recorded yet. Check field soil moisture before watering.',
      reasonTa:
        'நீர்ப்பாசன வரலாறு அல்லது மண் ஈரப்பதம் இன்னும் பதிவு செய்யப்படவில்லை. வயல் ஈரப்பதத்தைச் சரிபார்க்கவும்.',
      weatherNoteEn: tempC != null ? `Temp: ${Math.round(tempC)}°C` : 'Weather unavailable',
      weatherNoteTa: tempC != null ? `வெப்பநிலை: ${Math.round(tempC)}°C` : 'வானிலை தகவல் இல்லை',
      missingInfoEn: 'Record soil moisture or your first irrigation event.',
      missingInfoTa: 'மண் ஈரப்பதம் அல்லது முதல் நீர்ப்பாசனத்தைப் பதிவு செய்யவும்.',
      evidenceSource: 'KrishiGuard Evidence-First Irrigation Protocol',
      lastIrrigationDate: null,
    };
  }

  return {
    state: 'moisture_required',
    labelEn: 'Soil moisture assessment required',
    labelTa: 'மண் ஈரப்பத ஆய்வு தேவை',
    reasonEn:
      'Inspect root-zone soil moisture before irrigating to avoid over-watering or water stress.',
    reasonTa:
      'அதிக நீர் அல்லது வறட்சியைத் தவிர்க்க வேர் பகுதி மண் ஈரப்பதத்தைச் சரிபார்க்கவும்.',
    weatherNoteEn: tempC != null ? `Temp: ${Math.round(tempC)}°C` : 'Weather unavailable',
    weatherNoteTa: tempC != null ? `வெப்பநிலை: ${Math.round(tempC)}°C` : 'வானிலை தகவல் இல்லை',
    missingInfoEn: moisture === null ? 'No recent soil moisture reading.' : null,
    missingInfoTa: moisture === null ? 'சமீபத்திய மண் ஈரப்பத அளவீடு இல்லை.' : null,
    evidenceSource: 'TNAU / ICAR Field Moisture Feel Assessment',
    lastIrrigationDate,
  };
}
