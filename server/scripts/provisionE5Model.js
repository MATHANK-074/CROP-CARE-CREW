const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MODEL_ID = 'Xenova/multilingual-e5-small';
const MODEL_DIR = path.resolve(__dirname, '../models/assistant-e5-small');
const REPO_SUBDIR = path.join(MODEL_DIR, 'Xenova', 'multilingual-e5-small');

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function collectFiles(dir, baseDir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full, baseDir));
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      out.push({
        relativePath: path.relative(baseDir, full).replace(/\\/g, '/'),
        sizeBytes: stat.size,
        sha256: sha256File(full),
      });
    }
  }
  return out;
}

async function provision() {
  fs.mkdirSync(MODEL_DIR, { recursive: true });
  const { pipeline, env } = await import('@huggingface/transformers');
  env.cacheDir = MODEL_DIR;
  env.localModelPath = MODEL_DIR;
  env.allowRemoteModels = true;
  env.allowLocalModels = true;

  console.log(`Provisioning ${MODEL_ID} (quantized q8) into ${MODEL_DIR}...`);
  const extractor = await pipeline('feature-extraction', MODEL_ID, {
    dtype: 'q8',
  });

  // Verify 384-d L2-normalized embedding output
  const out = await extractor('query: tomato early blight symptoms', {
    pooling: 'mean',
    normalize: true,
  });
  const vec = Array.from(out.data);
  if (vec.length !== 384) {
    throw new Error(`Expected 384 dimensions, got ${vec.length}`);
  }

  const files = collectFiles(REPO_SUBDIR, MODEL_DIR);
  const manifest = {
    modelId: MODEL_ID,
    baseModel: 'intfloat/multilingual-e5-small',
    license: 'MIT',
    quantization: 'q8',
    dimensions: 384,
    provisionedAt: new Date().toISOString(),
    localCacheDir: 'server/models/assistant-e5-small',
    totalSizeBytes: files.reduce((acc, f) => acc + f.sizeBytes, 0),
    files,
  };
  fs.writeFileSync(
    path.join(MODEL_DIR, 'model_manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  console.log(
    JSON.stringify({
      status: 'PROVISIONED_OK',
      dimensions: vec.length,
      fileCount: files.length,
      totalMB: +(manifest.totalSizeBytes / (1024 * 1024)).toFixed(2),
    })
  );
}

provision().catch((err) => {
  console.error('PROVISION_ERROR:', err);
  process.exit(1);
});
