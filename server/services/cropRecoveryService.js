const Task = require('../models/Task');
const FarmFinanceEntry = require('../models/FarmFinanceEntry');
const Notification = require('../models/Notification');
const { retrieveVerifiedAdvisory } = require('./toolsDiseaseService');

function generateRecoveryGuidance({
  cropId,
  conditionName,
  conditionId,
  cropStage = '',
  managementApproach = 'observation_only',
  conditionVerificationStatus = 'farmer_reported',
  language = 'en',
}) {
  const isTa = language === 'ta';
  const adv = retrieveVerifiedAdvisory(cropId, conditionId || conditionName, 'success', language);
  const hasVerified = adv && adv.knowledgeStatus === 'KNOWLEDGE_AVAILABLE';
  const allowChemicalGuidance =
    hasVerified &&
    managementApproach !== 'observation_only' &&
    conditionVerificationStatus !== 'unverified_monitoring' &&
    conditionVerificationStatus !== 'symptom_assisted_suspected';

  const immediateCare = [];
  if (hasVerified && adv.culturalManagement) immediateCare.push(adv.culturalManagement);
  if (hasVerified && adv.prevention) immediateCare.push(adv.prevention);
  if (immediateCare.length === 0) {
    immediateCare.push(
      isTa
        ? 'பாதிக்கப்பட்ட இலைகள் மற்றும் செடிகளை தனித்தனியாகக் கண்காணித்து சுத்தமாக வைத்திருக்கவும்.'
        : 'Isolate and monitor affected leaves; maintain field sanitation and balanced watering.'
    );
  }

  let treatmentGuidance;
  if (managementApproach === 'observation_only' || !hasVerified) {
    treatmentGuidance = [
      isTa
        ? 'கண்காணிப்பு மட்டும்: சரிபார்க்கப்பட்ட ஆதாரங்கள் இல்லாமல் ரசாயன மருந்து பரிந்துரைக்கப்படாது.'
        : 'Observation-only guidance: no chemical treatment is prescribed without verified field confirmation.',
    ];
  } else {
    treatmentGuidance = [];
    if (adv.organicManagement && (managementApproach === 'organic' || managementApproach === 'integrated')) {
      treatmentGuidance.push(adv.organicManagement);
    }
    if (allowChemicalGuidance && adv.chemicalManagement && (managementApproach === 'chemical' || managementApproach === 'integrated')) {
      treatmentGuidance.push(adv.chemicalManagement);
    } else if (managementApproach === 'chemical' || managementApproach === 'integrated') {
      treatmentGuidance.push(
        isTa
          ? 'ரசாயன சிகிச்சைக்கு முன் அருகிலுள்ள வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
          : 'Confirm suspected condition with your local Agricultural Officer before applying chemical treatment.'
      );
    }
    if (treatmentGuidance.length === 0) {
      treatmentGuidance.push(
        isTa
          ? 'பயிர் நிலைக்கு ஏற்ப பாதுகாப்பான பராமரிப்பு முறைகளைப் பின்பற்றவும்.'
          : 'Follow verified crop-specific cultural and biological care practices.'
      );
    }
  }

  const monitoring = [
    hasVerified && adv.symptoms
      ? adv.symptoms
      : isTa
        ? 'புதிய புள்ளிகள், இலை மஞ்சள் நிறம் அல்லது பரவல் மாற்றங்களைப் பதிவு செய்யவும்.'
        : 'Watch for new lesions, yellowing, leaf drop, or spread to adjacent plants.',
    cropStage
      ? isTa
        ? `பயிர் நிலை (${cropStage}) அடிப்படையில் முன்னேற்றத்தைப் பதிவு செய்யவும்.`
        : `Track recovery progress relative to current growth stage (${cropStage}).`
      : isTa
        ? 'முன்னேற்றப் புகைப்படங்களைப் பதிவு செய்யவும்.'
        : 'Capture progress photos during follow-up inspections.',
  ];

  const followUp = isTa
    ? 'நீங்கள் தேர்ந்தெடுத்த பின்தொடர்தல் தேதியில் இலைகளை மீண்டும் ஆய்வு செய்யவும்.'
    : 'Inspect the affected plants on your confirmed follow-up date and record any change.';

  return {
    immediateCare,
    treatmentGuidance,
    monitoring,
    followUp,
    sources: hasVerified && Array.isArray(adv.sources) ? adv.sources : [],
    advisorySnapshot: adv || null,
    limitationNote: !hasVerified
      ? 'Verified crop-condition guidance is unavailable; observation-only care applies.'
      : null,
  };
}

