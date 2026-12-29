import * as Location from 'expo-location';
import { isValidCoordinatePair } from '../../config/maptiler';

export type GpsErrorCode =
  | 'permission_denied'
  | 'permission_blocked'
  | 'services_disabled'
  | 'timeout'
  | 'unavailable';

export interface GpsCaptureResult {
  ok: boolean;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number | null;
  capturedAt?: string;
  errorCode?: GpsErrorCode;
}

const GPS_TIMEOUT_MS = 12000;

/**
 * Captures the device's current foreground GPS position.
 * Never requests background location.
 */
export async function captureCurrentGpsLocation(): Promise<GpsCaptureResult> {
  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return { ok: false, errorCode: 'services_disabled' };
    }

    const existing = await Location.getForegroundPermissionsAsync();
    let status = existing.status;
    let canAskAgain = existing.canAskAgain;

    if (status !== Location.PermissionStatus.GRANTED) {
      if (!canAskAgain) {
        return { ok: false, errorCode: 'permission_blocked' };
      }
      const requested = await Location.requestForegroundPermissionsAsync();
      status = requested.status;
      canAskAgain = requested.canAskAgain;
    }

    if (status !== Location.PermissionStatus.GRANTED) {
      return {
        ok: false,
        errorCode: canAskAgain ? 'permission_denied' : 'permission_blocked',
      };
    }

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('GPS_TIMEOUT')), GPS_TIMEOUT_MS)
    );

    const position = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      }),
      timeoutPromise,
    ]);

    const { latitude, longitude, accuracy } = position.coords;
    if (!isValidCoordinatePair(latitude, longitude)) {
      return { ok: false, errorCode: 'unavailable' };
    }

    return {
      ok: true,
      latitude,
      longitude,
      accuracyMeters: typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.round(accuracy) : null,
      capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'GPS_TIMEOUT') {
      return { ok: false, errorCode: 'timeout' };
    }
    return { ok: false, errorCode: 'unavailable' };
  }
}
