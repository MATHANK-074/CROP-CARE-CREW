/**
 * MapTiler Cloud configuration for KrishiGuard mobile map selection.
 * Uses EXPO_PUBLIC_MAPTILER_API_KEY from environment (never logged).
 */

export type MapLayerType = 'hybrid' | 'satellite' | 'streets';

export const TAMIL_NADU_DEFAULT_CENTER: [number, number] = [78.6569, 11.1271]; // [lng, lat]
export const TAMIL_NADU_DEFAULT_ZOOM = 6.8;
export const FARM_FOCUS_ZOOM = 15.5;

export const MAPTILER_ATTRIBUTION_TEXT = '© MapTiler © OpenStreetMap contributors';

export function getMapTilerApiKey(): string {
  return (process.env.EXPO_PUBLIC_MAPTILER_API_KEY || '').trim();
}

export function isMapTilerConfigured(): boolean {
  return getMapTilerApiKey().length > 0;
}

export function getMapTilerStyleUrl(layer: MapLayerType): string | null {
  const key = getMapTilerApiKey();
  if (!key) return null;

  switch (layer) {
    case 'satellite':
      return `https://api.maptiler.com/maps/satellite/style.json?key=${encodeURIComponent(key)}`;
    case 'streets':
      return `https://api.maptiler.com/maps/streets-v2/style.json?key=${encodeURIComponent(key)}`;
    case 'hybrid':
    default:
      return `https://api.maptiler.com/maps/hybrid/style.json?key=${encodeURIComponent(key)}`;
  }
}

export function isValidCoordinatePair(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}
