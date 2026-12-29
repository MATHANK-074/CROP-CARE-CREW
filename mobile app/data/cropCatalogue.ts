import type { ImageProps } from 'expo-image';

export type CropCategoryId =
  | 'all'
  | 'vegetables'
  | 'cereals'
  | 'millets'
  | 'oilseeds'
  | 'spices'
  | 'cash_crops';

export interface CropCatalogueItem {
  cropId: string;
  englishName: string;
  tamilName: string;
  scientificName?: string;
  category: Exclude<CropCategoryId, 'all'>;
  aliases: string[];
  image: ImageProps['source'] | null;
}

const TOMATO_IMG = require('../assets/images/crops/tomato.webp');
const ONION_IMG = require('../assets/images/crops/onion.webp');
const TURMERIC_IMG = require('../assets/images/crops/turmeric.webp');
const POTATO_IMG = require('../assets/images/crops/potato.webp');
const CARROT_IMG = require('../assets/images/crops/carrot.webp');
const GARLIC_IMG = require('../assets/images/crops/garlic.webp');
const CHILLI_IMG = require('../assets/images/crops/chilli.webp');
const BRINJAL_IMG = require('../assets/images/crops/brinjal.webp');
const GROUNDNUT_IMG = require('../assets/images/crops/groundnut.webp');
const RICE_IMG = require('../assets/images/crops/rice.webp');
const SUGARCANE_IMG = require('../assets/images/crops/sugarcane.webp');
const MAIZE_IMG = require('../assets/images/crops/maize.webp');
const SORGHUM_IMG = require('../assets/images/crops/sorghum.webp');
const FINGER_MILLET_IMG = require('../assets/images/crops/finger-millet.webp');

export const NEUTRAL_CROP_PLACEHOLDER = require('../assets/images/onboarding/farm-location/farm-landscape.webp');

/**
 * Authoritative KrishiGuard crop catalogue combining supplied onboarding
 * photographs with TNAU Tamil Nadu Batch 1 crops (server/data/tnBatch1Crops.json).
 * Crops without verified photographs in the mobile bundle use `image: null`
 * rather than substituting an incorrect photograph.
 */
