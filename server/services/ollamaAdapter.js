/**
 * Optional local Ollama adapter on loopback (127.0.0.1:11434).
 * Uses bounded timeout, stream=false, think=false, low temperature, and JSON Schema format.
 */

const OLLAMA_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen3:1.7b';
const OLLAMA_ENABLED = process.env.OLLAMA_ENABLED === 'true';
const OLLAMA_TIMEOUT_MS = Number(process.env.OLLAMA_TIMEOUT_MS || 8000);

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['ok', 'insufficient_evidence'] },
    claims: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          evidenceId: { type: 'string' },
          claimId: { type: 'string' },
        },
        required: ['text', 'evidenceId', 'claimId'],
      },
    },
    followUpQuestion: { type: 'string' },
  },
  required: ['status', 'claims', 'followUpQuestion'],
};

async function generateGroundedExplanation({ systemPrompt, userPrompt }) {
  if (!OLLAMA_ENABLED) {
    return { ok: false, reason: 'ollama_disabled', latencyMs: 0 };
  }
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), OLLAMA_TIMEOUT_MS);
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        think: false,
        format: RESPONSE_SCHEMA,
        options: {
          temperature: 0.1,
          num_predict: 260,
        },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    clearTimeout(timer);
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      return { ok: false, reason: `ollama_http_${res.status}`, latencyMs };
    }
    const data = await res.json();
    const content = data?.message?.content;
    if (!content) {
      return { ok: false, reason: 'ollama_empty_response', latencyMs };
    }
    const parsed = typeof content === 'string' ? JSON.parse(content) : content;
    return {
      ok: true,
      model: OLLAMA_MODEL,
      parsed,
      latencyMs,
    };
  } catch (err) {
    return {
      ok: false,
      reason: err.name === 'AbortError' ? 'ollama_timeout' : 'ollama_unreachable',
      latencyMs: Date.now() - started,
    };
  }
}

module.exports = {
  OLLAMA_MODEL,
  OLLAMA_ENABLED,
  generateGroundedExplanation,
};
