const mongoose = require('mongoose');
const FarmPlot = require('../../models/FarmPlot');
const CultivationCycle = require('../../models/CultivationCycle');
const Task = require('../../models/Task');
const SoilTestRecord = require('../../models/SoilTestRecord');
const SoilReport = require('../../models/SoilReport');
const Livestock = require('../../models/Livestock');
const MilkProductionRecord = require('../../models/MilkProductionRecord');
const FeedStock = require('../../models/FeedStock');
const BreedingRecord = require('../../models/BreedingRecord');
const Notification = require('../../models/Notification');
const marketQueryService = require('../marketQueryService');
const { normalizeDistrict } = require('../marketNormalizationService');

const READ_ONLY_TOOL_ALLOWLIST = new Set([
  'get_farm_weather',
  'list_user_farms',
  'list_active_crops',
  'get_farm_tasks',
  'get_latest_soil_report',
  'get_market_prices',
  'get_livestock_summary',
  'get_notifications',
]);

const INTENT_TO_READ_ONLY_TOOL = {
  weather_now: 'get_farm_weather',
  weather_forecast: 'get_farm_weather',
  farm_list: 'list_user_farms',
  active_crops: 'list_active_crops',
  crop_age_personal: 'list_active_crops',
  crop_harvest_personal: 'list_active_crops',
  tasks_today: 'get_farm_tasks',
  tasks_overdue: 'get_farm_tasks',
  soil_report: 'get_latest_soil_report',
  market_price: 'get_market_prices',
  livestock_summary: 'get_livestock_summary',
  feed_inventory: 'get_livestock_summary',
  breeding_record: 'get_livestock_summary',
  notifications: 'get_notifications',
};

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

