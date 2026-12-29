const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const router = express.Router();
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const PhysicalPlot = require('../models/PhysicalPlot');
const User = require('../models/User');
const Crop = require('../models/Crop');
const {
  AREA_EPSILON,
  getFarmCanonicalAcres,
  roundArea,
  toCanonicalAcres,
} = require('../utils/areaUnits');
const { withFarmAllocationLock } = require('../utils/farmAllocationLock');

const farmCoverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `farm-${req.params.farmId}-${uniqueSuffix}${ext}`);
  },
});

const uploadFarmCover = multer({
  storage: farmCoverStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(String(file.mimetype || '').toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported image format'));
    }
  },
});

function deleteOwnedFarmCover(imageUrl, farmId) {
  if (!imageUrl || typeof imageUrl !== 'string') return;
  try {
    const cleanPath = imageUrl.split('?')[0];
    const filename = path.basename(cleanPath);
    if (!filename.startsWith(`farm-${farmId}-`)) return;
    const uploadsDir = path.resolve(__dirname, '../uploads');
    const targetPath = path.resolve(uploadsDir, filename);
    if (targetPath.startsWith(uploadsDir + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  } catch (err) {
    console.warn('Could not delete previous farm cover:', err.message);
  }
}

const LGD_TO_ENUM = {
  Kancheepuram: 'Kanchipuram',
  Kanniyakumari: 'Kanyakumari',
  'The Nilgiris': 'Nilgiris',
  Thiruvallur: 'Tiruvallur',
  Thiruvarur: 'Tiruvarur',
  Tirupathur: 'Tirupattur',
  Viluppuram: 'Villupuram',
};

let lgdIndex = null;
function getLgdIndex() {
  if (lgdIndex) return lgdIndex;
  try {
    const baseDir = path.join(__dirname, '..', 'data', 'locations');
    const districts = JSON.parse(fs.readFileSync(path.join(baseDir, 'districts.json'), 'utf8'));
    const taluks = JSON.parse(fs.readFileSync(path.join(baseDir, 'taluks.json'), 'utf8'));
    const villages = JSON.parse(fs.readFileSync(path.join(baseDir, 'villages.json'), 'utf8'));
    lgdIndex = {
      districts: new Map(districts.map((d) => [d.code, d])),
      taluks: new Map(taluks.map((t) => [t.code, t])),
      villages: new Map(villages.map((v) => [v.code, v])),
    };
  } catch {
    lgdIndex = { districts: new Map(), taluks: new Map(), villages: new Map() };
  }
  return lgdIndex;
}

function normalizeDistrictName(district) {
  if (!district || typeof district !== 'string') return null;
  const trimmed = district.trim();
  return LGD_TO_ENUM[trimmed] || trimmed;
}

function validateCoordinates(latitude, longitude) {
  if (latitude === undefined || latitude === null || longitude === undefined || longitude === null) {
    return { present: false, valid: true };
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (lat === 0 && lng === 0)
  ) {
    return { present: true, valid: false };
  }
  return { present: true, valid: true, lat, lng };
}

function validateLgdHierarchy(adminLoc) {
  if (!adminLoc || !adminLoc.districtCode) return { valid: true };
  const idx = getLgdIndex();
  if (idx.districts.size === 0) return { valid: true };

  const district = idx.districts.get(String(adminLoc.districtCode));
  if (!district) return { valid: false, message: 'Invalid districtCode' };

  if (adminLoc.talukCode) {
    const taluk = idx.taluks.get(String(adminLoc.talukCode));
    if (!taluk || taluk.districtCode !== district.code) {
      return { valid: false, message: 'talukCode does not belong to districtCode' };
    }
    if (adminLoc.villageCode) {
      const village = idx.villages.get(String(adminLoc.villageCode));
      if (!village || village.talukCode !== taluk.code || village.districtCode !== district.code) {
        return { valid: false, message: 'villageCode does not belong to talukCode/districtCode' };
      }
    }
  } else if (adminLoc.villageCode) {
    return { valid: false, message: 'talukCode is required when villageCode is provided' };
  }
  return { valid: true };
}

// List authenticated farmer's non-archived farms
router.get('/', auth, async (req, res) => {
  try {
    const farms = await FarmPlot.find({
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    }).sort({ createdAt: -1 });
    res.json({ success: true, farms });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to list farms' });
  }
});

// List authenticated farmer's archived farms
router.get('/archived', auth, async (req, res) => {
  try {
    const farms = await FarmPlot.find({
      userId: req.user.id,
      cultivationStatus: 'archived',
    }).sort({ archivedAt: -1, updatedAt: -1 });
    res.json({ success: true, farms });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to list archived farms' });
  }
});

// Create a new farm (userId always derived from authenticated JWT)
router.post('/', auth, async (req, res) => {
  try {
    const {
      name,
      isDefaultName,
      district,
      taluk,
      village,
      latitude,
      longitude,
      area,
      areaUnit,
      standardizedAreaAcres,
      landOwnership,
      farmingPreferences,
      waterResources,
      cropPreferences,
      livestockDetails,
      soilType,
      irrigationSource,
      drainageCondition,
      cultivationStatus,
      administrativeLocation,
      locationMetadata,
      idempotencyKey,
    } = req.body || {};

    if (idempotencyKey && typeof idempotencyKey === 'string') {
      const existing = await FarmPlot.findOne({
        userId: req.user.id,
        idempotencyKey: idempotencyKey.trim(),
      });
      if (existing) {
        return res.status(200).json({ success: true, farm: existing, deduplicated: true });
      }
    }

    const coordCheck = validateCoordinates(latitude, longitude);
    if (!coordCheck.valid) {
      return res.status(400).json({ success: false, message: 'Invalid latitude or longitude coordinates' });
    }

    const lgdCheck = validateLgdHierarchy(administrativeLocation);
    if (!lgdCheck.valid) {
      return res.status(400).json({ success: false, message: lgdCheck.message });
    }

    const resolvedDistrict = normalizeDistrictName(
      district || administrativeLocation?.districtName || null
    );

    if (!resolvedDistrict && !coordCheck.present) {
      return res.status(400).json({
        success: false,
        message: 'Either district or valid coordinates must be provided',
      });
    }

    const farmPayload = {
      userId: req.user.id,
      name: (name || 'Farm 1').trim(),
      isDefaultName: Boolean(isDefaultName),
      district: resolvedDistrict,
      taluk: taluk || administrativeLocation?.talukName || '',
      village: village || administrativeLocation?.villageName || administrativeLocation?.unlistedLocality || '',
      latitude: coordCheck.present ? coordCheck.lat : null,
      longitude: coordCheck.present ? coordCheck.lng : null,
      area: area !== undefined && area !== null ? Number(area) : null,
      areaUnit: areaUnit || 'acres',
      standardizedAreaAcres:
        standardizedAreaAcres !== undefined && standardizedAreaAcres !== null
          ? Number(standardizedAreaAcres)
          : null,
      landOwnership: landOwnership || null,
      ...(farmingPreferences ? { farmingPreferences } : {}),
      ...(waterResources ? { waterResources } : {}),
      ...(cropPreferences ? { cropPreferences } : {}),
      ...(livestockDetails ? { livestockDetails } : {}),
      soilType: soilType || 'unknown',
      irrigationSource: irrigationSource || 'unknown',
      drainageCondition: drainageCondition || 'unknown',
      profileVersion: 1,
      cultivationStatus: cultivationStatus === 'fallow' ? 'fallow' : 'active',
    };

    if (coordCheck.present) {
      farmPayload.location = {
        type: 'Point',
        coordinates: [coordCheck.lng, coordCheck.lat],
      };
    }
    if (administrativeLocation) {
      farmPayload.administrativeLocation = administrativeLocation;
    }
    if (locationMetadata) {
      farmPayload.locationMetadata = locationMetadata;
    }
    if (idempotencyKey && typeof idempotencyKey === 'string') {
      farmPayload.idempotencyKey = idempotencyKey.trim();
    }

    const farm = new FarmPlot(farmPayload);
    await farm.save();
    res.status(201).json({ success: true, farm });
  } catch (err) {
    if (err && err.code === 11000 && req.body?.idempotencyKey) {
      const existing = await FarmPlot.findOne({
        userId: req.user.id,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      });
      if (existing) {
        return res.status(200).json({ success: true, farm: existing, deduplicated: true });
      }
    }
    res.status(400).json({ success: false, message: err.message });
  }
});

// Retrieve individual farm (ownership enforced)
router.get('/:farmId', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({ farmId: req.params.farmId, userId: req.user.id });
    if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });
    res.json({ success: true, farm });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to retrieve farm' });
  }
});

