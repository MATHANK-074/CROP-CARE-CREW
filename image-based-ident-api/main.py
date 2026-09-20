from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import os
import logging
from io import BytesIO
from PIL import Image
import uvicorn
from pydantic import BaseModel
from contextlib import asynccontextmanager
import asyncio
import json

try:
    from transformers import pipeline, AutoModelForCausalLM, AutoTokenizer
    import torch
    TRANSFORMERS_AVAILABLE = True
except ImportError:
    TRANSFORMERS_AVAILABLE = False

from advisories import SUPPORTED_DISEASES, ADVISORY_DATA, ADVISORY_DATA_TA

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("plant-disease-api")

# --- Global Variables ---
MODEL_PIPELINE = None
MODEL_LOADED = False
MODEL_ERROR = None
MODEL_ID = "mesabo/agri-plant-disease-resnet50"
CONFIDENCE_THRESHOLD = 0.10

LLM_LOADED = False

def load_models_sync():
    global MODEL_PIPELINE, MODEL_LOADED, MODEL_ERROR
    
    try:
        logger.info(f"Loading HuggingFace Model: {MODEL_ID} ...")
        device = 0 if torch.cuda.is_available() else -1
        
        MODEL_PIPELINE = pipeline(
            "image-classification", 
            model=MODEL_ID, 
            device=device,
            image_processor="microsoft/resnet-50"
        )
        MODEL_LOADED = True
        logger.info(f"✅ Model {MODEL_ID} loaded successfully!")
        
    except Exception as e:
        MODEL_ERROR = str(e)
        logger.error(f"❌ Failed to load models: {MODEL_ERROR}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Run the blocking model loads in a separate thread so it doesn't block the event loop
    if TRANSFORMERS_AVAILABLE:
        loop = asyncio.get_running_loop()
        await loop.run_in_executor(None, load_models_sync)
    else:
        global MODEL_ERROR
        MODEL_ERROR = "Transformers library not installed. Please install transformers torch accelerate."
        logger.error(MODEL_ERROR)
        logger.error(MODEL_ERROR)
    yield

app = FastAPI(title="Plant Disease Classifier - Strict Evidence Based", lifespan=lifespan)

origins = ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get('/ping')
async def ping():
    return {"message": "ok"}

@app.get('/model-status')
async def model_status():
    return {
        "loaded": MODEL_LOADED,
        "error": MODEL_ERROR,
    }

@app.post("/predict")
async def predict(file: UploadFile = File(...), crop_filter: str = Form("Any")):
    if not MODEL_LOADED:
        if MODEL_ERROR:
            raise HTTPException(status_code=500, detail=f"Model failed to load: {MODEL_ERROR}")
        raise HTTPException(status_code=503, detail="Model is still loading. Please wait.")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    try:
        image = Image.open(BytesIO(raw))
        if image.mode != 'RGB':
            image = image.convert('RGB')
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file")

    try:
        # Run inference using the pipeline, get top 38 to allow filtering
        predictions = MODEL_PIPELINE(image, top_k=38)
        
        # Filter predictions if crop_filter is specified
        if crop_filter != "Any":
            filtered_preds = [p for p in predictions if p['label'].startswith(crop_filter)]
            if not filtered_preds:
                raise HTTPException(status_code=400, detail=f"No matching disease found for crop: {crop_filter}")
            top_prediction = filtered_preds[0]
        else:
            top_prediction = predictions[0]

        class_name = top_prediction['label']
        confidence = float(top_prediction['score'])
        
        # Check strict rules
        if confidence < CONFIDENCE_THRESHOLD:
            return {
                "crop": "Unknown",
                "disease": class_name,
                "confidence": confidence,
                "status": "low_confidence",
                "message": "The prediction confidence is low. Please capture a clearer image or consult an agricultural expert before taking treatment action."
            }

        if class_name not in SUPPORTED_DISEASES:
            if class_name.endswith("___healthy"):
                crop_name = class_name.split("___")[0].replace("_", " ")
                return {
                    "crop": crop_name,
                    "disease": "Healthy",
                    "confidence": confidence,
                    "status": "supported",
                    "advisory": {
                        "symptoms": ["No visible signs of disease. Leaf appears healthy."],
                        "immediate_actions": ["No action required."],
                        "prevention": ["Continue standard agricultural best practices."],
                        "treatment": ["None."],
                        "source": {
                            "organization": "Krish Care 360",
                            "title": "General Crop Maintenance",
                            "url": "#"
                        }
                    },
                    "advisory_tamil": None
                }
            # Generic fallback for unsupported diseases
            crop_name = class_name.split("___")[0].replace("_", " ") if "___" in class_name else "Unknown"
            disease_name = class_name.split("___")[1].replace("_", " ") if "___" in class_name else class_name
            return {
                "crop": crop_name,
                "disease": disease_name,
                "confidence": confidence,
                "status": "supported",
                "advisory": {
                    "symptoms": ["Specific symptoms are not available in our verified database."],
                    "immediate_actions": ["Isolate the affected plants if possible.", "Do not compost diseased material."],
                    "prevention": ["Maintain good field hygiene.", "Ensure proper plant spacing and watering."],
                    "treatment": ["We currently do not have a verified treatment plan for this specific disease. Please consult a local agricultural expert."],
                    "source": {
                        "organization": "General Advisory",
                        "title": "Basic Disease Management",
                        "url": "#"
                    }
                },
                "advisory_tamil": {
                    "symptoms": ["எங்கள் சரிபார்க்கப்பட்ட தரவுத்தளத்தில் குறிப்பிட்ட அறிகுறிகள் இல்லை."],
                    "immediate_actions": ["முடிந்தால் பாதிக்கப்பட்ட தாவரங்களை தனிமைப்படுத்தவும்.", "பாதிக்கப்பட்ட செடிகளை உரமாக பயன்படுத்த வேண்டாம்."],
                    "prevention": ["வயல்வெளியை சுத்தமாக பராமரிக்கவும்.", "தாவரங்களுக்கு இடையே சரியான இடைவெளி மற்றும் முறையான நீர்ப்பாசனத்தை உறுதி செய்யவும்."],
                    "treatment": ["இந்த குறிப்பிட்ட நோய்க்கு எங்களிடம் சரிபார்க்கப்பட்ட சிகிச்சை திட்டம் இல்லை. தயவுசெய்து உள்ளூர் வேளாண் நிபுணரை அணுகவும்."],
                    "source": {
                        "organization": "General Advisory",
                        "title": "Basic Disease Management",
                        "url": "#"
                    }
                }
            }

        disease_info = SUPPORTED_DISEASES[class_name]
        advisory = ADVISORY_DATA.get(class_name)

        if not advisory:
            return {
                "crop": disease_info["crop"],
                "disease": disease_info["name"],
                "confidence": confidence,
                "status": "unsupported",
                "message": "Verified advisory information is unavailable for this specific disease."
            }

        # Use the instant static Tamil translation
        advisory_tamil = ADVISORY_DATA_TA.get(class_name)

        # Return strictly formatted valid response
        return {
            "crop": disease_info["crop"],
            "disease": disease_info["name"],
            "confidence": confidence,
            "status": "supported",
            "advisory": advisory,
            "advisory_tamil": advisory_tamil
        }

    except Exception as e:
        logger.exception(f"Error running prediction: {e}")
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run(app, host='0.0.0.0', port=port)