async function syncRecoveryFollowUpTask({
  userId,
  farmId,
  cultivationCycleId,
  cropName,
  recoveryPlanId,
  conditionName,
  scheduledDate,
}) {
  if (!scheduledDate || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) return null;
  const generationKey = `recovery-followup:${recoveryPlanId}:${scheduledDate}`;
  const dueDate = new Date(`${scheduledDate}T09:00:00.000Z`);

  const existing = await Task.findOne({ user: userId, farmId, generationKey });
  if (existing) return existing;

  return Task.create({
    farmId,
    cycleId: cultivationCycleId,
    cropName,
    user: userId,
    title: `Inspect ${cropName}: ${conditionName}`,
    description: `Follow-up crop recovery inspection for ${conditionName}. Record condition changes and progress photo if needed.`,
    priority: 'medium',
    category: 'disease_treatment',
    uiCategory: 'crop_protection',
    taskDomain: 'crop',
    dueDate,
    scheduledLocalDate: scheduledDate,
    taskSource: 'adaptive_assessment',
    source: 'disease_detection',
    generationKey,
    status: 'pending',
  });
}

async function cancelFutureRecoveryTasks({ userId, recoveryPlanId }) {
  const prefix = `recovery-followup:${recoveryPlanId}:`;
  return Task.updateMany(
    {
      user: userId,
      generationKey: { $regex: `^${prefix}` },
      status: { $in: ['pending', 'in_progress'] },
    },
    { $set: { status: 'cancelled' } }
  );
}

async function createRecoveryNotification({
  userId,
  farmId,
  recoveryPlanId,
  eventType,
  title,
  message,
  dateKey,
  priority = 'medium',
}) {
  const deduplicationKey = `recovery:${eventType}:${recoveryPlanId}:${dateKey}`;
  const existing = await Notification.findOne({ userId, deduplicationKey }).lean();
  if (existing) return existing;

  return Notification.create({
    user: userId,
    userId,
    farmId,
    category: 'crop_disease',
    eventType,
    sourceModule: 'crop_recovery',
    sourceEntityId: recoveryPlanId,
    deduplicationKey,
    title,
    message,
    priority,
    status: 'unread',
    actionRoute: `/tools/recovery-details?id=${encodeURIComponent(recoveryPlanId)}`,
  });
}

async function createLinkedTreatmentExpense({
  userId,
  farmId,
  cultivationCycleId,
  recoveryPlanId,
  treatmentRecordId,
  treatmentType,
  productName,
  quantity,
  unit,
  expenseAmountInr,
  treatmentDate,
}) {
  if (typeof expenseAmountInr !== 'number' || expenseAmountInr <= 0) return null;

  const existing = await FarmFinanceEntry.findOne({
    userId,
    sourceModule: 'crop_recovery',
    sourceMovementId: treatmentRecordId,
  }).lean();
  if (existing) return existing;

  const amountPaise = Math.round(expenseAmountInr * 100);
  return FarmFinanceEntry.create({
    farmId,
    cycleId: cultivationCycleId,
    userId,
    enterpriseType: 'crop',
    type: 'expense',
    category: treatmentType === 'chemical' ? 'pesticide' : 'other_expenses',
    amountInr: expenseAmountInr,
    date: treatmentDate ? new Date(`${treatmentDate}T00:00:00.000Z`) : new Date(),
    description: `Recovery treatment (${productName}) [${amountPaise} paise]`,
    sourceModule: 'crop_recovery',
    sourceMovementId: treatmentRecordId,
    sourceIngredientId: recoveryPlanId,
    sourceIngredientName: productName,
    sourceQuantity: typeof quantity === 'number' ? quantity : null,
    sourceUnit: unit || '',
  });
}

function resolveNextStatusFromObservation(currentStatus, conditionChange) {
  if (conditionChange === 'not_sure') return currentStatus;
  if (['improving', 'no_improvement', 'worsening', 'recovered'].includes(conditionChange)) {
    return conditionChange;
  }
  return currentStatus;
}

module.exports = {
  generateRecoveryGuidance,
  syncRecoveryFollowUpTask,
  cancelFutureRecoveryTasks,
  createRecoveryNotification,
  createLinkedTreatmentExpense,
  resolveNextStatusFromObservation,
};
