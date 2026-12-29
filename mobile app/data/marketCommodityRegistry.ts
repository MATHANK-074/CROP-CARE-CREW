import type { ImageProps } from 'expo-image';

export type MarketCategoryId =
  | 'all'
  | 'vegetables'
  | 'fruits'
  | 'grains'
  | 'pulses'
  | 'spices'
  | 'oilseeds'
  | 'other';

export interface MarketCategoryDef {
  id: MarketCategoryId;
  en: string;
  ta: string;
}

export const MARKET_CATEGORIES: readonly MarketCategoryDef[] = [
  { id: 'all', en: 'All Crops', ta: 'அனைத்துப் பயிர்கள்' },
  { id: 'vegetables', en: 'Vegetables', ta: 'காய்கறிகள்' },
  { id: 'fruits', en: 'Fruits', ta: 'பழங்கள்' },
  { id: 'grains', en: 'Grains', ta: 'தானியங்கள்' },
  { id: 'pulses', en: 'Pulses', ta: 'பருப்பு வகைகள்' },
  { id: 'spices', en: 'Spices', ta: 'மசாலா' },
  { id: 'oilseeds', en: 'Oilseeds', ta: 'எண்ணெய் வித்து' },
  { id: 'other', en: 'Other Produce', ta: 'பிற பொருட்கள்' },
];

const IMG_ONION = require('../assets/images/crops/onion.webp');
const IMG_TOMATO = require('../assets/images/crops/tomato.webp');
const IMG_POTATO = require('../assets/images/crops/potato.webp');
const IMG_LADIES_FINGER = require('../assets/images/market/crops/ladies-finger.webp');
const IMG_SNAKE_GOURD = require('../assets/images/market/crops/snake-gourd.webp');
const IMG_GUAVA = require('../assets/images/market/crops/guava.webp');
const IMG_GROUNDNUT = require('../assets/images/crops/groundnut.webp');
const IMG_CARROT = require('../assets/images/crops/carrot.webp');
const IMG_GARLIC = require('../assets/images/crops/garlic.webp');
const IMG_TURMERIC = require('../assets/images/crops/turmeric.webp');
const IMG_RICE = require('../assets/images/crops/rice.webp');
const IMG_BRINJAL = require('../assets/images/crops/brinjal.webp');
const IMG_CHILLI = require('../assets/images/crops/chilli.webp');
const IMG_MAIZE = require('../assets/images/crops/maize.webp');
const IMG_SORGHUM = require('../assets/images/crops/sorghum.webp');
const IMG_FINGER_MILLET = require('../assets/images/crops/finger-millet.webp');
const IMG_SUGARCANE = require('../assets/images/crops/sugarcane.webp');

export interface MarketCommodityMeta {
  displayNameEn: string;
  displayNameTa: string;
  category: Exclude<MarketCategoryId, 'all'>;
  aliases: string[];
  image: ImageProps['source'] | null;
}

