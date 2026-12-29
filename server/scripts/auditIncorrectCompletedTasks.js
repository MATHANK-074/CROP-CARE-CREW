/**
 * Non-destructive read-only audit of completed tasks lacking linked activity records.
 * Never deletes, modifies, or reopens historical tasks.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const Task = require('../models/Task');

async function runAudit() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    console.log(JSON.stringify({ ok: false, reason: 'MONGO_URI not configured' }));
    return;
  }

  await mongoose.connect(uri);
  try {
    const doneTasks = await Task.find({
      status: 'done',
      generationType: { $ne: 'daily_generation_tracker' },
    })
      .select('taskId farmId title taskDomain taskSource uiCategory careTemplateId linkedRecordType linkedRecordId activityRecordType activityRecordId completedDate')
      .lean();

    const missingLink = doneTasks.filter(
      (t) => !t.linkedRecordId && !t.activityRecordId
    );
    const cattleMissingLink = missingLink.filter(
      (t) =>
        t.taskDomain === 'cattle_care' ||
        t.taskDomain === 'cattle_feeding' ||
        String(t.taskSource || '').startsWith('cattle_')
    );
    const cropMissingLink = missingLink.filter(
      (t) =>
        !cattleMissingLink.includes(t) &&
        ['irrigation', 'nutrition', 'crop_protection', 'field_work', 'harvest'].includes(
          String(t.uiCategory || '')
        )
    );

    console.log(
      JSON.stringify(
        {
          ok: true,
          totalCompletedTasks: doneTasks.length,
          completedWithLinkedActivity: doneTasks.length - missingLink.length,
          completedWithoutLinkedActivity: missingLink.length,
          cattleCompletedWithoutActivity: cattleMissingLink.length,
          cropCompletedWithoutActivity: cropMissingLink.length,
          sampleAffectedTaskIds: missingLink.slice(0, 10).map((t) => ({
            taskId: t.taskId,
            title: t.title,
            taskDomain: t.taskDomain,
            careTemplateId: t.careTemplateId || null,
            completedDate: t.completedDate || null,
          })),
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

runAudit().catch((err) => {
  console.error(err);
  process.exit(1);
});
