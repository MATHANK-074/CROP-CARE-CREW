const fs = require('fs');
const path = require('path');

const DEFAULT_METADATA_PATH = path.join(__dirname, '..', 'config', 'appVersionMetadata.json');
const DEFAULT_ALLOWED_REPO = 'MATHANK-074/CROP-CARE-CREW';
const VALID_RELEASE_STATES = new Set(['draft', 'published', 'withdrawn']);
const VALID_UPDATE_TYPES = new Set(['none', 'optional', 'required']);
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

/**
 * Validates that a download URL is a strict HTTPS GitHub Release URL
 * belonging to the configured KrishiGuard repository.
 */
function isTrustedGitHubReleaseUrl(
  rawUrl,
  allowedRepo = process.env.APP_RELEASE_GITHUB_REPO || DEFAULT_ALLOWED_REPO
) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return false;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname || '';

  if (host === 'github.com') {
    const expectedPrefix = `/${String(allowedRepo).trim()}/releases/`;
    if (!pathname.toLowerCase().startsWith(expectedPrefix.toLowerCase())) {
      return false;
    }
    if (pathname.toLowerCase().includes('/releases/download/')) {
      return pathname.toLowerCase().endsWith('.apk');
    }
    return true;
  }

  if (
    host === 'objects.githubusercontent.com' ||
    host === 'github-releases.githubusercontent.com'
  ) {
    return pathname.length > 1;
  }

  return false;
}

/**
 * Verifies that a GitHub release download URL tag matches latestVersion when using /releases/download/vX.Y.Z/.
 */
