import { puter } from '@heyputer/puter.js';
import fs from 'fs';

const all_classes = [
    'Apple___Apple_scab', 'Apple___Black_rot', 'Apple___Cedar_apple_rust', 'Apple___healthy', 
    'Blueberry___healthy', 'Cherry_(including_sour)___Powdery_mildew', 'Cherry_(including_sour)___healthy', 
    'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot', 'Corn_(maize)___Common_rust_', 
    'Corn_(maize)___Northern_Leaf_Blight', 'Corn_(maize)___healthy', 'Grape___Black_rot', 
    'Grape___Esca_(Black_Measles)', 'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)', 'Grape___healthy', 
    'Orange___Haunglongbing_(Citrus_greening)', 'Peach___Bacterial_spot', 'Peach___healthy', 
    'Pepper,_bell___Bacterial_spot', 'Pepper,_bell___healthy', 'Potato___Early_blight', 
    'Potato___Late_blight', 'Potato___healthy', 'Raspberry___healthy', 'Soybean___healthy', 
    'Squash___Powdery_mildew', 'Strawberry___Leaf_scorch', 'Strawberry___healthy', 
    'Tomato___Bacterial_spot', 'Tomato___Early_blight', 'Tomato___Late_blight', 
    'Tomato___Leaf_Mold', 'Tomato___Septoria_leaf_spot', 'Tomato___Spider_mites Two-spotted_spider_mite', 
    'Tomato___Target_Spot', 'Tomato___Tomato_Yellow_Leaf_Curl_Virus', 'Tomato___Tomato_mosaic_virus', 
    'Tomato___healthy'
];

const new_supported_diseases = {};
const new_advisory_data = {};
const new_advisory_data_ta = {};

const healthy_en = {
    "symptoms": ["No visible signs of disease. Leaf appears healthy."],
    "immediate_actions": ["No action required."],
    "prevention": ["Continue standard agricultural best practices."],
    "treatment": ["None."],
    "source": {
        "organization": "Krish Care 360",
        "title": "General Crop Maintenance",
        "url": "#"
    }
};

const healthy_ta = {
    "symptoms": ["நோய் அறிகுறிகள் எதுவும் இல்லை. இலை ஆரோக்கியமாக உள்ளது."],
    "immediate_actions": ["எந்த நடவடிக்கையும் தேவையில்லை."],
    "prevention": ["நிலையான விவசாய நடைமுறைகளைத் தொடரவும்."],
    "treatment": ["சிகிச்சை தேவையில்லை."],
    "source": {
        "organization": "Krish Care 360",
        "title": "பொதுவான பயிர் பராமரிப்பு",
        "url": "#"
    }
};

const prompt_template = (crop, disease) => `
You are an expert agronomist. Given the crop and disease name, provide evidence-based advisory in JSON format.
The JSON should have two keys: 'english' and 'tamil'.
Inside each, include: 'symptoms' (list of strings), 'immediate_actions' (list of strings), 'prevention' (list of strings), 'treatment' (list of strings), and 'source' (object with 'organization', 'title', 'url').
For Tamil, translate the English exactly into professional agricultural Tamil.

Crop: ${crop}
Disease: ${disease}

Output strictly valid JSON with this schema:
{
  "english": { "symptoms": [], "immediate_actions": [], "prevention": [], "treatment": [], "source": {"organization": "", "title": "", "url": ""} },
  "tamil": { "symptoms": [], "immediate_actions": [], "prevention": [], "treatment": [], "source": {"organization": "", "title": "", "url": ""} }
}
`;

async function generate() {
    console.log("Starting generation...");
    
    for (const cls of all_classes) {
        const parts = cls.split('___');
        const crop_name = parts[0].replace(/_/g, ' ').trim();
        const disease_name = parts.length > 1 ? parts[1].replace(/_/g, ' ').trim() : cls;
        
        new_supported_diseases[cls] = { crop: crop_name, name: disease_name };
        
        if (cls.endsWith("healthy")) {
            new_advisory_data[cls] = healthy_en;
            new_advisory_data_ta[cls] = healthy_ta;
            console.log(`Skipped ${cls} (healthy)`);
            continue;
        }
        
        console.log(`Generating for ${cls}...`);
        try {
            const prompt = prompt_template(crop_name, disease_name);
            const response = await puter.ai.chat(prompt, { model: 'gemini-3.5-flash-lite' });
            // clean markdown from response
            let jsonText = response.text || response.message?.content || response;
            if (typeof jsonText !== 'string') {
                jsonText = String(jsonText);
            }
            jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '').trim();
            const data = JSON.parse(jsonText);
            new_advisory_data[cls] = data.english;
            new_advisory_data_ta[cls] = data.tamil;
            console.log(`Success for ${cls}`);
        } catch (e) {
            console.log(`Failed for ${cls}:`, e.message || e);
            // Provide a fallback if it fails
            new_advisory_data[cls] = {
                "symptoms": ["Specific symptoms are not available."],
                "immediate_actions": ["Isolate the affected plants if possible.", "Do not compost diseased material."],
                "prevention": ["Maintain good field hygiene."],
                "treatment": ["Consult a local agricultural expert."],
                "source": { "organization": "General Advisory", "title": "Basic Disease Management", "url": "#" }
            };
            new_advisory_data_ta[cls] = {
                "symptoms": ["குறிப்பிட்ட அறிகுறிகள் இல்லை."],
                "immediate_actions": ["முடிந்தால் பாதிக்கப்பட்ட தாவரங்களை தனிமைப்படுத்தவும்.", "பாதிக்கப்பட்ட செடிகளை உரமாக பயன்படுத்த வேண்டாம்."],
                "prevention": ["வயல்வெளியை சுத்தமாக பராமரிக்கவும்."],
                "treatment": ["உள்ளூர் வேளாண் நிபுணரை அணுகவும்."],
                "source": { "organization": "General Advisory", "title": "Basic Disease Management", "url": "#" }
            };
        }
        await new Promise(r => setTimeout(r, 1000));
    }
    
    // We need to write it as a python module.
    // The safest way to serialize to Python is JSON since it's fully valid Python dictionary syntax (mostly).
    // Booleans and nulls need to be handled, but our JSON doesn't use true/false/null here (only strings/arrays/dicts).
    
    const pyContent = `SUPPORTED_DISEASES = ${JSON.stringify(new_supported_diseases, null, 4)}\n\nADVISORY_DATA = ${JSON.stringify(new_advisory_data, null, 4)}\n\nADVISORY_DATA_TA = ${JSON.stringify(new_advisory_data_ta, null, 4)}\n`;
    
    fs.writeFileSync('../image-based-ident-api/advisories.py', pyContent, 'utf8');
    console.log("Done! Saved to advisories.py");
}

generate();
