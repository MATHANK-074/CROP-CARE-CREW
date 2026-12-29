import type { HelpArticle, HelpCategory, HelpFaqItem } from '../types/helpSupport';

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: 'getting_started',
    titleEn: 'Getting Started',
    titleTa: 'தொடங்குவதற்கு',
    subtitleEn: 'Setting up your farm, language, and daily workflow',
    subtitleTa: 'பண்ணை, மொழி மற்றும் தினசரி செயல்பாட்டை அமைத்தல்',
    accentColor: '#08752B',
    softBg: '#EDF6E5',
    iconName: 'sprout',
  },
  {
    id: 'crop_care',
    titleEn: 'Crop Care & Tasks',
    titleTa: 'பயிர் பராமரிப்பு & பணிகள்',
    subtitleEn: 'Schedules, disease checks, and field activity logs',
    subtitleTa: 'அட்டவணைகள், நோய் பரிசோதனை மற்றும் வயல் பதிவுகள்',
    accentColor: '#166534',
    softBg: '#ECFDF3',
    iconName: 'leaf',
  },
  {
    id: 'livestock_dairy',
    titleEn: 'Livestock & Dairy',
    titleTa: 'கால்நடை & பால் பண்ணை',
    subtitleEn: 'Cow registration, milk yield, feed stock, and finance',
    subtitleTa: 'மாடு பதிவு, பால் அளவு, தீவன இருப்பு மற்றும் வரவு செலவு',
    accentColor: '#1D4ED8',
    softBg: '#EFF6FF',
    iconName: 'cow',
  },
  {
    id: 'market_prices',
    titleEn: 'Market Intelligence',
    titleTa: 'சந்தை விலை தகவல்',
    subtitleEn: 'District mandi rates, price units, and comparisons',
    subtitleTa: 'மாவட்ட சந்தை விலைகள், அலகுகள் மற்றும் ஒப்பீடு',
    accentColor: '#B45309',
    softBg: '#FEF3C7',
    iconName: 'chart',
  },
  {
    id: 'offline_sync',
    titleEn: 'Offline & Sync',
    titleTa: 'ஆஃப்லைன் & ஒத்திசைவு',
    subtitleEn: 'Working without internet and syncing pending records',
    subtitleTa: 'இணையம் இல்லாமல் பயன்படுத்துதல் மற்றும் ஒத்திசைவு',
    accentColor: '#0F766E',
    softBg: '#F0FDFA',
    iconName: 'cloud',
  },
  {
    id: 'account_security',
    titleEn: 'Account & Privacy',
    titleTa: 'கணக்கு & தனியுரிமை',
    subtitleEn: 'Email verification, password updates, and permissions',
    subtitleTa: 'மின்னஞ்சல் சரிபார்ப்பு, கடவுச்சொல் மற்றும் அனுமதிகள்',
    accentColor: '#4338CA',
    softBg: '#EEF2FF',
    iconName: 'shield',
  },
];

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'gs-add-first-farm',
    categoryId: 'getting_started',
    titleEn: 'How to add and select your active farm',
    titleTa: 'உங்கள் பண்ணையைச் சேர்ப்பது மற்றும் தேர்ந்தெடுப்பது எப்படி',
    summaryEn: 'Set your farm name, district, crops, and land area so guidance matches your location.',
    summaryTa: 'உங்கள் இடத்திற்கு ஏற்ப ஆலோசனை பெற பண்ணை பெயர், மாவட்டம் மற்றும் பயிர்களை அமைக்கவும்.',
    readMinutes: 2,
    popular: true,
    stepsEn: [
      'Open My Farm from the bottom navigation bar.',
      'Tap Add Farm and enter your farm name, district, and land area.',
      'Mark your farm boundary or location coordinates if you want local weather updates.',
      'Use the farm selector chip at the top of Home, Market, or Livestock to switch farms anytime.',
    ],
    stepsTa: [
      'கீழ் வழிசெலுத்தல் பட்டியில் உள்ள My Farm பகுதியைத் திறக்கவும்.',
      'Add Farm என்பதைத் தட்டி பண்ணை பெயர், மாவட்டம் மற்றும் பரப்பளவை உள்ளிடவும்.',
      'உள்ளூர் வானிலை தகவலுக்கு பண்ணை இருப்பிடத்தைக் குறிக்கவும்.',
      'Home, Market அல்லது Livestock மேலே உள்ள பண்ணை தேர்வி மூலம் பண்ணையை மாற்றலாம்.',
    ],
    tipsEn: [
      'You can set a default farm in Profile & Settings -> Farm Preferences.',
    ],
    tipsTa: [
      'Profile & Settings -> Farm Preferences இல் இயல்புநிலை பண்ணையை அமைக்கலாம்.',
    ],
    relatedIds: ['gs-switch-language', 'os-how-sync-works'],
  },
  {
    id: 'gs-switch-language',
    categoryId: 'getting_started',
    titleEn: 'Switching between English and Tamil',
    titleTa: 'ஆங்கிலம் மற்றும் தமிழ் மொழிகளுக்கு இடையே மாறுதல்',
    summaryEn: 'Change app labels, task guidance, and market units between English and Tamil.',
    summaryTa: 'பயன்பாட்டு மொழியை ஆங்கிலம் மற்றும் தமிழுக்கு இடையே எளிதாக மாற்றவும்.',
    readMinutes: 1,
    popular: true,
    stepsEn: [
      'Go to the Profile tab from the top-right avatar or navigation.',
      'Locate Language Selection under App Preferences.',
      'Tap English or தமிழ் to switch immediately across all screens.',
    ],
    stepsTa: [
      'மேல் வலதுபுற சுயவிவரப் படத்தைத் தட்டி Profile பக்கத்தைத் திறக்கவும்.',
      'App Preferences கீழ் உள்ள Language Selection பகுதிக்குச் செல்லவும்.',
      'English அல்லது தமிழ் என்பதைத் தட்டி உடனடியாக மொழியை மாற்றவும்.',
    ],
    tipsEn: [
      'Your selected language is saved locally on your device.',
    ],
    tipsTa: [
      'நீங்கள் தேர்ந்தெடுத்த மொழி உங்கள் சாதனத்தில் சேமிக்கப்படும்.',
    ],
    relatedIds: ['gs-add-first-farm', 'gs-units-format'],
  },
  {
    id: 'gs-units-format',
    categoryId: 'getting_started',
    titleEn: 'Configuring land, weight, and currency units',
    titleTa: 'நிலம், எடை மற்றும் நாணய அலகுகளை அமைத்தல்',
    summaryEn: 'Display land in Acres, Hectares, or Cents and weights in Kilograms or Quintals.',
    summaryTa: 'நிலத்தை ஏக்கர், ஹெக்டேர் அல்லது சென்ட் மற்றும் எடையை கிலோ அல்லது குவிண்டாலில் பார்க்கலாம்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Units & Format.',
      'Choose your preferred Land Area Unit (Acre, Hectare, or Cent).',
      'Choose Weight Unit (Kilogram or Quintal) and Date Format.',
      'Tap Save Preferences when the save bar appears.',
    ],
    stepsTa: [
      'Profile -> Units & Format பகுதியைத் திறக்கவும்.',
      'நிலப் பரப்பளவு அலகை (ஏக்கர், ஹெக்டேர் அல்லது சென்ட்) தேர்ந்தெடுக்கவும்.',
      'எடை அலகு மற்றும் தேதி வடிவத்தைத் தேர்ந்தெடுக்கவும்.',
      'Save Preferences பொத்தானைத் தட்டி சேமிக்கவும்.',
    ],
    tipsEn: [
      'Changing display units converts how values are shown without altering stored farm records.',
    ],
    tipsTa: [
      'அலகுகளை மாற்றும்போது சேமிக்கப்பட்ட பண்ணை பதிவுகளின் அடிப்படை மதிப்புகள் மாறாது.',
    ],
    relatedIds: ['mp-price-units', 'gs-switch-language'],
  },
  {
    id: 'gs-notification-prefs',
    categoryId: 'getting_started',
    titleEn: 'Managing farming alerts and quiet hours',
    titleTa: 'விவசாய எச்சரிக்கைகள் மற்றும் அமைதி நேரத்தை நிர்வகித்தல்',
    summaryEn: 'Control which crop, livestock, feed, and task reminders you receive.',
    summaryTa: 'பயிர், கால்நடை, தீவனம் மற்றும் பணி நினைவூட்டல்களை உங்கள் விருப்பப்படி கட்டுப்படுத்தவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Notifications.',
      'Toggle individual alert categories such as Crop & Disease, Task Reminders, or Feed Inventory.',
      'Enable Quiet Hours to pause non-urgent alerts at night.',
    ],
    stepsTa: [
      'Profile -> Notifications பகுதியைத் திறக்கவும்.',
      'பயிர், பணி, தீவனம் போன்ற பிரிவுகளின் எச்சரிக்கைகளை இயக்கவும் அல்லது நிறுத்தவும்.',
      'இரவு நேரத்தில் அமைதி நேரத்தை (Quiet Hours) அமைக்கவும்.',
    ],
    tipsEn: [
      'Also verify device notification permission in Profile -> Privacy & Data -> App Permissions.',
    ],
    tipsTa: [
      'Profile -> Privacy & Data -> App Permissions இல் அறிவிப்பு அனுமதியையும் சரிபார்க்கவும்.',
    ],
    relatedIds: ['as-app-permissions', 'cc-daily-tasks'],
  },
  {
    id: 'cc-supported-crops',
    categoryId: 'crop_care',
    titleEn: 'Supported MVP crops in KrishiGuard',
    titleTa: 'KrishiGuard இல் ஆதரிக்கப்படும் பயிர்கள்',
    summaryEn: 'View the crops supported for deterministic planning and market intelligence.',
    summaryTa: 'திட்டமிடல் மற்றும் சந்தை விலைக்கு ஆதரிக்கப்படும் பயிர்களைப் பார்க்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'KrishiGuard currently supports Turmeric, Tomato, Potato, Carrot, Garlic, and Onion for crop guidance.',
      'Market Intelligence displays verified MVP crop prices to avoid clutter from unrelated commodities.',
      'Select your active crop inside My Farm to generate stage-based tasks.',
    ],
    stepsTa: [
      'KrishiGuard தற்போது மஞ்சள், தக்காளி, உருளைக்கிழங்கு, கேரட், பூண்டு மற்றும் வெங்காயம் ஆகியவற்றை ஆதரிக்கிறது.',
      'My Farm இல் உங்கள் பயிரைத் தேர்ந்தெடுத்தால் அதற்கான பணிகள் உருவாக்கப்படும்.',
    ],
    tipsEn: [
      'Keep your sowing or planting date accurate for timely irrigation and care reminders.',
    ],
    tipsTa: [
      'சரியான நடவு தேதியை உள்ளிட்டால் சரியான நேரத்தில் பராமரிப்பு நினைவூட்டல்கள் கிடைக்கும்.',
    ],
    relatedIds: ['cc-daily-tasks', 'cc-disease-scan'],
  },
  {
    id: 'cc-daily-tasks',
    categoryId: 'crop_care',
    titleEn: 'Completing and tracking daily farm tasks',
    titleTa: 'தினசரி பண்ணைப் பணிகளை முடித்தல் மற்றும் கண்காணித்தல்',
    summaryEn: 'Mark crop and cattle care activities complete even when working offline in the field.',
    summaryTa: 'வயலில் இணையம் இல்லாதபோதும் பயிர் மற்றும் கால்நடை பணிகளை முடித்ததாகப் பதிவு செய்யலாம்.',
    readMinutes: 2,
    popular: true,
    stepsEn: [
      'Open the Tasks tab from the bottom bar.',
      'Filter by Today, Upcoming, or Overdue tasks.',
      'Tap the completion circle next to any task to record that you finished it.',
      'Completed tasks sync automatically when your device reconnects.',
    ],
    stepsTa: [
      'கீழே உள்ள Tasks தாவலைத் திறக்கவும்.',
      'இன்றைய அல்லது வரவிருக்கும் பணிகளைப் பார்க்கவும்.',
      'பணியின் அருகிலுள்ள வட்டத்தைத் தட்டி முடித்ததாகப் பதிவு செய்யவும்.',
      'இணையம் கிடைக்கும்போது பதிவுகள் தானாக ஒத்திசைக்கப்படும்.',
    ],
    tipsEn: [
      'Do not skip overdue tasks without reviewing if irrigation or spraying is still needed.',
    ],
    tipsTa: [
      'தாமதமான பணிகளை நீக்கும் முன் அவை இன்னும் தேவையா என்பதைச் சரிபார்க்கவும்.',
    ],
    relatedIds: ['cc-supported-crops', 'os-how-sync-works'],
  },
  {
    id: 'cc-disease-scan',
    categoryId: 'crop_care',
    titleEn: 'Using crop leaf inspection safely',
    titleTa: 'இலை நோய் பரிசோதனையைப் பாதுகாப்பாகப் பயன்படுத்துதல்',
    summaryEn: 'Capture clear leaf photos in daylight and review recommended non-chemical checks first.',
    summaryTa: 'பகல் வெளிச்சத்தில் தெளிவான இலைப் படங்களை எடுத்து முதற்கட்ட பரிசோதனையைப் பார்க்கவும்.',
    readMinutes: 3,
    stepsEn: [
      'Open the Tools or Crop Care disease check screen.',
      'Take a focused photo of a single affected leaf in natural daylight.',
      'Review the detected condition and follow field-sanitation or expert verification steps.',
    ],
    stepsTa: [
      'பயிர் நோய் பரிசோதனை திரைக்குச் செல்லவும்.',
      'பகல் வெளிச்சத்தில் பாதிக்கப்பட்ட இலையின் தெளிவான படத்தை எடுக்கவும்.',
      'பரிசோதனை முடிவைப் பார்த்து பரிந்துரைக்கப்பட்ட பாதுகாப்பான நடவடிக்கைகளைப் பின்பற்றவும்.',
    ],
    tipsEn: [
      'KrishiGuard does not issue automatic chemical prescriptions; consult an agricultural officer before spraying.',
    ],
    tipsTa: [
      'மருந்து தெளிப்பதற்கு முன் வேளாண் அலுவலரின் ஆலோசனையைப் பெறுவது சிறந்தது.',
    ],
    relatedIds: ['cc-supported-crops', 'as-app-permissions'],
  },
  {
    id: 'cc-weather-guidance',
    categoryId: 'crop_care',
    titleEn: 'Understanding farm weather advisories',
    titleTa: 'பண்ணை வானிலை ஆலோசனைகளைப் புரிந்துகொள்ளுதல்',
    summaryEn: 'Check rainfall, temperature, and humidity alerts for your saved farm district.',
    summaryTa: 'உங்கள் பண்ணை மாவட்டத்திற்கான மழை, வெப்பநிலை மற்றும் ஈரப்பத எச்சரிக்கைகளைப் பார்க்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Ensure your farm has a valid district or saved location in My Farm.',
      'Open Home to view the latest cached or live weather card.',
      'Plan irrigation and harvesting around rain probability windows.',
    ],
    stepsTa: [
      'My Farm இல் உங்கள் பண்ணைக்கு மாவட்டம் அல்லது இருப்பிடம் சேர்க்கப்பட்டுள்ளதை உறுதி செய்யவும்.',
      'Home திரையில் சமீபத்திய வானிலை தகவலைப் பார்க்கவும்.',
    ],
    tipsEn: [
      'Last fetched weather remains visible offline with its sync timestamp.',
    ],
    tipsTa: [
      'கடைசியாகப் பெற்ற வானிலை தகவல் ஆஃப்லைனிலும் பார்க்கக் கிடைக்கும்.',
    ],
    relatedIds: ['gs-add-first-farm', 'os-how-sync-works'],
  },
  {
    id: 'ld-register-cow',
    categoryId: 'livestock_dairy',
    titleEn: 'Registering a cow in 5 steps',
    titleTa: '5 படிகளில் மாட்டைப் பதிவு செய்தல்',
    summaryEn: 'Add breed, life stage, lactation, and pregnancy status to unlock automatic daily care.',
    summaryTa: 'இனம், பருவம் மற்றும் கறவை நிலையைப் பதிவு செய்து தினசரி பராமரிப்பு வழிகாட்டலைப் பெறுங்கள்.',
    readMinutes: 3,
    popular: true,
    stepsEn: [
      'Open the Livestock tab and tap Add Cattle.',
      'Follow the 5-step flow: Basic Identity, Breed Selection, Age & Life Stage, Lactation & Milk, and Health & Pregnancy.',
      'Review details and tap Save Cow.',
      'Automatic daily cattle care tasks are generated based on your cow’s classification.',
    ],
    stepsTa: [
      'Livestock தாவலைத் திறந்து Add Cattle என்பதைத் தட்டவும்.',
      'அடிப்படை தகவல், இனம், வயது, பால் நிலை மற்றும் ஆரோக்கியம் ஆகிய 5 படிகளை நிரப்பவும்.',
      'Save Cow என்பதைத் தட்டி சேமிக்கவும்.',
      'மாட்டின் நிலைக்கு ஏற்ப தினசரி பராமரிப்பு பணிகள் தானாக உருவாக்கப்படும்.',
    ],
    tipsEn: [
      'Currently the Livestock module supports dairy cows; poultry and goats are planned for future phases.',
    ],
    tipsTa: [
      'தற்போது கால்நடை பிரிவு பசு மாடுகளுக்கான பராமரிப்பை மட்டுமே ஆதரிக்கிறது.',
    ],
    relatedIds: ['ld-record-milk', 'ld-feed-inventory'],
  },
  {
    id: 'ld-record-milk',
    categoryId: 'livestock_dairy',
    titleEn: 'Recording daily morning and evening milk yield',
    titleTa: 'காலை மற்றும் மாலை பால் அளவைப் பதிவு செய்தல்',
    summaryEn: 'Log per-cow milk litres, fat/SNF notes, and milk sales quickly.',
    summaryTa: 'ஒவ்வொரு மாட்டின் பால் அளவு மற்றும் விற்பனை விவரங்களை எளிதாகப் பதிவு செய்யவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Livestock -> Milk Production -> Record Milk.',
      'Select the lactating cow, date, and Morning or Evening session.',
      'Enter milk quantity in litres and save.',
    ],
    stepsTa: [
      'Livestock -> Milk Production -> Record Milk பகுதிக்குச் செல்லவும்.',
      'மாடு, தேதி மற்றும் காலை/மாலை வேளையைத் தேர்ந்தெடுக்கவும்.',
      'பால் அளவை லிட்டரில் உள்ளிட்டு சேமிக்கவும்.',
    ],
    tipsEn: [
      'Recorded milk sales can link with Dairy Income & Expenses for accurate monthly surplus.',
    ],
    tipsTa: [
      'பால் விற்பனை பதிவுகள் பால் பண்ணை வரவு செலவு கணக்குடன் இணைக்கப்படும்.',
    ],
    relatedIds: ['ld-register-cow', 'ld-dairy-finance'],
  },
  {
    id: 'ld-feed-inventory',
    categoryId: 'livestock_dairy',
    titleEn: 'Managing feed stock, usage, and low-stock alerts',
    titleTa: 'தீவன இருப்பு, பயன்பாடு மற்றும் குறைந்த இருப்பு எச்சரிக்கைகள்',
    summaryEn: 'Add green fodder, dry fodder, concentrates, and minerals to track remaining days.',
    summaryTa: 'பசுந்தீவனம், உலர் தீவனம் மற்றும் அடர்தீவன இருப்பைச் சேர்த்து பயன்பாட்டைக் கண்காணிக்கவும்.',
    readMinutes: 3,
    stepsEn: [
      'Open Livestock -> Feed Inventory and tap Add Stock.',
      'Choose from the Tamil Nadu cattle feed catalogue and enter quantity and cost.',
      'Use Record Usage after feeding to deduct stock automatically.',
      'Check Wastage & Stock Correction if physical stock differs.',
    ],
    stepsTa: [
      'Livestock -> Feed Inventory திறந்து Add Stock என்பதைத் தட்டவும்.',
      'தமிழ்நாடு தீவனப் பட்டியலில் இருந்து தீவனத்தைத் தேர்ந்தெடுத்து அளவை உள்ளிடவும்.',
      'தீவனம் இட்ட பிறகு Record Usage மூலம் இருப்பைக் கழிக்கவும்.',
    ],
    tipsEn: [
      'Set a low-stock threshold when adding stock to get timely replenishment reminders.',
    ],
    tipsTa: [
      'தீவனம் சேர்க்கும்போது குறைந்தபட்ச இருப்பு அளவை அமைத்தால் எச்சரிக்கை கிடைக்கும்.',
    ],
    relatedIds: ['ld-register-cow', 'ld-dairy-finance'],
  },
  {
    id: 'ld-dairy-finance',
    categoryId: 'livestock_dairy',
    titleEn: 'Tracking dairy income, expenses, and pending payments',
    titleTa: 'பால் பண்ணை வரவு, செலவு மற்றும் நிலுவைத் தொகையைக் கண்காணித்தல்',
    summaryEn: 'View net monthly surplus across milk sales, feed purchases, and veterinary costs.',
    summaryTa: 'பால் விற்பனை, தீவன செலவு மற்றும் மருத்துவ செலவுகளின் நிகர லாபத்தைப் பார்க்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Livestock -> Income & Expenses.',
      'Tap Add Income or Add Expense to log transactions.',
      'Use Transaction History and Analytics & Reports to review monthly breakdowns.',
    ],
    stepsTa: [
      'Livestock -> Income & Expenses பகுதியைத் திறக்கவும்.',
      'Add Income அல்லது Add Expense தட்டி பதிவு செய்யவும்.',
      'Transaction History மற்றும் Analytics மூலம் மாத அறிக்கையைப் பார்க்கவும்.',
    ],
    tipsEn: [
      'Payment statuses (Received, Partial, Pending) help track cooperative or buyer dues.',
    ],
    tipsTa: [
      'நிலுவைத் தொகையைக் கண்காணிக்க Received, Partial, Pending நிலைகளைப் பயன்படுத்தலாம்.',
    ],
    relatedIds: ['ld-record-milk', 'ld-feed-inventory'],
  },
  {
    id: 'mp-district-prices',
    categoryId: 'market_prices',
    titleEn: 'How district market prices are collected',
    titleTa: 'மாவட்ட சந்தை விலைகள் எவ்வாறு பெறப்படுகின்றன',
    summaryEn: 'Understand AGMARKNET mandi synchronization and why some districts show fewer entries.',
    summaryTa: 'AGMARKNET சந்தை விலைகள் எவ்வாறு ஒத்திசைக்கப்படுகின்றன என்பதைப் புரிந்துகொள்ளுங்கள்.',
    readMinutes: 2,
    popular: true,
    stepsEn: [
      'Open the Market tab from the bottom navigation bar.',
      'KrishiGuard syncs published AGMARKNET observations via the backend and caches them offline.',
      'Use Explore Markets to pick a supported crop and view nearby Tamil Nadu mandis.',
    ],
    stepsTa: [
      'கீழ் பட்டியில் உள்ள Market தாவலைத் திறக்கவும்.',
      'KrishiGuard சேவையகம் வழியாக AGMARKNET விலைகளைப் பெற்று ஆஃப்லைனிலும் சேமிக்கிறது.',
      'Explore Markets மூலம் பயிர் வாரியான சந்தை விலைகளைப் பார்க்கலாம்.',
    ],
    tipsEn: [
      'If your district has no arrival for a crop on a given day, use Compare Markets to check neighboring districts.',
    ],
    tipsTa: [
      'உங்கள் மாவட்டத்தில் விலை இல்லையெனில் Compare Markets மூலம் அருகிலுள்ள மாவட்டங்களைப் பார்க்கவும்.',
    ],
    relatedIds: ['mp-price-units', 'mp-selling-assistant'],
  },
  {
    id: 'mp-price-units',
    categoryId: 'market_prices',
    titleEn: 'Why prices are shown per kilogram (₹/kg)',
    titleTa: 'விலைகள் ஏன் கிலோவிற்கு (₹/kg) காட்டப்படுகின்றன',
    summaryEn: 'AGMARKNET reports wholesale rates per quintal (100 kg); KrishiGuard converts verified rates to ₹/kg.',
    summaryTa: 'AGMARKNET குவிண்டால் (100 கிலோ) விலையை KrishiGuard கிலோ விலையாக மாற்றி வழங்குகிறது.',
    readMinutes: 2,
    stepsEn: [
      'Government mandi records normally report rupees per quintal (100 kg).',
      'KrishiGuard verifies the commodity source unit and divides by 100 for farmer-friendly ₹/kg display.',
      'Original source units and arrival dates are preserved for transparency.',
    ],
    stepsTa: [
      'அரசு சந்தைப் பதிவுகள் பொதுவாக 100 கிலோ (குவிண்டால்) அடிப்படையில் இருக்கும்.',
      'KrishiGuard அதை சரிபார்த்து எளிதாகப் புரிந்துகொள்ள ₹/kg ஆகக் காட்டுகிறது.',
    ],
    tipsEn: [
      'Check the arrival date badge on every market card to confirm how recent the rate is.',
    ],
    tipsTa: [
      'விலை எவ்வளவு சமீபத்தியது என்பதை அறிய தேதி குறிப்பைப் பார்க்கவும்.',
    ],
    relatedIds: ['mp-district-prices', 'gs-units-format'],
  },
  {
    id: 'mp-selling-assistant',
    categoryId: 'market_prices',
    titleEn: 'Estimating net proceeds with Selling Assistant',
    titleTa: 'விற்பனை உதவியாளர் மூலம் நிகர வருமானத்தைக் கணக்கிடுதல்',
    summaryEn: 'Factor in harvest quantity, transport cost, and loading fees before choosing a mandi.',
    summaryTa: 'போக்குவரத்து மற்றும் ஏற்றுமதி செலவுகளைக் கழித்து நிகர வருமானத்தைக் கணக்கிடவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Market -> Selling Assistant.',
      'Select your crop, target market, and harvest weight.',
      'Enter estimated transport and market expenses to view projected net proceeds.',
    ],
    stepsTa: [
      'Market -> Selling Assistant பகுதியைத் திறக்கவும்.',
      'பயிர், சந்தை மற்றும் அறுவடை எடையைத் தேர்ந்தெடுக்கவும்.',
      'போக்குவரத்து செலவுகளை உள்ளிட்டு நிகர வருமானத்தைக் கணக்கிடவும்.',
    ],
    tipsEn: [
      'Calculated estimates are planning aids; confirm live mandi demand before transport.',
    ],
    tipsTa: [
      'பயணத்திற்கு முன் நேரடி சந்தை தேவையை உறுதிப்படுத்திக் கொள்ளவும்.',
    ],
    relatedIds: ['mp-district-prices', 'mp-price-units'],
  },
  {
    id: 'os-how-sync-works',
    categoryId: 'offline_sync',
    titleEn: 'How offline mode and automatic sync work',
    titleTa: 'ஆஃப்லைன் பயன்பாடு மற்றும் தானியங்கி ஒத்திசைவு எவ்வாறு செயல்படுகிறது',
    summaryEn: 'Record tasks, milk yields, and farm updates offline; KrishiGuard syncs when online.',
    summaryTa: 'இணையம் இல்லாதபோதும் பதிவுகளைச் செய்யலாம்; இணையம் வந்ததும் தானாக ஒத்திசைக்கப்படும்.',
    readMinutes: 2,
    popular: true,
    stepsEn: [
      'KrishiGuard stores your farms, tasks, and market snapshots in local SQLite/storage.',
      'Any changes made offline are placed in a local pending outbox.',
      'When connectivity returns, pending items sync in the background according to your Sync Settings.',
    ],
    stepsTa: [
      'உங்கள் பண்ணை, பணிகள் மற்றும் சந்தை தரவுகள் சாதனத்தில் சேமிக்கப்படும்.',
      'ஆஃப்லைனில் செய்யும் மாற்றங்கள் நிலுவைப் பட்டியலில் சேர்க்கப்படும்.',
      'இணையம் கிடைத்ததும் அவை தானாக சேவையகத்துடன் ஒத்திசைக்கப்படும்.',
    ],
    tipsEn: [
      'Check Profile -> Sync Settings -> Pending Changes before signing out or deleting an account.',
    ],
    tipsTa: [
      'வெளியேறும் முன் Profile -> Sync Settings இல் நிலுவையில் உள்ள மாற்றங்களைச் சரிபார்க்கவும்.',
    ],
    relatedIds: ['os-resolve-failed-sync', 'os-offline-storage'],
  },
  {
    id: 'os-resolve-failed-sync',
    categoryId: 'offline_sync',
    titleEn: 'Troubleshooting failed or stuck sync items',
    titleTa: 'தோல்வியடைந்த ஒத்திசைவைச் சரிசெய்தல்',
    summaryEn: 'Retry pending mutations safely without losing your recorded farm activity.',
    summaryTa: 'பதிவு செய்த தரவுகள் இழக்காமல் நிலுவையில் உள்ள ஒத்திசைவை மீண்டும் முயற்சிக்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Sync Settings.',
      'Check Pending Changes or Failed Sync Items to see the specific reason.',
      'Ensure you are signed in and have an active internet connection, then tap Retry.',
    ],
    stepsTa: [
      'Profile -> Sync Settings பகுதியைத் திறக்கவும்.',
      'Pending அல்லது Failed Sync பட்டியலைத் திறந்து காரணத்தைப் பார்க்கவும்.',
      'இணைய இணைப்பை உறுதிப்படுத்தி Retry என்பதைத் தட்டவும்.',
    ],
    tipsEn: [
      'Avoid clearing app storage while pending items remain unsynced.',
    ],
    tipsTa: [
      'நிலுவையில் உள்ள பதிவுகள் இருக்கும்போது பயன்பாட்டுத் தரவை அழிக்க வேண்டாம்.',
    ],
    relatedIds: ['os-how-sync-works', 'os-offline-storage'],
  },
  {
    id: 'os-offline-storage',
    categoryId: 'offline_sync',
    titleEn: 'Managing offline cache and data usage',
    titleTa: 'ஆஃப்லைன் சேமிப்பு மற்றும் டேட்டா பயன்பாட்டை நிர்வகித்தல்',
    summaryEn: 'Inspect how much local space market caches and farm records use on your phone.',
    summaryTa: 'உங்கள் சாதனத்தில் ஆஃப்லைன் தரவுகள் எவ்வளவு இடம் பிடிக்கின்றன என்பதைப் பார்க்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Offline Storage to inspect SQLite and media cache usage.',
      'Open Profile -> Data Usage to view bandwidth-saving options and sync statistics.',
      'Use protected cleanup only for temporary cache, never active pending outbox records.',
    ],
    stepsTa: [
      'Profile -> Offline Storage இல் சேமிப்பு அளவைப் பார்க்கலாம்.',
      'Profile -> Data Usage இல் இணைய டேட்டா பயன்பாட்டைக் கட்டுப்படுத்தலாம்.',
    ],
    tipsEn: [
      'Incremental market sync downloads only changed records after the initial snapshot.',
    ],
    tipsTa: [
      'முதல் ஒத்திசைவிற்குப் பிறகு மாறிய சந்தை பதிவுகள் மட்டுமே பதிவிறக்கப்படும்.',
    ],
    relatedIds: ['os-how-sync-works', 'os-resolve-failed-sync'],
  },
  {
    id: 'as-verify-email',
    categoryId: 'account_security',
    titleEn: 'Verifying your email address with OTP',
    titleTa: 'மின்னஞ்சல் முகவரியை OTP மூலம் சரிபார்த்தல்',
    summaryEn: 'Request a 6-digit verification code and confirm your email in Account Security.',
    summaryTa: '6 இலக்க OTP குறியீடு மூலம் உங்கள் மின்னஞ்சல் முகவரியைச் சரிபார்க்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Account Security -> Email Address.',
      'Tap Send Verification Code to receive a 6-digit OTP via email.',
      'Enter the 6 digits and tap Verify Email.',
    ],
    stepsTa: [
      'Profile -> Account Security -> Email Address பகுதியைத் திறக்கவும்.',
      'Send Verification Code என்பதைத் தட்டி OTP பெறவும்.',
      '6 இலக்க எண்ணை உள்ளிட்டு Verify Email என்பதைத் தட்டவும்.',
    ],
    tipsEn: [
      'Check your spam folder if the verification email takes more than a minute.',
    ],
    tipsTa: [
      'மின்னஞ்சல் வரவில்லை எனில் Spam கோப்புறையைச் சரிபார்க்கவும்.',
    ],
    relatedIds: ['as-change-password', 'as-app-permissions'],
  },
  {
    id: 'as-change-password',
    categoryId: 'account_security',
    titleEn: 'Updating your password and signing out other devices',
    titleTa: 'கடவுச்சொல்லை மாற்றுதல் மற்றும் பிற சாதனங்களிலிருந்து வெளியேறுதல்',
    summaryEn: 'Keep your farmer account protected with a strong password and active session review.',
    summaryTa: 'வலுவான கடவுச்சொல் மற்றும் சாதனப் பட்டியல் மூலம் கணக்கைப் பாதுகாக்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Account Security -> Change Password.',
      'Enter your current password and a new strong password.',
      'Review Active Sessions or tap Sign Out from Other Devices if you see an unfamiliar device.',
    ],
    stepsTa: [
      'Profile -> Account Security -> Change Password பகுதியைத் திறக்கவும்.',
      'தற்போதைய மற்றும் புதிய கடவுச்சொல்லை உள்ளிடவும்.',
      'சந்தேகத்திற்குரிய சாதனங்கள் இருந்தால் Sign Out from Other Devices பயன்படுத்தவும்.',
    ],
    tipsEn: [
      'Never share your password or verification codes with anyone.',
    ],
    tipsTa: [
      'கடவுச்சொல் அல்லது OTP குறியீட்டை யாரிடமும் பகிர வேண்டாம்.',
    ],
    relatedIds: ['as-verify-email', 'as-app-permissions'],
  },
  {
    id: 'as-app-permissions',
    categoryId: 'account_security',
    titleEn: 'Why KrishiGuard asks for location, camera, and notifications',
    titleTa: 'இருப்பிடம், கேமரா மற்றும் அறிவிப்பு அனுமதிகள் ஏன் கேட்கப்படுகின்றன',
    summaryEn: 'Understand each permission and manage access anytime in App Permissions.',
    summaryTa: 'ஒவ்வொரு அனுமதியின் பயன்பாட்டையும் App Permissions திரையில் சரிபார்க்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Privacy & Data -> App Permissions.',
      'Review Location (farm boundary & weather), Notifications (care reminders), and Camera/Photos (leaf checks & feedback).',
      'Tap Request Permission or Open System Settings to adjust any permission.',
    ],
    stepsTa: [
      'Profile -> Privacy & Data -> App Permissions பகுதியைத் திறக்கவும்.',
      'இருப்பிடம், அறிவிப்பு மற்றும் கேமரா அனுமதிகளின் நிலையைப் பார்க்கவும்.',
      'தேவையானால் அனுமதி வழங்கவும் அல்லது சாதன அமைப்புகளைத் திறக்கவும்.',
    ],
    tipsEn: [
      'KrishiGuard only uses foreground location when you mark your farm.',
    ],
    tipsTa: [
      'நீங்கள் பண்ணையைக் குறிக்கும்போது மட்டுமே இருப்பிடத் தகவல் பயன்படுத்தப்படும்.',
    ],
    relatedIds: ['as-verify-email', 'gs-notification-prefs'],
  },
  {
    id: 'as-privacy-controls',
    categoryId: 'account_security',
    titleEn: 'Managing privacy preferences and data export',
    titleTa: 'தனியுரிமை விருப்பங்கள் மற்றும் தரவு பதிவிறக்கம்',
    summaryEn: 'Control optional diagnostics and preview what data is included in exports.',
    summaryTa: 'விருப்பத் தரவு பகிர்வு மற்றும் உங்கள் தரவு ஏற்றுமதி விருப்பங்களை நிர்வகிக்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Profile -> Privacy & Data -> Privacy Preferences to toggle optional analytics or personalization.',
      'Open Profile -> Privacy & Data -> Download My Data to review exportable categories.',
      'Note that full server-side export packaging and account deletion are staged for backend integration.',
    ],
    stepsTa: [
      'Profile -> Privacy & Data -> Privacy Preferences இல் விருப்பங்களை மாற்றலாம்.',
      'Download My Data இல் ஏற்றுமதி செய்யக்கூடிய தரவு பிரிவுகளைப் பார்க்கலாம்.',
    ],
    tipsEn: [
      'Essential synchronization status remains active so your offline farm records do not get lost.',
    ],
    tipsTa: [
      'ஆஃப்லைன் பதிவுகள் பாதுகாப்பாக ஒத்திசைக்க அடிப்படை ஒத்திசைவு நிலை தொடர்ந்து செயல்படும்.',
    ],
    relatedIds: ['as-app-permissions', 'os-how-sync-works'],
  },
  {
    id: 'ld-health-records',
    categoryId: 'livestock_dairy',
    titleEn: 'Recording cattle health observations and vaccinations',
    titleTa: 'மாடுகளின் ஆரோக்கியம் மற்றும் தடுப்பூசி விவரங்களைப் பதிவு செய்தல்',
    summaryEn: 'Log symptoms, temperature, or vet visits quickly from the Livestock dashboard.',
    summaryTa: 'அறிகுறிகள் அல்லது கால்நடை மருத்துவர் வருகையை எளிதாகப் பதிவு செய்யவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Livestock and tap Record Health.',
      'Select the cow, pick the observation type, and add optional notes.',
      'Save to update the cow’s health history and linked care tasks.',
    ],
    stepsTa: [
      'Livestock திறந்து Record Health என்பதைத் தட்டவும்.',
      'மாட்டைத் தேர்ந்தெடுத்து ஆரோக்கிய நிலையைப் பதிவு செய்யவும்.',
    ],
    tipsEn: [
      'For urgent cattle illness, contact a qualified veterinarian immediately.',
    ],
    tipsTa: [
      'அவசர உடல்நலக் குறைவிற்கு உடனடியாக கால்நடை மருத்துவரை அணுகவும்.',
    ],
    relatedIds: ['ld-register-cow', 'ld-record-milk'],
  },
  {
    id: 'mp-compare-markets',
    categoryId: 'market_prices',
    titleEn: 'Comparing crop prices across Tamil Nadu markets',
    titleTa: 'தமிழ்நாடு சந்தைகளுக்கு இடையே பயிர் விலைகளை ஒப்பிடுதல்',
    summaryEn: 'Spot price differences across mandis and factor in travel distance before selling.',
    summaryTa: 'பல்வேறு சந்தைகளின் விலை வேறுபாட்டைப் பார்த்து சிறந்த சந்தையைத் தேர்ந்தெடுக்கவும்.',
    readMinutes: 2,
    stepsEn: [
      'Open Market -> Compare Prices.',
      'Choose one of your supported crops.',
      'Sort or filter by district to compare modal ₹/kg rates and arrival dates.',
    ],
    stepsTa: [
      'Market -> Compare Prices பகுதியைத் திறக்கவும்.',
      'பயிரைத் தேர்ந்தெடுத்து மாவட்ட வாரியான விலைகளை ஒப்பிடவும்.',
    ],
    tipsEn: [
      'Higher mandi prices may be offset by higher transport costs—check Selling Assistant.',
    ],
    tipsTa: [
      'அதிக விலை கிடைக்கும் சந்தையின் போக்குவரத்து செலவையும் Selling Assistant இல் சரிபார்க்கவும்.',
    ],
    relatedIds: ['mp-district-prices', 'mp-selling-assistant'],
  },
];