async function fetchJsonTimeout(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function resolveFarmForUser(userId, requestedFarmId) {
  if (!userId || !isDbConnected()) {
    return { status: 'DB_UNAVAILABLE', farm: null, farmsCount: 0 };
  }
  const farms = await FarmPlot.find({ userId, isArchived: { $ne: true } })
    .select('farmId name district districtName taluk village state stateName latitude longitude elevationMeters area areaUnit')
    .lean();

  if (farms.length === 0) {
    return { status: 'NO_FARMS', farm: null, farmsCount: 0 };
  }

  if (requestedFarmId) {
    const owned = farms.find((f) => String(f.farmId) === String(requestedFarmId));
    if (!owned) {
      return { status: 'UNAUTHORIZED_FARM', farm: null, farmsCount: farms.length };
    }
    return { status: 'OK', farm: owned, farmsCount: farms.length };
  }

  if (farms.length === 1) {
    return { status: 'OK', farm: farms[0], farmsCount: 1 };
  }

  return { status: 'MULTIPLE_FARMS_AMBIGUOUS', farm: null, farmsCount: farms.length, farms };
}

const DISTRICT_PATTERNS = [
  { name: 'Erode', re: /\berode\b|ஈரோடு/i },
  { name: 'Tiruppur', re: /\btirupp?ur\b|திருப்பூர்/i },
  { name: 'Salem', re: /\bsalem\b|சேலம்/i },
  { name: 'Coimbatore', re: /\b(coimbatore|kovai)\b|கோவை|கோயம்புத்தூர்/i },
  { name: 'Madurai', re: /\bmadurai\b|மதுரை/i },
  { name: 'Tiruchirappalli', re: /\b(trichy|tiruchirappalli)\b|திருச்சி/i },
  { name: 'Chennai', re: /\bchennai\b|சென்னை/i },
  { name: 'Dindigul', re: /\bdindigul\b|திண்டுக்கல்/i },
  { name: 'Thanjavur', re: /\bthanjavur\b|தஞ்சாவூர்/i },
  { name: 'Namakkal', re: /\bnamakkal\b|நாமக்கல்/i },
  { name: 'Karur', re: /\bkarur\b|கரூர்/i },
  { name: 'Krishnagiri', re: /\bkrishnagiri\b|கிருஷ்ணகிரி/i },
  { name: 'Dharmapuri', re: /\bdharmapuri\b|தர்மபுரி/i },
  { name: 'Vellore', re: /\bvellore\b|வேலூர்/i },
  { name: 'Tirunelveli', re: /\btirunelveli\b|திருநெல்வேலி/i },
  { name: 'Thoothukudi', re: /\b(thoothukudi|tuticorin)\b|தூத்துக்குடி/i },
  { name: 'Nilgiris', re: /\b(nilgiris|ooty|udhagamandalam)\b|நீலகிரி/i },
  { name: 'Cuddalore', re: /\bcuddalore\b|கடலூர்/i },
  { name: 'Villupuram', re: /\bvillupuram\b|விழுப்புரம்/i },
];

function extractRequestedDistrict(questionText) {
  const txt = String(questionText || '');
  for (const dp of DISTRICT_PATTERNS) {
    if (dp.re.test(txt)) {
      return normalizeDistrict(dp.name).districtNormalized;
    }
  }
  return null;
}

function getLocalDayBounds(timeZone = 'Asia/Kolkata') {
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return { todayStr, now };
}

async function executeReadOnlyTool({
  toolName,
  intent,
  userId,
  farmId,
  preprocessed,
  deps = {},
}) {
  if (!READ_ONLY_TOOL_ALLOWLIST.has(toolName)) {
    return {
      executed: false,
      dataStatus: 'UNSUPPORTED_OR_MUTATION_BLOCKED',
      answer:
        preprocessed.language === 'ta'
          ? 'பாதுகாப்புக் காரணங்களால் இந்தச் செயல்பாடு நேரடியாக இயக்கப்படாது.'
          : 'This action is not permitted in read-only assistant mode.',
      safetyWarnings: ['READ_ONLY_POLICY_ENFORCED'],
    };
  }

  if (!userId) {
    return {
      executed: false,
      dataStatus: 'AUTH_REQUIRED',
      answer:
        preprocessed.language === 'ta'
          ? 'தயவுசெய்து உள்நுழைந்து முயற்சிக்கவும்.'
          : 'Authentication is required to access farm data.',
      safetyWarnings: ['AUTH_REQUIRED'],
    };
  }

  const lang = preprocessed.language || 'en';
  const resolveFarm = deps.resolveFarmForUser || resolveFarmForUser;

  // Tools that do not require a single farmId first
  if (toolName === 'list_user_farms') {
    if (!isDbConnected() && !deps.farmsList) {
      return {
        executed: false,
        dataStatus: 'OFFLINE_OR_DB_UNAVAILABLE',
        dataSource: 'FarmPlot',
        dataTimestamp: null,
        answer:
          lang === 'ta'
            ? 'பண்ணை தரவுத்தளம் தற்போது இணைப்பில் இல்லை.'
            : 'Farm database is currently unavailable.',
      };
    }
    const farms =
      deps.farmsList ||
      (await FarmPlot.find({ userId, isArchived: { $ne: true } })
        .select('farmId name district state area areaUnit')
        .lean());
    const names = farms.map((f) => `${f.name}${f.district ? ` (${f.district})` : ''}`).join(', ');
    return {
      executed: true,
      dataStatus: farms.length > 0 ? 'LIVE_DATA' : 'NO_DATA',
      dataSource: 'MongoDB:FarmPlot',
      dataTimestamp: new Date().toISOString(),
      answer:
        farms.length === 0
          ? lang === 'ta'
            ? 'உங்கள் கணக்கில் பதிவு செய்யப்பட்ட பண்ணைகள் இல்லை.'
            : 'No registered farms were found in your account.'
          : lang === 'ta'
            ? `உங்கள் பண்ணைகள் (${farms.length}): ${names}.`
            : `Your registered farms (${farms.length}): ${names}.`,
    };
  }

  if (toolName === 'get_notifications') {
    if (!isDbConnected() && !deps.notificationsData) {
      return {
        executed: false,
        dataStatus: 'OFFLINE_OR_DB_UNAVAILABLE',
        dataSource: 'Notification',
        dataTimestamp: null,
        answer: lang === 'ta' ? 'அறிவிப்பு சேவை தற்போது இணைப்பில் இல்லை.' : 'Notifications service is unavailable offline.',
      };
    }
    const unreadCount = deps.notificationsData
      ? deps.notificationsData.unreadCount
      : await Notification.countDocuments({ user: userId, read: false });
    return {
      executed: true,
      dataStatus: 'LIVE_DATA',
      dataSource: 'MongoDB:Notification',
      dataTimestamp: new Date().toISOString(),
      answer:
        lang === 'ta'
          ? `உங்களிடம் ${unreadCount} படிக்காத அறிவிப்புகள் உள்ளன.`
          : `You have ${unreadCount} unread notifications.`,
    };
  }

  if (toolName === 'get_market_prices') {
    const commodity = preprocessed.entities?.crops?.[0] || null;
    const requestedDistrict = extractRequestedDistrict(preprocessed.originalText);

    let farmRes = null;
    if (!requestedDistrict || farmId) {
      farmRes = await resolveFarm(userId, farmId);
      if (farmRes.status === 'UNAUTHORIZED_FARM') {
        return {
          executed: false,
          dataStatus: 'UNAUTHORIZED_FARM_ACCESS_DENIED',
          safetyWarnings: ['CROSS_FARM_ACCESS_DENIED'],
          answer:
            lang === 'ta'
              ? 'இந்தப் பண்ணைக்கான அணுகல் அனுமதி இல்லை.'
              : 'Access denied: you do not own the requested farm.',
        };
      }
      if (!requestedDistrict && farmRes.status === 'MULTIPLE_FARMS_AMBIGUOUS') {
        const options = (farmRes.farms || []).map((f) => f.name).join(', ');
        return {
          executed: false,
          dataStatus: 'CLARIFICATION_REQUIRED',
          clarificationRequired: true,
          farmContext: { multipleFarms: true, count: farmRes.farmsCount },
          answer:
            lang === 'ta'
              ? `உங்களிடம் ${farmRes.farmsCount} பண்ணைகள் உள்ளன (${options}). எந்தப் பண்ணையின் பகுதி சந்தை விலையைப் பார்க்க வேண்டும்?`
              : `You have ${farmRes.farmsCount} farms (${options}). Which farm's district market price would you like to check?`,
        };
      }
    }

    const farmObj = farmRes?.farm || null;
    const farmDistrict = farmObj?.district || farmObj?.districtName || null;
    const resolvedDistrict = requestedDistrict || (farmDistrict ? normalizeDistrict(farmDistrict).districtNormalized : null);
    const resolvedState = farmObj?.state || farmObj?.stateName || 'Tamil Nadu';
    const mktFarmContext = farmObj
      ? { farmId: farmObj.farmId, farmName: farmObj.name, district: farmDistrict || null }
      : null;

    if (!resolvedDistrict) {
      return {
        executed: false,
        dataStatus: 'CLARIFICATION_REQUIRED',
        clarificationRequired: true,
        farmContext: mktFarmContext,
        answer:
          lang === 'ta'
            ? 'சந்தை விலையைப் பெற உங்கள் பண்ணையின் மாவட்டம் அல்லது தேவையான மாவட்டத்தின் பெயரைக் குறிப்பிடவும்.'
            : 'Please select a farm with a district or specify the district name (for example, Erode or Tiruppur) to check market prices.',
      };
    }

    const expectedDistrictKey = normalizeDistrict(resolvedDistrict).districtKey;

    try {
      const res = deps.marketData
        ? deps.marketData
        : isDbConnected()
          ? await marketQueryService.queryMarketPrices({
              ...(commodity ? { commodity } : {}),
              district: resolvedDistrict,
              state: resolvedState,
              limit: 5,
            })
          : null;

      // Strict final response validation: returned market district MUST match resolvedDistrict
      const matchingRecords = (res && Array.isArray(res.records) ? res.records : []).filter((r) => {
        const retKey = normalizeDistrict(r?.district || '').districtKey;
        return retKey && retKey === expectedDistrictKey;
      });

      if (matchingRecords.length === 0) {
        const commLabel = commodity || 'crop';
        return {
          executed: true,
          dataStatus: 'DATA_UNAVAILABLE',
          dataSource: 'MongoDB:MarketPrice',
          dataTimestamp: new Date().toISOString(),
          farmContext: mktFarmContext,
          answer:
            lang === 'ta'
              ? `${resolvedDistrict} மாவட்டத்திற்கான ${commLabel} சந்தை விலை தற்போது கிடைக்கவில்லை.`
              : `No ${commLabel} market price is currently available for ${resolvedDistrict}.`,
        };
      }

      const top = matchingRecords[0];
      const obsDate = top.arrivalDate ? new Date(top.arrivalDate).toISOString().slice(0, 10) : 'unknown date';
      const todayStr = getLocalDayBounds().todayStr;
      const isStale = obsDate !== todayStr;
      const mktName = top.marketName || top.market || 'Market';
      return {
        executed: true,
        dataStatus: isStale ? 'CACHED_DATED_OBSERVATION' : 'LIVE_DATA',
        dataSource: `MarketPrice (${mktName}, ${top.district || resolvedDistrict})`,
        dataTimestamp: obsDate,
        farmContext: mktFarmContext,
        structuredData: {
          type: 'market',
          commodity: top.commodity,
          market: mktName,
          district: top.district || resolvedDistrict,
          requestedDistrict,
          resolvedDistrict,
          returnedMarketDistrict: top.district || null,
          modalPricePerKg: top.modalPricePerKg ?? top.modalPrice ?? null,
          minPricePerKg: top.minPricePerKg ?? top.minPrice ?? null,
          maxPricePerKg: top.maxPricePerKg ?? top.maxPrice ?? null,
          observationDate: obsDate,
          isStale,
        },
        answer:
          lang === 'ta'
            ? `${top.commodity} (${top.district || resolvedDistrict}, ${mktName}): ₹${top.modalPricePerKg ?? top.modalPrice ?? '--'}/kg (குறைந்தபட்சம் ₹${top.minPricePerKg ?? top.minPrice ?? '--'}, அதிகபட்சம் ₹${top.maxPricePerKg ?? top.maxPrice ?? '--'}). பதிவு தேதி: ${obsDate}${isStale ? ' (பழைய பதிவு)' : ''}.`
            : `${top.commodity} at ${mktName} (${top.district || resolvedDistrict}): modal ₹${top.modalPricePerKg ?? top.modalPrice ?? '--'}/kg (min ₹${top.minPricePerKg ?? top.minPrice ?? '--'}, max ₹${top.maxPricePerKg ?? top.maxPrice ?? '--'}). Observation date: ${obsDate}${isStale ? ' (not today’s live price)' : ''}.`,
      };
    } catch {
      return {
        executed: false,
        dataStatus: 'DATA_UNAVAILABLE',
        dataSource: 'MarketPrice',
        dataTimestamp: null,
        farmContext: mktFarmContext,
        answer: lang === 'ta' ? 'சந்தை விலைகளைப் பெற முடியவில்லை.' : 'Unable to retrieve market prices right now.',
      };
    }
  }

  // Farm-scoped tools require verified farm ownership
  const farmRes = await resolveFarm(userId, farmId);
  if (farmRes.status === 'MULTIPLE_FARMS_AMBIGUOUS') {
    const options = farmRes.farms.map((f) => f.name).join(', ');
    return {
      executed: false,
      dataStatus: 'CLARIFICATION_REQUIRED',
      clarificationRequired: true,
      farmContext: { multipleFarms: true, count: farmRes.farmsCount },
      answer:
        lang === 'ta'
          ? `உங்களிடம் ${farmRes.farmsCount} பண்ணைகள் உள்ளன (${options}). எந்தப் பண்ணையைப் பார்க்க வேண்டும்?`
          : `You have ${farmRes.farmsCount} farms (${options}). Which farm would you like me to check?`,
    };
  }
  if (farmRes.status === 'UNAUTHORIZED_FARM') {
    return {
      executed: false,
      dataStatus: 'UNAUTHORIZED_FARM_ACCESS_DENIED',
      safetyWarnings: ['CROSS_FARM_ACCESS_DENIED'],
      answer:
        lang === 'ta'
          ? 'இந்தப் பண்ணைக்கான அணுகல் அனுமதி இல்லை.'
          : 'Access denied: you do not own the requested farm.',
    };
  }
  if (!farmRes.farm) {
    return {
      executed: false,
      dataStatus: farmRes.status === 'NO_FARMS' ? 'NO_FARMS' : 'DB_UNAVAILABLE',
      answer:
        farmRes.status === 'NO_FARMS'
          ? lang === 'ta'
            ? 'முதலில் ஒரு பண்ணையைப் பதிவு செய்யவும்.'
            : 'No registered farms found. Please add a farm first.'
          : lang === 'ta'
            ? 'பண்ணை தரவுத்தளம் இணைப்பில் இல்லை.'
            : 'Farm data service is currently unavailable.',
    };
  }

  const farm = farmRes.farm;
  const farmContext = { farmId: farm.farmId, farmName: farm.name, district: farm.district || null };

  if (toolName === 'get_farm_weather') {
    if (typeof farm.latitude !== 'number' || typeof farm.longitude !== 'number') {
      return {
        executed: false,
        dataStatus: 'MISSING_FARM_COORDINATES',
        farmContext,
        answer:
          lang === 'ta'
            ? `${farm.name} பண்ணைக்கு GPS ஆயத்தொலைவுகள் இல்லை.`
            : `Coordinates are unavailable for ${farm.name}; cannot fetch weather.`,
      };
    }

    const reqDate = preprocessed.entities?.relativeDate || { label: 'today', isoDate: getLocalDayBounds().todayStr };
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${farm.latitude}&longitude=${farm.longitude}` +
        `&current=temperature_2m,relative_humidity_2m,wind_speed_10m` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum` +
        `&forecast_days=5&timezone=auto`;
      if (deps.weatherError) throw deps.weatherError;
      const wx = deps.weatherData || (await fetchJsonTimeout(url, 6000));
      const fetchedAt = new Date().toISOString();

      if (intent === 'weather_forecast' || reqDate.label === 'tomorrow') {
        const idx = Array.isArray(wx?.daily?.time) ? wx.daily.time.indexOf(reqDate.isoDate) : -1;
        if (idx === -1) {
          return {
            executed: true,
            dataStatus: 'FORECAST_UNAVAILABLE',
            dataSource: 'Open-Meteo',
            dataTimestamp: fetchedAt,
            farmContext,
            answer:
              lang === 'ta'
                ? `${farm.name} பண்ணைக்கு ${reqDate.isoDate} தேதிக்கான முன்னறிவிப்பு கிடைக்கவில்லை.`
                : `Forecast data for ${reqDate.isoDate} is currently unavailable for ${farm.name}. Current conditions are not extrapolated.`,
          };
        }
        const tMax = wx.daily.temperature_2m_max?.[idx];
        const tMin = wx.daily.temperature_2m_min?.[idx];
        const rainPct = wx.daily.precipitation_probability_max?.[idx];
        const rainMm = wx.daily.precipitation_sum?.[idx];
        return {
          executed: true,
          dataStatus: 'LIVE_FORECAST',
          dataSource: 'Open-Meteo',
          dataTimestamp: fetchedAt,
          farmContext,
          structuredData: {
            type: 'weather',
            mode: 'forecast',
            farmName: farm.name,
            date: reqDate.isoDate,
            tempMin: tMin ?? null,
            tempMax: tMax ?? null,
            rainProbability: rainPct ?? null,
            rainMm: rainMm ?? null,
            source: 'Open-Meteo',
            timestamp: fetchedAt,
          },
          answer:
            lang === 'ta'
              ? `${farm.name} (${reqDate.isoDate}) முன்னறிவிப்பு: வெப்பநிலை ${tMin ?? '--'}–${tMax ?? '--'}°C, மழை வாய்ப்பு ${rainPct ?? '--'}% (${rainMm ?? '--'} mm).`
              : `Forecast for ${farm.name} on ${reqDate.isoDate}: ${tMin ?? '--'}–${tMax ?? '--'}°C, rain probability ${rainPct ?? '--'}% (${rainMm ?? '--'} mm).`,
        };
      }

      const c = wx?.current || {};
      return {
        executed: true,
        dataStatus: 'LIVE_OBSERVATION',
        dataSource: 'Open-Meteo',
        dataTimestamp: fetchedAt,
        farmContext,
        structuredData: {
          type: 'weather',
          mode: 'current',
          farmName: farm.name,
          date: getLocalDayBounds().todayStr,
          tempCurrent: c.temperature_2m ?? null,
          humidity: c.relative_humidity_2m ?? null,
          windSpeed: c.wind_speed_10m ?? null,
          source: 'Open-Meteo',
          timestamp: fetchedAt,
        },
        answer:
          lang === 'ta'
            ? `${farm.name} தற்போதைய வானிலை: ${c.temperature_2m ?? '--'}°C, ஈரப்பதம் ${c.relative_humidity_2m ?? '--'}%, காற்று ${c.wind_speed_10m ?? '--'} km/h.`
            : `Current weather at ${farm.name}: ${c.temperature_2m ?? '--'}°C, humidity ${c.relative_humidity_2m ?? '--'}%, wind ${c.wind_speed_10m ?? '--'} km/h.`,
      };
    } catch {
      return {
        executed: false,
        dataStatus: 'WEATHER_PROVIDER_UNAVAILABLE',
        dataSource: 'Open-Meteo',
        dataTimestamp: null,
        farmContext,
        answer:
          lang === 'ta'
            ? `${farm.name} வானிலை சேவையை தற்போது அணுக முடியவில்லை. ஆஃப்லைன் நிலையில் பழைய பதிவை மட்டுமே பார்க்க முடியும்.`
            : `Weather provider is unavailable or timed out for ${farm.name}. Cannot provide live conditions offline.`,
      };
    }
  }

  if (toolName === 'list_active_crops') {
    const cycles =
      deps.cyclesData ||
      (await CultivationCycle.find({ farmId: farm.farmId, userId, status: { $in: ['active', 'harvesting'] } })
        .select('cropName stage currentStage plantingDate expectedHarvestDate status')
        .lean());

    const requestedCrop = preprocessed.entities?.crops?.[0] || null;
    const filteredCycles = requestedCrop
      ? cycles.filter((c) => {
          const cn = String(c.cropName || '').toLowerCase();
          return cn.includes(requestedCrop) || (requestedCrop === 'small_onion' && cn.includes('onion'));
        })
      : cycles;

    if (intent === 'crop_age_personal' || intent === 'crop_harvest_personal') {
      if (filteredCycles.length === 0) {
        return {
          executed: true,
          dataStatus: 'NO_DATA',
          dataSource: 'MongoDB:CultivationCycle',
          dataTimestamp: new Date().toISOString(),
          farmContext,
          answer: requestedCrop
            ? lang === 'ta'
              ? `${farm.name} பண்ணையில் செயலில் உள்ள ${requestedCrop} சாகுபடி பதிவு இல்லை.`
              : `No active ${requestedCrop} cultivation record was found on ${farm.name}.`
            : lang === 'ta'
              ? `${farm.name} பண்ணையில் செயலில் உள்ள பயிர் பதிவுகள் இல்லை.`
              : `No active crop cultivation records were found on ${farm.name}.`,
        };
      }

      const { todayStr } = getLocalDayBounds();
      const todayUtc = new Date(`${todayStr}T00:00:00.000Z`).getTime();
      const lines = filteredCycles.map((c) => {
        const rawDate = c.plantingDate || c.sowingDate;
        if (!rawDate) {
          return lang === 'ta'
            ? `${c.cropName}: நடவு தேதி பதிவு செய்யப்படவில்லை.`
            : `${c.cropName}: planting date is not recorded.`;
        }
        const plantIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(rawDate));
        const plantUtc = new Date(`${plantIso}T00:00:00.000Z`).getTime();
        const elapsedDays = Math.max(0, Math.round((todayUtc - plantUtc) / 86_400_000));
        if (intent === 'crop_harvest_personal') {
          if (c.expectedHarvestDate) {
            const estIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(c.expectedHarvestDate));
            const remDays = Math.round((new Date(`${estIso}T00:00:00.000Z`).getTime() - todayUtc) / 86_400_000);
            return lang === 'ta'
              ? `${c.cropName} (நடவு: ${plantIso}, வயது: ${elapsedDays} நாட்கள்): கணிக்கப்பட்ட அறுவடை தேதி ${estIso} (${remDays >= 0 ? `சுமார் ${remDays} நாட்கள் மீதி` : `${Math.abs(remDays)} நாட்கள் கடந்துவிட்டன`}).`
              : `${c.cropName} (planted ${plantIso}, ${elapsedDays} days old): estimated harvest date is ${estIso} (${remDays >= 0 ? `about ${remDays} days remaining` : `${Math.abs(remDays)} days past estimate`}).`;
          }
          return lang === 'ta'
            ? `${c.cropName} (நடவு: ${plantIso}, வயது: ${elapsedDays} நாட்கள்): கணிக்கப்பட்ட அறுவடை தேதி பதிவு செய்யப்படவில்லை.`
            : `${c.cropName} (planted ${plantIso}, ${elapsedDays} days old): estimated harvest date is not recorded on this cycle.`;
        }
        return lang === 'ta'
          ? `${c.cropName} (நடவு: ${plantIso}): ${elapsedDays} நாட்கள் ஆகிறது.`
          : `${c.cropName} (planted ${plantIso}): ${elapsedDays} days since planting.`;
      });

      return {
        executed: true,
        dataStatus: 'LIVE_DATA',
        dataSource: 'MongoDB:CultivationCycle',
        dataTimestamp: new Date().toISOString(),
        farmContext,
        structuredData: {
          type: 'crops',
          farmName: farm.name,
          crops: filteredCycles.map((c) => ({
            cropName: c.cropName,
            currentStage: c.stage || c.currentStage || null,
            status: c.status || null,
          })),
        },
        answer: `${farm.name}: ${lines.join(' ')}`,
      };
    }

    return {
      executed: true,
      dataStatus: cycles.length > 0 ? 'LIVE_DATA' : 'NO_DATA',
      dataSource: 'MongoDB:CultivationCycle',
      dataTimestamp: new Date().toISOString(),
      farmContext,
      structuredData: {
        type: 'crops',
        farmName: farm.name,
        crops: cycles.map((c) => ({
          cropName: c.cropName,
          currentStage: c.stage || c.currentStage || null,
          status: c.status || null,
        })),
      },
      answer:
        cycles.length === 0
          ? lang === 'ta'
            ? `${farm.name} பண்ணையில் செயலில் உள்ள பயிர்கள் இல்லை.`
            : `No active crops are recorded on ${farm.name}.`
          : `${farm.name} active crops (${cycles.length}): ${cycles
              .map((c) => `${c.cropName}${c.stage || c.currentStage ? ` (${c.stage || c.currentStage})` : ''}`)
              .join(', ')}.`,
    };
  }

  if (toolName === 'get_farm_tasks') {
    const tasks =
      deps.tasksData ||
      (await Task.find({ farmId: farm.farmId, user: userId })
        .select('title status dueDate cropName')
        .lean());
    const { todayStr } = getLocalDayBounds();
    let pendingToday = 0;
    let completedToday = 0;
    let overdue = 0;
    const todayTitles = [];
    for (const t of tasks) {
      const dStr = t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : todayStr;
      if (t.status === 'done' || t.status === 'completed') {
        if (dStr === todayStr) completedToday++;
      } else if (dStr < todayStr) {
        overdue++;
      } else if (dStr === todayStr) {
        pendingToday++;
        if (todayTitles.length < 3) todayTitles.push(t.title);
      }
    }
    return {
      executed: true,
      dataStatus: 'LIVE_DATA',
      dataSource: 'MongoDB:Task',
      dataTimestamp: new Date().toISOString(),
      farmContext,
      structuredData: {
        type: 'tasks',
        farmName: farm.name,
        pendingToday,
        completedToday,
        overdue,
        tasks: todayTitles,
      },
      answer:
        lang === 'ta'
          ? `${farm.name} பணிகள்: இன்று நிலுவை ${pendingToday}, முடிந்தன ${completedToday}, முந்தைய நிலுவை ${overdue}.${todayTitles.length ? ` (${todayTitles.join('; ')})` : ''}`
          : `${farm.name} tasks: ${pendingToday} pending today, ${completedToday} completed today, ${overdue} overdue.${todayTitles.length ? ` Top: ${todayTitles.join('; ')}` : ''}`,
    };
  }

  if (toolName === 'get_latest_soil_report') {
    const rec = Object.prototype.hasOwnProperty.call(deps, 'soilData')
      ? deps.soilData
      : (await SoilTestRecord.findOne({ farmId: farm.farmId, userId }).sort({ sampleDate: -1 }).lean()) ||
        (await SoilReport.findOne({ farmId: farm.farmId, userId }).sort({ measurementDate: -1 }).lean());
    if (!rec) {
      return {
        executed: true,
        dataStatus: 'NO_SOIL_REPORT',
        dataSource: 'MongoDB:SoilTestRecord',
        dataTimestamp: new Date().toISOString(),
        farmContext,
        answer:
          lang === 'ta'
            ? `${farm.name} பண்ணைக்கு மண் பரிசோதனை அறிக்கை எதுவும் இல்லை. முதலில் மண் அறிக்கையைச் சேர்க்கவும்.`
            : `No soil test report is recorded for ${farm.name}. Upload a Soil Health Card or lab report first.`,
      };
    }
    const unit = rec.npkUnit ? rec.npkUnit : 'unknown unit';
    const ecUnit = rec.ecUnit ? rec.ecUnit : rec.ec != null ? 'unknown unit' : '';
    const srcLabel =
      rec.source === 'iot_sensor'
        ? 'IoT sensor reading (not lab)'
        : rec.source
          ? `Lab/Card (${rec.source})`
          : 'Unspecified source';
    const dt = rec.sampleDate || rec.measurementDate ? new Date(rec.sampleDate || rec.measurementDate).toISOString().slice(0, 10) : 'unknown date';
    return {
      executed: true,
      dataStatus: 'LIVE_DATA',
      dataSource: `MongoDB:SoilTestRecord (${srcLabel})`,
      dataTimestamp: dt,
      farmContext,
      safetyWarnings: ['SOIL_MEASUREMENTS_ONLY_NO_AUTO_DOSAGE'],
      structuredData: {
        type: 'soil',
        farmName: farm.name,
        sampleDate: dt,
        source: srcLabel,
        ph: rec.ph ?? null,
        ec: rec.ec ?? null,
        ecUnit,
        organicCarbon: rec.organicCarbon ?? null,
        n: rec.nitrogenKgHa ?? null,
        p: rec.phosphorusKgHa ?? null,
        k: rec.potassiumKgHa ?? null,
        npkUnit: unit,
      },
      answer: `${farm.name} latest soil report (${dt}, ${srcLabel}): pH ${rec.ph ?? '--'}, EC ${rec.ec ?? '--'}${ecUnit ? ` ${ecUnit}` : ''}, OC ${rec.organicCarbon ?? '--'}%, N ${rec.nitrogenKgHa ?? '--'} ${unit}, P ${rec.phosphorusKgHa ?? '--'} ${unit}, K ${rec.potassiumKgHa ?? '--'} ${unit}.`,
    };
  }

  if (toolName === 'get_livestock_summary') {
    const cows =
      deps.livestockData?.cows ||
      (await Livestock.find({ user: userId, farmId: farm.farmId }).select('_id name species status').lean());
    const feeds =
      deps.livestockData?.feeds ||
      (await FeedStock.find({ user: userId, farmId: farm.farmId }).select('feedName quantity unit lowStockThreshold').lean());
    const cowIds = cows.map((c) => c._id).filter(Boolean);
    const breeding =
      deps.livestockData?.breeding ||
      (cowIds.length > 0
        ? await BreedingRecord.find({ user: userId, livestock: { $in: cowIds } }).sort({ eventDate: -1 }).limit(3).lean()
        : []);
    const milk =
      deps.livestockData?.milk ||
      (await MilkProductionRecord.find({ user: userId, farmId: farm.farmId }).sort({ milkDate: -1, createdAt: -1 }).limit(2).lean());

    const lowFeed = feeds.filter((f) => typeof f.lowStockThreshold === 'number' && f.quantity <= f.lowStockThreshold);
    return {
      executed: true,
      dataStatus: 'LIVE_DATA',
      dataSource: 'MongoDB:Livestock/FeedStock/BreedingRecord/MilkProductionRecord',
      dataTimestamp: new Date().toISOString(),
      farmContext,
      safetyWarnings: ['NO_PREGNANCY_INFERENCE_FROM_BREEDING_DATES', 'NO_VETERINARY_PRESCRIPTIONS'],
      structuredData: {
        type: 'livestock',
        farmName: farm.name,
        animalCount: cows.length,
        feedItemCount: feeds.length,
        lowStockCount: lowFeed.length,
        recentBreedingCount: breeding.length,
        recentMilkCount: milk.length,
      },
      answer:
        `${farm.name} livestock: ${cows.length} animal(s), ${feeds.length} feed stock item(s) (${lowFeed.length} low stock), ` +
        `${breeding.length} recent breeding record(s), ${milk.length} recent milk log(s).`,
    };
  }

  return {
    executed: false,
    dataStatus: 'UNSUPPORTED',
    answer: 'Unsupported tool request.',
  };
}

module.exports = {
  READ_ONLY_TOOL_ALLOWLIST,
  INTENT_TO_READ_ONLY_TOOL,
  executeReadOnlyTool,
  resolveFarmForUser,
};
