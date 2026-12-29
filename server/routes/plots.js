const express = require('express');
const crypto = require('crypto');
const router = express.Router({ mergeParams: true });
const auth = require('../middleware/auth');
const FarmPlot = require('../models/FarmPlot');
const PhysicalPlot = require('../models/PhysicalPlot');
const {
  AREA_EPSILON,
  VALID_AREA_UNITS,
  getFarmCanonicalAcres,
  roundArea,
  toCanonicalAcres,
} = require('../utils/areaUnits');
const { withFarmAllocationLock } = require('../utils/farmAllocationLock');

async function getAllocatedActiveAcres(farmId, userId, excludePlotId = null) {
  const filter = { farmId, userId, status: 'active' };
  if (excludePlotId) {
    filter.plotId = { $ne: excludePlotId };
  }
  const activePlots = await PhysicalPlot.find(filter).select('canonicalAreaAcres').lean();
  const total = activePlots.reduce(
    (sum, p) => sum + (Number.isFinite(p.canonicalAreaAcres) ? p.canonicalAreaAcres : 0),
    0
  );
  return {
    allocatedAcres: roundArea(total),
    activePlotCount: activePlots.length,
  };
}

function buildAllocationSummary(farm, allocatedAcres, activePlotCount) {
  const farmAreaAcres = getFarmCanonicalAcres(farm);
  const availableAcres =
    farmAreaAcres !== null ? roundArea(Math.max(0, farmAreaAcres - allocatedAcres)) : null;
  return {
    farmAreaAcres,
    allocatedAcres,
    availableAcres,
    activePlotCount,
  };
}

function sanitizeIrrigationConfig(raw) {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== 'object') return undefined;
  const method = raw.method !== undefined ? raw.method : null;
  const source = typeof raw.source === 'string' ? raw.source.trim().slice(0, 60) : '';
  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 200) : '';
  return { method, source, notes };
}

