import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { API_BASE_URL, API_REQUEST_TIMEOUT_MS } from '../config/api';
import { checkIsOnline } from './sync/syncService';
import { IMAGE_QUALITY_PRESETS, type ImageUploadQuality } from './dataUsageService';
import type { AuthSession } from '../types';
import type { FarmRecord } from '../types/location';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface FarmCoverMutationResult {
  ok: boolean;
  farm?: FarmRecord;
  coverImage?: string;
  errorCode?: 'offline' | 'too_large' | 'unauthorized' | 'server_error' | 'network_error';
}

export async function optimizeFarmCoverImage(
  uri: string,
  quality: ImageUploadQuality = 'standard'
): Promise<{ uri: string; width: number; height: number }> {
  const preset = IMAGE_QUALITY_PRESETS[quality] || IMAGE_QUALITY_PRESETS.standard;
  const probed = await ImageManipulator.manipulateAsync(uri, [], {
    compress: 1,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  const longEdge = Math.max(probed.width || 0, probed.height || 0);
  const actions: ImageManipulator.Action[] =
    longEdge > preset.maxLongEdge
      ? [
          probed.width >= probed.height
            ? { resize: { width: preset.maxLongEdge } }
            : { resize: { height: preset.maxLongEdge } },
        ]
      : [];

  const result = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: preset.compress,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
  };
}

export async function uploadFarmCoverPhoto(
  session: AuthSession,
  farmId: string,
  imageUri: string
): Promise<FarmCoverMutationResult> {
  const online = await checkIsOnline();
  if (!online) {
    return { ok: false, errorCode: 'offline' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);

  try {
    const formData = new FormData();

    if (Platform.OS === 'web') {
      const blobRes = await fetch(imageUri);
      const blob = await blobRes.blob();
      if (blob.size > MAX_UPLOAD_BYTES) {
        return { ok: false, errorCode: 'too_large' };
      }
      formData.append('coverImage', blob, 'farm-cover.jpg');
    } else {
      formData.append('coverImage', {
        uri: imageUri,
        name: 'farm-cover.jpg',
        type: 'image/jpeg',
      } as unknown as Blob);
    }

    const res = await fetch(
      `${API_BASE_URL}/api/farms/${encodeURIComponent(farmId)}/cover-image`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
        body: formData,
        signal: controller.signal,
      }
    );

    if (res.status === 401 || res.status === 403) {
      return { ok: false, errorCode: 'unauthorized' };
    }
    if (res.status === 400 || res.status === 413) {
      return { ok: false, errorCode: 'too_large' };
    }
    if (!res.ok) {
      return { ok: false, errorCode: 'server_error' };
    }

    const data = (await res.json()) as {
      coverImage?: string;
      farm?: FarmRecord;
    };

    return {
      ok: true,
      coverImage: data.coverImage || data.farm?.coverImage || '',
      farm: data.farm,
    };
  } catch {
    return { ok: false, errorCode: 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}

export async function removeFarmCoverPhoto(
  session: AuthSession,
  farmId: string
): Promise<FarmCoverMutationResult> {
  const online = await checkIsOnline();
  if (!online) {
    return { ok: false, errorCode: 'offline' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(
      `${API_BASE_URL}/api/farms/${encodeURIComponent(farmId)}/cover-image`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
        signal: controller.signal,
      }
    );

    if (res.status === 401 || res.status === 403) {
      return { ok: false, errorCode: 'unauthorized' };
    }
    if (!res.ok) {
      return { ok: false, errorCode: 'server_error' };
    }

    const data = (await res.json()) as { farm?: FarmRecord };
    return { ok: true, coverImage: '', farm: data.farm };
  } catch {
    return { ok: false, errorCode: 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}
