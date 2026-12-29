const TEMPLATES = {
  feed_low_stock: {
    en: (p) => ({
      title: `Low feed stock: ${p.feedName || 'Feed'}`,
      message: `${p.feedName || 'Feed'} at ${p.farmName || 'your farm'} is below minimum (${p.quantity ?? ''} ${p.unit || 'kg'} left).`,
    }),
    ta: (p) => ({
      title: `தீவன இருப்பு குறைவாக உள்ளது: ${p.feedNameTa || p.feedName || 'தீவனம்'}`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் ${p.feedNameTa || p.feedName || 'தீவனம்'} குறைந்த அளவை விடக் குறைவாக உள்ளது (${p.quantity ?? ''} ${p.unit || 'கிலோ'}).`,
    }),
  },
  feed_out_of_stock: {
    en: (p) => ({
      title: `Out of stock: ${p.feedName || 'Feed'}`,
      message: `${p.feedName || 'Feed'} at ${p.farmName || 'your farm'} is out of stock. Restock soon.`,
    }),
    ta: (p) => ({
      title: `தீவன இருப்பு முடிந்துவிட்டது: ${p.feedNameTa || p.feedName || 'தீவனம்'}`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் ${p.feedNameTa || p.feedName || 'தீவனம்'} இருப்பு தீர்ந்துவிட்டது.`,
    }),
  },
  feed_replenishment: {
    en: (p) => ({
      title: `Feed replenishment reminder`,
      message: `Time to restock ${p.feedName || 'feed'} at ${p.farmName || 'your farm'}.`,
    }),
    ta: (p) => ({
      title: `தீவனம் நிரப்பும் நினைவூட்டல்`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் ${p.feedNameTa || p.feedName || 'தீவனம்'} நிரப்பும் நேரம்.`,
    }),
  },
  dairy_payment_due: {
    en: (p) => ({
      title: p.title || 'Dairy payment reminder',
      message: `Pending ${p.direction === 'inflow' ? 'receivable' : 'payable'} settlement at ${p.farmName || 'your farm'}.`,
    }),
    ta: (p) => ({
      title: 'பால் பண்ணை நிதி நினைவூட்டல்',
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் நிலுவைத் தொகை பதிவு உள்ளது.`,
    }),
  },
  task_reminder: {
    en: (p) => ({
      title: `Task reminder: ${p.taskTitle || 'Farm task'}`,
      message: `${p.taskTitle || 'Scheduled task'} at ${p.farmName || 'your farm'} (${p.dueDate || 'today'}).`,
    }),
    ta: (p) => ({
      title: `பணி நினைவூட்டல்: ${p.taskTitleTa || p.taskTitle || 'பண்ணை பணி'}`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் ${p.taskTitleTa || p.taskTitle || 'பணி'} (${p.dueDate || 'இன்று'}).`,
    }),
  },
  livestock_reminder: {
    en: (p) => ({
      title: `Livestock reminder: ${p.cattleName || 'Cattle'}`,
      message: `${p.reminderTitle || 'Health / breeding follow-up'} due on ${p.dueDate || 'soon'}.`,
    }),
    ta: (p) => ({
      title: `கால்நடை நினைவூட்டல்: ${p.cattleName || 'மாடு'}`,
      message: `${p.reminderTitleTa || p.reminderTitle || 'ஆரோக்கிய / இனப்பெருக்க பராமரிப்பு'} (${p.dueDate || 'விரைவில்'}).`,
    }),
  },
  weather_alert: {
    en: (p) => ({
      title: `Weather alert: ${p.condition || 'Advisory'}`,
      message: `${p.summary || 'Weather risk detected'} for ${p.farmName || 'your farm'}.`,
    }),
    ta: (p) => ({
      title: `வானிலை எச்சரிக்கை: ${p.conditionTa || p.condition || 'அறிவிப்பு'}`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} பகுதியில் ${p.summaryTa || p.summary || 'வானிலை மாற்றம்'}.`,
    }),
  },
  crop_disease_alert: {
    en: (p) => ({
      title: `Crop health alert: ${p.cropName || 'Crop'}`,
      message: `${p.diseaseName || 'Disease observation'} reported at ${p.farmName || 'your farm'}.`,
    }),
    ta: (p) => ({
      title: `பயிர் நோய் எச்சரிக்கை: ${p.cropNameTa || p.cropName || 'பயிர்'}`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் ${p.diseaseNameTa || p.diseaseName || 'நோய் அறிகுறி'} பதிவு செய்யப்பட்டுள்ளது.`,
    }),
  },
  irrigation_reminder: {
    en: (p) => ({
      title: `Irrigation reminder`,
      message: `Scheduled watering due for ${p.farmName || 'your farm'} (${p.dueDate || 'today'}).`,
    }),
    ta: (p) => ({
      title: `பாசன நினைவூட்டல்`,
      message: `${p.farmName || 'உங்கள் பண்ணை'} இல் பாசன அட்டவணை (${p.dueDate || 'இன்று'}).`,
    }),
  },
  market_price_alert: {
    en: (p) => ({
      title: `Market update: ${p.commodity || 'Crop'}`,
      message: `${p.commodity || 'Crop'} modal price is ₹${p.modalPrice || ''}/kg at ${p.market || 'market'}.`,
    }),
    ta: (p) => ({
      title: `சந்தை தகவல்: ${p.commodityTa || p.commodity || 'பயிர்'}`,
      message: `${p.market || 'சந்தை'} இல் ${p.commodityTa || p.commodity || 'பயிர்'} விலை ₹${p.modalPrice || ''}/கிலோ.`,
    }),
  },
  sync_attention: {
    en: (p) => ({
      title: `Sync attention required`,
      message: `${p.pendingCount || 1} offline update(s) could not be synced automatically.`,
    }),
    ta: (p) => ({
      title: `ஒத்திசைவு கவனம் தேவை`,
      message: `${p.pendingCount || 1} ஆஃப்லைன் பதிவுகளை தானாக ஒத்திசைக்க முடியவில்லை.`,
    }),
  },
};

function renderLocalizedNotification(templateKey, params = {}) {
  const tpl = TEMPLATES[templateKey];
  if (!tpl) {
    const fallbackTitle = String(params.title || 'KrishiGuard Alert');
    const fallbackMsg = String(params.message || 'You have a new farm update.');
    return {
      en: { title: fallbackTitle, message: fallbackMsg },
      ta: { title: String(params.titleTa || fallbackTitle), message: String(params.messageTa || fallbackMsg) },
    };
  }
  return {
    en: tpl.en(params),
    ta: tpl.ta(params),
  };
}

module.exports = {
  TEMPLATES,
  renderLocalizedNotification,
};
