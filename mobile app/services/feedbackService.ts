import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import type { FeedbackDraft, LocalFeedbackRecord } from '../types/feedback';

const FEEDBACK_DRAFT_KEY = 'krishiguard.feedback_draft.v1';
const FEEDBACK_LOCAL_RECORDS_KEY = 'krishiguard.feedback_local_records.v1';

export function createEmptyFeedbackDraft(): FeedbackDraft {
  return {
    category: 'general_feedback',
    rating: 0,
    subject: '',
    description: '',
    includeDeviceInfo: true,
    attachments: [],
    updatedAt: new Date().toISOString(),
  };
}

export function getLocalDeviceDiagnosticSummary(): string {
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const osVersion = Platform.Version ? String(Platform.Version) : 'unknown';
  return `KrishiGuard v${appVersion} • ${Platform.OS} (${osVersion})`;
}

export async function loadFeedbackDraft(): Promise<FeedbackDraft> {
  try {
    const raw = await AsyncStorage.getItem(FEEDBACK_DRAFT_KEY);
    if (!raw) return createEmptyFeedbackDraft();
    return { ...createEmptyFeedbackDraft(), ...JSON.parse(raw) };
  } catch {
    return createEmptyFeedbackDraft();
  }
}

export async function saveFeedbackDraft(draft: FeedbackDraft): Promise<FeedbackDraft> {
  const next = { ...draft, updatedAt: new Date().toISOString() };
  try {
    await AsyncStorage.setItem(FEEDBACK_DRAFT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function clearFeedbackDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(FEEDBACK_DRAFT_KEY);
  } catch {
    // ignore
  }
}

export async function loadLocalFeedbackRecords(): Promise<LocalFeedbackRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(FEEDBACK_LOCAL_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveDraftAsLocalFeedbackRecord(
  draft: FeedbackDraft
): Promise<LocalFeedbackRecord> {
  const existing = await loadLocalFeedbackRecords();
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const record: LocalFeedbackRecord = {
    localId: `local-${Date.now()}`,
    category: draft.category,
    rating: draft.rating,
    subject: draft.subject.trim(),
    description: draft.description.trim(),
    includeDeviceInfo: draft.includeDeviceInfo,
    attachments: draft.attachments,
    status: 'saved_locally',
    appVersion,
    platform: Platform.OS,
    createdAt: new Date().toISOString(),
  };
  const next = [record, ...existing].slice(0, 25);
  try {
    await AsyncStorage.setItem(FEEDBACK_LOCAL_RECORDS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  await clearFeedbackDraft();
  return record;
}

export async function deleteLocalFeedbackRecord(localId: string): Promise<LocalFeedbackRecord[]> {
  const existing = await loadLocalFeedbackRecords();
  const next = existing.filter((item) => item.localId !== localId);
  try {
    await AsyncStorage.setItem(FEEDBACK_LOCAL_RECORDS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function getLocalFeedbackById(
  localId?: string
): Promise<LocalFeedbackRecord | undefined> {
  if (!localId) return undefined;
  const list = await loadLocalFeedbackRecords();
  return list.find((item) => item.localId === localId);
}
