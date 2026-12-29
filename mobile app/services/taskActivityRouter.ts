import type { FarmTaskItem } from './farmModulesService';

export type ResolvedActivityDestination =
  | {
      kind: 'routine_complete';
      activityType: string;
    }
  | {
      kind: 'route';
      pathname: string;
      params: Record<string, string>;
      activityType: string;
    }
  | {
      kind: 'modal';
      activityType: string;
    };

const ROUTINE_CATTLE_TEMPLATES = new Set([
  'care_general_health_inspection',
  'care_feed_quality_inspection',
  'care_drinking_water_availability',
  'care_water_cleanliness_check',
  'care_shed_cleanliness',
  'care_bedding_cleanliness',
  'care_appetite_activity_observation',
  'care_feed_availability_check',
  'care_calf_feeding_assessment',
  'care_milk_production_observation',
  'care_hydration_assessment',
  'care_pregnancy_observation',
  'care_calving_preparation_review',
]);

/**
 * Deterministic task-to-activity route resolver.
 * Routine inspection/condition checks complete in one tap without opening a modal or form.
 * Mandatory quantity, stock movement, treatment, or financial tasks open their recording screen.
 */
export function resolveTaskActivityRoute(
  task: FarmTaskItem,
  farmId: string
): ResolvedActivityDestination {
  const scheduledDate = String(
    task.scheduledLocalDate ||
      (task.dueDate ? String(task.dueDate).slice(0, 10) : '') ||
      new Date().toISOString().slice(0, 10)
  );

  const baseParams: Record<string, string> = {
    taskId: task.taskId,
    farmId: farmId || task.farmId,
    taskType: task.careTemplateId || task.uiCategory || task.category || 'general',
    scheduledDate,
    source: task.taskSource || 'auto_lifecycle',
  };

  if (task.animalId) baseParams.animalId = String(task.animalId);
  if (task.animalName) baseParams.animalName = String(task.animalName);
  if (task.cycleId) baseParams.cycleId = String(task.cycleId);
  if (task.cropName) baseParams.cropName = String(task.cropName);

  const tpl = String(task.careTemplateId || '').trim();
  const careCat = String(task.careCategory || '').trim();
  const isLivestock =
    task.taskDomain === 'cattle_care' ||
    task.taskDomain === 'cattle_feeding' ||
    String(task.taskSource || '').startsWith('cattle_') ||
    Boolean(task.animalId);

  if (isLivestock) {
    // 1. Mandatory activity recording: Milk Collection
    if (
      tpl === 'care_morning_milk_recording' ||
      tpl === 'care_evening_milk_recording' ||
      (careCat === 'milk_production' && tpl !== 'care_milk_production_observation')
    ) {
      const sessionHint =
        task.session === 'evening' || tpl === 'care_evening_milk_recording'
          ? 'Evening'
          : 'Morning';
      return {
        kind: 'route',
        pathname: '/livestock/milk',
        params: {
          ...baseParams,
          session: sessionHint,
          activityType: 'milk_collection',
        },
        activityType: 'milk_collection',
      };
    }

    // 2. Mandatory activity recording: Actual Feed Consumption / Stock Usage
    if (tpl === 'care_feeding_record' || tpl === 'care_adult_feeding_routine') {
      return {
        kind: 'route',
        pathname: '/livestock/record-usage',
        params: {
          ...baseParams,
          cattleId: task.animalId ? String(task.animalId) : '',
          activityType: 'cattle_feeding',
        },
        activityType: 'cattle_feeding',
      };
    }

    // 3. Mandatory activity recording: Veterinary Vaccination / Medication
    if (careCat === 'veterinary_care') {
      return {
        kind: 'route',
        pathname: '/livestock/health',
        params: {
          ...baseParams,
          activityType: 'veterinary_care',
        },
        activityType: 'veterinary_care',
      };
    }

    // 4. Routine cattle condition & inspection checks -> one-tap acknowledgement
    if (
      ROUTINE_CATTLE_TEMPLATES.has(tpl) ||
      careCat === 'health_and_hygiene' ||
      careCat === 'water_and_hydration' ||
      careCat === 'feeding_and_nutrition' ||
      careCat === 'growth_and_reproduction' ||
      task.taskDomain === 'cattle_care'
    ) {
      return {
        kind: 'routine_complete',
        activityType: tpl || 'routine_cattle_check',
      };
    }
  }

  // Crop & General Farm Tasks
  // Mandatory: Harvest
  if (task.uiCategory === 'harvest' && task.cycleId) {
    return {
      kind: 'route',
      pathname: '/my-farm/record-harvest',
      params: {
        ...baseParams,
        activityType: 'harvesting',
      },
      activityType: 'harvesting',
    };
  }

  // Mandatory: Irrigation
  if (task.uiCategory === 'irrigation' || task.category === 'irrigation') {
    return {
      kind: 'route',
      pathname: '/my-farm/record-irrigation',
      params: {
        ...baseParams,
        activityType: 'irrigation',
      },
      activityType: 'irrigation',
    };
  }

  // Mandatory: Fertilizer Application
  if (
    task.uiCategory === 'nutrition' ||
    task.category === 'fertilization' ||
    task.category === 'soil_management'
  ) {
    return {
      kind: 'route',
      pathname: '/my-farm/add-fertilizer-log',
      params: {
        ...baseParams,
        activityType: 'fertilizer_application',
      },
      activityType: 'fertilizer_application',
    };
  }

  // Routine: Pest Inspection, Crop Disease Inspection, and other routine condition checks
  if (
    task.uiCategory === 'crop_protection' ||
    task.category === 'pest_control' ||
    task.category === 'disease_treatment'
  ) {
    return {
      kind: 'routine_complete',
      activityType: 'routine_crop_inspection',
    };
  }

  // General field work / personal routine tasks
  return {
    kind: 'routine_complete',
    activityType: 'routine_farm_check',
  };
}
