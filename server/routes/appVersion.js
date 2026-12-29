const express = require('express');
const router = express.Router();
const {
  loadReleaseMetadata,
  evaluateAppVersion,
} = require('../services/appVersionService');

/**
 * GET /api/app/version
 * Read-only endpoint returning validated Android release metadata.
 */
router.get('/version', (req, res) => {
  try {
    const platform = String(req.query.platform || 'android').trim().toLowerCase();
    if (platform !== 'android') {
      return res.status(400).json({
        success: false,
        code: 'UNSUPPORTED_PLATFORM',
        message: 'Only android release metadata is currently supported.',
      });
    }

    const clientVersionCode = req.query.versionCode;
    const metadata = loadReleaseMetadata();
    const evaluation = evaluateAppVersion({
      metadata,
      clientVersionCode,
    });

    return res.json({
      success: true,
      ...evaluation,
    });
  } catch (err) {
    return res.status(err.statusCode || 503).json({
      success: false,
      code: err.code || 'APP_VERSION_UNAVAILABLE',
      message: 'App version metadata is currently unavailable.',
    });
  }
});

module.exports = router;
