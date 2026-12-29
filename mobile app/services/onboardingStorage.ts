import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OnboardingDraft } from '../types/onboarding';

const DRAFT_KEY_PREFIX = '@krishiguard/onboarding_draft:';

function draftKeyForUser(userId: string): string {
  return `${DRAFT_KEY_PREFIX}${encodeURIComponent(userId)}`;
}

/**
 * Loads the onboarding draft scoped strictly to `userId`.
 * Prevents one authenticated account from ever seeing another account's draft.
 */
export async function loadOnboardingDraft(userId: string): Promise<OnboardingDraft | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(draftKeyForUser(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    if (parsed.userId !== userId) {
      return null;
    }
    return parsed as OnboardingDraft;
  } catch {
    return null;
  }
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<boolean> {
  if (!draft.userId) return false;
  try {
    await AsyncStorage.setItem(draftKeyForUser(draft.userId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export async function clearOnboardingDraft(userId: string): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.removeItem(draftKeyForUser(userId));
  } catch {
    // Ignore cleanup errors gracefully
  }
}