function doesReleaseUrlMatchVersion(rawUrl, latestVersion) {
  if (typeof rawUrl !== 'string' || typeof latestVersion !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    const match = parsed.pathname.match(/\/releases\/download\/v([^/]+)\//i);
    if (!match) return true;
    return match[1].trim() === latestVersion.trim();
  } catch {
    return false;
  }
}

function isPositiveInteger(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function isValidSemverLike(value) {
  return typeof value === 'string' && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value.trim());
}

/**
 * Validates release metadata structure, publication state, and integrity invariants.
 */
function validateReleaseMetadata(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Release metadata must be an object'] };
  }

  if (raw.platform !== 'android') {
    errors.push('platform must be "android"');
  }

  const releaseState = raw.releaseState || 'draft';
  if (!VALID_RELEASE_STATES.has(releaseState)) {
    errors.push('releaseState must be one of draft, published, withdrawn');
  }

  if (!isValidSemverLike(raw.latestVersion)) {
    errors.push('latestVersion must be a valid semantic version string');
  }
  if (!isPositiveInteger(raw.latestVersionCode)) {
    errors.push('latestVersionCode must be a positive integer');
  }
  if (!isPositiveInteger(raw.minimumSupportedVersionCode)) {
    errors.push('minimumSupportedVersionCode must be a positive integer');
  }
  if (
    isPositiveInteger(raw.latestVersionCode) &&
    isPositiveInteger(raw.minimumSupportedVersionCode) &&
    raw.minimumSupportedVersionCode > raw.latestVersionCode
  ) {
    errors.push('minimumSupportedVersionCode cannot exceed latestVersionCode');
  }
  if (!VALID_UPDATE_TYPES.has(raw.updateType)) {
    errors.push('updateType must be one of none, optional, required');
  }

  const hasValidSha256 =
    typeof raw.sha256 === 'string' && SHA256_HEX_REGEX.test(raw.sha256.trim());

  if (raw.sha256 !== null && raw.sha256 !== undefined && raw.sha256 !== '' && !hasValidSha256) {
    errors.push('sha256 must be a 64-character hex string when provided');
  }

  if (releaseState === 'published') {
    if (!isTrustedGitHubReleaseUrl(raw.downloadUrl)) {
      errors.push('published release requires a trusted HTTPS GitHub Release downloadUrl');
    } else if (!doesReleaseUrlMatchVersion(raw.downloadUrl, raw.latestVersion)) {
      errors.push('published release downloadUrl tag must match latestVersion');
    }
    if (!hasValidSha256) {
      errors.push('published release requires a valid 64-character hex sha256 checksum');
    }
  } else if (raw.downloadUrl !== null && raw.downloadUrl !== undefined && raw.downloadUrl !== '') {
    if (!isTrustedGitHubReleaseUrl(raw.downloadUrl)) {
      errors.push('downloadUrl must be a trusted HTTPS GitHub Release URL');
    }
  }

  if (
    !raw.releaseNotes ||
    typeof raw.releaseNotes !== 'object' ||
    typeof raw.releaseNotes.en !== 'string' ||
    !raw.releaseNotes.en.trim() ||
    typeof raw.releaseNotes.ta !== 'string' ||
    !raw.releaseNotes.ta.trim()
  ) {
    errors.push('releaseNotes must include non-empty en and ta strings');
  }
  if (typeof raw.publishedAt !== 'string' || Number.isNaN(Date.parse(raw.publishedAt))) {
    errors.push('publishedAt must be a valid ISO timestamp');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function loadReleaseMetadata(
  metadataPath = process.env.APP_VERSION_METADATA_PATH || DEFAULT_METADATA_PATH
) {
  const rawText = fs.readFileSync(metadataPath, 'utf8');
  const parsed = JSON.parse(rawText);
  const validation = validateReleaseMetadata(parsed);
  if (!validation.valid) {
    const err = new Error(`Invalid app version metadata: ${validation.errors.join('; ')}`);
    err.code = 'INVALID_APP_VERSION_METADATA';
    err.statusCode = 503;
    throw err;
  }
  return parsed;
}

/**
 * Computes version evaluation using numeric versionCode comparison.
 * Never advertises unpublished (draft/withdrawn) APK releases.
 */
function evaluateAppVersion({ metadata, clientVersionCode = null } = {}) {
  const validation = validateReleaseMetadata(metadata);
  if (!validation.valid) {
    const err = new Error(`Invalid app version metadata: ${validation.errors.join('; ')}`);
    err.code = 'INVALID_APP_VERSION_METADATA';
    err.statusCode = 503;
    throw err;
  }

  const releaseState = metadata.releaseState || 'draft';
  const isPublished = releaseState === 'published';

  let parsedCode = null;
  if (clientVersionCode !== null && clientVersionCode !== undefined && clientVersionCode !== '') {
    const n = Number(clientVersionCode);
    if (Number.isInteger(n) && n >= 1) {
      parsedCode = n;
    }
  }

  const isSupported =
    parsedCode !== null ? parsedCode >= metadata.minimumSupportedVersionCode : true;

  if (!isPublished) {
    return {
      platform: metadata.platform,
      releaseState,
      isPublished: false,
      latestVersion: metadata.latestVersion,
      latestVersionCode: metadata.latestVersionCode,
      minimumSupportedVersionCode: metadata.minimumSupportedVersionCode,
      updateType: 'none',
      updateAvailable: false,
      isSupported,
      downloadUrl: null,
      sha256: null,
      checksumVerification: 'external_browser_manual_github_sha256',
      releaseNotes: {
        en: metadata.releaseNotes.en,
        ta: metadata.releaseNotes.ta,
      },
      publishedAt: metadata.publishedAt,
    };
  }

  const updateAvailable =
    parsedCode !== null ? parsedCode < metadata.latestVersionCode : false;

  let effectiveUpdateType = metadata.updateType;
  if (parsedCode !== null) {
    if (!isSupported) {
      effectiveUpdateType = 'required';
    } else if (updateAvailable) {
      effectiveUpdateType = metadata.updateType === 'required' ? 'required' : 'optional';
    } else {
      effectiveUpdateType = 'none';
    }
  }

  return {
    platform: metadata.platform,
    releaseState: 'published',
    isPublished: true,
    latestVersion: metadata.latestVersion,
    latestVersionCode: metadata.latestVersionCode,
    minimumSupportedVersionCode: metadata.minimumSupportedVersionCode,
    updateType: effectiveUpdateType,
    updateAvailable,
    isSupported,
    downloadUrl: metadata.downloadUrl,
    sha256: metadata.sha256.trim().toLowerCase(),
    checksumVerification: 'external_browser_manual_github_sha256',
    releaseNotes: {
      en: metadata.releaseNotes.en,
      ta: metadata.releaseNotes.ta,
    },
    publishedAt: metadata.publishedAt,
  };
}

module.exports = {
  DEFAULT_ALLOWED_REPO,
  DEFAULT_METADATA_PATH,
  VALID_RELEASE_STATES,
  isTrustedGitHubReleaseUrl,
  doesReleaseUrlMatchVersion,
  validateReleaseMetadata,
  loadReleaseMetadata,
  evaluateAppVersion,
};
