import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { FarmMap, type FarmMapRef } from '../../components/map/FarmMap';
import {
  FARM_FOCUS_ZOOM,
  getMapTilerStyleUrl,
  isMapTilerConfigured,
  isValidCoordinatePair,
  MAPTILER_ATTRIBUTION_TEXT,
  TAMIL_NADU_DEFAULT_CENTER,
  TAMIL_NADU_DEFAULT_ZOOM,
  type MapLayerType,
} from '../../config/maptiler';
import {
  reverseGeocodeWithMapTiler,
  searchPlacesWithMapTiler,
  type GeocodingSuggestion,
} from '../../services/location/geocodingService';
import { captureCurrentGpsLocation } from '../../services/location/gpsLocationService';
import { useLanguage, useOnboarding } from '../../hooks';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

export default function MapPickerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const { language, t } = useLanguage();
  const { draft, updateFarmLocationDraft } = useOnboarding();
  const isTamil = language === 'ta';

  const maptilerReady = isMapTilerConfigured();

  const initialCenter = useMemo<[number, number]>(() => {
    const paramLat = params.lat ? Number(params.lat) : NaN;
    const paramLng = params.lng ? Number(params.lng) : NaN;
    if (isValidCoordinatePair(paramLat, paramLng)) {
      return [paramLng, paramLat];
    }
    const saved = draft?.farmLocation?.selectedLocation?.coordinates;
    if (saved && isValidCoordinatePair(saved.latitude, saved.longitude)) {
      return [saved.longitude, saved.latitude];
    }
    return TAMIL_NADU_DEFAULT_CENTER;
  }, [params.lat, params.lng, draft?.farmLocation?.selectedLocation?.coordinates]);

  const initialZoom =
    initialCenter[0] === TAMIL_NADU_DEFAULT_CENTER[0] &&
    initialCenter[1] === TAMIL_NADU_DEFAULT_CENTER[1]
      ? TAMIL_NADU_DEFAULT_ZOOM
      : FARM_FOCUS_ZOOM;

  const [layer, setLayer] = useState<MapLayerType>('hybrid');
  const [center, setCenter] = useState<[number, number]>(initialCenter);
  const [zoom, setZoom] = useState<number>(initialZoom);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodingSuggestion[]>([]);
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [unsupportedRuntime, setUnsupportedRuntime] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  const farmMapRef = useRef<FarmMapRef | null>(null);

  const styleUrl = getMapTilerStyleUrl(layer);

  // Debounced geocoding search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      searchPlacesWithMapTiler(trimmed, controller.signal).then((res) => {
        if (!controller.signal.aborted) {
          setSuggestions(res.suggestions);
          setSearching(false);
        }
      });
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Reverse geocode current pin center with debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      reverseGeocodeWithMapTiler(center[1], center[0]).then((label) => {
        if (label) setPlaceLabel(label);
      });
    }, 550);
    return () => clearTimeout(timer);
  }, [center]);

  const moveCameraTo = useCallback((lng: number, lat: number, targetZoom: number) => {
    setCenter([lng, lat]);
    setZoom(targetZoom);
    farmMapRef.current?.flyTo([lng, lat], targetZoom);
  }, []);

  const handleSelectSuggestion = (item: GeocodingSuggestion) => {
    setSuggestions([]);
    setSearchQuery(item.label);
    setPlaceLabel(item.placeName);
    moveCameraTo(item.longitude, item.latitude, FARM_FOCUS_ZOOM);
  };

  const handleCenterOnGps = async () => {
    setLocatingGps(true);
    const res = await captureCurrentGpsLocation();
    setLocatingGps(false);
    if (res.ok && res.latitude !== undefined && res.longitude !== undefined) {
      moveCameraTo(res.longitude, res.latitude, FARM_FOCUS_ZOOM);
    }
  };

  const handleConfirmLocation = () => {
    const [lng, lat] = center;
    if (!isValidCoordinatePair(lat, lng)) return;
    updateFarmLocationDraft({
      selectedLocation: {
        source: 'map_pin',
        precision: 'point',
        coordinates: { latitude: lat, longitude: lng },
        accuracyMeters: null,
        confirmedByFarmer: true,
        capturedAt: new Date().toISOString(),
        administrative: null,
        displayLabel: placeLabel || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        secondaryLabel: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      },
    });
    router.back();
  };

  if (!maptilerReady || !styleUrl || mapFailed || unsupportedRuntime) {
    return (
      <View
        style={[
          styles.fallbackContainer,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 },
        ]}
      >
        <StatusBar style="dark" />
        <Pressable onPress={() => router.back()} style={styles.backCircle}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M15 18L9 12L15 6"
              stroke={colors.onboardingForest}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>

        <View style={styles.fallbackCard}>
          <Text style={[styles.fallbackTitle, isTamil && styles.tamilBold]}>
            {t.onboarding.mapUnavailableTitle}
          </Text>
          <Text style={[styles.fallbackDesc, isTamil && styles.tamilMedium]}>
            {t.onboarding.mapUnavailableDesc}
          </Text>
          <Pressable onPress={() => router.back()} style={styles.confirmBtn}>
            <Text style={[styles.confirmText, isTamil && styles.tamilBold]}>
              {t.common.back}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <FarmMap
        ref={farmMapRef}
        styleUrl={styleUrl}
        initialCenter={initialCenter}
        initialZoom={initialZoom}
        onMapError={() => setMapFailed(true)}
        onUnsupportedRuntime={() => setUnsupportedRuntime(true)}
        onRegionDidChange={(nextCenter, nextZoom) => {
          setCenter(nextCenter);
          setZoom(nextZoom);
        }}
      />

      {/* Center Crosshair Pin */}
      <View style={styles.crosshairWrap} pointerEvents="none">
        <Svg width={42} height={42} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 21C16 17.4 19 13.8 19 9.5C19 5.35786 15.866 2 12 2C8.13401 2 5 5.35786 5 9.5C5 13.8 8 17.4 12 21Z"
            fill={colors.onboardingForest}
            stroke={colors.white}
            strokeWidth={1.8}
          />
          <Path
            d="M12 12C13.3807 12 14.5 10.8807 14.5 9.5C14.5 8.11929 13.3807 7 12 7C10.6193 7 9.5 8.11929 9.5 9.5C9.5 10.8807 10.6193 12 12 12Z"
            fill={colors.onboardingLime}
          />
        </Svg>
      </View>

      {/* Top Search & Back Bar */}
      <View style={[styles.topOverlay, { top: insets.top + 10 }]}>
        <View style={styles.searchRow}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t.common.back}
            style={styles.backCircle}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 18L9 12L15 6"
                stroke={colors.onboardingForest}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>

          <View style={styles.searchInputWrap}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={t.onboarding.mapSearchPlaceholder}
              placeholderTextColor={colors.onboardingTextMuted}
              style={[styles.searchInput, isTamil && styles.tamilMedium]}
              autoCorrect={false}
              autoCapitalize="none"
            />
            {searching && <ActivityIndicator size="small" color={colors.onboardingForest} />}
          </View>
        </View>

        {/* Disambiguation Suggestions */}
        {suggestions.length > 0 && (
          <View style={styles.suggestionsCard}>
            <FlatList
              data={suggestions}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => handleSelectSuggestion(item)}
                  style={styles.suggestionRow}
                >
                  <Text style={styles.suggestionTitle}>{item.label}</Text>
                  <Text numberOfLines={1} style={styles.suggestionSub}>
                    {item.placeName}
                  </Text>
                </Pressable>
              )}
            />
          </View>
        )}

        {/* Layer Switcher */}
        <View style={styles.layerRow}>
          {(
            [
              { id: 'hybrid', label: t.onboarding.mapLayerHybrid },
              { id: 'satellite', label: t.onboarding.mapLayerSatellite },
              { id: 'streets', label: t.onboarding.mapLayerStreets },
            ] as const
          ).map((item) => (
            <Pressable
              key={item.id}
              onPress={() => setLayer(item.id)}
              style={[styles.layerPill, layer === item.id && styles.layerPillActive]}
            >
              <Text
                style={[
                  styles.layerText,
                  layer === item.id && styles.layerTextActive,
                  isTamil && styles.tamilMedium,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Right Map Controls (Zoom + GPS) */}
      <View style={[styles.rightControls, { bottom: insets.bottom + 170 }]}>
        <Pressable
          onPress={() => moveCameraTo(center[0], center[1], Math.min(19, zoom + 1.5))}
          style={styles.controlBtn}
          accessibilityLabel="Zoom in"
        >
          <Text style={styles.controlText}>+</Text>
        </Pressable>
        <Pressable
          onPress={() => moveCameraTo(center[0], center[1], Math.max(5, zoom - 1.5))}
          style={styles.controlBtn}
          accessibilityLabel="Zoom out"
        >
          <Text style={styles.controlText}>−</Text>
        </Pressable>
        <Pressable
          onPress={handleCenterOnGps}
          style={styles.controlBtn}
          accessibilityLabel="Center on my GPS"
        >
          {locatingGps ? (
            <ActivityIndicator size="small" color={colors.onboardingForest} />
          ) : (
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 8V4M12 20V16M8 12H4M20 12H16M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
                stroke={colors.onboardingForest}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
          )}
        </Pressable>
      </View>

      {/* Bottom Confirmation Card */}
      <View style={[styles.bottomSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={[styles.hintText, isTamil && styles.tamilMedium]}>
          {t.onboarding.mapHintMovePin}
        </Text>
        <Text numberOfLines={2} style={styles.coordLabel}>
          {placeLabel || `${center[1].toFixed(5)}, ${center[0].toFixed(5)}`}
        </Text>
        <Pressable onPress={handleConfirmLocation} style={styles.confirmBtn}>
          <Text style={[styles.confirmText, isTamil && styles.tamilBold]}>
            {t.onboarding.mapConfirmFarmLocation}
          </Text>
        </Pressable>
        <Text style={styles.attributionText}>{MAPTILER_ATTRIBUTION_TEXT}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#102416' },
  fallbackContainer: {
    flex: 1,
    backgroundColor: colors.onboardingBg,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  fallbackCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    padding: 22,
    gap: 12,
    marginBottom: 'auto',
    marginTop: 40,
  },
  fallbackTitle: {
    fontFamily: fontFamilies.outfitBold,
    fontSize: 20,
    color: colors.onboardingForest,
  },
  fallbackDesc: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14.5,
    lineHeight: 22,
    color: colors.onboardingTextMuted,
  },
  crosshairWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  topOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    gap: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 3,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    minHeight: 44,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14.5,
    color: colors.onboardingText,
  },
  suggestionsCard: {
    maxHeight: 210,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    overflow: 'hidden',
  },
  suggestionRow: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.onboardingSage,
  },
  suggestionTitle: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14,
    color: colors.onboardingText,
  },
  suggestionSub: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12,
    color: colors.onboardingTextMuted,
  },
  layerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  layerPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
  },
  layerPillActive: {
    backgroundColor: colors.onboardingForest,
    borderColor: colors.onboardingForest,
  },
  layerText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12.5,
    color: colors.onboardingText,
  },
  layerTextActive: {
    color: colors.white,
  },
  rightControls: {
    position: 'absolute',
    right: 14,
    gap: 8,
  },
  controlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 3,
  },
  controlText: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.onboardingForest,
  },
  bottomSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.onboardingBg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 8,
  },
  hintText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12.5,
    color: colors.onboardingTextMuted,
    textAlign: 'center',
  },
  coordLabel: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14,
    color: colors.onboardingText,
    textAlign: 'center',
  },
  confirmBtn: {
    minHeight: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.onboardingForest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 16,
    color: colors.white,
  },
  attributionText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 10.5,
    color: colors.onboardingTextMuted,
    textAlign: 'center',
  },
  tamilBold: {
    fontFamily: fontFamilies.tamilBold,
  },
  tamilMedium: {
    fontFamily: fontFamilies.tamilMedium,
  },
});
