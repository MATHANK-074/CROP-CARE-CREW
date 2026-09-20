SUPPORTED_DISEASES = {
    "Apple___Apple_scab": {"crop": "Apple", "name": "Apple scab"},
    "Apple___Black_rot": {"crop": "Apple", "name": "Black rot"},
    "Apple___Cedar_apple_rust": {"crop": "Apple", "name": "Cedar apple rust"},
    "Apple___healthy": {"crop": "Apple", "name": "healthy"},
    "Blueberry___healthy": {"crop": "Blueberry", "name": "healthy"},
    "Cherry_(including_sour)___Powdery_mildew": {"crop": "Cherry", "name": "Powdery mildew"},
    "Cherry_(including_sour)___healthy": {"crop": "Cherry", "name": "healthy"},
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot": {"crop": "Corn", "name": "Cercospora leaf spot / Gray leaf spot"},
    "Corn_(maize)___Common_rust_": {"crop": "Corn", "name": "Common rust"},
    "Corn_(maize)___Northern_Leaf_Blight": {"crop": "Corn", "name": "Northern Leaf Blight"},
    "Corn_(maize)___healthy": {"crop": "Corn", "name": "healthy"},
    "Grape___Black_rot": {"crop": "Grape", "name": "Black rot"},
    "Grape___Esca_(Black_Measles)": {"crop": "Grape", "name": "Esca (Black Measles)"},
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)": {"crop": "Grape", "name": "Leaf blight (Isariopsis Leaf Spot)"},
    "Grape___healthy": {"crop": "Grape", "name": "healthy"},
    "Orange___Haunglongbing_(Citrus_greening)": {"crop": "Orange", "name": "Haunglongbing (Citrus greening)"},
    "Peach___Bacterial_spot": {"crop": "Peach", "name": "Bacterial spot"},
    "Peach___healthy": {"crop": "Peach", "name": "healthy"},
    "Pepper,_bell___Bacterial_spot": {"crop": "Pepper, bell", "name": "Bacterial spot"},
    "Pepper,_bell___healthy": {"crop": "Pepper, bell", "name": "healthy"},
    "Potato___Early_blight": {"crop": "Potato", "name": "Early blight"},
    "Potato___Late_blight": {"crop": "Potato", "name": "Late blight"},
    "Potato___healthy": {"crop": "Potato", "name": "healthy"},
    "Raspberry___healthy": {"crop": "Raspberry", "name": "healthy"},
    "Soybean___healthy": {"crop": "Soybean", "name": "healthy"},
    "Squash___Powdery_mildew": {"crop": "Squash", "name": "Powdery mildew"},
    "Strawberry___Leaf_scorch": {"crop": "Strawberry", "name": "Leaf scorch"},
    "Strawberry___healthy": {"crop": "Strawberry", "name": "healthy"},
    "Tomato___Bacterial_spot": {"crop": "Tomato", "name": "Bacterial spot"},
    "Tomato___Early_blight": {"crop": "Tomato", "name": "Early blight"},
    "Tomato___Late_blight": {"crop": "Tomato", "name": "Late blight"},
    "Tomato___Leaf_Mold": {"crop": "Tomato", "name": "Leaf Mold"},
    "Tomato___Septoria_leaf_spot": {"crop": "Tomato", "name": "Septoria leaf spot"},
    "Tomato___Spider_mites Two-spotted_spider_mite": {"crop": "Tomato", "name": "Spider mites / Two-spotted spider mite"},
    "Tomato___Target_Spot": {"crop": "Tomato", "name": "Target Spot"},
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": {"crop": "Tomato", "name": "Tomato Yellow Leaf Curl Virus"},
    "Tomato___Tomato_mosaic_virus": {"crop": "Tomato", "name": "Tomato mosaic virus"},
    "Tomato___healthy": {"crop": "Tomato", "name": "healthy"}
}

base_healthy_en = {
    "symptoms": ["No visible signs of disease. Leaf appears healthy."],
    "immediate_actions": ["No action required."],
    "prevention": ["Continue standard agricultural best practices.", "Maintain proper watering and sunlight."],
    "treatment": ["None."],
    "source": {"organization": "Krish Care 360", "title": "General Crop Maintenance", "url": "#"}
}

base_healthy_ta = {
    "symptoms": ["நோய் அறிகுறிகள் எதுவும் இல்லை. இலை ஆரோக்கியமாக உள்ளது."],
    "immediate_actions": ["எந்த நடவடிக்கையும் தேவையில்லை."],
    "prevention": ["நிலையான விவசாய நடைமுறைகளைத் தொடரவும்.", "முறையான நீர்ப்பாசனம் மற்றும் சூரிய ஒளியை பராமரிக்கவும்."],
    "treatment": ["சிகிச்சை தேவையில்லை."],
    "source": {"organization": "Krish Care 360", "title": "பொதுவான பயிர் பராமரிப்பு", "url": "#"}
}

ADVISORY_DATA = {}
ADVISORY_DATA_TA = {}

# Populate Healthy
for key in SUPPORTED_DISEASES:
    if "healthy" in key:
        ADVISORY_DATA[key] = base_healthy_en
        ADVISORY_DATA_TA[key] = base_healthy_ta