const REGISTRY: Record<string, MarketCommodityMeta> = {
  onion: {
    displayNameEn: 'Onion',
    displayNameTa: 'வெங்காயம்',
    category: 'vegetables',
    aliases: ['vengayam', 'bellary onion', 'small onion'],
    image: IMG_ONION,
  },
  'onion green': {
    displayNameEn: 'Spring Onion',
    displayNameTa: 'வெங்காயத் தாள்',
    category: 'vegetables',
    aliases: ['green onion', 'spring onion'],
    image: IMG_ONION,
  },
  tomato: {
    displayNameEn: 'Tomato',
    displayNameTa: 'தக்காளி',
    category: 'vegetables',
    aliases: ['thakkali', 'takkali'],
    image: IMG_TOMATO,
  },
  potato: {
    displayNameEn: 'Potato',
    displayNameTa: 'உருளைக்கிழங்கு',
    category: 'vegetables',
    aliases: ['urulaikizhangu', 'aloo'],
    image: IMG_POTATO,
  },
  'bhindi(ladies finger)': {
    displayNameEn: 'Ladies Finger',
    displayNameTa: 'வெண்டைக்காய்',
    category: 'vegetables',
    aliases: ['bhindi', 'okra', 'vendaikkai', 'ladies finger'],
    image: IMG_LADIES_FINGER,
  },
  snakeguard: {
    displayNameEn: 'Snake Gourd',
    displayNameTa: 'புடலங்காய்',
    category: 'vegetables',
    aliases: ['snake gourd', 'pudalangai'],
    image: IMG_SNAKE_GOURD,
  },
  guava: {
    displayNameEn: 'Guava',
    displayNameTa: 'கொய்யா',
    category: 'fruits',
    aliases: ['koyya'],
    image: IMG_GUAVA,
  },
  groundnut: {
    displayNameEn: 'Groundnut',
    displayNameTa: 'நிலக்கடலை',
    category: 'oilseeds',
    aliases: ['peanut', 'nilakadalai', 'verkadalai'],
    image: IMG_GROUNDNUT,
  },
  carrot: {
    displayNameEn: 'Carrot',
    displayNameTa: 'கேரட்',
    category: 'vegetables',
    aliases: ['gajar'],
    image: IMG_CARROT,
  },
  garlic: {
    displayNameEn: 'Garlic',
    displayNameTa: 'பூண்டு',
    category: 'spices',
    aliases: ['poondu', 'lahsun'],
    image: IMG_GARLIC,
  },
  turmeric: {
    displayNameEn: 'Turmeric',
    displayNameTa: 'மஞ்சள்',
    category: 'spices',
    aliases: ['manjal', 'haldi'],
    image: IMG_TURMERIC,
  },
  rice: {
    displayNameEn: 'Rice',
    displayNameTa: 'அரிசி',
    category: 'grains',
    aliases: ['arisi', 'paddy'],
    image: IMG_RICE,
  },
  'paddy(common)': {
    displayNameEn: 'Rice (Paddy)',
    displayNameTa: 'நெல்',
    category: 'grains',
    aliases: ['paddy', 'nel', 'rice'],
    image: IMG_RICE,
  },
  brinjal: {
    displayNameEn: 'Brinjal',
    displayNameTa: 'கத்தரிக்காய்',
    category: 'vegetables',
    aliases: ['eggplant', 'kathirikkai'],
    image: IMG_BRINJAL,
  },
  'green chilli': {
    displayNameEn: 'Green Chilli',
    displayNameTa: 'பச்சை மிளகாய்',
    category: 'spices',
    aliases: ['milagai', 'chilli'],
    image: IMG_CHILLI,
  },
  'chili red': {
    displayNameEn: 'Red Chilli',
    displayNameTa: 'சிவப்பு மிளகாய்',
    category: 'spices',
    aliases: ['red chilli', 'milagai'],
    image: IMG_CHILLI,
  },
  chilli: {
    displayNameEn: 'Chilli',
    displayNameTa: 'மிளகாய்',
    category: 'spices',
    aliases: ['milagai'],
    image: IMG_CHILLI,
  },
  maize: {
    displayNameEn: 'Maize',
    displayNameTa: 'மக்காச்சோளம்',
    category: 'grains',
    aliases: ['corn', 'makkacholam'],
    image: IMG_MAIZE,
  },
  'baby corn': {
    displayNameEn: 'Baby Corn',
    displayNameTa: 'பேபி கார்ன்',
    category: 'vegetables',
    aliases: ['corn'],
    image: IMG_MAIZE,
  },
  'sweet corn': {
    displayNameEn: 'Sweet Corn',
    displayNameTa: 'இனிப்பு சோளம்',
    category: 'vegetables',
    aliases: ['corn'],
    image: IMG_MAIZE,
  },
  'jowar(sorghum)': {
    displayNameEn: 'Sorghum',
    displayNameTa: 'சோளம்',
    category: 'grains',
    aliases: ['jowar', 'cholam'],
    image: IMG_SORGHUM,
  },
  sorghum: {
    displayNameEn: 'Sorghum',
    displayNameTa: 'சோளம்',
    category: 'grains',
    aliases: ['jowar', 'cholam'],
    image: IMG_SORGHUM,
  },
  'ragi(finger millet)': {
    displayNameEn: 'Finger Millet',
    displayNameTa: 'கேழ்வரகு',
    category: 'grains',
    aliases: ['ragi', 'kezhvaragu'],
    image: IMG_FINGER_MILLET,
  },
  sugarcane: {
    displayNameEn: 'Sugarcane',
    displayNameTa: 'கரும்பு',
    category: 'other',
    aliases: ['karumbu'],
    image: IMG_SUGARCANE,
  },

  // Additional verified Tamil Nadu AGMARKNET commodities (with neutral produce icon when photo absent)
  amaranthus: { displayNameEn: 'Amaranthus', displayNameTa: 'கீரை', category: 'vegetables', aliases: ['keerai', 'greens'], image: null },
  ashgourd: { displayNameEn: 'Ash Gourd', displayNameTa: 'சாம்பல் பூசணி', category: 'vegetables', aliases: ['poosani'], image: null },
  beans: { displayNameEn: 'Beans', displayNameTa: 'பீன்ஸ்', category: 'vegetables', aliases: ['french beans'], image: null },
  beetroot: { displayNameEn: 'Beetroot', displayNameTa: 'பீட்ரூட்', category: 'vegetables', aliases: [], image: null },
  'bitter gourd': { displayNameEn: 'Bitter Gourd', displayNameTa: 'பாகற்காய்', category: 'vegetables', aliases: ['pavakkai'], image: null },
  'bottle gourd': { displayNameEn: 'Bottle Gourd', displayNameTa: 'சுரைக்காய்', category: 'vegetables', aliases: ['suraikkai'], image: null },
  cabbage: { displayNameEn: 'Cabbage', displayNameTa: 'முட்டைக்கோஸ்', category: 'vegetables', aliases: ['muttaikose'], image: null },
  capsicum: { displayNameEn: 'Capsicum', displayNameTa: 'குடைமிளகாய்', category: 'vegetables', aliases: ['bell pepper'], image: null },
  cauliflower: { displayNameEn: 'Cauliflower', displayNameTa: 'காலிஃபிளவர்', category: 'vegetables', aliases: [], image: null },
  'chow chow': { displayNameEn: 'Chow Chow', displayNameTa: 'சௌ சௌ', category: 'vegetables', aliases: ['chayote'], image: null },
  'cluster beans': { displayNameEn: 'Cluster Beans', displayNameTa: 'கொத்தவரங்காய்', category: 'vegetables', aliases: ['kothavarangai'], image: null },
  colacasia: { displayNameEn: 'Colocasia', displayNameTa: 'சேப்பங்கிழங்கு', category: 'vegetables', aliases: ['taro', 'seppankizhangu'], image: null },
  'coriander(leaves)': { displayNameEn: 'Coriander Leaves', displayNameTa: 'கொத்தமல்லி', category: 'spices', aliases: ['kothamalli', 'dhania'], image: null },
  'cowpea(veg)': { displayNameEn: 'Cowpea', displayNameTa: 'தட்டைப்பயறு', category: 'pulses', aliases: ['thattaipayaru'], image: null },
  'cucumbar(kheera)': { displayNameEn: 'Cucumber', displayNameTa: 'வெள்ளரிக்காய்', category: 'vegetables', aliases: ['vellarikkai'], image: null },
  drumstick: { displayNameEn: 'Drumstick', displayNameTa: 'முருங்கைக்காய்', category: 'vegetables', aliases: ['murungaikkai', 'moringa'], image: null },
  'elephant yam(suran)/amorphophallus': { displayNameEn: 'Elephant Yam', displayNameTa: 'சேனைக்கிழங்கு', category: 'vegetables', aliases: ['senaikizhangu'], image: null },
  'ginger(green)': { displayNameEn: 'Ginger', displayNameTa: 'இஞ்சி', category: 'spices', aliases: ['inji'], image: null },
  'green avare(w)': { displayNameEn: 'Field Beans', displayNameTa: 'அவரைக்காய்', category: 'pulses', aliases: ['avaraikkai'], image: null },
  'green peas': { displayNameEn: 'Green Peas', displayNameTa: 'பச்சை பட்டாணி', category: 'pulses', aliases: ['pattani'], image: null },
  'indian beans(seam)': { displayNameEn: 'Indian Beans', displayNameTa: 'மொச்சை', category: 'pulses', aliases: ['mochai'], image: null },
  'knool khol': { displayNameEn: 'Knol Khol', displayNameTa: 'நூல்கோல்', category: 'vegetables', aliases: ['kohlrabi'], image: null },
  'mint(pudina)': { displayNameEn: 'Mint (Pudina)', displayNameTa: 'புதினா', category: 'spices', aliases: ['pudina'], image: null },
  pumpkin: { displayNameEn: 'Pumpkin', displayNameTa: 'பூசணிக்காய்', category: 'vegetables', aliases: ['poosanikkai'], image: null },
  raddish: { displayNameEn: 'Radish', displayNameTa: 'முள்ளங்கி', category: 'vegetables', aliases: ['mullangi'], image: null },
  'ridgeguard(tori)': { displayNameEn: 'Ridge Gourd', displayNameTa: 'பீர்க்கங்காய்', category: 'vegetables', aliases: ['peerkangai'], image: null },
  'sweet potato': { displayNameEn: 'Sweet Potato', displayNameTa: 'சர்க்கரைவள்ளிக்கிழங்கு', category: 'vegetables', aliases: ['sarkaravalli'], image: null },
  tapioca: { displayNameEn: 'Tapioca', displayNameTa: 'மரவள்ளிக்கிழங்கு', category: 'vegetables', aliases: ['maravalli', 'cassava'], image: null },
  thondekai: { displayNameEn: 'Ivy Gourd', displayNameTa: 'கோவக்காய்', category: 'vegetables', aliases: ['kovakkai'], image: null },
  turnip: { displayNameEn: 'Turnip', displayNameTa: 'டர்னிப்', category: 'vegetables', aliases: [], image: null },
  'yam(ratalu)': { displayNameEn: 'Yam', displayNameTa: 'வள்ளிக்கிழங்கு', category: 'vegetables', aliases: ['vallikizhangu'], image: null },
  'red gram/arhar/tur(whole)': { displayNameEn: 'Red Gram (Tur)', displayNameTa: 'துவரை', category: 'pulses', aliases: ['toor', 'thuvarai'], image: null },
  soyabean: { displayNameEn: 'Soyabean', displayNameTa: 'சோயாபீன்ஸ்', category: 'oilseeds', aliases: ['soybean'], image: null },
  'tamarind fruit': { displayNameEn: 'Tamarind', displayNameTa: 'புளி', category: 'spices', aliases: ['puli'], image: null },
  mushroom: { displayNameEn: 'Mushroom', displayNameTa: 'காளான்', category: 'other', aliases: ['kaalan'], image: null },

  // Fruits
  'amla(nelli kai)': { displayNameEn: 'Amla', displayNameTa: 'நெல்லிக்காய்', category: 'fruits', aliases: ['nellikkai'], image: null },
  apple: { displayNameEn: 'Apple', displayNameTa: 'ஆப்பிள்', category: 'fruits', aliases: [], image: null },
  banana: { displayNameEn: 'Banana', displayNameTa: 'வாழைப்பழம்', category: 'fruits', aliases: ['vazhaipazham'], image: null },
  'banana - green': { displayNameEn: 'Raw Banana', displayNameTa: 'வாழைக்காய்', category: 'vegetables', aliases: ['vazhaikkai', 'plantain'], image: null },
  'chikoos(sapota)': { displayNameEn: 'Sapota', displayNameTa: 'சப்போட்டா', category: 'fruits', aliases: ['chikoo'], image: null },
  'custard apple(sharifa)': { displayNameEn: 'Custard Apple', displayNameTa: 'சீதாப்பழம்', category: 'fruits', aliases: ['seethapazham'], image: null },
  'fig(anjura/anjeer)': { displayNameEn: 'Fig', displayNameTa: 'அத்திப்பழம்', category: 'fruits', aliases: ['athipazham'], image: null },
  grapes: { displayNameEn: 'Grapes', displayNameTa: 'திராட்சை', category: 'fruits', aliases: ['thiratchai'], image: null },
  'jack fruit(ripe)': { displayNameEn: 'Jackfruit', displayNameTa: 'பலாப்பழம்', category: 'fruits', aliases: ['palapazham'], image: null },
  'karbuja(musk melon)': { displayNameEn: 'Musk Melon', displayNameTa: 'முலாம்பழம்', category: 'fruits', aliases: ['mulampazham'], image: null },
  lemon: { displayNameEn: 'Lemon', displayNameTa: 'எலுமிச்சை', category: 'fruits', aliases: ['elumichai'], image: null },
  lime: { displayNameEn: 'Lime', displayNameTa: 'எலுமிச்சை', category: 'fruits', aliases: ['elumichai'], image: null },
  mango: { displayNameEn: 'Mango', displayNameTa: 'மாம்பழம்', category: 'fruits', aliases: ['maampazham'], image: null },
  'mango(raw-ripe)': { displayNameEn: 'Mango (Raw/Ripe)', displayNameTa: 'மாங்காய்', category: 'fruits', aliases: ['maangai'], image: null },
  'mousambi(sweet lime)': { displayNameEn: 'Sweet Lime', displayNameTa: 'சாத்துக்குடி', category: 'fruits', aliases: ['sathukudi'], image: null },
  orange: { displayNameEn: 'Orange', displayNameTa: 'ஆரஞ்சு', category: 'fruits', aliases: [], image: null },
  papaya: { displayNameEn: 'Papaya', displayNameTa: 'பப்பாளி', category: 'fruits', aliases: ['pappali'], image: null },
  pineapple: { displayNameEn: 'Pineapple', displayNameTa: 'அன்னாசி', category: 'fruits', aliases: ['annasi'], image: null },
  pomegranate: { displayNameEn: 'Pomegranate', displayNameTa: 'மாதுளை', category: 'fruits', aliases: ['madhulai'], image: null },
  'water melon': { displayNameEn: 'Watermelon', displayNameTa: 'தர்பூசணி', category: 'fruits', aliases: ['tharpoosani'], image: null },

  // Other produce / floriculture / coconut / betel
  coconut: { displayNameEn: 'Coconut', displayNameTa: 'தேங்காய்', category: 'other', aliases: ['thengai'], image: null },
  'tender coconut': { displayNameEn: 'Tender Coconut', displayNameTa: 'இளநீர்', category: 'other', aliases: ['ilaneer'], image: null },
  'betal leaves': { displayNameEn: 'Betel Leaves', displayNameTa: 'வெற்றிலை', category: 'other', aliases: ['vetrilai'], image: null },
  jasmine: { displayNameEn: 'Jasmine', displayNameTa: 'மல்லிகை', category: 'other', aliases: ['malligai'], image: null },
  kakada: { displayNameEn: 'Kakada', displayNameTa: 'காக்கடா', category: 'other', aliases: [], image: null },
  'marigold(calcutta)': { displayNameEn: 'Marigold', displayNameTa: 'சாமந்தி', category: 'other', aliases: ['samanthi'], image: null },
  'rose(local)': { displayNameEn: 'Rose', displayNameTa: 'ரோஜா', category: 'other', aliases: ['roja'], image: null },
  'tube flower': { displayNameEn: 'Tube Flower', displayNameTa: 'சம்பங்கி', category: 'other', aliases: [], image: null },
  'tube rose(loose)': { displayNameEn: 'Tuberose', displayNameTa: 'சம்பங்கி', category: 'other', aliases: ['sampangi'], image: null },
};

