const fs = require('fs');
const path = require('path');

const DEV_PATH = path.resolve(__dirname, '../data/assistant/ai3_4/intent_development_expanded.jsonl');
const MODEL_OUT_DIR = path.resolve(__dirname, '../models/assistant-custom-nlp');
const COMPARISON_OUT = path.resolve(__dirname, '../data/assistant/ai4_1_model_comparison.json');
fs.mkdirSync(MODEL_OUT_DIR, { recursive: true });

function extractTokens(text) {
  const clean = String(text || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  const words = clean
    .replace(/[^\p{L}\p{N}\s_]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const tokens = [];
  for (let i = 0; i < words.length; i++) {
    tokens.push(`w:${words[i]}`);
    if (i + 1 < words.length) tokens.push(`b:${words[i]}_${words[i + 1]}`);
  }
  const padded = ` ${clean} `;
  for (let n = 3; n <= 4; n++) {
    for (let i = 0; i <= padded.length - n; i++) {
      tokens.push(`c${n}:${padded.slice(i, i + n)}`);
    }
  }
  return tokens;
}

function buildVectorizer(texts) {
  const df = new Map();
  const docTokens = texts.map((t) => extractTokens(t));
  for (const toks of docTokens) {
    for (const tok of new Set(toks)) {
      df.set(tok, (df.get(tok) || 0) + 1);
    }
  }
  const vocab = [];
  const tokenToIdx = new Map();
  const N = texts.length;
  const idf = [];

  for (const [tok, count] of df.entries()) {
    if (count < 2 && !tok.startsWith('w:')) continue;
    const idx = vocab.length;
    vocab.push(tok);
    tokenToIdx.set(tok, idx);
    idf.push(Math.log((N + 1) / (count + 1)) + 1);
  }

  const transform = (text) => {
    const toks = extractTokens(text);
    const tf = new Map();
    for (const tok of toks) {
      const idx = tokenToIdx.get(tok);
      if (idx !== undefined) tf.set(idx, (tf.get(idx) || 0) + 1);
    }
    const vec = new Map();
    let normSq = 0;
    for (const [idx, count] of tf.entries()) {
      const val = (1 + Math.log(count)) * idf[idx];
      vec.set(idx, val);
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (const [idx, val] of vec.entries()) {
      vec.set(idx, val / norm);
    }
    return vec;
  };

  return { vocab, idf, tokenToIdx, transform };
}

function trainMNB(X, y, numClasses, vocabSize, alpha = 0.35) {
  const classCounts = new Float64Array(numClasses);
  const featSums = Array.from({ length: numClasses }, () => new Float64Array(vocabSize));
  const totalFeatPerClass = new Float64Array(numClasses);

  for (let i = 0; i < X.length; i++) {
    const c = y[i];
    classCounts[c]++;
    for (const [idx, val] of X[i].entries()) {
      featSums[c][idx] += val;
      totalFeatPerClass[c] += val;
    }
  }

  const logPriors = new Float64Array(numClasses);
  const logLikes = Array.from({ length: numClasses }, () => new Float64Array(vocabSize));
  for (let c = 0; c < numClasses; c++) {
    logPriors[c] = Math.log((classCounts[c] + 1) / (X.length + numClasses));
    const denom = totalFeatPerClass[c] + alpha * vocabSize;
    for (let j = 0; j < vocabSize; j++) {
      logLikes[c][j] = Math.log((featSums[c][j] + alpha) / denom);
    }
  }

  return {
    type: 'mnb',
    predictScores: (vec) => {
      const scores = new Float64Array(numClasses);
      for (let c = 0; c < numClasses; c++) {
        let s = logPriors[c];
        for (const [idx, val] of vec.entries()) s += val * logLikes[c][idx];
        scores[c] = s;
      }
      return scores;
    },
    exportParams: () => ({
      logPriors: Array.from(logPriors),
      logLikes: logLikes.map((arr) => Array.from(arr)),
    }),
  };
}

function trainLinearSGD(X, y, numClasses, vocabSize, mode = 'logreg', epochs = 22, lr = 0.45, l2 = 1e-4) {
  const weights = Array.from({ length: numClasses }, () => new Float64Array(vocabSize));
  const biases = new Float64Array(numClasses);
  const order = Array.from({ length: X.length }, (_, i) => i);

  for (let ep = 0; ep < epochs; ep++) {
    const stepLr = lr / (1 + 0.08 * ep);
    // Deterministic shuffle
    for (let i = order.length - 1; i > 0; i--) {
      const j = (i * 37 + ep * 13) % (i + 1);
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }

    for (const idx of order) {
      const vec = X[idx];
      const target = y[idx];
      for (let c = 0; c < numClasses; c++) {
        const yBin = c === target ? 1 : -1;
        let dot = biases[c];
        for (const [fIdx, fVal] of vec.entries()) dot += weights[c][fIdx] * fVal;

        if (mode === 'svm') {
          const margin = yBin * dot;
          for (const [fIdx, fVal] of vec.entries()) {
            const grad = (margin < 1 ? -yBin * fVal : 0) + l2 * weights[c][fIdx];
            weights[c][fIdx] -= stepLr * grad;
          }
          if (margin < 1) biases[c] += stepLr * yBin;
        } else {
          // Binary logistic loss per OvR class
          const prob = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, dot))));
          const target01 = c === target ? 1 : 0;
          const err = prob - target01;
          for (const [fIdx, fVal] of vec.entries()) {
            weights[c][fIdx] -= stepLr * (err * fVal + l2 * weights[c][fIdx]);
          }
          biases[c] -= stepLr * err;
        }
      }
    }
  }

  return {
    type: mode,
    predictScores: (vec) => {
      const scores = new Float64Array(numClasses);
      for (let c = 0; c < numClasses; c++) {
        let s = biases[c];
        for (const [fIdx, fVal] of vec.entries()) s += weights[c][fIdx] * fVal;
        scores[c] = mode === 'logreg' ? 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, s)))) : s;
      }
      return scores;
    },
    exportParams: () => ({
      biases: Array.from(biases),
      weights: weights.map((arr) => {
        // Sparse export of non-tiny weights to keep JSON compact
        const sparse = {};
        for (let j = 0; j < arr.length; j++) {
          if (Math.abs(arr[j]) > 1e-4) sparse[j] = +arr[j].toFixed(5);
        }
        return sparse;
      }),
    }),
  };
}

