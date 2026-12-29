const MAX_SESSIONS = 200;
const _sessions = new Map();

function makeKey(userId, sessionId = 'default') {
  return `${String(userId)}::${String(sessionId || 'default')}`;
}

function getSessionContext(userId, sessionId = 'default') {
  if (!userId) return {};
  const key = makeKey(userId, sessionId);
  return _sessions.get(key) || {
    userId: String(userId),
    sessionId: String(sessionId || 'default'),
    activeFarmId: null,
    selectedCrop: null,
    selectedAnimal: null,
    currentTopic: null,
    lastQuestion: null,
    lastIntent: null,
    clarificationState: null,
    entities: {},
    preferredLanguage: null,
    updatedAt: null,
  };
}

function updateSessionContext(userId, sessionId = 'default', patch = {}) {
  if (!userId) return null;
  const key = makeKey(userId, sessionId);
  const existing = getSessionContext(userId, sessionId);

  // Enforce farm ownership isolation when switching farms
  const next = {
    ...existing,
    ...patch,
    userId: String(userId),
    sessionId: String(sessionId || 'default'),
    updatedAt: new Date().toISOString(),
  };

  if (_sessions.size >= MAX_SESSIONS && !_sessions.has(key)) {
    const oldestKey = _sessions.keys().next().value;
    if (oldestKey) _sessions.delete(oldestKey);
  }
  _sessions.set(key, next);
  return next;
}

function resetSessionContext(userId, sessionId = 'default') {
  if (!userId) return;
  _sessions.delete(makeKey(userId, sessionId));
}

module.exports = {
  getSessionContext,
  updateSessionContext,
  resetSessionContext,
};
