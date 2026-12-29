const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('1. All 5 AI1 assistant assets exist under assets/images/assistant/', () => {
  const dir = path.join(__dirname, '../../mobile app/assets/images/assistant');
  for (const file of [
    'assistant-welcome-background.webp',
    'assistant-robot-mascot.png',
    'assistant-my-crops.webp',
    'assistant-today-tasks.webp',
    'assistant-crop-health.webp',
  ]) {
    const full = path.join(dir, file);
    assert.ok(fs.existsSync(full), `${file} must exist`);
    assert.ok(fs.statSync(full).size > 0, `${file} must be non-empty`);
  }
});

test('2. FloatingKrishiAI implements compact overlay, header, welcome banner, 3 shortcuts, composer, and minimize state', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '../../mobile app/components/home/FloatingKrishiAI.tsx'),
    'utf8'
  );
  assert.ok(src.includes('#17532E'));
  assert.ok(src.includes('#195C32'));
  assert.ok(src.includes('Vanakkam!'));
  assert.ok(src.includes('How can I help your farm?'));
  assert.ok(src.includes('How are my crops doing?'));
  assert.ok(src.includes('What should I do today?'));
  assert.ok(src.includes('Can you help me check my crop health?'));
  assert.ok(src.includes('Ask in English or Tamil...'));
  assert.ok(src.includes('BackHandler'));
  assert.ok(src.includes('keyboardDidShow'));
  assert.ok(src.includes('AssistantSourceReferencesCard'));
  assert.ok(src.includes('AssistantWarningCard'));
  assert.ok(!src.includes('gemini'), 'Must not integrate Gemini');
  assert.ok(!src.includes('groq'), 'Must not integrate Groq');
});
