export type MarketFreshnessKind =
  | 'today'
  | 'yesterday'
  | 'two_days_old'
  | 'older'
  | 'cached_offline'
  | 'unavailable';

export interface MarketFreshnessBadge {
  kind: MarketFreshnessKind;
  label: string;
  tone: 'green' | 'amber' | 'neutral';
  ageDays: number | null;
}

export function getKolkataDateKey(dateInput: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dateInput);
  } catch {
    return dateInput.toISOString().slice(0, 10);
  }
}

export function getMarketFreshnessBadge(options: {
  arrivalDate?: string | null;
  isOnline?: boolean;
  isTamil?: boolean;
}): MarketFreshnessBadge {
  const { arrivalDate, isOnline = true, isTamil = false } = options;
  if (!arrivalDate) {
    return {
      kind: 'unavailable',
      label: isTamil ? 'தரவு இல்லை' : 'Data Unavailable',
      tone: 'neutral',
      ageDays: null,
    };
  }

  const todayKey = getKolkataDateKey();
  const arrivalMs = Date.parse(`${arrivalDate}T00:00:00.000Z`);
  const todayMs = Date.parse(`${todayKey}T00:00:00.000Z`);
  const ageDays =
    Number.isFinite(arrivalMs) && Number.isFinite(todayMs)
      ? Math.max(0, Math.round((todayMs - arrivalMs) / 86_400_000))
      : null;

  if (!isOnline) {
    return {
      kind: 'cached_offline',
      label: isTamil ? 'ஆஃப்லைன் சேமிப்பு' : 'Cached Offline',
      tone: 'amber',
      ageDays,
    };
  }

  if (ageDays === 0) {
    return {
      kind: 'today',
      label: isTamil ? 'இன்றைய விலை' : "Today's Price",
      tone: 'green',
      ageDays: 0,
    };
  }

  if (ageDays === 1) {
    return {
      kind: 'yesterday',
      label: isTamil ? 'நேற்றைய விலை' : "Yesterday's Price",
      tone: 'amber',
      ageDays: 1,
    };
  }

  if (ageDays === 2) {
    return {
      kind: 'two_days_old',
      label: isTamil ? '2 நாட்களுக்கு முன்' : '2 Days Old',
      tone: 'amber',
      ageDays: 2,
    };
  }

  return {
    kind: 'older',
    label: isTamil ? 'கடைசியாகக் கிடைத்த விலை' : 'Last Available Price',
    tone: 'amber',
    ageDays,
  };
}