# Apple Scab
ADVISORY_DATA["Apple___Apple_scab"] = {
    "symptoms": ["Olive-green spots on leaves.", "Dark, scabby spots on fruit."],
    "immediate_actions": ["Rake and destroy fallen leaves."],
    "prevention": ["Prune trees to increase air circulation.", "Use resistant varieties."],
    "treatment": ["Apply fungicides such as Captan or Mancozeb early in the season."],
    "source": {"organization": "Agricultural Extension", "title": "Apple Scab Management", "url": "#"}
}
ADVISORY_DATA_TA["Apple___Apple_scab"] = {
    "symptoms": ["இலைகளில் ஆலிவ்-பச்சை புள்ளிகள் தோன்றும்.", "பழங்களில் இருண்ட, சிரங்கு போன்ற புள்ளிகள் தோன்றும்."],
    "immediate_actions": ["கீழே விழுந்த இலைகளைச் சேகரித்து அழிக்கவும்."],
    "prevention": ["காற்றோட்டத்தை அதிகரிக்க மரங்களை கத்தரிக்கவும்.", "நோய் எதிர்ப்புத் திறன் கொண்ட ரகங்களைப் பயன்படுத்தவும்."],
    "treatment": ["ஆரம்ப கட்டத்திலேயே கேப்டான் அல்லது மாங்கோசெப் போன்ற பூஞ்சைக் கொல்லிகளைத் தெளிக்கவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "ஆப்பிள் ஸ்கேப் மேலாண்மை", "url": "#"}
}

# Apple Black Rot
ADVISORY_DATA["Apple___Black_rot"] = {
    "symptoms": ["Purple spots on leaves.", "Brown rotting areas on fruit."],
    "immediate_actions": ["Remove infected fruits and dead wood."],
    "prevention": ["Proper pruning and removal of mummified fruits."],
    "treatment": ["Apply copper-based fungicides."],
    "source": {"organization": "Agricultural Extension", "title": "Black Rot Management", "url": "#"}
}
ADVISORY_DATA_TA["Apple___Black_rot"] = {
    "symptoms": ["இலைகளில் ஊதா நிற புள்ளிகள்.", "பழங்களில் பழுப்பு நிற அழுகிய பகுதிகள்."],
    "immediate_actions": ["பாதிக்கப்பட்ட பழங்கள் மற்றும் காய்ந்த மரக்கிளைகளை அகற்றவும்."],
    "prevention": ["சரியான முறையில் கத்தரித்தல் மற்றும் அழுகிய பழங்களை அகற்றுதல்."],
    "treatment": ["தாமிரம் கலந்த பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "கருப்பு அழுகல் மேலாண்மை", "url": "#"}
}

# Apple Cedar Apple Rust
ADVISORY_DATA["Apple___Cedar_apple_rust"] = {
    "symptoms": ["Yellow-orange spots on leaves.", "Rusty lesions on fruit."],
    "immediate_actions": ["Remove nearby cedar/juniper hosts if possible."],
    "prevention": ["Plant resistant varieties.", "Avoid planting near juniper trees."],
    "treatment": ["Apply appropriate rust fungicides in early spring."],
    "source": {"organization": "Agricultural Extension", "title": "Cedar Apple Rust", "url": "#"}
}
ADVISORY_DATA_TA["Apple___Cedar_apple_rust"] = {
    "symptoms": ["இலைகளில் மஞ்சள்-ஆரஞ்சு புள்ளிகள்.", "பழங்களில் துரு போன்ற தழும்புகள்."],
    "immediate_actions": ["அருகிலுள்ள சிடார்/ஜூனிபர் மரங்களை முடிந்தால் அகற்றவும்."],
    "prevention": ["நோய் எதிர்ப்பு சக்தி கொண்ட ரகங்களை நடவும்.", "ஜூனிபர் மரங்களுக்கு அருகில் நடுவதைத் தவிர்க்கவும்."],
    "treatment": ["வசந்த காலத்தின் துவக்கத்தில் பொருத்தமான துரு பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "சிடார் ஆப்பிள் துரு", "url": "#"}
}

# Cherry Powdery Mildew
ADVISORY_DATA["Cherry_(including_sour)___Powdery_mildew"] = {
    "symptoms": ["White powdery growth on leaves and shoots.", "Leaves may curl or twist."],
    "immediate_actions": ["Prune affected areas to reduce spread."],
    "prevention": ["Ensure adequate sunlight and air flow.", "Avoid excessive nitrogen fertilizer."],
    "treatment": ["Apply sulfur-based or potassium bicarbonate fungicides."],
    "source": {"organization": "Agricultural Extension", "title": "Cherry Powdery Mildew", "url": "#"}
}
ADVISORY_DATA_TA["Cherry_(including_sour)___Powdery_mildew"] = {
    "symptoms": ["இலைகள் மற்றும் தளிர்களில் வெள்ளை தூள் போன்ற வளர்ச்சி.", "இலைகள் சுருளலாம் அல்லது திரும்பலாம்."],
    "immediate_actions": ["நோய் பரவுவதைக் குறைக்க பாதிக்கப்பட்ட பகுதிகளை கத்தரிக்கவும்."],
    "prevention": ["போதிய சூரிய ஒளி மற்றும் காற்றோட்டத்தை உறுதி செய்யவும்.", "அதிகப்படியான நைட்ரஜன் உரத்தைத் தவிர்க்கவும்."],
    "treatment": ["கந்தகம் அல்லது பொட்டாசியம் பைகார்பனேட் அடிப்படையிலான பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "செர்ரி நுண்துகள் பூஞ்சை", "url": "#"}
}

# Corn Cercospora leaf spot
ADVISORY_DATA["Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot"] = {
    "symptoms": ["Rectangular gray to brown lesions on leaves.", "Lesions run parallel to leaf veins."],
    "immediate_actions": ["Monitor disease spread; if severe, harvest early if possible."],
    "prevention": ["Crop rotation and deep plowing to bury residue.", "Use resistant hybrids."],
    "treatment": ["Apply foliar fungicides before tasseling if disease is present."],
    "source": {"organization": "Agricultural Extension", "title": "Gray Leaf Spot in Corn", "url": "#"}
}
ADVISORY_DATA_TA["Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot"] = {
    "symptoms": ["இலைகளில் செவ்வக வடிவ சாம்பல் முதல் பழுப்பு நிற தழும்புகள்.", "தழும்புகள் இலை நரம்புகளுக்கு இணையாகச் செல்லும்."],
    "immediate_actions": ["நோய் பரவுவதைக் கண்காணிக்கவும்; கடுமையாக இருந்தால், முன்கூட்டியே அறுவடை செய்யவும்."],
    "prevention": ["பயிர் சுழற்சி மற்றும் பயிர் எச்சங்களை புதைக்க ஆழமாக உழுதல்.", "நோய் எதிர்ப்பு கலப்பினங்களைப் பயன்படுத்தவும்."],
    "treatment": ["நோய் இருந்தால் பூக்கும் பருவத்திற்கு முன் இலை பூஞ்சைக் கொல்லிகளைத் தெளிக்கவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "மக்காச்சோளத்தில் சாம்பல் இலை புள்ளி நோய்", "url": "#"}
}

# Corn Common Rust
ADVISORY_DATA["Corn_(maize)___Common_rust_"] = {
    "symptoms": ["Oval or elongated, cinnamon-brown pustules on leaves."],
    "immediate_actions": ["No immediate mechanical action; monitor for severity."],
    "prevention": ["Plant rust-resistant corn hybrids.", "Early planting can help escape peak infection."],
    "treatment": ["Fungicides may be applied if severe early in the season."],
    "source": {"organization": "Agricultural Extension", "title": "Corn Common Rust", "url": "#"}
}
ADVISORY_DATA_TA["Corn_(maize)___Common_rust_"] = {
    "symptoms": ["இலைகளில் முட்டை அல்லது நீளமான, இலவங்கப்பட்டை-பழுப்பு நிற கொப்புளங்கள்."],
    "immediate_actions": ["உடனடி இயந்திர நடவடிக்கை தேவையில்லை; தீவிரத்தை கண்காணிக்கவும்."],
    "prevention": ["துரு நோய் எதிர்ப்பு மக்காச்சோள கலப்பினங்களை நடவும்.", "முன்கூட்டியே நடுவதன் மூலம் அதிகப்படியான தொற்றைத் தவிர்க்கலாம்."],
    "treatment": ["பருவத்தின் தொடக்கத்தில் கடுமையாக இருந்தால் பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தலாம்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "மக்காச்சோள பொது துரு", "url": "#"}
}

# Corn Northern Leaf Blight
ADVISORY_DATA["Corn_(maize)___Northern_Leaf_Blight"] = {
    "symptoms": ["Large, cigar-shaped, grayish-green or tan lesions on leaves."],
    "immediate_actions": ["Assess severity; if it reaches upper leaves early, action is needed."],
    "prevention": ["Tillage to reduce surface residue.", "Crop rotation of 1-2 years away from corn."],
    "treatment": ["Fungicide application at tasseling stage."],
    "source": {"organization": "Agricultural Extension", "title": "Northern Leaf Blight", "url": "#"}
}
ADVISORY_DATA_TA["Corn_(maize)___Northern_Leaf_Blight"] = {
    "symptoms": ["இலைகளில் பெரிய, சுருட்டு வடிவ, சாம்பல்-பச்சை அல்லது பழுப்பு நிற தழும்புகள்."],
    "immediate_actions": ["தீவிரத்தை மதிப்பிடவும்; ஆரம்பத்திலேயே மேல் இலைகளை அடைந்தால் நடவடிக்கை தேவை."],
    "prevention": ["மேற்பரப்பு எச்சங்களை குறைக்க உழுதல்.", "மக்காச்சோளத்திலிருந்து 1-2 வருடங்களுக்கு பயிர் சுழற்சி."],
    "treatment": ["பூக்கும் பருவத்தில் பூஞ்சைக் கொல்லி பயன்பாடு."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "வடக்கு இலை கருகல்", "url": "#"}
}

# Grape Black Rot
ADVISORY_DATA["Grape___Black_rot"] = {
    "symptoms": ["Small circular brown spots appear on leaves.", "Fruits turn black, shrivel, and drop."],
    "immediate_actions": ["Remove and burn infected fruits and leaves immediately."],
    "prevention": ["Ensure good air circulation between vines.", "Spray recommended fungicides before the rainy season."],
    "treatment": ["Apply fungicides like Mancozeb or Myclobutanil."],
    "source": {"organization": "TNAU Agritech Portal", "title": "Grape Disease Management", "url": "https://agritech.tnau.ac.in/"}
}
ADVISORY_DATA_TA["Grape___Black_rot"] = {
    "symptoms": ["இலைகளில் சிறிய வட்டமான பழுப்பு நிற புள்ளிகள் தோன்றும்.", "பழங்கள் கறுப்பு நிறமாக மாறி, சுருங்கி உதிர்ந்துவிடும்."],
    "immediate_actions": ["பாதிக்கப்பட்ட பழங்கள் மற்றும் இலைகளை உடனடியாக அகற்றி எரிக்கவும்."],
    "prevention": ["கொடிகளுக்கு இடையில் நல்ல காற்றோட்டம் இருப்பதை உறுதி செய்யவும்.", "மழைக்காலத்திற்கு முன்பு பூஞ்சைக் கொல்லிகளைத் தெளிக்கவும்."],
    "treatment": ["மேன்கோசெப் அல்லது மைக்கோபுட்டானில் போன்ற பரிந்துரைக்கப்பட்ட பூஞ்சைக் கொல்லிகளைத் தெளிக்கவும்."],
    "source": {"organization": "TNAU Agritech Portal", "title": "Grape Disease Management", "url": "https://agritech.tnau.ac.in/"}
}

# Grape Esca (Black Measles)
ADVISORY_DATA["Grape___Esca_(Black_Measles)"] = {
    "symptoms": ["Tiger-stripe pattern of yellowing/browning on leaves.", "Small dark spots on berries (measles)."],
    "immediate_actions": ["Prune out visibly dead or severely declining cordons."],
    "prevention": ["Avoid pruning during wet weather.", "Protect large pruning wounds with wound sealant."],
    "treatment": ["No chemical cure exists; manage through proper pruning and vineyard sanitation."],
    "source": {"organization": "Agricultural Extension", "title": "Grape Esca Management", "url": "#"}
}
ADVISORY_DATA_TA["Grape___Esca_(Black_Measles)"] = {
    "symptoms": ["இலைகளில் மஞ்சள்/பழுப்பு நிறத்தில் புலி வரி போன்ற அமைப்பு.", "பழங்களில் சிறிய கருமையான புள்ளிகள் (தட்டம்மை)."],
    "immediate_actions": ["கடுமையாக பாதிக்கப்பட்ட அல்லது காய்ந்த கொடிகளை கத்தரிக்கவும்."],
    "prevention": ["ஈரமான காலநிலையில் கத்தரிப்பதைத் தவிர்க்கவும்.", "பெரிய கத்தரிப்பு காயங்களை களிம்பு கொண்டு பாதுகாக்கவும்."],
    "treatment": ["ரசாயன சிகிச்சை இல்லை; முறையான கத்தரித்தல் மற்றும் திராட்சைத் தோட்ட தூய்மை மூலம் நிர்வகிக்கவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "திராட்சை எஸ்கா மேலாண்மை", "url": "#"}
}

# Grape Leaf blight (Isariopsis Leaf Spot)
ADVISORY_DATA["Grape___Leaf_blight_(Isariopsis_Leaf_Spot)"] = {
    "symptoms": ["Irregular reddish-brown spots on leaves.", "Dark lesions on shoots."],
    "immediate_actions": ["Remove severely blighted leaves to reduce inoculum."],
    "prevention": ["Maintain open canopies to speed leaf drying.", "Clean up fallen leaves in winter."],
    "treatment": ["Apply copper-based or dithiocarbamate fungicides."],
    "source": {"organization": "Agricultural Extension", "title": "Grape Leaf Blight", "url": "#"}
}
ADVISORY_DATA_TA["Grape___Leaf_blight_(Isariopsis_Leaf_Spot)"] = {
    "symptoms": ["இலைகளில் ஒழுங்கற்ற செம்பழுப்பு நிற புள்ளிகள்.", "தளிர்களில் கருமையான தழும்புகள்."],
    "immediate_actions": ["தொற்றைக் குறைக்க கடுமையாக கருகிய இலைகளை அகற்றவும்."],
    "prevention": ["இலைகள் விரைவாக உலர காற்றோட்டமான விதானங்களை பராமரிக்கவும்.", "குளிர்காலத்தில் கீழே விழுந்த இலைகளை சுத்தம் செய்யவும்."],
    "treatment": ["தாமிரம் சார்ந்த அல்லது டைதியோகார்பமேட் பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "திராட்சை இலை கருகல்", "url": "#"}
}

# Orange Citrus greening
ADVISORY_DATA["Orange___Haunglongbing_(Citrus_greening)"] = {
    "symptoms": ["Asymmetrical yellow mottling of leaves.", "Small, lopsided, bitter-tasting fruit.", "Premature fruit drop."],
    "immediate_actions": ["Confirm diagnosis and quickly remove infected trees to save the grove."],
    "prevention": ["Control the Asian citrus psyllid vector.", "Use certified disease-free nursery trees."],
    "treatment": ["No known cure; infected trees must be removed and destroyed."],
    "source": {"organization": "Agricultural Extension", "title": "Citrus Greening (HLB)", "url": "#"}
}
ADVISORY_DATA_TA["Orange___Haunglongbing_(Citrus_greening)"] = {
    "symptoms": ["இலைகளில் சீரற்ற மஞ்சள் நிற புள்ளிகள்.", "சிறிய, ஒருபக்க சாய்வான, கசப்பான சுவையுடைய பழங்கள்.", "முன்கூட்டியே பழம் உதிர்தல்."],
    "immediate_actions": ["நோயை உறுதி செய்து, தோட்டத்தைக் காப்பாற்ற பாதிக்கப்பட்ட மரங்களை உடனடியாக அகற்றவும்."],
    "prevention": ["ஆசிய சிட்ரஸ் சில்லா (பூச்சி) பரவுவதைக் கட்டுப்படுத்தவும்.", "சான்றளிக்கப்பட்ட நோயற்ற நாற்றுகளைப் பயன்படுத்தவும்."],
    "treatment": ["சிகிச்சை இல்லை; பாதிக்கப்பட்ட மரங்களை அகற்றி அழிக்க வேண்டும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "சிட்ரஸ் பசுமை நோய் (HLB)", "url": "#"}
}

# Peach Bacterial spot
ADVISORY_DATA["Peach___Bacterial_spot"] = {
    "symptoms": ["Small, water-soaked, grayish spots on leaves.", "Spots dry up and drop out, leaving 'shot holes'.", "Deep cracking and pitting on fruit."],
    "immediate_actions": ["Avoid overhead irrigation to minimize splashing."],
    "prevention": ["Plant resistant peach varieties.", "Maintain good tree vigor through proper fertilization."],
    "treatment": ["Apply copper or oxytetracycline sprays starting at bud swell."],
    "source": {"organization": "Agricultural Extension", "title": "Peach Bacterial Spot", "url": "#"}
}
ADVISORY_DATA_TA["Peach___Bacterial_spot"] = {
    "symptoms": ["இலைகளில் சிறிய, நீர் கோர்த்த, சாம்பல் நிற புள்ளிகள்.", "புள்ளிகள் காய்ந்து உதிர்ந்து 'துளைகளை' உருவாக்கும்.", "பழங்களில் ஆழமான வெடிப்பு மற்றும் குழிகள்."],
    "immediate_actions": ["நீர் தெளித்து பாசனம் செய்வதைத் தவிர்க்கவும்."],
    "prevention": ["நோய் எதிர்ப்பு சக்தி கொண்ட பீச் ரகங்களை நடவும்.", "முறையான உரமிடுதல் மூலம் மரத்தின் வீரியத்தை பராமரிக்கவும்."],
    "treatment": ["மொட்டு விடும் பருவத்தில் தாமிரம் அல்லது ஆக்ஸிடெட்ராசைக்ளின் மருந்துகளைத் தெளிக்கவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "பீச் பாக்டீரியா புள்ளி நோய்", "url": "#"}
}

# Pepper Bacterial spot
ADVISORY_DATA["Pepper,_bell___Bacterial_spot"] = {
    "symptoms": ["Small, yellowish-green to brown spots on leaves.", "Leaves eventually turn yellow and drop.", "Scab-like spots on fruits."],
    "immediate_actions": ["Remove infected plants/leaves immediately.", "Do not work in the field when plants are wet."],
    "prevention": ["Use certified disease-free seeds and transplants.", "Rotate crops away from tomatoes and peppers for 2-3 years."],
    "treatment": ["Apply copper bactericides mixed with Mancozeb."],
    "source": {"organization": "Agricultural Extension", "title": "Bacterial Spot of Pepper", "url": "#"}
}
ADVISORY_DATA_TA["Pepper,_bell___Bacterial_spot"] = {
    "symptoms": ["இலைகளில் சிறிய, மஞ்சள்-பச்சை முதல் பழுப்பு நிற புள்ளிகள்.", "இலைகள் மஞ்சளாக மாறி உதிர்ந்துவிடும்.", "பழங்களில் சிரங்கு போன்ற புள்ளிகள்."],
    "immediate_actions": ["பாதிக்கப்பட்ட செடிகள்/இலைகளை உடனடியாக அகற்றவும்.", "செடிகள் ஈரமாக இருக்கும்போது வயலில் வேலை செய்ய வேண்டாம்."],
    "prevention": ["சான்றளிக்கப்பட்ட நோயற்ற விதைகள் மற்றும் நாற்றுகளைப் பயன்படுத்தவும்.", "தக்காளி மற்றும் மிளகாய் அல்லாத பயிர்களை 2-3 ஆண்டுகளுக்கு பயிர் சுழற்சி செய்யவும்."],
    "treatment": ["மாங்கோசெப் கலந்த தாமிர பாக்டீரியா கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "மிளகாயில் பாக்டீரியா புள்ளி நோய்", "url": "#"}
}

# Potato Early blight
ADVISORY_DATA["Potato___Early_blight"] = {
    "symptoms": ["Dark, concentric rings ('bullseye') on older leaves.", "Leaves yellow and die."],
    "immediate_actions": ["Remove affected foliage to slow the spread."],
    "prevention": ["Ensure plants have adequate nitrogen.", "Use crop rotation and remove volunteer potatoes."],
    "treatment": ["Apply protective fungicides (e.g., Chlorothalonil or Mancozeb) before symptoms become severe."],
    "source": {"organization": "Agricultural Extension", "title": "Potato Early Blight", "url": "#"}
}
ADVISORY_DATA_TA["Potato___Early_blight"] = {
    "symptoms": ["பழைய இலைகளில் இருண்ட, மைய வட்டங்கள் ('காளையின் கண்').", "இலைகள் மஞ்சளாகி இறந்துவிடும்."],
    "immediate_actions": ["நோய் பரவுவதைக் குறைக்க பாதிக்கப்பட்ட இலைகளை அகற்றவும்."],
    "prevention": ["செடிகளுக்கு போதுமான நைட்ரஜன் கிடைப்பதை உறுதி செய்யவும்.", "பயிர் சுழற்சியைப் பயன்படுத்தவும் மற்றும் தாமாக முளைத்த உருளைக்கிழங்குகளை அகற்றவும்."],
    "treatment": ["அறிகுறிகள் தீவிரமடைவதற்கு முன் பாதுகாப்பு பூஞ்சைக் கொல்லிகளை (எ.கா., குளோரோதலோனில் அல்லது மாங்கோசெப்) பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "உருளைக்கிழங்கு முன் கருகல்", "url": "#"}
}

# Potato Late blight
ADVISORY_DATA["Potato___Late_blight"] = {
    "symptoms": ["Water-soaked, dark green to black blotches on leaves.", "White fungal growth on the underside in humid conditions.", "Tubers develop reddish-brown rot."],
    "immediate_actions": ["Destroy infected plants immediately to prevent rapid spread (highly contagious)."],
    "prevention": ["Plant certified seed tubers.", "Destroy cull piles and avoid planting near infected areas."],
    "treatment": ["Immediate application of specific late-blight fungicides (e.g., Metalaxyl) if detected early."],
    "source": {"organization": "Agricultural Extension", "title": "Potato Late Blight", "url": "#"}
}
ADVISORY_DATA_TA["Potato___Late_blight"] = {
    "symptoms": ["இலைகளில் நீர் கோர்த்த, அடர் பச்சை முதல் கருப்பு நிற திட்டுகள்.", "ஈரப்பதமான நிலையில் இலைகளின் அடியில் வெள்ளை பூஞ்சை வளர்ச்சி.", "கிழங்குகளில் செம்பழுப்பு நிற அழுகல் ஏற்படும்."],
    "immediate_actions": ["விரைவாக பரவுவதைத் தடுக்க பாதிக்கப்பட்ட செடிகளை உடனடியாக அழிக்கவும் (மிகவும் தொற்றக்கூடியது)."],
    "prevention": ["சான்றளிக்கப்பட்ட விதை கிழங்குகளை நடவும்.", "குப்பை குவியல்களை அழிக்கவும் மற்றும் பாதிக்கப்பட்ட பகுதிகளுக்கு அருகில் நடுவதைத் தவிர்க்கவும்."],
    "treatment": ["ஆரம்பத்திலேயே கண்டறியப்பட்டால் குறிப்பிட்ட பின் கருகல் பூஞ்சைக் கொல்லிகளை (எ.கா., மெட்டாலாக்சில்) உடனடியாகப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "உருளைக்கிழங்கு பின் கருகல்", "url": "#"}
}

# Squash Powdery mildew
ADVISORY_DATA["Squash___Powdery_mildew"] = {
    "symptoms": ["White, powdery patches on upper and lower leaf surfaces.", "Leaves may turn yellow and wither prematurely."],
    "immediate_actions": ["Remove severely infected leaves to improve air flow."],
    "prevention": ["Plant resistant squash varieties.", "Provide adequate spacing and avoid shade."],
    "treatment": ["Apply sulfur, neem oil, or potassium bicarbonate at the first sign of disease."],
    "source": {"organization": "Agricultural Extension", "title": "Squash Powdery Mildew", "url": "#"}
}
ADVISORY_DATA_TA["Squash___Powdery_mildew"] = {
    "symptoms": ["இலைகளின் மேல் மற்றும் கீழ் பரப்புகளில் வெள்ளை, தூள் போன்ற திட்டுகள்.", "இலைகள் மஞ்சளாக மாறி முன்கூட்டியே வாடிவிடலாம்."],
    "immediate_actions": ["காற்றோட்டத்தை மேம்படுத்த கடுமையாக பாதிக்கப்பட்ட இலைகளை அகற்றவும்."],
    "prevention": ["நோய் எதிர்ப்பு சக்தி கொண்ட சுரைக்காய் / பூசணி ரகங்களை நடவும்.", "போதுமான இடைவெளி அளித்து நிழலைத் தவிர்க்கவும்."],
    "treatment": ["நோயின் முதல் அறிகுறி தெரிந்தவுடன் கந்தகம், வேப்பெண்ணெய் அல்லது பொட்டாசியம் பைகார்பனேட் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "சுரைக்காய் நுண்துகள் பூஞ்சை", "url": "#"}
}

# Strawberry Leaf scorch
ADVISORY_DATA["Strawberry___Leaf_scorch"] = {
    "symptoms": ["Small, purplish spots on leaves that enlarge and coalesce.", "Leaves appear scorched or burned."],
    "immediate_actions": ["Remove and dispose of heavily infected leaves."],
    "prevention": ["Keep foliage dry through drip irrigation.", "Mow and remove old leaves after harvest."],
    "treatment": ["Apply broad-spectrum fungicides (like Captan) during active growth."],
    "source": {"organization": "Agricultural Extension", "title": "Strawberry Leaf Scorch", "url": "#"}
}
ADVISORY_DATA_TA["Strawberry___Leaf_scorch"] = {
    "symptoms": ["இலைகளில் சிறிய, ஊதா நிற புள்ளிகள் பெரிதாகி ஒன்றிணையும்.", "இலைகள் கருகியது அல்லது எரிந்தது போல் தோன்றும்."],
    "immediate_actions": ["கடுமையாக பாதிக்கப்பட்ட இலைகளை அகற்றி அப்புறப்படுத்தவும்."],
    "prevention": ["சொட்டு நீர் பாசனம் மூலம் இலைகளை உலர வைக்கவும்.", "அறுவடைக்குப் பிறகு பழைய இலைகளை வெட்டி அகற்றவும்."],
    "treatment": ["சுறுசுறுப்பான வளர்ச்சியின் போது பரந்த-ஸ்பெக்ட்ரம் பூஞ்சைக் கொல்லிகளை (கேப்டான் போன்ற) பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "ஸ்ட்ராபெர்ரி இலை கருகல்", "url": "#"}
}

# Tomato Bacterial spot
ADVISORY_DATA["Tomato___Bacterial_spot"] = {
    "symptoms": ["Small, water-soaked spots on leaves that turn black.", "Scab-like, raised lesions on fruits."],
    "immediate_actions": ["Avoid working in wet fields to prevent spreading the bacteria."],
    "prevention": ["Use disease-free seeds and practice crop rotation.", "Avoid overhead watering."],
    "treatment": ["Apply copper-based bactericides combined with Mancozeb."],
    "source": {"organization": "Agricultural Extension", "title": "Tomato Bacterial Spot", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Bacterial_spot"] = {
    "symptoms": ["இலைகளில் நீர் கோர்த்த சிறிய புள்ளிகள் தோன்றி கருப்பாக மாறும்.", "பழங்களில் சிரங்கு போன்ற, உயர்ந்த தழும்புகள்."],
    "immediate_actions": ["பாக்டீரியா பரவுவதைத் தடுக்க ஈரமாக இருக்கும் வயலில் வேலை செய்வதைத் தவிர்க்கவும்."],
    "prevention": ["நோயற்ற விதைகளைப் பயன்படுத்தவும் மற்றும் பயிர் சுழற்சியைப் பின்பற்றவும்.", "மேலிருந்து நீர் தெளிப்பதைத் தவிர்க்கவும்."],
    "treatment": ["மாங்கோசெப் உடன் இணைந்த தாமிர அடிப்படையிலான பாக்டீரியா கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "தக்காளி பாக்டீரியா புள்ளி", "url": "#"}
}

# Tomato Early blight
ADVISORY_DATA["Tomato___Early_blight"] = {
    "symptoms": ["Thick, circular spots (target-like) appear on older leaves.", "Yellow halo around the leaf spots.", "Dark lesions on stems and fruit pedicels."],
    "immediate_actions": ["Remove and properly dispose of severely infected plant parts.", "Improve field sanitation immediately."],
    "prevention": ["Follow 2-3 years crop rotation with non-solanaceous crops.", "Use drip irrigation."],
    "treatment": ["Preventive spray of fungicides like Mancozeb (0.2%)."],
    "source": {"organization": "ICAR", "title": "Integrated Disease Management for Tomato", "url": "https://icar.gov.in"}
}
ADVISORY_DATA_TA["Tomato___Early_blight"] = {
    "symptoms": ["பழைய இலைகளில் அடர்த்தியான, வட்ட வடிவிலான புள்ளிகள் (இலக்கு போன்ற புள்ளிகள்) தோன்றும்.", "இலை புள்ளிகளைச் சுற்றி மஞ்சள் நிறம் தோன்றும்.", "தண்டுகள் மற்றும் பழங்களின் காம்புப் பகுதியில் கருமையான தழும்புகள் காணப்படும்."],
    "immediate_actions": ["கடுமையாக பாதிக்கப்பட்ட தாவரப் பகுதிகளை அகற்றி முறையாக அப்புறப்படுத்தவும்.", "வயல்வெளியின் தூய்மையை உடனடியாக மேம்படுத்தவும்."],
    "prevention": ["தக்காளி அல்லாத பயிர்களுடன் 2-3 வருட பயிர் சுழற்சி முறையைப் பின்பற்றவும்.", "சொட்டு நீர்ப்பாசனத்தைப் பயன்படுத்தவும்."],
    "treatment": ["மாங்கோசெப் (0.2%) போன்ற பூஞ்சைக் கொல்லிகளைத் தடுப்பு மருந்தாகத் தெளிக்கவும்."],
    "source": {"organization": "ICAR", "title": "Integrated Disease Management for Tomato", "url": "https://icar.gov.in"}
}

# Tomato Late blight
ADVISORY_DATA["Tomato___Late_blight"] = {
    "symptoms": ["Large, irregularly shaped brown patches on leaves.", "White fuzzy mold on leaf undersides.", "Firm, dark brown rot on fruits."],
    "immediate_actions": ["Destroy affected plants immediately to save the rest of the crop."],
    "prevention": ["Avoid overhead irrigation and ensure good ventilation.", "Monitor weather (disease favors cool, wet conditions)."],
    "treatment": ["Apply specific late blight fungicides (e.g., Metalaxyl, Chlorothalonil) promptly."],
    "source": {"organization": "Agricultural Extension", "title": "Tomato Late Blight", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Late_blight"] = {
    "symptoms": ["இலைகளில் பெரிய, ஒழுங்கற்ற வடிவ பழுப்பு நிற திட்டுகள்.", "இலைகளின் அடியில் வெள்ளை பஞ்சு போன்ற பூஞ்சை.", "பழங்களில் உறுதியான, அடர் பழுப்பு நிற அழுகல்."],
    "immediate_actions": ["மீதமுள்ள பயிரைக் காப்பாற்ற பாதிக்கப்பட்ட செடிகளை உடனடியாக அழிக்கவும்."],
    "prevention": ["மேலிருந்து நீர் தெளிப்பதைத் தவிர்த்து, நல்ல காற்றோட்டத்தை உறுதி செய்யவும்.", "வானிலையைக் கண்காணிக்கவும் (குளிர்ந்த, ஈரமான நிலைமைகளுக்கு சாதகமானது)."],
    "treatment": ["குறிப்பிட்ட பின் கருகல் பூஞ்சைக் கொல்லிகளை (எ.கா., மெட்டாலாக்சில், குளோரோதலோனில்) உடனடியாகப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "தக்காளி பின் கருகல்", "url": "#"}
}

# Tomato Leaf Mold
ADVISORY_DATA["Tomato___Leaf_Mold"] = {
    "symptoms": ["Pale green or yellow spots on the upper leaf surface.", "Olive green fungal growth on the lower leaf surface."],
    "immediate_actions": ["Remove infected leaves immediately.", "Increase ventilation in greenhouses."],
    "prevention": ["Use drip irrigation to reduce humidity.", "Leave adequate space between plants."],
    "treatment": ["Spray copper-based fungicides."],
    "source": {"organization": "ICAR", "title": "Tomato Leaf Mold Management", "url": "https://icar.gov.in"}
}
ADVISORY_DATA_TA["Tomato___Leaf_Mold"] = {
    "symptoms": ["இலைகளின் மேல் பகுதியில் வெளிர் பச்சை அல்லது மஞ்சள் நிற புள்ளிகள் தோன்றும்.", "இலைகளின் அடிப்பகுதியில் ஆலிவ் பச்சை நிற பூஞ்சை வளர்ச்சி காணப்படும்."],
    "immediate_actions": ["பாதிக்கப்பட்ட செடிகளின் இலைகளை உடனடியாக அகற்றவும்.", "பசுமைக்குடில்களில் காற்றோட்டத்தை அதிகரிக்கவும்."],
    "prevention": ["ஈரப்பதத்தைக் குறைக்க சொட்டு நீர் பாசனத்தைப் பயன்படுத்தவும்.", "செடிகளுக்கு இடையே போதுமான இடைவெளி விடவும்."],
    "treatment": ["தாமிரம் கலந்த பூஞ்சைக் கொல்லிகளைத் தெளிக்கவும்."],
    "source": {"organization": "ICAR", "title": "Tomato Leaf Mold Management", "url": "https://icar.gov.in"}
}

# Tomato Septoria leaf spot
ADVISORY_DATA["Tomato___Septoria_leaf_spot"] = {
    "symptoms": ["Small, circular spots with dark borders and gray centers on older leaves.", "Tiny black fruiting bodies in the center of the spots."],
    "immediate_actions": ["Remove and destroy heavily spotted leaves."],
    "prevention": ["Stake or cage plants to keep foliage off the ground.", "Mulch base of plant to prevent soil splash."],
    "treatment": ["Apply protective fungicides containing chlorothalonil or copper."],
    "source": {"organization": "Agricultural Extension", "title": "Tomato Septoria Spot", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Septoria_leaf_spot"] = {
    "symptoms": ["பழைய இலைகளில் கருமையான விளிம்புகள் மற்றும் சாம்பல் நிற மையங்களுடன் சிறிய, வட்ட வடிவ புள்ளிகள்.", "புள்ளிகளின் மையத்தில் சிறிய கருப்பு நிற பழம்தரும் உடலங்கள்."],
    "immediate_actions": ["கடுமையாக புள்ளிகள் உள்ள இலைகளை அகற்றி அழிக்கவும்."],
    "prevention": ["இலைகள் தரையில் படாமல் இருக்க செடிகளுக்கு குச்சி நடவும்.", "மண் தெறிப்பதைத் தடுக்க செடியின் அடிப்பகுதியில் தழைக்கூளம் இடவும்."],
    "treatment": ["குளோரோதலோனில் அல்லது தாமிரம் கொண்ட பாதுகாப்பு பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "தக்காளி செப்டோரியா இலை புள்ளி", "url": "#"}
}

# Tomato Spider mites
ADVISORY_DATA["Tomato___Spider_mites Two-spotted_spider_mite"] = {
    "symptoms": ["Stippling or tiny yellow/white dots on leaves.", "Fine webbing visible under leaves or between stems.", "Leaves may eventually bronze and drop."],
    "immediate_actions": ["Spray plants with a strong stream of water to dislodge mites."],
    "prevention": ["Keep plants well-watered (mites thrive in hot, dry conditions).", "Encourage natural predators like ladybugs."],
    "treatment": ["Apply horticultural oils, insecticidal soaps, or specific miticides."],
    "source": {"organization": "Agricultural Extension", "title": "Spider Mite Control", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Spider_mites Two-spotted_spider_mite"] = {
    "symptoms": ["இலைகளில் சிறிய மஞ்சள்/வெள்ளை புள்ளிகள்.", "இலைகளின் அடியில் அல்லது தண்டுகளுக்கு இடையே நுண்ணிய சிலந்தி வலைகள்.", "இலைகள் வெண்கல நிறமாக மாறி உதிரலாம்."],
    "immediate_actions": ["சிலந்திகளை அகற்ற செடிகளின் மீது வேகமாக தண்ணீரைத் தெளிக்கவும்."],
    "prevention": ["செடிகளுக்கு நன்கு நீர் பாய்ச்சவும் (வெப்பமான, வறண்ட நிலைகளில் சிலந்திகள் பெருகும்).", "லேடிபக்ஸ் போன்ற இயற்கை எதிரிகளை ஊக்குவிக்கவும்."],
    "treatment": ["தோட்டக்கலை எண்ணெய்கள், பூச்சிக்கொல்லி சோப்புகள் அல்லது குறிப்பிட்ட சிலந்தி கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "சிலந்திப் பூச்சி கட்டுப்பாடு", "url": "#"}
}

# Tomato Target Spot
ADVISORY_DATA["Tomato___Target_Spot"] = {
    "symptoms": ["Brown spots with concentric rings on leaves and stems.", "Sunken lesions on fruit."],
    "immediate_actions": ["Improve air circulation immediately by pruning lower leaves."],
    "prevention": ["Avoid excessive nitrogen fertilization.", "Rotate crops to avoid build-up of the pathogen."],
    "treatment": ["Use appropriate fungicides such as chlorothalonil or mancozeb."],
    "source": {"organization": "Agricultural Extension", "title": "Tomato Target Spot", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Target_Spot"] = {
    "symptoms": ["இலைகள் மற்றும் தண்டுகளில் மைய வட்டங்களைக் கொண்ட பழுப்பு நிற புள்ளிகள்.", "பழங்களில் குழி விழுந்த தழும்புகள்."],
    "immediate_actions": ["கீழ் இலைகளை கத்தரிப்பதன் மூலம் காற்றோட்டத்தை உடனடியாக மேம்படுத்தவும்."],
    "prevention": ["அதிகப்படியான நைட்ரஜன் உரமிடுவதைத் தவிர்க்கவும்.", "நோய்க்கிருமி பெருகுவதைத் தவிர்க்க பயிர் சுழற்சி செய்யவும்."],
    "treatment": ["குளோரோதலோனில் அல்லது மாங்கோசெப் போன்ற பொருத்தமான பூஞ்சைக் கொல்லிகளைப் பயன்படுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "தக்காளி டார்கெட் ஸ்பாட்", "url": "#"}
}

# Tomato Yellow Leaf Curl Virus
ADVISORY_DATA["Tomato___Tomato_Yellow_Leaf_Curl_Virus"] = {
    "symptoms": ["Severe stunting of the plant.", "Leaves curl upward and are noticeably yellowed between veins."],
    "immediate_actions": ["Uproot and destroy infected plants immediately to prevent spread."],
    "prevention": ["Control whitefly populations (the virus vector) using traps or safe insecticides.", "Plant resistant tomato varieties."],
    "treatment": ["No cure exists for virus-infected plants. Focus on vector control."],
    "source": {"organization": "Agricultural Extension", "title": "Tomato Yellow Leaf Curl Virus (TYLCV)", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Tomato_Yellow_Leaf_Curl_Virus"] = {
    "symptoms": ["செடியின் கடுமையான வளர்ச்சி குன்றிய நிலை.", "இலைகள் மேல்நோக்கி சுருண்டு, நரம்புகளுக்கு இடையே மஞ்சள் நிறமாக இருக்கும்."],
    "immediate_actions": ["நோய் பரவுவதைத் தடுக்க பாதிக்கப்பட்ட செடிகளை வேருடன் பிடுங்கி அழிக்கவும்."],
    "prevention": ["பொறிகள் அல்லது பாதுகாப்பான பூச்சிக்கொல்லிகளைப் பயன்படுத்தி வெள்ளை ஈக்களின் பெருக்கத்தைக் கட்டுப்படுத்தவும்.", "நோய் எதிர்ப்பு தக்காளி ரகங்களை நடவும்."],
    "treatment": ["வைரஸ் தாக்கிய செடிகளுக்கு சிகிச்சை இல்லை. பரப்பும் பூச்சிகளைக் கட்டுப்படுத்துவதில் கவனம் செலுத்தவும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "தக்காளி மஞ்சள் இலை சுருள் வைரஸ்", "url": "#"}
}

# Tomato mosaic virus
ADVISORY_DATA["Tomato___Tomato_mosaic_virus"] = {
    "symptoms": ["Mottled light and dark green patterns on leaves.", "Stunted growth and distorted, fern-like leaves."],
    "immediate_actions": ["Remove and destroy infected plants. Wash hands and sterilize tools thoroughly."],
    "prevention": ["Use certified virus-free seeds.", "Do not use tobacco products near plants (virus can be spread from tobacco)."],
    "treatment": ["No chemical cure. Management depends solely on sanitation and resistant varieties."],
    "source": {"organization": "Agricultural Extension", "title": "Tomato Mosaic Virus", "url": "#"}
}
ADVISORY_DATA_TA["Tomato___Tomato_mosaic_virus"] = {
    "symptoms": ["இலைகளில் வெளிர் மற்றும் அடர் பச்சை நிற புள்ளிகள் கலந்த அமைப்பு.", "வளர்ச்சி குன்றி, இலைகள் சுருங்கி பெரணி போல் காணப்படும்."],
    "immediate_actions": ["பாதிக்கப்பட்ட செடிகளை அகற்றி அழிக்கவும். கைகளைக் கழுவி, கருவிகளை நன்கு கிருமி நீக்கம் செய்யவும்."],
    "prevention": ["சான்றளிக்கப்பட்ட வைரஸ் இல்லாத விதைகளைப் பயன்படுத்தவும்.", "செடிகளுக்கு அருகில் புகையிலை பொருட்களைப் பயன்படுத்த வேண்டாம் (வைரஸ் புகையிலையிலிருந்து பரவலாம்)."],
    "treatment": ["ரசாயன சிகிச்சை இல்லை. தூய்மை மற்றும் நோய் எதிர்ப்பு ரகங்கள் மூலமே கட்டுப்படுத்த முடியும்."],
    "source": {"organization": "வேளாண் விரிவாக்க மையம்", "title": "தக்காளி மொசைக் வைரஸ்", "url": "#"}
}