export const APPROVED_MARKET_CROP_IDS = [
  'onion',
  'tomato',
  'potato',
  'carrot',
  'garlic',
  'turmeric',
] as const;

const APPROVED_MARKET_CROP_SET = new Set<string>(APPROVED_MARKET_CROP_IDS);

export function isSupportedMarketCommodity(
  commodityKeyOrName: string,
  cropId?: string | null
): boolean {
  const cid = String(cropId || '').trim().toLowerCase();
  if (cid && APPROVED_MARKET_CROP_SET.has(cid)) return true;
  const key = String(commodityKeyOrName || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  return APPROVED_MARKET_CROP_SET.has(key);
}

export function filterSupportedCommodities<
  T extends { commodityKey: string; cropId?: string | null }
>(list: readonly T[]): T[] {
  return list.filter((item) => isSupportedMarketCommodity(item.commodityKey, item.cropId));
}

export function getMarketCommodityMeta(
  commodityKeyOrName: string,
  fallbackTa?: string | null
): MarketCommodityMeta {
  const key = String(commodityKeyOrName || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const entry = REGISTRY[key];
  if (entry) return entry;
  return {
    displayNameEn: String(commodityKeyOrName || '').trim() || 'Produce',
    displayNameTa: fallbackTa || String(commodityKeyOrName || '').trim() || 'விளைபொருள்',
    category: 'other',
    aliases: [],
    image: null,
  };
}

export function getMarketCommodityImage(commodityKeyOrName: string): ImageProps['source'] | null {
  return getMarketCommodityMeta(commodityKeyOrName).image;
}

export function matchesCommoditySearch(
  commodityKeyOrName: string,
  rawQuery: string,
  fallbackTa?: string | null
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const meta = getMarketCommodityMeta(commodityKeyOrName, fallbackTa);
  return (
    commodityKeyOrName.toLowerCase().includes(q) ||
    meta.displayNameEn.toLowerCase().includes(q) ||
    meta.displayNameTa.toLowerCase().includes(q) ||
    (fallbackTa ? fallbackTa.toLowerCase().includes(q) : false) ||
    meta.aliases.some((a) => a.toLowerCase().includes(q))
  );
}