// Update farm (ownership enforced)
router.put('/:farmId', auth, async (req, res) => {
  try {
    const allowed = [
      'name',
      'isDefaultName',
      'district',
      'taluk',
      'village',
      'latitude',
      'longitude',
      'area',
      'areaUnit',
      'standardizedAreaAcres',
      'landOwnership',
      'farmingPreferences',
      'waterResources',
      'cropPreferences',
      'livestockDetails',
      'soilType',
      'irrigationSource',
      'drainageCondition',
      'cultivationStatus',
      'administrativeLocation',
      'locationMetadata',
    ];
    const updates = {};
    for (const k of allowed) {
      if (req.body && req.body[k] !== undefined) updates[k] = req.body[k];
    }

    if (updates.district !== undefined) {
      updates.district = normalizeDistrictName(updates.district);
    }

    if (updates.administrativeLocation) {
      const lgdCheck = validateLgdHierarchy(updates.administrativeLocation);
      if (!lgdCheck.valid) {
        return res.status(400).json({ success: false, message: lgdCheck.message });
      }
    }

    const coordCheck = validateCoordinates(updates.latitude, updates.longitude);
    if (!coordCheck.valid) {
      return res.status(400).json({ success: false, message: 'Invalid latitude or longitude coordinates' });
    }
    if (coordCheck.present) {
      updates.latitude = coordCheck.lat;
      updates.longitude = coordCheck.lng;
      updates.location = { type: 'Point', coordinates: [coordCheck.lng, coordCheck.lat] };
      updates.elevationMeters = null;
    } else if (updates.latitude === null && updates.longitude === null) {
      updates.elevationMeters = null;
      updates.$unset = { location: 1 };
    }

    if (updates.waterResources && typeof updates.waterResources === 'object') {
      const wr = updates.waterResources;
      if (Array.isArray(wr.waterSources)) {
        wr.waterSources = Array.from(new Set(wr.waterSources));
      }
      if (Array.isArray(wr.irrigationMethods)) {
        wr.irrigationMethods = Array.from(new Set(wr.irrigationMethods));
      }
    }

    const hasAreaChange =
      updates.area !== undefined ||
      updates.areaUnit !== undefined ||
      updates.standardizedAreaAcres !== undefined;

    const executeFarmUpdate = async () => {
      const existingFarm = await FarmPlot.findOne({
        farmId: req.params.farmId,
        userId: req.user.id,
      }).lean();
      if (!existingFarm) {
        return { status: 404, body: { success: false, message: 'Farm not found' } };
      }
      if (existingFarm.cultivationStatus === 'archived') {
        return {
          status: 409,
          body: {
            success: false,
            code: 'archived_farm',
            message: 'Archived farms cannot be edited until restored.',
            farm: existingFarm,
          },
        };
      }

      if (hasAreaChange) {
        const nextArea = updates.area !== undefined ? updates.area : existingFarm.area;
        const nextUnit =
          updates.areaUnit !== undefined ? updates.areaUnit : existingFarm.areaUnit || 'acres';
        const nextStandardized =
          updates.standardizedAreaAcres !== undefined
            ? updates.standardizedAreaAcres
            : nextArea !== null && nextArea !== undefined
            ? toCanonicalAcres(nextArea, nextUnit)
            : null;

        if (
          updates.standardizedAreaAcres === undefined &&
          updates.area !== undefined &&
          nextArea !== null
        ) {
          updates.standardizedAreaAcres = nextStandardized;
        }

        const activePlots = await PhysicalPlot.find({
          farmId: req.params.farmId,
          userId: req.user.id,
          status: 'active',
        })
          .select('canonicalAreaAcres')
          .lean();

        if (activePlots.length > 0) {
          const allocatedAcres = roundArea(
            activePlots.reduce(
              (sum, p) => sum + (Number.isFinite(p.canonicalAreaAcres) ? p.canonicalAreaAcres : 0),
              0
            )
          );
          const requestedAcres = getFarmCanonicalAcres({
            area: nextArea,
            areaUnit: nextUnit,
            standardizedAreaAcres: nextStandardized,
          });
          if (requestedAcres === null || allocatedAcres > requestedAcres + AREA_EPSILON) {
            return {
              status: 409,
              body: {
                success: false,
                code: 'farm_area_below_allocated_plots',
                message:
                  'Farm area cannot be reduced below the total area of active physical plots',
                allocatedAcres,
                requestedAcres,
              },
            };
          }
        }
      }

      const { expectedUpdatedAt, expectedProfileVersion } = req.body || {};
      const queryFilter = { farmId: req.params.farmId, userId: req.user.id };
      const parsedExpectedVer =
        expectedProfileVersion !== undefined && expectedProfileVersion !== null
          ? Number(expectedProfileVersion)
          : NaN;
      let expectedMs = NaN;
      let hasConcurrencyGuard = false;

      if (Number.isInteger(parsedExpectedVer) && parsedExpectedVer >= 1) {
        hasConcurrencyGuard = true;
        if (parsedExpectedVer === 1) {
          queryFilter.$or = [
            { profileVersion: 1 },
            { profileVersion: { $exists: false } },
          ];
        } else {
          queryFilter.profileVersion = parsedExpectedVer;
        }
      } else if (expectedUpdatedAt) {
        expectedMs = Date.parse(String(expectedUpdatedAt));
        if (Number.isFinite(expectedMs)) {
          hasConcurrencyGuard = true;
          queryFilter.updatedAt = {
            $gte: new Date(expectedMs - 1000),
            $lte: new Date(expectedMs + 1000),
          };
        }
      }

      const unsetOps = updates.$unset;
      delete updates.$unset;

      const hasProfileUpdates =
        Object.keys(updates).length > 0 || Boolean(unsetOps);
      if (!hasProfileUpdates) {
        if (hasConcurrencyGuard) {
          const currentVer = existingFarm.profileVersion ?? 1;
          const versionMismatch =
            Number.isInteger(parsedExpectedVer) && parsedExpectedVer >= 1
              ? currentVer !== parsedExpectedVer
              : Math.abs(new Date(existingFarm.updatedAt).getTime() - expectedMs) > 1000;
          if (versionMismatch) {
            return {
              status: 409,
              body: {
                success: false,
                code: 'edit_conflict',
                message: 'Farm was modified elsewhere. Please reload and review changes.',
                farm: existingFarm,
              },
            };
          }
        }
        return { status: 200, body: { success: true, farm: existingFarm, unchanged: true } };
      }

      const updateDoc = {};
      if (existingFarm.profileVersion === undefined || existingFarm.profileVersion === null) {
        updates.profileVersion = 2;
      } else {
        updateDoc.$inc = { profileVersion: 1 };
      }
      if (Object.keys(updates).length > 0) {
        updateDoc.$set = updates;
      }
      if (unsetOps) {
        updateDoc.$unset = unsetOps;
      }

      const farm = await FarmPlot.findOneAndUpdate(
        queryFilter,
        updateDoc,
        { new: true, runValidators: true }
      );
      if (!farm) {
        if (hasConcurrencyGuard) {
          const currentFarm = await FarmPlot.findOne({
            farmId: req.params.farmId,
            userId: req.user.id,
          });
          if (currentFarm) {
            return {
              status: 409,
              body: {
                success: false,
                code: 'edit_conflict',
                message: 'Farm was modified elsewhere. Please reload and review changes.',
                farm: currentFarm,
              },
            };
          }
        }
        return { status: 404, body: { success: false, message: 'Farm not found' } };
      }
      return { status: 200, body: { success: true, farm } };
    };

    if (hasAreaChange) {
      const lockResult = await withFarmAllocationLock(
        req.params.farmId,
        req.user.id,
        executeFarmUpdate
      );
      if (lockResult.notFound) {
        return res.status(404).json({ success: false, message: 'Farm not found' });
      }
      if (lockResult.lockTimeout) {
        return res.status(409).json({
          success: false,
          code: 'allocation_busy',
          message: 'Another plot allocation is in progress for this farm. Please retry.',
        });
      }
      return res.status(lockResult.status).json(lockResult.body);
    }

    const result = await executeFarmUpdate();
    return res.status(result.status).json(result.body);
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Set validated non-archived farm as the farmer's default startup farm
router.put('/:farmId/default', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({
      farmId: req.params.farmId,
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    });
    if (!farm) {
      return res.status(404).json({
        success: false,
        message: 'Active farm not found for this account',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: { defaultFarmId: farm.farmId } },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      defaultFarmId: farm.farmId,
      farm,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to set default farm' });
  }
});

// Non-destructive farm archive (blocks if active cultivations exist)
router.put('/:farmId/archive', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({
      farmId: req.params.farmId,
      userId: req.user.id,
    });
    if (!farm) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }
    if (farm.cultivationStatus === 'archived') {
      return res.json({ success: true, farm });
    }

    const activeCropsCount = await Crop.countDocuments({
      user: req.user.id,
      fieldId: farm.farmId,
      status: { $in: ['Planning', 'Growing'] },
    });
    if (activeCropsCount > 0) {
      return res.status(409).json({
        success: false,
        code: 'active_cultivation_exists',
        message: 'Cannot archive farm while active cultivations exist.',
      });
    }

    const archived = await FarmPlot.findOneAndUpdate(
      { farmId: farm.farmId, userId: req.user.id, cultivationStatus: { $ne: 'archived' } },
      { $set: { cultivationStatus: 'archived', archivedAt: new Date() }, $inc: { profileVersion: 1 } },
      { new: true }
    );

    const nextActive = await FarmPlot.findOne({
      userId: req.user.id,
      cultivationStatus: { $ne: 'archived' },
    }).sort({ createdAt: -1 });

    const fallbackDefaultId = nextActive ? nextActive.farmId : null;
    await User.findOneAndUpdate(
      { _id: req.user.id, defaultFarmId: farm.farmId },
      { $set: { defaultFarmId: fallbackDefaultId } }
    );

    res.json({
      success: true,
      farm: archived || farm,
      fallbackDefaultFarmId: fallbackDefaultId,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to archive farm' });
  }
});

// Restore archived farm
router.put('/:farmId/restore', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOneAndUpdate(
      { farmId: req.params.farmId, userId: req.user.id, cultivationStatus: 'archived' },
      { $set: { cultivationStatus: 'active', archivedAt: null }, $inc: { profileVersion: 1 } },
      { new: true }
    );
    if (!farm) {
      return res.status(404).json({ success: false, message: 'Archived farm not found' });
    }
    res.json({ success: true, farm });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to restore farm' });
  }
});