export const HELP_FAQS: HelpFaqItem[] = [
  {
    id: 'faq-1',
    categoryId: 'offline_sync',
    questionEn: 'Does KrishiGuard work without an internet connection?',
    questionTa: 'இணையம் இல்லாமல் KrishiGuard செயல்படுமா?',
    answerEn:
      'Yes. Your farms, daily tasks, cached market prices, and this Help Center work offline. New entries wait in the local outbox and sync automatically when internet returns.',
    answerTa:
      'ஆம். உங்கள் பண்ணைகள், தினசரி பணிகள், சேமிக்கப்பட்ட சந்தை விலைகள் மற்றும் இந்த உதவி மையம் ஆஃப்லைனில் செயல்படும். புதிய பதிவுகள் இணையம் வந்ததும் தானாக ஒத்திசைக்கப்படும்.',
  },
  {
    id: 'faq-2',
    categoryId: 'crop_care',
    questionEn: 'Why are only six crops available in crop planning?',
    questionTa: 'பயிர் திட்டமிடலில் ஏன் ஆறு பயிர்கள் மட்டுமே உள்ளன?',
    answerEn:
      'The current KrishiGuard version focuses on verified deterministic guidance for Turmeric, Tomato, Potato, Carrot, Garlic, and Onion before expanding to additional crops.',
    answerTa:
      'தற்போதைய பதிப்பு மஞ்சள், தக்காளி, உருளைக்கிழங்கு, கேரட், பூண்டு மற்றும் வெங்காயம் ஆகியவற்றிற்கான சரிபார்க்கப்பட்ட வழிகாட்டலில் கவனம் செலுத்துகிறது.',
  },
  {
    id: 'faq-3',
    categoryId: 'market_prices',
    questionEn: 'Why does a market sometimes show no price for my district?',
    questionTa: 'சில நேரங்களில் என் மாவட்டத்திற்கு சந்தை விலை ஏன் காட்டப்படுவதில்லை?',
    answerEn:
      'AGMARKNET only publishes records when a mandi reports arrivals for that commodity on that date. Check nearby districts using Compare Markets.',
    answerTa:
      'குறிப்பிட்ட நாளில் அந்த சந்தையில் வரத்து இருந்தால் மட்டுமே AGMARKNET விலை வெளியிடும். Compare Markets மூலம் அருகிலுள்ள மாவட்டங்களைப் பார்க்கலாம்.',
  },
  {
    id: 'faq-4',
    categoryId: 'market_prices',
    questionEn: 'How are ₹/kg prices calculated from AGMARKNET rates?',
    questionTa: 'AGMARKNET விலையிலிருந்து ₹/kg எவ்வாறு கணக்கிடப்படுகிறது?',
    answerEn:
      'Verified quintal-based AGMARKNET prices (per 100 kg) are divided by 100 so you can read minimum, modal, and maximum prices per kilogram.',
    answerTa:
      'சரிபார்க்கப்பட்ட குவிண்டால் (100 கிலோ) விலைகள் 100 ஆல் வகுக்கப்பட்டு கிலோவிற்கு ₹/kg ஆகக் காட்டப்படுகின்றன.',
  },
  {
    id: 'faq-5',
    categoryId: 'livestock_dairy',
    questionEn: 'Can I register goats, buffaloes, or poultry right now?',
    questionTa: 'தற்போது ஆடு, எருமை அல்லது கோழிகளைப் பதிவு செய்ய முடியுமா?',
    answerEn:
      'No. The current Livestock release supports dairy cows only. Additional animal categories are planned for upcoming releases.',
    answerTa:
      'இல்லை. தற்போதைய கால்நடை பிரிவு பசு மாடுகளை மட்டுமே ஆதரிக்கிறது.',
  },
  {
    id: 'faq-6',
    categoryId: 'livestock_dairy',
    questionEn: 'Do I have to create a manual feed plan to get cattle care tasks?',
    questionTa: 'தினசரி பராமரிப்பு பணிகள் பெற தீவனத் திட்டம் அவசியமா?',
    answerEn:
      'No. Once you register a cow, KrishiGuard classifies its life stage and generates eligible daily care activities automatically.',
    answerTa:
      'இல்லை. மாட்டைப் பதிவு செய்தவுடன் அதன் நிலைக்கு ஏற்ப தினசரி பராமரிப்பு பணிகள் தானாக உருவாக்கப்படும்.',
  },
  {
    id: 'faq-7',
    categoryId: 'getting_started',
    questionEn: 'How do I change the app language to Tamil?',
    questionTa: 'பயன்பாட்டு மொழியை தமிழுக்கு எவ்வாறு மாற்றுவது?',
    answerEn:
      'Go to Profile -> Language Selection and tap தமிழ். All menus, labels, and bundled help articles switch immediately.',
    answerTa:
      'Profile -> Language Selection சென்று தமிழ் என்பதைத் தட்டவும். உடனடியாக அனைத்தும் தமிழுக்கு மாறும்.',
  },
  {
    id: 'faq-8',
    categoryId: 'getting_started',
    questionEn: 'Will changing Units & Format alter my saved farm measurements?',
    questionTa: 'அலகுகளை மாற்றினால் சேமிக்கப்பட்ட பண்ணை அளவுகள் மாறுமா?',
    answerEn:
      'No. Underlying records stay intact; Units & Format only changes how land, weight, and dates are displayed.',
    answerTa:
      'இல்லை. அடிப்படைப் பதிவுகள் மாறாது; திரையில் காட்டும் வடிவம் மட்டுமே மாறும்.',
  },
  {
    id: 'faq-9',
    categoryId: 'offline_sync',
    questionEn: 'What happens if I sign out with pending offline changes?',
    questionTa: 'நிலுவையில் உள்ள மாற்றங்களுடன் வெளியேறினால் என்ன ஆகும்?',
    answerEn:
      'Unsynced records on your device may not reach the server until you sign back in and sync. Always check Pending Changes in Sync Settings first.',
    answerTa:
      'ஒத்திசைக்கப்படாத பதிவுகள் சேவையகத்திற்குச் செல்லாமல் போகலாம். எனவே முதலில் Sync Settings இல் சரிபார்க்கவும்.',
  },
  {
    id: 'faq-10',
    categoryId: 'account_security',
    questionEn: 'Why is my email verification showing Action Required?',
    questionTa: 'என் மின்னஞ்சல் சரிபார்ப்பு ஏன் Action Required எனக் காட்டுகிறது?',
    answerEn:
      'Open Profile -> Account Security -> Email Address, tap Send Verification Code, and enter the 6-digit OTP sent to your inbox.',
    answerTa:
      'Profile -> Account Security -> Email Address திறந்து OTP பெற்று உள்ளிடவும்.',
  },
  {
    id: 'faq-11',
    categoryId: 'account_security',
    questionEn: 'Can I permanently delete my account from Privacy & Data?',
    questionTa: 'Privacy & Data திரையிலிருந்து என் கணக்கை நிரந்தரமாக நீக்க முடியுமா?',
    answerEn:
      'The Delete Account screen currently provides a frontend confirmation preview and safety checklist. Server-side permanent deletion is not enabled in this frontend build.',
    answerTa:
      'தற்போது கணக்கு நீக்கத் திரை முன்னோட்ட சரிபார்ப்புப் பட்டியலை மட்டுமே காட்டுகிறது; நிரந்தர சேவையக நீக்கம் இன்னும் இணைக்கப்படவில்லை.',
  },
  {
    id: 'faq-12',
    categoryId: 'account_security',
    questionEn: 'How can I export my farm and livestock data?',
    questionTa: 'என் பண்ணை மற்றும் கால்நடை தரவுகளை எவ்வாறு பதிவிறக்குவது?',
    answerEn:
      'Use Profile -> Privacy & Data -> Download My Data to select data categories and preview export options. Automated server-side export packaging is planned for backend integration.',
    answerTa:
      'Download My Data திரையில் தரவு வகைகளைத் தேர்ந்தெடுத்து முன்னோட்டத்தைப் பார்க்கலாம்.',
  },
  {
    id: 'faq-13',
    categoryId: 'crop_care',
    questionEn: 'Does KrishiGuard prescribe chemical pesticides automatically?',
    questionTa: 'KrishiGuard தானாகவே ரசாயன பூச்சிக்கொல்லிகளைப் பரிந்துரைக்குமா?',
    answerEn:
      'No. KrishiGuard does not issue automatic chemical prescriptions. Always verify with a local agricultural extension officer.',
    answerTa:
      'இல்லை. KrishiGuard தானியங்கி ரசாயன மருந்து பரிந்துரைகளை வழங்காது.',
  },
  {
    id: 'faq-14',
    categoryId: 'livestock_dairy',
    questionEn: 'Where do feed prices and expenses get recorded?',
    questionTa: 'தீவன விலைகள் மற்றும் செலவுகள் எங்கே பதிவு செய்யப்படுகின்றன?',
    answerEn:
      'Feed purchases logged in Feed Inventory can be viewed alongside other dairy transactions in Livestock -> Income & Expenses.',
    answerTa:
      'Feed Inventory இல் சேர்க்கப்படும் தீவனச் செலவுகளை Livestock -> Income & Expenses இல் பார்க்கலாம்.',
  },
  {
    id: 'faq-15',
    categoryId: 'getting_started',
    questionEn: 'How do I report a bug or suggest a new feature?',
    questionTa: 'பயன்பாட்டில் உள்ள பிழை அல்லது புதிய ஆலோசனையை எவ்வாறு தெரிவிப்பது?',
    answerEn:
      'Open Profile -> Send Feedback to compose a draft report or feature suggestion. Drafts are saved locally on your device in this frontend version.',
    answerTa:
      'Profile -> Send Feedback திறந்து உங்கள் கருத்தை வரைவாகச் சேமிக்கலாம்.',
  },
];
