import AsyncStorage from '@react-native-async-storage/async-storage';

export const PASSPORT_CACHE_PREFIX = '@krishiguard/passport_cache_v1:';
export const inFlightPassportRequests = new Map<string, Promise<any>>();

export async function invalidateFarmPassportCache(
  userId: string,
  farmId: string
): Promise<void> {
  if (!userId || !farmId) return;
  inFlightPassportRequests.delete(`${userId}:${farmId}`);
  try {
    await AsyncStorage.removeItem(`${PASSPORT_CACHE_PREFIX}${userId}:${farmId}`);
  } catch {
    // Non-fatal cache cleanup
  }
}