export const CROP_CATALOGUE: readonly CropCatalogueItem[] = [
  {
    cropId: 'tomato',
    englishName: 'Tomato',
    tamilName: 'தக்காளி',
    scientificName: 'Solanum lycopersicum',
    category: 'vegetables',
    aliases: ['thakkali', 'takkali'],
    image: TOMATO_IMG,
  },
  {
    cropId: 'onion',
    englishName: 'Onion',
    tamilName: 'வெங்காயம்',
    scientificName: 'Allium cepa',
    category: 'vegetables',
    aliases: ['vengayam', 'small onion', 'shallot'],
    image: ONION_IMG,
  },
  {
    cropId: 'turmeric',
    englishName: 'Turmeric',
    tamilName: 'மஞ்சள்',
    scientificName: 'Curcuma longa',
    category: 'spices',
    aliases: ['manjal', 'haldi'],
    image: TURMERIC_IMG,
  },
  {
    cropId: 'potato',
    englishName: 'Potato',
    tamilName: 'உருளைக்கிழங்கு',
    scientificName: 'Solanum tuberosum',
    category: 'vegetables',
    aliases: ['urulaikizhangu', 'aloo'],
    image: POTATO_IMG,
  },
  {
    cropId: 'carrot',
    englishName: 'Carrot',
    tamilName: 'கேரட்',
    scientificName: 'Daucus carota',
    category: 'vegetables',
    aliases: ['gajar'],
    image: CARROT_IMG,
  },
  {
    cropId: 'garlic',
    englishName: 'Garlic',
    tamilName: 'பூண்டு',
    scientificName: 'Allium sativum',
    category: 'spices',
    aliases: ['poondu', 'lahsun'],
    image: GARLIC_IMG,
  },
  {
    cropId: 'chilli',
    englishName: 'Chilli',
    tamilName: 'மிளகாய்',
    scientificName: 'Capsicum annuum',
    category: 'spices',
    aliases: ['milagai', 'chili', 'green chilli', 'red chilli'],
    image: CHILLI_IMG,
  },
  {
    cropId: 'brinjal',
    englishName: 'Brinjal',
    tamilName: 'கத்தரிக்காய்',
    scientificName: 'Solanum melongena',
    category: 'vegetables',
    aliases: ['kathirikkai', 'eggplant', 'aubergine'],
    image: BRINJAL_IMG,
  },
  {
    cropId: 'groundnut',
    englishName: 'Groundnut',
    tamilName: 'நிலக்கடலை',
    scientificName: 'Arachis hypogaea',
    category: 'oilseeds',
    aliases: ['nilakadalai', 'peanut', 'verkadalai'],
    image: GROUNDNUT_IMG,
  },
  {
    cropId: 'rice',
    englishName: 'Rice',
    tamilName: 'நெல்',
    scientificName: 'Oryza sativa',
    category: 'cereals',
    aliases: ['nel', 'paddy'],
    image: RICE_IMG,
  },
  {
    cropId: 'sugarcane',
    englishName: 'Sugarcane',
    tamilName: 'கரும்பு',
    scientificName: 'Saccharum officinarum',
    category: 'cash_crops',
    aliases: ['karumbu'],
    image: SUGARCANE_IMG,
  },
  {
    cropId: 'maize',
    englishName: 'Maize',
    tamilName: 'மக்காச்சோளம்',
    scientificName: 'Zea mays',
    category: 'cereals',
    aliases: ['makkacholam', 'corn'],
    image: MAIZE_IMG,
  },
  {
    cropId: 'sorghum',
    englishName: 'Sorghum',
    tamilName: 'சோளம்',
    scientificName: 'Sorghum bicolor',
    category: 'cereals',
    aliases: ['cholam', 'jowar'],
    image: SORGHUM_IMG,
  },
  {
    cropId: 'pearl_millet',
    englishName: 'Pearl Millet',
    tamilName: 'கம்பு',
    scientificName: 'Pennisetum glaucum',
    category: 'millets',
    aliases: ['kambu', 'cumbu', 'bajra'],
    image: null,
  },
  {
    cropId: 'finger_millet',
    englishName: 'Finger Millet',
    tamilName: 'கேழ்வரகு',
    scientificName: 'Eleusine coracana',
    category: 'millets',
    aliases: ['kelvaragu', 'ragi'],
    image: FINGER_MILLET_IMG,
  },
  {
    cropId: 'little_millet',
    englishName: 'Little Millet',
    tamilName: 'சாமை',
    scientificName: 'Panicum sumatrense',
    category: 'millets',
    aliases: ['samai'],
    image: null,
  },
  {
    cropId: 'foxtail_millet',
    englishName: 'Foxtail Millet',
    tamilName: 'தினை',
    scientificName: 'Setaria italica',
    category: 'millets',
    aliases: ['thinai', 'thenai'],
    image: null,
  },
  {
    cropId: 'kodo_millet',
    englishName: 'Kodo Millet',
    tamilName: 'வரகு',
    scientificName: 'Paspalum scrobiculatum',
    category: 'millets',
    aliases: ['varagu'],
    image: null,
  },
  {
    cropId: 'barnyard_millet',
    englishName: 'Barnyard Millet',
    tamilName: 'குதிரைவாலி',
    scientificName: 'Echinochloa frumentacea',
    category: 'millets',
    aliases: ['kuthiraivali', 'kudiraivali'],
    image: null,
  },
];

export const CROP_CATEGORY_ORDER: readonly CropCategoryId[] = [
  'all',
  'vegetables',
  'spices',
  'cereals',
  'millets',
  'oilseeds',
  'cash_crops',
];

export function filterCropCatalogue(
  crops: readonly CropCatalogueItem[],
  query: string,
  category: CropCategoryId
): CropCatalogueItem[] {
  const q = query.trim().toLowerCase();
  return crops.filter((crop) => {
    if (category !== 'all' && crop.category !== category) {
      return false;
    }
    if (!q) return true;
    return (
      crop.englishName.toLowerCase().includes(q) ||
      crop.tamilName.toLowerCase().includes(q) ||
      (crop.scientificName ? crop.scientificName.toLowerCase().includes(q) : false) ||
      crop.aliases.some((alias) => alias.toLowerCase().includes(q))
    );
  });
}

export function togglePreferredCropId(
  current: readonly string[],
  cropId: string
): string[] {
  if (current.includes(cropId)) {
    return current.filter((id) => id !== cropId);
  }
  return [...current, cropId];
}

export function getCropImageSource(cropIdOrName: string): ImageProps['source'] {
  const q = cropIdOrName.trim().toLowerCase();
  if (!q) return NEUTRAL_CROP_PLACEHOLDER;
  const match = CROP_CATALOGUE.find(
    (c) =>
      c.cropId.toLowerCase() === q ||
      c.englishName.toLowerCase() === q ||
      c.tamilName.toLowerCase() === q ||
      c.aliases.some((a) => a.toLowerCase() === q)
  );
  return match?.image || NEUTRAL_CROP_PLACEHOLDER;
}
