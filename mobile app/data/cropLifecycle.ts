export interface CropLifecycleStage {
  key: string;
  labelEn: string;
  labelTa: string;
  iconName: string;
}

const STAGE_ONION: CropLifecycleStage[] = [
  { key: 'sowing', labelEn: 'Sowing', labelTa: 'விதைப்பு', iconName: 'sprout-outline' },
  { key: 'seedling', labelEn: 'Seedling', labelTa: 'நாற்று', iconName: 'sprout' },
  { key: 'vegetative', labelEn: 'Vegetative', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'bulb_formation', labelEn: 'Bulb Formation', labelTa: 'கிழங்கு உருவாதல்', iconName: 'circle-slice-6' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_TOMATO_CHILLI_BRINJAL: CropLifecycleStage[] = [
  { key: 'sowing', labelEn: 'Sowing', labelTa: 'விதைப்பு', iconName: 'sprout-outline' },
  { key: 'seedling', labelEn: 'Seedling', labelTa: 'நாற்று', iconName: 'sprout' },
  { key: 'vegetative', labelEn: 'Vegetative', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'flowering', labelEn: 'Flowering', labelTa: 'பூத்தல்', iconName: 'flower-outline' },
  { key: 'fruiting', labelEn: 'Fruiting', labelTa: 'காய்ப்பு', iconName: 'food-apple-outline' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_POTATO: CropLifecycleStage[] = [
  { key: 'planting', labelEn: 'Planting', labelTa: 'நடவு', iconName: 'sprout-outline' },
  { key: 'sprouting', labelEn: 'Sprouting', labelTa: 'முளைப்பு', iconName: 'sprout' },
  { key: 'vegetative', labelEn: 'Vegetative', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'tuber_formation', labelEn: 'Tuber Formation', labelTa: 'கிழங்கு உருவாதல்', iconName: 'circle-slice-6' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_CARROT: CropLifecycleStage[] = [
  { key: 'sowing', labelEn: 'Sowing', labelTa: 'விதைப்பு', iconName: 'sprout-outline' },
  { key: 'germination', labelEn: 'Germination', labelTa: 'முளைப்பு', iconName: 'sprout' },
  { key: 'leaf_growth', labelEn: 'Leaf Growth', labelTa: 'இலை வளர்ச்சி', iconName: 'leaf' },
  { key: 'root_development', labelEn: 'Root Development', labelTa: 'வேர் வளர்ச்சி', iconName: 'carrot' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_GARLIC: CropLifecycleStage[] = [
  { key: 'planting', labelEn: 'Planting', labelTa: 'நடவு', iconName: 'sprout-outline' },
  { key: 'sprouting', labelEn: 'Sprouting', labelTa: 'முளைப்பு', iconName: 'sprout' },
  { key: 'vegetative', labelEn: 'Vegetative', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'bulb_formation', labelEn: 'Bulb Formation', labelTa: 'பூண்டு உருவாதல்', iconName: 'circle-slice-6' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_TURMERIC: CropLifecycleStage[] = [
  { key: 'planting', labelEn: 'Planting', labelTa: 'நடவு', iconName: 'sprout-outline' },
  { key: 'sprouting', labelEn: 'Sprouting', labelTa: 'முளைப்பு', iconName: 'sprout' },
  { key: 'vegetative', labelEn: 'Vegetative', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'rhizome_development', labelEn: 'Rhizome Growth', labelTa: 'மஞ்சள் கிழங்கு', iconName: 'circle-slice-6' },
  { key: 'maturation', labelEn: 'Maturation', labelTa: 'முதிர்ச்சி', iconName: 'weather-sunny' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_RICE: CropLifecycleStage[] = [
  { key: 'sowing', labelEn: 'Nursery', labelTa: 'நாற்றங்கால்', iconName: 'sprout-outline' },
  { key: 'transplanting', labelEn: 'Transplanting', labelTa: 'நடவு', iconName: 'sprout' },
  { key: 'tillering', labelEn: 'Tillering', labelTa: 'தூர் கட்டுதல்', iconName: 'leaf' },
  { key: 'flowering', labelEn: 'Flowering', labelTa: 'கதிர் பூத்தல்', iconName: 'flower-outline' },
  { key: 'grain_filling', labelEn: 'Grain Filling', labelTa: 'மணி பிடித்தல்', iconName: 'barley' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_GRAIN_MILLET: CropLifecycleStage[] = [
  { key: 'sowing', labelEn: 'Sowing', labelTa: 'விதைப்பு', iconName: 'sprout-outline' },
  { key: 'seedling', labelEn: 'Seedling', labelTa: 'நாற்று', iconName: 'sprout' },
  { key: 'vegetative', labelEn: 'Vegetative', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'flowering', labelEn: 'Flowering', labelTa: 'பூத்தல்', iconName: 'flower-outline' },
  { key: 'grain_filling', labelEn: 'Grain Filling', labelTa: 'மணி பிடித்தல்', iconName: 'barley' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_GROUNDNUT: CropLifecycleStage[] = [
  { key: 'sowing', labelEn: 'Sowing', labelTa: 'விதைப்பு', iconName: 'sprout-outline' },
  { key: 'germination', labelEn: 'Germination', labelTa: 'முளைப்பு', iconName: 'sprout' },
  { key: 'flowering', labelEn: 'Flowering', labelTa: 'பூத்தல்', iconName: 'flower-outline' },
  { key: 'pegging_podding', labelEn: 'Pod Formation', labelTa: 'காய் பிடித்தல்', iconName: 'seed-outline' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_SUGARCANE: CropLifecycleStage[] = [
  { key: 'planting', labelEn: 'Planting', labelTa: 'நடவு', iconName: 'sprout-outline' },
  { key: 'germination', labelEn: 'Germination', labelTa: 'முளைப்பு', iconName: 'sprout' },
  { key: 'tillering', labelEn: 'Tillering', labelTa: 'தூர் கட்டுதல்', iconName: 'leaf' },
  { key: 'grand_growth', labelEn: 'Grand Growth', labelTa: 'வளர்ச்சி', iconName: 'grass' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

const STAGE_GENERIC: CropLifecycleStage[] = [
  { key: 'planted', labelEn: 'Planted', labelTa: 'நடவு', iconName: 'sprout-outline' },
  { key: 'growing', labelEn: 'Growing', labelTa: 'வளர்ச்சி', iconName: 'leaf' },
  { key: 'maturing', labelEn: 'Maturing', labelTa: 'முதிர்ச்சி', iconName: 'flower-outline' },
  { key: 'harvest', labelEn: 'Harvest', labelTa: 'அறுவடை', iconName: 'basket-outline' },
];

export function getLifecycleForCrop(cropName?: string | null): CropLifecycleStage[] {
  const key = (cropName || '').trim().toLowerCase();
  if (!key) return STAGE_GENERIC;

  if (key.includes('onion') || key.includes('வெங்காயம்')) return STAGE_ONION;
  if (
    key.includes('tomato') ||
    key.includes('தக்காளி') ||
    key.includes('chilli') ||
    key.includes('மிளகாய்') ||
    key.includes('brinjal') ||
    key.includes('eggplant') ||
    key.includes('கத்திரி')
  ) {
    return STAGE_TOMATO_CHILLI_BRINJAL;
  }
  if (key.includes('potato') || key.includes('உருளை')) return STAGE_POTATO;
  if (key.includes('carrot') || key.includes('கேரட்')) return STAGE_CARROT;
  if (key.includes('garlic') || key.includes('பூண்டு')) return STAGE_GARLIC;
  if (key.includes('turmeric') || key.includes('மஞ்சள்')) return STAGE_TURMERIC;
  if (key.includes('rice') || key.includes('paddy') || key.includes('நெல்')) return STAGE_RICE;
  if (
    key.includes('maize') ||
    key.includes('corn') ||
    key.includes('sorghum') ||
    key.includes('ragi') ||
    key.includes('millet') ||
    key.includes('bajra') ||
    key.includes('cholam') ||
    key.includes('kambu')
  ) {
    return STAGE_GRAIN_MILLET;
  }
  if (key.includes('groundnut') || key.includes('peanut') || key.includes('நிலக்கடலை')) {
    return STAGE_GROUNDNUT;
  }
  if (key.includes('sugarcane') || key.includes('கரும்பு')) return STAGE_SUGARCANE;

  return STAGE_GENERIC;
}

const STAGE_ALIAS_MAP: Record<string, string[]> = {
  sowing: ['planted', 'nursery', 'sowing', 'planting'],
  planting: ['planted', 'sowing', 'planting'],
  planted: ['sowing', 'planting', 'planted'],
  seedling: ['germination', 'sprouting', 'transplanting', 'seedling'],
  germination: ['seedling', 'sprouting', 'germination'],
  sprouting: ['seedling', 'germination', 'sprouting'],
  transplanting: ['seedling', 'transplanting'],
  vegetative: ['leaf_growth', 'tillering', 'growing', 'vegetative'],
  leaf_growth: ['vegetative', 'growing', 'leaf_growth'],
  tillering: ['vegetative', 'growing', 'tillering'],
  growing: ['vegetative', 'leaf_growth', 'tillering', 'growing'],
  flowering: ['maturing', 'flowering'],
  fruiting: ['maturing', 'bulb_formation', 'tuber_formation', 'rhizome_development', 'pegging_podding', 'grain_filling', 'fruiting'],
  bulb_formation: ['fruiting', 'maturing', 'bulb_formation'],
  tuber_formation: ['fruiting', 'maturing', 'tuber_formation'],
  root_development: ['fruiting', 'maturing', 'root_development'],
  rhizome_development: ['fruiting', 'maturing', 'rhizome_development'],
  grain_filling: ['fruiting', 'maturing', 'grain_filling'],
  pegging_podding: ['fruiting', 'maturing', 'pegging_podding'],
  grand_growth: ['vegetative', 'maturing', 'grand_growth'],
  maturation: ['maturing', 'flowering', 'maturation'],
  maturing: ['flowering', 'fruiting', 'maturation', 'maturing'],
  harvest: ['harvesting', 'harvested', 'harvest'],
};

export function resolveCurrentStageIndex(
  stages: CropLifecycleStage[],
  currentStageKey?: string | null
): number {
  if (!stages.length) return 0;
  const normalized = (currentStageKey || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!normalized) return 0;

  const exactIdx = stages.findIndex(
    (s) => s.key === normalized || s.labelEn.toLowerCase().replace(/\s+/g, '_') === normalized
  );
  if (exactIdx >= 0) return exactIdx;

  const aliases = STAGE_ALIAS_MAP[normalized] || [];
  for (const alias of aliases) {
    const aliasIdx = stages.findIndex((s) => s.key === alias);
    if (aliasIdx >= 0) return aliasIdx;
  }

  return 0;
}

export function getStageDisplayLabel(
  stages: CropLifecycleStage[],
  currentStageKey: string | null | undefined,
  isTamil: boolean
): string {
  const idx = resolveCurrentStageIndex(stages, currentStageKey);
  const stage = stages[idx];
  if (!stage) return currentStageKey || 'Planted';
  return isTamil ? stage.labelTa : stage.labelEn;
}

export function getDaysSincePlanting(plantingDate?: string | null): number | null {
  if (!plantingDate) return null;
  const parsed = new Date(plantingDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const diffMs = now.getTime() - parsed.getTime();
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}
