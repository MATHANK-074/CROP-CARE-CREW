import { getMapTilerApiKey, isValidCoordinatePair } from '../../config/maptiler';

export interface GeocodingSuggestion {
  id: string;
  label: string;
  placeName: string;
  latitude: number;
  longitude: number;
}

export interface GeocodingSearchResult {
  ok: boolean;
  suggestions: GeocodingSuggestion[];
  errorCode?: 'not_configured' | 'rate_limited' | 'network_error';
}

/**
 * Searches Indian places / villages / towns via MapTiler Geocoding API.
 * Biased toward Tamil Nadu center for disambiguation.
 */
export async function searchPlacesWithMapTiler(
  query: string,
  signal?: AbortSignal
): Promise<GeocodingSearchResult> {
  const trimmed = query.trim();
  if (trimmed.length < 3) {
    return { ok: true, suggestions: [] };
  }

  const key = getMapTilerApiKey();
  if (!key) {
    return { ok: false, suggestions: [], errorCode: 'not_configured' };
  }

  try {
    const url =
      `https://api.maptiler.com/geocoding/${encodeURIComponent(trimmed)}.json` +
      `?key=${encodeURIComponent(key)}&country=in&proximity=78.6569,11.1271&limit=6`;

    const res = await fetch(url, { signal });
    if (res.status === 429 || res.status === 403) {
      return { ok: false, suggestions: [], errorCode: 'rate_limited' };
    }
    if (!res.ok) {
      return { ok: false, suggestions: [], errorCode: 'network_error' };
    }

    const data = (await res.json()) as {
      features?: Array<{
        id?: string;
        text?: string;
        place_name?: string;
        center?: [number, number];
      }>;
    };

    const suggestions: GeocodingSuggestion[] = (data.features || [])
      .filter(
        (f) =>
          Array.isArray(f.center) &&
          f.center.length === 2 &&
          isValidCoordinatePair(f.center[1], f.center[0])
      )
      .map((f, idx) => ({
        id: f.id || `${idx}-${f.center![0]}-${f.center![1]}`,
        label: f.text || f.place_name || trimmed,
        placeName: f.place_name || f.text || trimmed,
        longitude: f.center![0],
        latitude: f.center![1],
      }));

    return { ok: true, suggestions };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: true, suggestions: [] };
    }
    return { ok: false, suggestions: [], errorCode: 'network_error' };
  }
}

/**
 * Reverse-geocodes farm coordinates via MapTiler Geocoding API into a compact
 * village/town + district label without using device GPS.
 */
export async function reverseGeocodeWithMapTiler(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<string | null> {
  if (!isValidCoordinatePair(latitude, longitude)) return null;
  const key = getMapTilerApiKey();
  if (!key) return null;

  try {
    const url =
      `https://api.maptiler.com/geocoding/${longitude},${latitude}.json` +
      `?key=${encodeURIComponent(key)}&limit=1`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      features?: Array<{
        text?: string;
        place_name?: string;
        context?: Array<{ id?: string; text?: string }>;
      }>;
    };
    const feature = data.features?.[0];
    if (!feature) return null;

    const locality = feature.text?.trim() || '';
    const districtCtx = feature.context?.find(
      (c) => c.id?.startsWith('county') || c.id?.startsWith('region') || c.id?.startsWith('subregion')
    );
    const district = districtCtx?.text?.trim() || '';

    const parts = [locality, district].filter(Boolean);
    if (parts.length > 0) {
      return Array.from(new Set(parts)).join(', ');
    }
    return feature.place_name?.split(',').slice(0, 2).join(',').trim() || null;
  } catch {
    return null;
  }
}