// Upload or replace farm cover photo
router.post('/:farmId/cover-image', auth, uploadFarmCover.single('coverImage'), async (req, res) => {
  try {
    if (!req.file || req.file.size === 0) {
      return res.status(400).json({ success: false, message: 'No valid image file provided' });
    }

    const farm = await FarmPlot.findOne({
      farmId: req.params.farmId,
      userId: req.user.id,
    });
    if (!farm) {
      if (req.file.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }

    const previousCover = farm.coverImage;
    const relativePath = `/uploads/${req.file.filename}`;
    farm.coverImage = relativePath;
    farm.profileVersion = (farm.profileVersion || 1) + 1;
    await farm.save();

    if (previousCover && previousCover !== relativePath) {
      deleteOwnedFarmCover(previousCover, farm.farmId);
    }

    res.json({
      success: true,
      coverImage: relativePath,
      farm,
    });
  } catch (err) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ success: false, message: 'Failed to upload farm cover image' });
  }
});

// Remove farm cover photo
router.delete('/:farmId/cover-image', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOne({
      farmId: req.params.farmId,
      userId: req.user.id,
    });
    if (!farm) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }

    const previousCover = farm.coverImage;
    farm.coverImage = '';
    farm.profileVersion = (farm.profileVersion || 1) + 1;
    await farm.save();

    if (previousCover) {
      deleteOwnedFarmCover(previousCover, farm.farmId);
    }

    res.json({ success: true, coverImage: '', farm });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to remove farm cover image' });
  }
});

// Soft-archive farm (never permanently deletes history)
router.delete('/:farmId', auth, async (req, res) => {
  try {
    const farm = await FarmPlot.findOneAndUpdate(
      { farmId: req.params.farmId, userId: req.user.id },
      { $set: { cultivationStatus: 'archived', archivedAt: new Date() } },
      { new: true }
    );
    if (!farm) return res.status(404).json({ success: false, message: 'Farm not found' });
    res.json({ success: true, farm });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to archive farm' });
  }
});

module.exports = router;
