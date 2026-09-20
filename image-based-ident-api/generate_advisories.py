import os
import json
import time
import google.generativeai as genai

# Configure Gemini
API_KEY = os.environ.get("GEMINI_API_KEY", "")
genai.configure(api_key=API_KEY)

model = genai.GenerativeModel('gemini-3.1-pro-preview', generation_config={"response_mime_type": "application/json"})

all_classes = [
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
]

# We will just write a new file completely.
new_supported_diseases = {}
new_advisory_data = {}
new_advisory_data_ta = {}

healthy_en = {
    "symptoms": ["No visible signs of disease. Leaf appears healthy."],
    "immediate_actions": ["No action required."],
    "prevention": ["Continue standard agricultural best practices."],
    "treatment": ["None."],
    "source": {
        "organization": "Krish Care 360",
        "title": "General Crop Maintenance",
        "url": "#"
    }
}

healthy_ta = {
    "symptoms": ["நோய் அறிகுறிகள் எதுவும் இல்லை. இலை ஆரோக்கியமாக உள்ளது."],
    "immediate_actions": ["எந்த நடவடிக்கையும் தேவையில்லை."],
    "prevention": ["நிலையான விவசாய நடைமுறைகளைத் தொடரவும்."],
    "treatment": ["சிகிச்சை தேவையில்லை."],
    "source": {
        "organization": "Krish Care 360",
        "title": "பொதுவான பயிர் பராமரிப்பு",
        "url": "#"
    }
}

prompt_template = """
You are an expert agronomist. Given the crop and disease name, provide evidence-based advisory in JSON format.
The JSON should have two keys: 'english' and 'tamil'.
Inside each, include: 'symptoms' (list of strings), 'immediate_actions' (list of strings), 'prevention' (list of strings), 'treatment' (list of strings), and 'source' (object with 'organization', 'title', 'url').
For Tamil, translate the English exactly into professional agricultural Tamil.

Crop: {crop}
Disease: {disease}

Output strictly valid JSON with this schema:
{{
  "english": {{ "symptoms": [], "immediate_actions": [], "prevention": [], "treatment": [], "source": {{"organization": "", "title": "", "url": ""}} }},
  "tamil": {{ "symptoms": [], "immediate_actions": [], "prevention": [], "treatment": [], "source": {{"organization": "", "title": "", "url": ""}} }}
}}
"""

print("Starting generation...")

for cls in all_classes:
    parts = cls.split('___')
    crop_name = parts[0].replace('_', ' ').strip()
    disease_name = parts[1].replace('_', ' ').strip() if len(parts) > 1 else cls
    
    new_supported_diseases[cls] = {"crop": crop_name, "name": disease_name}
    
    if cls.endswith("healthy"):
        new_advisory_data[cls] = healthy_en
        new_advisory_data_ta[cls] = healthy_ta
        print(f"Skipped {cls} (healthy)")
        continue
        
    print(f"Generating for {cls}...")
    try:
        prompt = prompt_template.format(crop=crop_name, disease=disease_name)
        response = model.generate_content(prompt)
        data = json.loads(response.text)
        new_advisory_data[cls] = data["english"]
        new_advisory_data_ta[cls] = data["tamil"]
        print(f"Success for {cls}")
    except Exception as e:
        print(f"Failed for {cls}: {e}")
    time.sleep(2) # avoid rate limits

# Write back to advisories.py
with open("advisories.py", "w", encoding="utf-8") as f:
    f.write('SUPPORTED_DISEASES = ' + json.dumps(new_supported_diseases, indent=4, ensure_ascii=False) + '\n\n')
    f.write('ADVISORY_DATA = ' + json.dumps(new_advisory_data, indent=4, ensure_ascii=False) + '\n\n')
    f.write('ADVISORY_DATA_TA = ' + json.dumps(new_advisory_data_ta, indent=4, ensure_ascii=False) + '\n')

print("Done! Saved to advisories.py")