// List physical plots belonging to a farm
router.get('/', auth, async (req, res) => {
  try {
    const { farmId } = req.params;
    const farm = await FarmPlot.findOne({ farmId, userId: req.user.id }).lean();
    if (!farm) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }

    const statusParam = String(req.query.status || '').toLowerCase();
    const includeArchived = req.query.includeArchived === 'true';

    const query = { farmId, userId: req.user.id };
    if (statusParam === 'archived') {
      query.status = 'archived';
    } else if (statusParam === 'all' || includeArchived) {
      // return both active and archived
    } else {
      query.status = 'active';
    }

    const [plots, allocation] = await Promise.all([
      PhysicalPlot.find(query).sort({ createdAt: 1 }).lean(),
      getAllocatedActiveAcres(farmId, req.user.id),
    ]);

    return res.json({
      success: true,
      plots,
      allocationSummary: buildAllocationSummary(
        farm,
        allocation.allocatedAcres,
        allocation.activePlotCount
      ),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Create a physical plot for a farm with atomic concurrency protection
router.post('/', auth, async (req, res) => {
  try {
    const { farmId } = req.params;
    const {
      plotId: clientPlotId,
      name,
      area,
      areaUnit = 'acres',
      boundary,
      soilType,
      irrigationConfig,
      notes,
      idempotencyKey,
    } = req.body || {};

    const trimmedName = typeof name === 'string' ? name.trim() : '';

    if (!VALID_AREA_UNITS.includes(areaUnit)) {
      return res.status(400).json({ success: false, message: 'Invalid land area unit' });
    }

    const numericArea = Number(area);
    if (!Number.isFinite(numericArea) || numericArea < 0.01) {
      return res.status(400).json({
        success: false,
        message: 'Plot area must be at least 0.01',
      });
    }

    const canonicalAreaAcres = toCanonicalAcres(numericArea, areaUnit);
    if (!canonicalAreaAcres || canonicalAreaAcres <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid plot area' });
    }

    const trimmedIdemKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim()
        : undefined;

    if (trimmedIdemKey) {
      const existing = await PhysicalPlot.findOne({
        userId: req.user.id,
        farmId,
        idempotencyKey: trimmedIdemKey,
      }).lean();
      if (existing) {
        return res.status(200).json({ success: true, plot: existing, deduplicated: true });
      }
    }

    const lockResult = await withFarmAllocationLock(farmId, req.user.id, async (farm) => {
      if (farm.cultivationStatus === 'archived') {
        return {
          status: 409,
          body: {
            success: false,
            code: 'farm_archived',
            message: 'Cannot add plots to an archived farm',
          },
        };
      }

      const farmAreaAcres = getFarmCanonicalAcres(farm);
      if (farmAreaAcres === null) {
        return {
          status: 400,
          body: {
            success: false,
            code: 'farm_area_missing',
            message: 'Set a valid farm land area before adding physical plots',
          },
        };
      }

      const { allocatedAcres, activePlotCount } = await getAllocatedActiveAcres(
        farmId,
        req.user.id
      );

      if (allocatedAcres + canonicalAreaAcres > farmAreaAcres + AREA_EPSILON) {
        const availableAcres = roundArea(Math.max(0, farmAreaAcres - allocatedAcres));
        return {
          status: 409,
          body: {
            success: false,
            code: 'exceeds_farm_area',
            message: 'Total active plot area cannot exceed registered farm area',
            farmAreaAcres,
            allocatedAcres,
            availableAcres,
            requestedAcres: canonicalAreaAcres,
          },
        };
      }

      const resolvedPlotId =
        typeof clientPlotId === 'string' && clientPlotId.trim().length > 0 && clientPlotId.trim().length <= 64
          ? clientPlotId.trim()
          : crypto.randomUUID();

      let resolvedName = trimmedName.slice(0, 80);
      if (!resolvedName) {
        const allFarmPlots = await PhysicalPlot.find({
          farmId,
          userId: req.user.id,
        })
          .select('name')
          .lean();
        let maxNum = 0;
        for (const p of allFarmPlots) {
          const m = /^Plot\s+(\d+)$/i.exec(String(p.name || '').trim());
          if (m) {
            const n = parseInt(m[1], 10);
            if (Number.isFinite(n) && n > maxNum) maxNum = n;
          }
        }
        const nextNum = Math.max(
          Number.isFinite(farm.nextPlotNumber) ? farm.nextPlotNumber : 1,
          maxNum + 1,
          allFarmPlots.length + 1
        );
        await FarmPlot.updateOne(
          { farmId, userId: req.user.id },
          { $set: { nextPlotNumber: nextNum + 1 } },
          { timestamps: false }
        );
        resolvedName = `Plot ${nextNum}`;
      }

      const plotDoc = await PhysicalPlot.create({
        plotId: resolvedPlotId,
        farmId,
        userId: req.user.id,
        name: resolvedName,
        area: numericArea,
        areaUnit,
        canonicalAreaAcres,
        boundary: boundary || undefined,
        soilType: typeof soilType === 'string' ? soilType.trim().slice(0, 60) : '',
        irrigationConfig: sanitizeIrrigationConfig(irrigationConfig),
        notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : '',
        status: 'active',
        archivedAt: null,
        version: 1,
        idempotencyKey: trimmedIdemKey,
      });

      const nextAllocated = roundArea(allocatedAcres + canonicalAreaAcres);
      return {
        status: 201,
        body: {
          success: true,
          plot: plotDoc,
          allocationSummary: buildAllocationSummary(farm, nextAllocated, activePlotCount + 1),
        },
      };
    });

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
  } catch (err) {
    if (err && err.code === 11000 && req.body?.idempotencyKey) {
      const existing = await PhysicalPlot.findOne({
        userId: req.user.id,
        farmId: req.params.farmId,
        idempotencyKey: String(req.body.idempotencyKey).trim(),
      }).lean();
      if (existing) {
        return res.status(200).json({ success: true, plot: existing, deduplicated: true });
      }
    }
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Retrieve individual physical plot details
router.get('/:plotId', auth, async (req, res) => {
  try {
    const { farmId, plotId } = req.params;
    const plot = await PhysicalPlot.findOne({
      plotId,
      farmId,
      userId: req.user.id,
    }).lean();
    if (!plot) {
      return res.status(404).json({ success: false, message: 'Physical plot not found' });
    }
    return res.json({ success: true, plot });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Update physical plot information with area allocation & concurrency protection
router.put('/:plotId', auth, async (req, res) => {
  try {
    const { farmId, plotId } = req.params;
    const body = req.body || {};

    const runUpdate = async (farm = null) => {
      const currentPlot = await PhysicalPlot.findOne({
        plotId,
        farmId,
        userId: req.user.id,
      });
      if (!currentPlot) {
        return { status: 404, body: { success: false, message: 'Physical plot not found' } };
      }

      const updates = {};
      if (body.name !== undefined) {
        const trimmed = typeof body.name === 'string' ? body.name.trim() : '';
        if (!trimmed) {
          return { status: 400, body: { success: false, message: 'Plot name cannot be empty' } };
        }
        updates.name = trimmed.slice(0, 80);
      }

      const nextArea = body.area !== undefined ? Number(body.area) : currentPlot.area;
      const nextUnit = body.areaUnit !== undefined ? body.areaUnit : currentPlot.areaUnit;

      if (body.area !== undefined || body.areaUnit !== undefined) {
        if (!VALID_AREA_UNITS.includes(nextUnit)) {
          return { status: 400, body: { success: false, message: 'Invalid land area unit' } };
        }
        if (!Number.isFinite(nextArea) || nextArea < 0.01) {
          return { status: 400, body: { success: false, message: 'Plot area must be at least 0.01' } };
        }
        const nextCanonical = toCanonicalAcres(nextArea, nextUnit);
        if (!nextCanonical || nextCanonical <= 0) {
          return { status: 400, body: { success: false, message: 'Invalid plot area' } };
        }

        if (currentPlot.status === 'active' && farm) {
          const farmAreaAcres = getFarmCanonicalAcres(farm);
          if (farmAreaAcres === null) {
            return {
              status: 400,
              body: {
                success: false,
                code: 'farm_area_missing',
                message: 'Farm land area must be set before allocating plots',
              },
            };
          }
          const { allocatedAcres } = await getAllocatedActiveAcres(farmId, req.user.id, plotId);
          if (allocatedAcres + nextCanonical > farmAreaAcres + AREA_EPSILON) {
            const availableAcres = roundArea(Math.max(0, farmAreaAcres - allocatedAcres));
            return {
              status: 409,
              body: {
                success: false,
                code: 'exceeds_farm_area',
                message: 'Total active plot area cannot exceed registered farm area',
                farmAreaAcres,
                allocatedAcres,
                availableAcres,
                requestedAcres: nextCanonical,
              },
            };
          }
        }

        updates.area = nextArea;
        updates.areaUnit = nextUnit;
        updates.canonicalAreaAcres = nextCanonical;
      }

      if (body.boundary !== undefined) {
        if (body.boundary === null) {
          updates.$unset = { boundary: 1 };
        } else {
          updates.boundary = body.boundary;
        }
      }
      if (body.soilType !== undefined) {
        updates.soilType = typeof body.soilType === 'string' ? body.soilType.trim().slice(0, 60) : '';
      }
      if (body.irrigationConfig !== undefined) {
        const sanitized = sanitizeIrrigationConfig(body.irrigationConfig);
        if (sanitized === null) {
          updates.$unset = { ...(updates.$unset || {}), irrigationConfig: 1 };
        } else if (sanitized) {
          updates.irrigationConfig = sanitized;
        }
      }
      if (body.notes !== undefined) {
        updates.notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
      }

      const queryFilter = { plotId, farmId, userId: req.user.id };
      let hasConcurrencyCheck = false;
      if (body.expectedVersion !== undefined && Number.isInteger(Number(body.expectedVersion))) {
        queryFilter.version = Number(body.expectedVersion);
        hasConcurrencyCheck = true;
      }
      let expectedMs = NaN;
      if (body.expectedUpdatedAt) {
        expectedMs = Date.parse(String(body.expectedUpdatedAt));
        if (Number.isFinite(expectedMs)) {
          queryFilter.updatedAt = {
            $gte: new Date(expectedMs - 1000),
            $lte: new Date(expectedMs + 1000),
          };
          hasConcurrencyCheck = true;
        }
      }

      const unsetOps = updates.$unset;
      delete updates.$unset;
      const updateDoc = { $set: updates, $inc: { version: 1 } };
      if (unsetOps) updateDoc.$unset = unsetOps;

      const updated = await PhysicalPlot.findOneAndUpdate(queryFilter, updateDoc, {
        new: true,
        runValidators: true,
      });

      if (!updated) {
        if (hasConcurrencyCheck) {
          const latest = await PhysicalPlot.findOne({ plotId, farmId, userId: req.user.id }).lean();
          if (latest) {
            return {
              status: 409,
              body: {
                success: false,
                code: 'edit_conflict',
                message: 'Plot was modified elsewhere. Please reload and review changes.',
                plot: latest,
              },
            };
          }
        }
        return { status: 404, body: { success: false, message: 'Physical plot not found' } };
      }

      return { status: 200, body: { success: true, plot: updated } };
    };

    if (body.area !== undefined || body.areaUnit !== undefined) {
      const lockResult = await withFarmAllocationLock(farmId, req.user.id, runUpdate);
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

    const result = await runUpdate(null);
    return res.status(result.status).json(result.body);
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Non-destructive archive for a physical plot
router.put('/:plotId/archive', auth, async (req, res) => {
  try {
    const { farmId, plotId } = req.params;
    const plot = await PhysicalPlot.findOneAndUpdate(
      { plotId, farmId, userId: req.user.id },
      {
        $set: { status: 'archived', archivedAt: new Date() },
        $inc: { version: 1 },
      },
      { new: true }
    );
    if (!plot) {
      return res.status(404).json({ success: false, message: 'Physical plot not found' });
    }
    return res.json({ success: true, plot });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Restore an archived physical plot with area allocation validation
router.put('/:plotId/restore', auth, async (req, res) => {
  try {
    const { farmId, plotId } = req.params;
    const lockResult = await withFarmAllocationLock(farmId, req.user.id, async (farm) => {
      if (farm.cultivationStatus === 'archived') {
        return {
          status: 409,
          body: {
            success: false,
            code: 'farm_archived',
            message: 'Restore the parent farm before restoring its plots',
          },
        };
      }

      const currentPlot = await PhysicalPlot.findOne({ plotId, farmId, userId: req.user.id });
      if (!currentPlot) {
        return { status: 404, body: { success: false, message: 'Physical plot not found' } };
      }
      if (currentPlot.status === 'active') {
        return { status: 200, body: { success: true, plot: currentPlot } };
      }

      const farmAreaAcres = getFarmCanonicalAcres(farm);
      if (farmAreaAcres !== null) {
        const { allocatedAcres } = await getAllocatedActiveAcres(farmId, req.user.id, plotId);
        if (allocatedAcres + currentPlot.canonicalAreaAcres > farmAreaAcres + AREA_EPSILON) {
          const availableAcres = roundArea(Math.max(0, farmAreaAcres - allocatedAcres));
          return {
            status: 409,
            body: {
              success: false,
              code: 'exceeds_farm_area',
              message: 'Restoring this plot would exceed registered farm area',
              farmAreaAcres,
              allocatedAcres,
              availableAcres,
              requestedAcres: currentPlot.canonicalAreaAcres,
            },
          };
        }
      }

      const restored = await PhysicalPlot.findOneAndUpdate(
        { plotId, farmId, userId: req.user.id },
        { $set: { status: 'active', archivedAt: null }, $inc: { version: 1 } },
        { new: true }
      );
      return { status: 200, body: { success: true, plot: restored } };
    });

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
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
