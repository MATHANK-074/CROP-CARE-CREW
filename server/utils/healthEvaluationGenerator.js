const axios = require('axios');
const LOCAL_AI_URL = process.env.LOCAL_AI_URL || 'http://localhost:8000/generate';

const generateHealthEvaluation = async (cowData, medicalRecords) => {
  try {
<<<<<<< HEAD
    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });
=======
>>>>>>> 16b0f18 (feat: complete production-grade Soil & Fertilizer Advisory engine with STCR/IPNS, farm area normalization, dynamic compound product conversion, INR pricing, and 21-category automated test suite)

    const prompt = `
    You are an expert veterinarian and farm manager AI assistant.
    Your task is to evaluate the health and economic viability of a farm animal (cow/buffalo) based on its profile and medical history.
    
    Animal Profile:
    - Tag ID: ${cowData.tagId}
    - Category: ${cowData.category}
    - Breed: ${cowData.breed || 'Unknown'}
    - Gender: ${cowData.gender || 'Unknown'}
    - Current Status: ${cowData.status || 'Unknown'}
    - Milk Production (Avg): ${cowData.averageMilkYield || 0} Liters/Day
    
    Medical History (Vaccines, Treatments, Illnesses):
    ${medicalRecords.length === 0 ? "No medical records found." : medicalRecords.map(r => `- Date: ${r.date}, Type: ${r.type}, Name: ${r.name}, Notes: ${r.notes || 'N/A'}`).join('\n    ')}

    Analyze this data and determine if the farm should "Keep", "Monitor", or "Sell/Cull" this animal.
    - If it has many costly treatments or repeated illnesses, consider "Sell/Cull" or "Monitor".
    - If it's healthy with mostly routine vaccines, output "Keep".
    
    Provide your response as a valid JSON object with the following structure exactly:
    {
      "recommendation": "Keep" | "Monitor" | "Sell/Cull",
      "healthScore": <Number between 0 and 100, where 100 is perfectly healthy>,
      "reasoning": "<A 2-3 sentence explanation for this recommendation based on the data provided>"
    }
    
    Return ONLY the raw JSON string, without markdown formatting like \`\`\`json.
    `;

    const aiResponse = await axios.post(LOCAL_AI_URL, {
      prompt: prompt,
      max_tokens: 200,
      temperature: 0.2
    });
    
    // Extract text from the candidate response format we built in FastAPI
    const text = aiResponse.data.candidates[0].content.parts[0].text;
    
    const responseText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    return JSON.parse(responseText);
  } catch (error) {
    console.error("Error generating AI health evaluation:", error);
    return fallbackEvaluation(cowData, medicalRecords);
  }
};

const fallbackEvaluation = (cowData, medicalRecords) => {
  const treatments = medicalRecords.filter(r => r.type === 'Treatment' || r.type === 'Other').length;
  
  if (treatments > 3) {
    return {
      recommendation: 'Sell/Cull',
      healthScore: 40,
      reasoning: 'Fallback logic: High number of medical treatments recorded. Economical viability is low.'
    };
  } else if (treatments > 1) {
    return {
      recommendation: 'Monitor',
      healthScore: 70,
      reasoning: 'Fallback logic: Some medical treatments recorded. Requires close monitoring.'
    };
  } else {
    return {
      recommendation: 'Keep',
      healthScore: 95,
      reasoning: 'Fallback logic: Animal appears healthy with minimal non-routine medical interventions.'
    };
  }
};

module.exports = { generateHealthEvaluation };
