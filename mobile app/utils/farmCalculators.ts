import type { CalculatorResult } from '../types/tools';

export type LandAreaUnit =
  | 'acre'
  | 'hectare'
  | 'cent'
  | 'sqft'
  | 'sqm'
  | 'sqkm';

const SQM_PER_UNIT: Record<LandAreaUnit, number> = {
  acre: 4046.8564224,
  hectare: 10000,
  cent: 40.468564224,
  sqft: 0.09290304,
  sqm: 1,
  sqkm: 1_000_000,
};

const HECTARE_PER_UNIT: Record<'acre' | 'hectare' | 'cent', number> = {
  hectare: 1,
  acre: SQM_PER_UNIT.acre / SQM_PER_UNIT.hectare,
  cent: SQM_PER_UNIT.cent / SQM_PER_UNIT.hectare,
};

function parsePositiveNumber(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function parseNonNegativeNumber(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null) return 0;
  const trimmed = String(raw).trim();
  if (!trimmed) return 0;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

// 1. Land Area Converter
export interface LandConversionOutput {
  acre: number;
  hectare: number;
  cent: number;
  sqft: number;
  sqm: number;
  sqkm: number;
}

export function convertLandArea(
  valueRaw: string | number,
  fromUnit: LandAreaUnit
): CalculatorResult<LandConversionOutput> {
  const val = parsePositiveNumber(valueRaw);
  if (val === null) {
    return {
      ok: false,
      error: 'Enter a valid positive land area value.',
      errorTa: 'சரியான நேர்மறை நிலப் பரப்பளவை உள்ளிடவும்.',
    };
  }
  const sqm = val * SQM_PER_UNIT[fromUnit];
  return {
    ok: true,
    formulaEn: `Area in m² = Input × ${SQM_PER_UNIT[fromUnit]}`,
    formulaTa: `சதுர மீட்டர் = உள்ளீடு × ${SQM_PER_UNIT[fromUnit]}`,
    data: {
      acre: round4(sqm / SQM_PER_UNIT.acre),
      hectare: round4(sqm / SQM_PER_UNIT.hectare),
      cent: round4(sqm / SQM_PER_UNIT.cent),
      sqft: round2(sqm / SQM_PER_UNIT.sqft),
      sqm: round2(sqm),
      sqkm: Number((sqm / SQM_PER_UNIT.sqkm).toFixed(6)),
    },
  };
}

// 2. Fertilizer Calculator
export interface FertilizerCalcOutput {
  totalNutrientKg: number;
  fertilizerQuantityKg: number;
  estimatedCostInr: number | null;
  secondarySupplied?: {
    nKg?: number;
    pKg?: number;
    kKg?: number;
  };
}

export function calculateFertilizer(params: {
  nutrientReqPerUnit: string | number;
  reqAreaUnit: 'acre' | 'hectare' | 'cent';
  nutrientPercent: string | number;
  landArea: string | number;
  landAreaUnit: 'acre' | 'hectare' | 'cent';
  pricePerKg?: string | number;
  npkRatio?: { n: number; p: number; k: number } | null;
}): CalculatorResult<FertilizerCalcOutput> {
  const req = parsePositiveNumber(params.nutrientReqPerUnit);
  const pct = parsePositiveNumber(params.nutrientPercent);
  const area = parsePositiveNumber(params.landArea);
  const price = parseNonNegativeNumber(params.pricePerKg);

  if (req === null) {
    return {
      ok: false,
      error: 'Enter a valid positive nutrient requirement.',
      errorTa: 'சரியான ஊட்டச்சத்து தேவையை உள்ளிடவும்.',
    };
  }
  if (pct === null || pct > 100) {
    return {
      ok: false,
      error: 'Nutrient percentage must be between 0.1 and 100.',
      errorTa: 'ஊட்டச்சத்து சதவீதம் 0.1 முதல் 100க்குள் இருக்க வேண்டும்.',
    };
  }
  if (area === null) {
    return {
      ok: false,
      error: 'Enter a valid positive land area.',
      errorTa: 'சரியான நிலப் பரப்பளவை உள்ளிடவும்.',
    };
  }
  if (price === null) {
    return {
      ok: false,
      error: 'Price per kg cannot be negative.',
      errorTa: 'கிலோ விலை எதிர்மறையாக இருக்கக்கூடாது.',
    };
  }

  const areaInReqUnits =
    area * (SQM_PER_UNIT[params.landAreaUnit] / SQM_PER_UNIT[params.reqAreaUnit]);
  const totalNutrientKg = req * areaInReqUnits;
  const fertilizerQuantityKg = totalNutrientKg / (pct / 100);
  const estimatedCostInr = price > 0 ? round2(fertilizerQuantityKg * price) : null;

  const secondarySupplied = params.npkRatio
    ? {
        nKg: round2(fertilizerQuantityKg * (params.npkRatio.n / 100)),
        pKg: round2(fertilizerQuantityKg * (params.npkRatio.p / 100)),
        kKg: round2(fertilizerQuantityKg * (params.npkRatio.k / 100)),
      }
    : undefined;

  return {
    ok: true,
    formulaEn:
      'Total Nutrient = Requirement × Matched Area; Fertilizer (kg) = Total Nutrient ÷ (Nutrient % ÷ 100)',
    formulaTa:
      'மொத்த ஊட்டச்சத்து = தேவை × பரப்பளவு; உர அளவு (கிலோ) = மொத்த ஊட்டச்சத்து ÷ (சதவீதம் ÷ 100)',
    data: {
      totalNutrientKg: round2(totalNutrientKg),
      fertilizerQuantityKg: round2(fertilizerQuantityKg),
      estimatedCostInr,
      secondarySupplied,
    },
  };
}

// 3. Irrigation Calculator
export interface IrrigationCalcOutput {
  netWaterLiters: number;
  grossWaterLiters: number;
  durationMinutes: number;
  hoursPart: number;
  minutesPart: number;
}

export function calculateIrrigation(params: {
  landArea: string | number;
  areaUnit: 'acre' | 'hectare' | 'cent';
  waterDepthMm: string | number;
  efficiencyPercent: string | number;
  flowRate: string | number;
  flowUnit: 'lpm' | 'lph';
}): CalculatorResult<IrrigationCalcOutput> {
  const area = parsePositiveNumber(params.landArea);
  const depthMm = parsePositiveNumber(params.waterDepthMm);
  const eff = parsePositiveNumber(params.efficiencyPercent);
  const flow = parsePositiveNumber(params.flowRate);

  if (area === null) {
    return {
      ok: false,
      error: 'Enter a valid positive land area.',
      errorTa: 'சரியான நிலப் பரப்பளவை உள்ளிடவும்.',
    };
  }
  if (depthMm === null) {
    return {
      ok: false,
      error: 'Enter a valid positive water depth (mm).',
      errorTa: 'சரியான நீர் ஆழத்தை (மி.மீ) உள்ளிடவும்.',
    };
  }
  if (eff === null || eff > 100) {
    return {
      ok: false,
      error: 'Irrigation efficiency must be between 1 and 100%.',
      errorTa: 'நீர்ப்பாசனத் திறன் 1 முதல் 100%க்குள் இருக்க வேண்டும்.',
    };
  }
  if (flow === null) {
    return {
      ok: false,
      error: 'Enter a valid positive pump flow rate.',
      errorTa: 'சரியான பம்ப் நீர் ஓட்ட அளவை உள்ளிடவும்.',
    };
  }

  const areaSqm = area * SQM_PER_UNIT[params.areaUnit];
  const netWaterLiters = areaSqm * depthMm; // 1 mm over 1 m² = 1 litre
  const grossWaterLiters = netWaterLiters / (eff / 100);
  const flowLpm = params.flowUnit === 'lph' ? flow / 60 : flow;
  const durationMinutes = Math.round(grossWaterLiters / flowLpm);

  return {
    ok: true,
    formulaEn:
      'Net (L) = Area (m²) × Depth (mm); Gross (L) = Net ÷ (Efficiency ÷ 100); Duration (min) = Gross ÷ Flow (L/min)',
    formulaTa:
      'நிகர நீர் (லி) = பரப்பு (m²) × ஆழம் (mm); மொத்த நீர் = நிகரம் ÷ (திறன் ÷ 100); நேரம் = மொத்த நீர் ÷ ஓட்டம்',
    data: {
      netWaterLiters: Math.round(netWaterLiters),
      grossWaterLiters: Math.round(grossWaterLiters),
      durationMinutes,
      hoursPart: Math.floor(durationMinutes / 60),
      minutesPart: durationMinutes % 60,
    },
  };
}

// 4. Pesticide Dilution Calculator
export interface PesticideCalcOutput {
  totalSprayVolumeLiters: number;
  requiredProductAmount: number;
  productUnitLabel: 'ml' | 'g';
  tankRefills: number;
}

export function calculatePesticideDilution(params: {
  labelRate: string | number;
  rateUnit: 'ml_per_liter' | 'g_per_liter' | 'ml_per_acre' | 'g_per_acre' | 'ml_per_hectare' | 'g_per_hectare';
  tankCapacityLiters: string | number;
  applicationArea: string | number;
  areaUnit: 'acre' | 'hectare' | 'cent';
  sprayVolumePerUnitArea: string | number;
  sprayAreaUnit: 'acre' | 'hectare' | 'cent';
}): CalculatorResult<PesticideCalcOutput> {
  const rate = parsePositiveNumber(params.labelRate);
  const tankCap = parsePositiveNumber(params.tankCapacityLiters);
  const area = parsePositiveNumber(params.applicationArea);
  const sprayVol = parsePositiveNumber(params.sprayVolumePerUnitArea);

  if (rate === null) {
    return {
      ok: false,
      error: 'Enter a valid positive label rate.',
      errorTa: 'சரியான அளவு விகிதத்தை உள்ளிடவும்.',
    };
  }
  if (tankCap === null) {
    return {
      ok: false,
      error: 'Enter a valid positive tank capacity in litres.',
      errorTa: 'சரியான தெளிப்பான் கொள்ளளவை (லிட்டர்) உள்ளிடவும்.',
    };
  }
  if (area === null) {
    return {
      ok: false,
      error: 'Enter a valid positive application area.',
      errorTa: 'சரியான பரப்பளவை உள்ளிடவும்.',
    };
  }
  if (sprayVol === null) {
    return {
      ok: false,
      error: 'Enter a valid positive label spray volume.',
      errorTa: 'சரியான தெளிப்பு நீர் அளவை உள்ளிடவும்.',
    };
  }

  const areaInSprayUnits =
    area * (SQM_PER_UNIT[params.areaUnit] / SQM_PER_UNIT[params.sprayAreaUnit]);
  const totalSprayVolumeLiters = sprayVol * areaInSprayUnits;
  const tankRefills = Math.ceil(totalSprayVolumeLiters / tankCap);

  let requiredProductAmount = 0;
  if (params.rateUnit === 'ml_per_liter' || params.rateUnit === 'g_per_liter') {
    requiredProductAmount = rate * totalSprayVolumeLiters;
  } else if (params.rateUnit === 'ml_per_acre' || params.rateUnit === 'g_per_acre') {
    const areaInAcres = area * (SQM_PER_UNIT[params.areaUnit] / SQM_PER_UNIT.acre);
    requiredProductAmount = rate * areaInAcres;
  } else {
    const areaInHectares = area * HECTARE_PER_UNIT[params.areaUnit];
    requiredProductAmount = rate * areaInHectares;
  }

  const productUnitLabel = params.rateUnit.startsWith('g_') ? 'g' : 'ml';

  return {
    ok: true,
    formulaEn:
      params.rateUnit.includes('_per_liter')
        ? 'Total Spray (L) = Spray Volume × Area; Product = Rate/L × Total Spray (L); Tanks = ceil(Total Spray ÷ Tank)'
        : 'Total Spray (L) = Spray Volume × Area; Product = Rate/Area × Matched Area; Tanks = ceil(Total Spray ÷ Tank)',
    formulaTa:
      'மொத்த கரைசல் (லி) = தெளிப்பு அளவு × பரப்பு; தேவையான அளவு = விகிதம் × பொருந்தும் அளவு; டேங்க் எண்ணிக்கை = ceil(மொத்த கரைசல் ÷ டேங்க்)',
    data: {
      totalSprayVolumeLiters: round2(totalSprayVolumeLiters),
      requiredProductAmount: round2(requiredProductAmount),
      productUnitLabel,
      tankRefills,
    },
  };
}

// 5. Seed Rate Calculator
export interface SeedRateCalcOutput {
  requiredSeedKg: number;
  estimatedCostInr: number | null;
}

export function calculateSeedRate(params: {
  landArea: string | number;
  areaUnit: 'acre' | 'hectare' | 'cent';
  seedRate: string | number;
  seedRateUnit: 'kg_per_acre' | 'kg_per_hectare';
  pricePerKg?: string | number;
}): CalculatorResult<SeedRateCalcOutput> {
  const area = parsePositiveNumber(params.landArea);
  const rate = parsePositiveNumber(params.seedRate);
  const price = parseNonNegativeNumber(params.pricePerKg);

  if (area === null) {
    return {
      ok: false,
      error: 'Enter a valid positive land area.',
      errorTa: 'சரியான நிலப் பரப்பளவை உள்ளிடவும்.',
    };
  }
  if (rate === null) {
    return {
      ok: false,
      error: 'Enter a valid positive established seed rate.',
      errorTa: 'சரியான விதை அளவு விகிதத்தை உள்ளிடவும்.',
    };
  }
  if (price === null) {
    return {
      ok: false,
      error: 'Seed price cannot be negative.',
      errorTa: 'விதை விலை எதிர்மறையாக இருக்கக்கூடாது.',
    };
  }

  const targetUnit = params.seedRateUnit === 'kg_per_hectare' ? 'hectare' : 'acre';
  const matchedArea = area * (SQM_PER_UNIT[params.areaUnit] / SQM_PER_UNIT[targetUnit]);
  const requiredSeedKg = rate * matchedArea;
  const estimatedCostInr = price > 0 ? round2(requiredSeedKg * price) : null;

  return {
    ok: true,
    formulaEn: 'Required Seed (kg) = Seed Rate × Land Area in matching unit',
    formulaTa: 'தேவையான விதை (கிலோ) = விதை விகிதம் × பொருந்தும் நிலப் பரப்பளவு',
    data: {
      requiredSeedKg: round2(requiredSeedKg),
      estimatedCostInr,
    },
  };
}

// 6. Crop Profit Estimator
export interface CropProfitCalcOutput {
  totalCostInr: number;
  expectedRevenueInr: number;
  netProfitInr: number;
  profitMarginPercent: number | null;
  roiPercent: number | null;
  breakEvenPricePerUnit: number | null;
}

export function estimateCropProfit(params: {
  expectedHarvestQty: string | number;
  harvestUnit: 'kg' | 'quintal' | 'ton';
  expectedSellingPrice: string | number;
  priceUnit: 'per_kg' | 'per_quintal';
  seedExpense?: string | number;
  fertilizerExpense?: string | number;
  pesticideExpense?: string | number;
  labourExpense?: string | number;
  irrigationExpense?: string | number;
  equipmentExpense?: string | number;
  transportExpense?: string | number;
  otherExpense?: string | number;
}): CalculatorResult<CropProfitCalcOutput> {
  const qty = parsePositiveNumber(params.expectedHarvestQty);
  const price = parseNonNegativeNumber(params.expectedSellingPrice);

  if (qty === null) {
    return {
      ok: false,
      error: 'Enter a valid positive expected harvest quantity.',
      errorTa: 'சரியான எதிர்பார்க்கப்படும் அறுவடை அளவை உள்ளிடவும்.',
    };
  }
  if (price === null) {
    return {
      ok: false,
      error: 'Selling price cannot be negative.',
      errorTa: 'விற்பனை விலை எதிர்மறையாக இருக்கக்கூடாது.',
    };
  }

  const expenseFields = [
    params.seedExpense,
    params.fertilizerExpense,
    params.pesticideExpense,
    params.labourExpense,
    params.irrigationExpense,
    params.equipmentExpense,
    params.transportExpense,
    params.otherExpense,
  ];

  let totalCostInr = 0;
  for (const raw of expenseFields) {
    const val = parseNonNegativeNumber(raw);
    if (val === null) {
      return {
        ok: false,
        error: 'Expense amounts cannot be negative.',
        errorTa: 'செலவுத் தொகை எதிர்மறையாக இருக்கக்கூடாது.',
      };
    }
    totalCostInr += val;
  }

  const qtyKg =
    params.harvestUnit === 'ton'
      ? qty * 1000
      : params.harvestUnit === 'quintal'
      ? qty * 100
      : qty;
  const pricePerKg = params.priceUnit === 'per_quintal' ? price / 100 : price;
  const expectedRevenueInr = qtyKg * pricePerKg;
  const netProfitInr = expectedRevenueInr - totalCostInr;

  const profitMarginPercent =
    expectedRevenueInr > 0 ? round2((netProfitInr / expectedRevenueInr) * 100) : null;
  const roiPercent =
    totalCostInr > 0 ? round2((netProfitInr / totalCostInr) * 100) : null;
  const breakEvenPricePerUnit =
    qty > 0 ? round2(totalCostInr / qty) : null;

  return {
    ok: true,
    formulaEn:
      'Revenue = Harvest (kg) × Price/kg; Net Profit = Revenue − Total Cost; Break-Even = Total Cost ÷ Harvest Qty',
    formulaTa:
      'வருவாய் = அறுவடை (கிலோ) × விலை/கிலோ; நிகர லாபம் = வருவாய் − மொத்த செலவு',
    data: {
      totalCostInr: round2(totalCostInr),
      expectedRevenueInr: round2(expectedRevenueInr),
      netProfitInr: round2(netProfitInr),
      profitMarginPercent,
      roiPercent,
      breakEvenPricePerUnit,
    },
  };
}
