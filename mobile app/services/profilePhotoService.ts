import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import { API_BASE_URL, API_REQUEST_TIMEOUT_MS } from '../config/api';
import { checkIsOnline } from './sync/syncService';
import type { AuthSession } from '../types';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface PhotoMutationResult {
  ok: boolean;
  profileImg?: string;
  errorCode?: 'offline' | 'too_large' | 'unauthorized' | 'server_error' | 'network_error';
}

/**
 * Resolves stored `profile_img` values into a reachable URL for the current runtime.
 * Preserves external HTTPS URLs (e.g. Google avatars) and rewrites relative `/uploads/...`
 * or legacy `localhost:5000/uploads/...` paths against `API_BASE_URL`.
 */
export function resolveProfileImageUrl(rawUrl?: string | null): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/uploads/')) {
    return `${API_BASE_URL}${trimmed}`;
  }

  const legacyLocalPrefix = /^https?:\/\/(?:localhost|127\.0\.0\.1):5000(\/uploads\/.+)$/i;
  const match = trimmed.match(legacyLocalPrefix);
  if (match && match[1]) {
    return `${API_BASE_URL}${match[1]}`;
  }

  return trimmed;
}

/**
 * Optimizes a picked or captured profile photo to max 512px width and JPEG 82% compression.
 */
export async function optimizeProfileImage(uri: string): Promise<{
  uri: string;
  width: number;
  height: number;
}> {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 512 } }],
    {
      compress: 0.82,
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );
  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
  };
}

export async function uploadProfilePhoto(
  session: AuthSession,
  imageUri: string
): Promise<PhotoMutationResult> {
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
      formData.append('profileImage', blob, 'profile.jpg');
    } else {
      formData.append('profileImage', {
        uri: imageUri,
        name: 'profile.jpg',
        type: 'image/jpeg',
      } as unknown as Blob);
    }

    const res = await fetch(
      `${API_BASE_URL}/api/auth/user/${encodeURIComponent(session.user.id)}/profile-image`,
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
      profile_img?: string;
      imageUrl?: string;
      user?: { profile_img?: string };
    };

    const profileImg =
      data.profile_img || data.user?.profile_img || data.imageUrl || '';

    return { ok: true, profileImg };
  } catch {
    return { ok: false, errorCode: 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}

export async function removeProfilePhoto(
  session: AuthSession
): Promise<PhotoMutationResult> {
  const online = await checkIsOnline();
  if (!online) {
    return { ok: false, errorCode: 'offline' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(
      `${API_BASE_URL}/api/auth/user/${encodeURIComponent(session.user.id)}/profile-image`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
        signal: controller.signal,
      }
    );

    if (res.status === 404) {
      const fallbackRes = await fetch(
        `${API_BASE_URL}/api/auth/user/${encodeURIComponent(session.user.id)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({ profile_img: '' }),
          signal: controller.signal,
        }
      );
      if (fallbackRes.ok) {
        return { ok: true, profileImg: '' };
      }
      if (fallbackRes.status === 401 || fallbackRes.status === 403) {
        return { ok: false, errorCode: 'unauthorized' };
      }
      return { ok: false, errorCode: 'server_error' };
    }

    if (res.status === 401 || res.status === 403) {
      return { ok: false, errorCode: 'unauthorized' };
    }
    if (!res.ok) {
      return { ok: false, errorCode: 'server_error' };
    }

    return { ok: true, profileImg: '' };
  } catch {
    return { ok: false, errorCode: 'network_error' };
  } finally {
    clearTimeout(timeout);
  }
}
