import { Alert, Linking, Platform } from 'react-native';

const APPROVED_EXTERNAL_HOSTS = new Set([
  'www.poultrymall.com',
  'poultrymall.com',
  'www.e2necc.com',
  'e2necc.com',
  'marketrates.in',
  'www.marketrates.in',
  'aavin.tn.gov.in',
  'www.aavin.tn.gov.in',
]);

export const OFFLINE_EXTERNAL_LINK_MSG_EN =
  'Connect to the internet to view the latest market prices.';
export const OFFLINE_EXTERNAL_LINK_MSG_TA =
  'சமீபத்திய சந்தை விலைகளைப் பார்க்க இணையத்துடன் இணைக்கவும்.';

export function isApprovedExternalMarketUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && APPROVED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export async function openExternalMarketUrl(params: {
  url: string;
  isOnline: boolean;
  isTamil: boolean;
  onNotice?: (message: string) => void;
}): Promise<{ ok: boolean; reason?: 'offline' | 'unapproved_url' | 'open_failed' }> {
  const { url, isOnline, isTamil, onNotice } = params;

  if (!isApprovedExternalMarketUrl(url)) {
    const msg = isTamil
      ? 'அங்கீகரிக்கப்பட்ட வெளிப்புற இணைப்பு அல்ல.'
      : 'This external market link is not approved.';
    if (onNotice) onNotice(msg);
    else Alert.alert(isTamil ? 'தகவல்' : 'Notice', msg);
    return { ok: false, reason: 'unapproved_url' };
  }

  if (!isOnline) {
    const offlineMsg = isTamil ? OFFLINE_EXTERNAL_LINK_MSG_TA : OFFLINE_EXTERNAL_LINK_MSG_EN;
    if (onNotice) onNotice(offlineMsg);
    else Alert.alert(isTamil ? 'இணையம் இல்லை' : 'Offline', offlineMsg);
    return { ok: false, reason: 'offline' };
  }

  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.open === 'function') {
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (opened) return { ok: true };
    }

    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      throw new Error('URL cannot be opened');
    }
    await Linking.openURL(url);
    return { ok: true };
  } catch {
    const failMsg = isTamil
      ? 'வெளிப்புற இணையதளத்தைத் திறக்க முடியவில்லை. பிறகு முயற்சிக்கவும்.'
      : 'Could not open the external market website. Please try again.';
    if (onNotice) onNotice(failMsg);
    else Alert.alert(isTamil ? 'பிழை' : 'Unable to Open Link', failMsg);
    return { ok: false, reason: 'open_failed' };
  }
}
