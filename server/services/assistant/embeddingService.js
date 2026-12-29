const fs = require('fs');
const path = require('path');

const MODEL_ID = 'Xenova/multilingual-e5-small';
const MODEL_DIR = path.resolve(__dirname, '../../models/assistant-e5-small');
const DIRECT_ONNX_FILE = path.join(MODEL_DIR, 'onnx', 'model_quantized.onnx');
const NESTED_ONNX_FILE = path.join(MODEL_DIR, 'Xenova', 'multilingual-e5-small', 'onnx', 'model_quantized.onnx');

let _extractorPromise = null;
let _status = {
  modelId: MODEL_ID,
  semanticAvailable: false,
  mode: 'UNINITIALIZED',
  reason: null,
  dimensions: 384,
};

async function initEmbeddingModel() {
  if (_extractorPromise) return _extractorPromise;

  _extractorPromise = (async () => {
    const hasDirect = fs.existsSync(DIRECT_ONNX_FILE);
    const hasNested = fs.existsSync(NESTED_ONNX_FILE);
    if (!hasDirect && !hasNested) {
      _status = {
        modelId: MODEL_ID,
        semanticAvailable: false,
        mode: 'BM25_ONLY_DEGRADED',
        reason: 'Local ONNX model artifact missing (model_quantized.onnx not provisioned; LFS CDN unreachable or offline).',
        dimensions: 384,
      };
      return null;
    }

    try {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowRemoteModels = false;
      env.allowLocalModels = true;
      env.useBrowserCache = false;
      if (hasDirect) {
        env.localModelPath = path.dirname(MODEL_DIR);
        env.cacheDir = path.dirname(MODEL_DIR);
      } else {
        env.localModelPath = MODEL_DIR;
        env.cacheDir = MODEL_DIR;
      }

      const targetModel = hasDirect ? path.basename(MODEL_DIR) : MODEL_ID;
      const extractor = await pipeline('feature-extraction', targetModel, {
        dtype: 'q8',
        local_files_only: true,
      });
      _status = {
        modelId: MODEL_ID,
        semanticAvailable: true,
        mode: 'LOCAL_ONNX_E5_READY',
        reason: null,
        dimensions: 384,
      };
      return extractor;
    } catch (err) {
      _status = {
        modelId: MODEL_ID,
        semanticAvailable: false,
        mode: 'BM25_ONLY_DEGRADED',
        reason: err?.message || 'Failed to initialize local E5 ONNX model.',
        dimensions: 384,
      };
      return null;
    }
  })();

  return _extractorPromise;
}

async function embedText(text, kind = 'query') {
  const extractor = await initEmbeddingModel();
  if (!extractor) return null;
  const prefix = kind === 'passage' ? 'passage: ' : 'query: ';
  const out = await extractor(`${prefix}${String(text || '').trim()}`, {
    pooling: 'mean',
    normalize: true,
  });
  return Array.from(out.data);
}

function getEmbeddingStatus() {
  return { ..._status };
}

module.exports = {
  initEmbeddingModel,
  embedText,
  getEmbeddingStatus,
};
