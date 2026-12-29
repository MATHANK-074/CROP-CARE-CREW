const test = require('node:test');
const assert = require('node:assert/strict');

function utf8ByteLength(str) {
  return Buffer.byteLength(str, 'utf8');
}

const DISPOSABLE_PREFIXES = [
  'kg_uf_cache_v1:',
  'kg_fp_user_cache_v1:',
  'kg_fp_farm_cache_v1:',
  '@krishiguard/passport_cache_v1:',
  'kg_weather_cache_v1:',
  'kg_market_cache_v1:',
  'kg_notif_cache_v1:',
  'kg_df_cache_v1:',
  'kg_fi_cache_v1:',
  'kg_mp_cache_v1:',
];

const PROTECTED_PREFIXES = [
  '@krishiguard/farm_outbox_v1:',
  '@krishiguard/farm_records_v1:',
  '@krishiguard/plot_records_v1:',
  '@krishiguard/auth',
  'df_pending_ops_v1:',
  'df_needs_attention_v1:',
  'fi_pending_additions_v1:',
  'fi_pending_adjustments_v1:',
  'kg_mp_pending_records_v1:',
  'kg_mp_needs_attention_v1:',
  'kg_sync_prefs_',
  'kg_du_prefs_',
  'kg_du_pending_',
  'kg_uf_pending_',
  'kg_fp_pending_',
  'kg_sync_history_v1:',
  'kg_sync_lock_v1:',
];

function isProtectedStorageKey(key) {
  if (PROTECTED_PREFIXES.some((p) => key.startsWith(p))) return true;
  return !DISPOSABLE_PREFIXES.some((p) => key.startsWith(p));
}

function getEffectiveDataUsagePolicy(draft) {
  return {
    dataSaverMode: draft.dataSaverMode,
    effectiveAutoDownloadMedia: draft.dataSaverMode ? false : draft.autoDownloadMedia,
    effectivePreloadContent: draft.dataSaverMode ? false : draft.preloadContent,
    imageUploadQuality: draft.imageUploadQuality,
    canRunEssentialRequests: true,
  };
}

test('1. UTF-8 byte measurement handles English and Tamil Unicode accurately', () => {
  const english = 'KrishiGuard';
  const tamil = 'தமிழ்';
  assert.equal(utf8ByteLength(english), 11);
  assert.ok(utf8ByteLength(tamil) > tamil.length);
});

test('2. Protected Local Data Registry preserves all unresolved queues, auth, preferences, and unknown keys during cleanup', () => {
  const userId = 'user_123';
  const keys = [
    `@krishiguard/farm_outbox_v1:${userId}`,
    `@krishiguard/farm_records_v1:${userId}`,
    `df_pending_ops_v1:${userId}:farm1`,
    `fi_pending_additions_v1:${userId}:farm1`,
    `kg_mp_pending_records_v1:${userId}:farm1`,
    `@krishiguard/auth_session`,
    `kg_sync_prefs_cache_v1:${userId}`,
    `kg_du_prefs_cache_v1:${userId}`,
    `unknown_custom_key:${userId}`,
    `kg_weather_cache_v1:${userId}`,
    `kg_market_cache_v1:${userId}`,
  ];

  const removable = keys.filter((k) => !isProtectedStorageKey(k));
  const protectedKeys = keys.filter((k) => isProtectedStorageKey(k));

  assert.deepEqual(removable, [
    `kg_weather_cache_v1:${userId}`,
    `kg_market_cache_v1:${userId}`,
  ]);
  assert.equal(protectedKeys.length, 9);
  assert.ok(protectedKeys.includes(`unknown_custom_key:${userId}`));
});

test('3. Data Saver policy suppresses optional downloads/preloading while preserving saved toggles and essential requests', () => {
  const saved = {
    dataSaverMode: true,
    autoDownloadMedia: true,
    preloadContent: true,
    imageUploadQuality: 'standard',
  };
  const policyWhenOn = getEffectiveDataUsagePolicy(saved);
  assert.equal(policyWhenOn.effectiveAutoDownloadMedia, false);
  assert.equal(policyWhenOn.effectivePreloadContent, false);
  assert.equal(policyWhenOn.canRunEssentialRequests, true);

  const policyWhenOff = getEffectiveDataUsagePolicy({ ...saved, dataSaverMode: false });
  assert.equal(policyWhenOff.effectiveAutoDownloadMedia, true);
  assert.equal(policyWhenOff.effectivePreloadContent, true);
  assert.equal(policyWhenOff.canRunEssentialRequests, true);
});
