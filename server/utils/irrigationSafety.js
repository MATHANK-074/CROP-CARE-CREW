// Asia/Kolkata business day. Use the calendar date in India, independent of host TZ.
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
function businessStart(now = new Date()) {
  return new Date(calendar.format(new Date(now)) + 'T00:00:00+05:30');
}

function historyState(crop, activities, now = new Date()) {
  const dates = (crop.irrigationHistory || []).map(event => event?.date);
  if (crop.lastIrrigation != null) dates.push(crop.lastIrrigation);
  for (const activity of activities) {
    if (['watering', 'irrigation'].includes(activity.activityType)) dates.push(activity.date);
  }
  if (!dates.length) return 'UNKNOWN';
  let latest = -Infinity;
  for (const date of dates) {
    if (!(date instanceof Date) && (typeof date !== 'string' ||
        !/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(date))) return 'INVALID';
    const time = new Date(date).getTime();
    if (!Number.isFinite(time) || time > now.getTime()) return 'INVALID';
    if (typeof date === 'string' && new Date(date.slice(0, 10)).toISOString().slice(0, 10) !== date.slice(0, 10)) return 'INVALID';
    latest = Math.max(latest, time);
  }
  return latest >= businessStart(now).getTime() ? 'TODAY' : 'RECORDED';
}

function assessment(crop, activities, today, now) {
  const state = historyState(crop, activities, now);
  if (state === 'TODAY') return null;
  const reason = {
    UNKNOWN: 'No confirmed irrigation record. / பாசனப் பதிவு உறுதியாகவில்லை.',
    INVALID: 'Check the irrigation date. / பாசனத் தேதியைச் சரிபார்க்கவும்.',
    RECORDED: 'Past irrigation alone cannot establish need. / முந்தைய பாசனப் பதிவு மட்டும் போதாது.'
  }[state];
  return {
    user: crop.user, crop: crop._id, dueDate: today,
    title: 'Check soil moisture / மண் ஈரப்பதத்தைச் சரிபார்க்கவும் — ' + (crop.name || crop.cropName),
    description: reason + '\nInspect soil moisture and recent rainfall before deciding. This is a field check only.\nமுடிவு எடுக்கும் முன் மண் ஈரப்பதத்தையும் சமீபத்திய மழையையும் சரிபார்க்கவும். இது கள ஆய்வு மட்டுமே.',
    category: 'soil_management', priority: 'medium', source: 'system_generated',
    generationFactors: { cropStage: crop.status, irrigationHistoryState: state }
  };
}
module.exports = { businessStart, historyState, assessment };