function evalPredictions(preds, truth, numClasses) {
  let correct = 0;
  const tp = new Int32Array(numClasses);
  const fp = new Int32Array(numClasses);
  const fn = new Int32Array(numClasses);
  for (let i = 0; i < truth.length; i++) {
    if (preds[i] === truth[i]) {
      correct++;
      tp[truth[i]]++;
    } else {
      fp[preds[i]]++;
      fn[truth[i]]++;
    }
  }
  let macroP = 0;
  let macroR = 0;
  let macroF1 = 0;
  for (let c = 0; c < numClasses; c++) {
    const p = tp[c] + fp[c] === 0 ? 0 : tp[c] / (tp[c] + fp[c]);
    const r = tp[c] + fn[c] === 0 ? 0 : tp[c] / (tp[c] + fn[c]);
    const f1 = p + r === 0 ? 0 : (2 * p * r) / (p + r);
    macroP += p;
    macroR += r;
    macroF1 += f1;
  }
  return {
    accuracy: +(correct / truth.length).toFixed(4),
    macroPrecision: +(macroP / numClasses).toFixed(4),
    macroRecall: +(macroR / numClasses).toFixed(4),
    macroF1: +(macroF1 / numClasses).toFixed(4),
  };
}

function run() {
  const rows = fs
    .readFileSync(DEV_PATH, 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => JSON.parse(l));

  const classes = Array.from(new Set(rows.map((r) => r.expectedIntent))).sort();
  const classToIdx = new Map(classes.map((c, i) => [c, i]));

  // Stratified 5-fold split on development set ONLY
  const K = 5;
  const folds = Array.from({ length: K }, () => []);
  const byClass = new Map();
  for (const r of rows) {
    const list = byClass.get(r.expectedIntent) || [];
    list.push(r);
    byClass.set(r.expectedIntent, list);
  }
  for (const list of byClass.values()) {
    list.forEach((item, idx) => folds[idx % K].push(item));
  }

  const modelsToCompare = ['mnb', 'logreg', 'svm'];
  const cvResults = {};

  for (const modelType of modelsToCompare) {
    const t0 = performance.now();
    const allPreds = [];
    const allTruth = [];

    for (let f = 0; f < K; f++) {
      const valRows = folds[f];
      const trainRows = folds.flatMap((fold, idx) => (idx === f ? [] : fold));
      const vec = buildVectorizer(trainRows.map((r) => r.text));
      const Xtr = trainRows.map((r) => vec.transform(r.text));
      const ytr = trainRows.map((r) => classToIdx.get(r.expectedIntent));

      const clf =
        modelType === 'mnb'
          ? trainMNB(Xtr, ytr, classes.length, vec.vocab.length)
          : trainLinearSGD(Xtr, ytr, classes.length, vec.vocab.length, modelType);

      for (const vr of valRows) {
        const scores = clf.predictScores(vec.transform(vr.text));
        let bestC = 0;
        for (let c = 1; c < scores.length; c++) {
          if (scores[c] > scores[bestC]) bestC = c;
        }
        allPreds.push(bestC);
        allTruth.push(classToIdx.get(vr.expectedIntent));
      }
    }

    const metrics = evalPredictions(allPreds, allTruth, classes.length);
    cvResults[modelType] = {
      ...metrics,
      cvTimeMs: +(performance.now() - t0).toFixed(1),
    };
  }

  // Select best model by Macro F1 on 5-fold dev CV
  const bestModelType = Object.entries(cvResults).sort((a, b) => b[1].macroF1 - a[1].macroF1)[0][0];

  // Train best model on full 1,111 development examples
  const fullVec = buildVectorizer(rows.map((r) => r.text));
  const Xfull = rows.map((r) => fullVec.transform(r.text));
  const yfull = rows.map((r) => classToIdx.get(r.expectedIntent));
  const finalClf =
    bestModelType === 'mnb'
      ? trainMNB(Xfull, yfull, classes.length, fullVec.vocab.length)
      : trainLinearSGD(Xfull, yfull, classes.length, fullVec.vocab.length, bestModelType);

  const exportedModel = {
    version: 'ai4_1_custom_nlp_v1.0.0',
    trainedAt: new Date().toISOString(),
    modelType: bestModelType,
    devExampleCount: rows.length,
    classes,
    vocab: fullVec.vocab,
    idf: fullVec.idf.map((v) => +v.toFixed(6)),
    params: finalClf.exportParams(),
    cvResults,
  };

  const modelPath = path.join(MODEL_OUT_DIR, 'intent_model_v1.json');
  fs.writeFileSync(modelPath, JSON.stringify(exportedModel), 'utf8');
  const modelSizeBytes = fs.statSync(modelPath).size;

  const report = {
    selectedModel: bestModelType,
    modelSizeBytes,
    modelSizeMB: +(modelSizeBytes / (1024 * 1024)).toFixed(3),
    vocabSize: fullVec.vocab.length,
    classesCount: classes.length,
    devExampleCount: rows.length,
    cvResults,
  };
  fs.writeFileSync(COMPARISON_OUT, JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

run();
