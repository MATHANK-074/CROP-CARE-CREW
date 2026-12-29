const { preprocessQuery } = require('./textPreprocessor');
const { classifyIntent } = require('./intentClassifier');
const { evaluateSafety } = require('./safetyValidator');
const { retrieveKnowledge } = require('./hybridRetriever');
const { getSessionContext, updateSessionContext } = require('./conversationMemory');
const { generateGroundedResponse } = require('./responseGenerator');
const { getEmbeddingStatus, initEmbeddingModel } = require('./embeddingService');
const {
  READ_ONLY_TOOL_ALLOWLIST,
  INTENT_TO_READ_ONLY_TOOL,
  executeReadOnlyTool,
} = require('./liveToolDispatcher');

const MAX_QUESTION_LEN = 500;

async function handleAssistantQuery({
  userId,
  sessionId = 'default',
  farmId = null,
  cropName = null,
  animalId = null,
  language = null,
  question,
  retrievalMode = null,
  explicitTool = null,
  deps = {},
}) {
  const rawQ = String(question || '').trim();
  if (!rawQ) {
    return {
      status: 400,
      payload: { success: false, message: 'question is required' },
    };
  }
  if (rawQ.length > MAX_QUESTION_LEN) {
    return {
      status: 400,
      payload: { success: false, message: `question must be <= ${MAX_QUESTION_LEN} characters` },
    };
  }

  const prevCtx = getSessionContext(userId, sessionId);
  // Reset crop/animal context if user switched active farm
  const farmSwitched = Boolean(farmId && prevCtx.activeFarmId && prevCtx.activeFarmId !== farmId);
  const effectiveCtx = {
    ...prevCtx,
    activeFarmId: farmId || prevCtx.activeFarmId || null,
    selectedCrop: farmSwitched ? cropName || null : cropName || prevCtx.selectedCrop || null,
    selectedAnimal: farmSwitched ? animalId || null : animalId || prevCtx.selectedAnimal || null,
    lastIntent: farmSwitched ? null : prevCtx.lastIntent || null,
    currentTopic: farmSwitched ? null : prevCtx.currentTopic || null,
    clarificationState: farmSwitched ? null : prevCtx.clarificationState || null,
  };

  const preprocessed = preprocessQuery(rawQ, {
    preferredLanguage: language === 'ta' || language === 'en' ? language : undefined,
    timeZone: 'Asia/Kolkata',
  });

  const intentResult = classifyIntent(preprocessed, effectiveCtx);
  const safetyResult = evaluateSafety({ preprocessed, intentResult });

  const effectiveCrop =
    preprocessed.entities.crops[0] || effectiveCtx.selectedCrop || null;

  let liveToolResult = null;
  if (!safetyResult.blockAction && safetyResult.overrideIntent !== 'livestock_emergency') {
    const requestedTool = explicitTool || INTENT_TO_READ_ONLY_TOOL[intentResult.primaryIntent] || null;
    if (explicitTool) {
      liveToolResult = await executeReadOnlyTool({
        toolName: explicitTool,
        intent: intentResult.primaryIntent,
        userId,
        farmId: effectiveCtx.activeFarmId,
        preprocessed,
        deps,
      });
      liveToolResult.toolName = explicitTool;
    } else if (
      requestedTool &&
      READ_ONLY_TOOL_ALLOWLIST.has(requestedTool) &&
      !intentResult.clarificationRequired
    ) {
      liveToolResult = await executeReadOnlyTool({
        toolName: requestedTool,
        intent: intentResult.primaryIntent,
        userId,
        farmId: effectiveCtx.activeFarmId,
        preprocessed,
        deps,
      });
      liveToolResult.toolName = requestedTool;
    }
  }

  const retrievalResult = await retrieveKnowledge({
    queryText: preprocessed.augmentedText,
    cropFilter: effectiveCrop,
    intent: intentResult.primaryIntent,
    attribute: intentResult.questionAttribute || preprocessed.entities?.questionAttribute || null,
    topK: 5,
    mode: retrievalMode,
  });

  const response = generateGroundedResponse({
    preprocessed,
    intentResult,
    safetyResult,
    retrievalResult,
    sessionContext: effectiveCtx,
    liveToolResult,
  });

  updateSessionContext(userId, sessionId, {
    activeFarmId: effectiveCtx.activeFarmId,
    selectedCrop: effectiveCrop,
    selectedAnimal: preprocessed.entities.animals[0] || effectiveCtx.selectedAnimal || null,
    currentTopic: response.intent,
    lastQuestion: rawQ,
    lastIntent: response.intent,
    clarificationState: response.clarificationQuestion ? 'AWAITING_CLARIFICATION' : null,
    entities: preprocessed.entities,
    preferredLanguage: response.language,
  });

  // Return structured AI4 payload + backward-compatible `claims` & `sources` for FloatingKrishiAI
  return {
    status: 200,
    payload: {
      success: true,
      ...response,
      claims: [{ text: response.answer, sourceIds: response.sourceReferences }],
      sources: response.sourceReferences.map((s, idx) => ({
        sourceId: `src_${idx + 1}`,
        title: s,
        url: '',
      })),
      intentMeta: {
        primaryIntent: response.intent,
        secondaryIntents: intentResult.secondaryIntents,
        similarityScore: intentResult.similarityScore,
        isCalibratedProbability: false,
        extractedEntities: intentResult.extractedEntities,
        safetyFlags: safetyResult.safetyFlags,
      },
    },
  };
}

async function getAssistantHealth() {
  const configuredMode = String(process.env.ASSISTANT_RETRIEVAL_MODE || 'ADAPTIVE').toUpperCase();
  if (configuredMode !== 'BM25_ONLY' && configuredMode !== 'BM25') {
    await initEmbeddingModel();
  }
  const emb = getEmbeddingStatus();
  return {
    success: true,
    service: 'KrishiGuard Local Assistant Intelligence (AI4)',
    configuredRetrievalMode: configuredMode,
    embedding: emb,
    externalLlmUsed: false,
  };
}

module.exports = {
  handleAssistantQuery,
  getAssistantHealth,
  MAX_QUESTION_LEN,
};
