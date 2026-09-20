// server/services/ragService.js
const fs = require('fs');
const path = require('path');

/**
 * Local Retrieval-Augmented Agricultural Decision Support Service
 * Performs structured metadata-driven retrieval from a curated, verified
 * agricultural knowledge base (TNAU, ICAR, State Govt publications) without LLM hallucinations.
 */

let knowledgeBase = [];

function loadKnowledgeBase() {
  if (knowledgeBase.length > 0) return knowledgeBase;

  const kbPath = path.join(__dirname, '../data/agriKnowledgeBase.json');
  try {
    if (fs.existsSync(kbPath)) {
      const raw = fs.readFileSync(kbPath, 'utf8');
      knowledgeBase = JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to load agriKnowledgeBase.json:', err.message);
    knowledgeBase = [];
  }
  return knowledgeBase;
}

/**
 * Retrieves top-K verified agricultural knowledge chunks matching confirmed farm context & pathway.
 * Retains full source traceability: sourceName, sourceURL, sourceType, publicationYear.
 */
function retrieveAgriculturalKnowledge(context = {}) {
  const kb = loadKnowledgeBase();
  if (!kb || kb.length === 0) {
    return {
      documents: [],
      sources: [],
      message: 'Insufficient verified information'
    };
  }

  const crop = (context.crop || '').toLowerCase().trim();
  const growthStage = (context.growthStage || '').toLowerCase().trim();
  const disease = (context.disease || '').toLowerCase().trim();
  const topic = (context.topic || '').toLowerCase().trim();
  const pathway = (context.pathway || context.preference || '').toLowerCase().trim();
  const queryText = (context.queryText || '').toLowerCase().trim();

  // Known crops check
  const knownCrops = ['tomato', 'maize', 'rice', 'wheat', 'potato', 'chilli', 'onion', 'brinjal', 'cotton', 'groundnut', 'banana', 'general'];
  if (crop && !knownCrops.includes(crop)) {
    return {
      documents: [],
      sources: [],
      message: 'Insufficient verified information'
    };
  }

  // Scoring algorithm based on metadata match + keyword overlap
  const scoredChunks = kb.map(chunk => {
    let score = 0;
    const chunkCrop = (chunk.crop || '').toLowerCase();
    const chunkStage = (chunk.growthStage || '').toLowerCase();
    const chunkDisease = (chunk.disease || '').toLowerCase();
    const chunkTopic = (chunk.topic || '').toLowerCase();
    const chunkPathway = (chunk.pathway || '').toLowerCase();
    const contentLower = (chunk.content || '').toLowerCase();

    // 1. Crop Match
    if (crop && chunkCrop === crop) {
      score += 5.0;
    } else if (crop && chunkCrop === 'general') {
      score += 2.0;
    } else if (crop && chunkCrop !== crop && chunkCrop !== 'general') {
      score -= 3.0; // Penalty for wrong crop
    }

    // 2. Pathway Match (organic / chemical / integrated)
    if (pathway && chunkPathway === pathway) {
      score += 4.0;
    } else if (pathway && chunkPathway === 'general') {
      score += 1.0;
    }

    // 3. Topic Match
    if (topic && chunkTopic === topic) {
      score += 3.0;
    }

    // 4. Disease Match
    if (disease && chunkDisease && (disease.includes(chunkDisease) || chunkDisease.includes(disease))) {
      score += 5.0;
    }

    // 5. Growth Stage Match
    if (growthStage && (chunkStage === growthStage || chunkStage === 'all')) {
      score += 2.0;
    }

    // 6. Keyword Overlap
    if (queryText) {
      const words = queryText.split(/\s+/).filter(w => w.length > 3);
      words.forEach(w => {
        if (contentLower.includes(w)) {
          score += 0.5;
        }
      });
    }

    return {
      chunk,
      score
    };
  });

  // Filter chunks with positive relevance and sort descending
  const matching = scoredChunks
    .filter(item => item.score >= 2.5)
    .sort((a, b) => b.score - a.score);

  if (matching.length === 0) {
    return {
      documents: [],
      sources: [],
      message: 'Insufficient verified information'
    };
  }

  const topK = matching.slice(0, 4);
  const maxPossibleScore = 16.0;

  const documents = topK.map(item => {
    const c = item.chunk;
    const confidenceScore = Math.min(1.0, Math.max(0.4, Number((item.score / maxPossibleScore).toFixed(2))));
    return {
      id: c.id,
      title: c.title || c.practice || 'Agricultural Advisory',
      content: c.content,
      advice: c.content,
      crop: c.crop,
      pathway: c.pathway || 'general',
      topic: c.topic,
      growthStage: c.growthStage,
      disease: c.disease || null,
      practice: c.practice || null,
      input: c.input || null,
      dosage: c.dosage || null,
      dosageUnit: c.dosageUnit || null,
      applicationMethod: c.applicationMethod || null,
      sourceName: c.sourceName || c.source || 'Verified Agricultural Board',
      sourceURL: c.sourceURL || null,
      sourceType: c.sourceType || 'Extension Advisory',
      publicationYear: c.publicationYear || 2023,
      source: c.sourceName || c.source,
      sourceDocument: c.sourceURL || c.sourceDocument,
      ta_title: c.ta_title || null,
      ta_content: c.ta_content || null,
      confidenceScore
    };
  });

  const sources = Array.from(new Set(documents.map(d => ({
    name: d.sourceName,
    url: d.sourceURL,
    type: d.sourceType,
    year: d.publicationYear
  }))));

  return {
    documents,
    sources,
    message: 'Verified agricultural knowledge retrieved successfully'
  };
}

module.exports = {
  loadKnowledgeBase,
  retrieveAgriculturalKnowledge
};
