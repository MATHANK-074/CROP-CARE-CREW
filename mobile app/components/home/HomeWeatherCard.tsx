import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLanguage } from '../../hooks';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import type { FarmWeatherSnapshot } from '../../types/weather';
import type { WeatherErrorType } from '../../hooks/useFarmWeather';
import {
  ClockIcon,
  DropletIcon,
  ElevationIcon,
  HumidityIcon,
  LocationPinIcon,
  OfflineCloudIcon,
  RefreshIcon,
  WeatherConditionSvg,
  WindIcon,
} from './HomeIcons';

const WEATHER_LANDSCAPE = require('../../assets/images/home/weather-landscape.webp');

interface HomeWeatherCardProps {
  weather: FarmWeatherSnapshot | null;
  elevationMeters: number | null;
  isLoading: boolean;
  isRefreshing: boolean;
  isOnline: boolean;
  errorType: WeatherErrorType;
  onRefresh: () => void;
  onAddFarmLocation: () => void;
}

function getProviderDisplayName(provider: FarmWeatherSnapshot['provider']): string {
  switch (provider) {
    case 'weatherapi':
      return 'WeatherAPI';
    case 'open_meteo':
      return 'Open-Meteo';
    default:
      return 'Weather';
  }
}

function formatUpdatedLabel(
  iso: string,
  t: ReturnType<typeof useLanguage>['t'],
  isTamil: boolean
): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return isTamil ? 'இப்போது' : 'Just now';
  const diffMins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMins < 2) return isTamil ? 'இப்போது' : 'Just now';
  if (diffMins < 60) {
    return isTamil ? `${diffMins} நிமி. முன்` : `${diffMins}m ago`;
  }
  const hours = Math.floor(diffMins / 60);
  return isTamil ? `${hours} ம. முன்` : `${hours}h ago`;
}

export function HomeWeatherCard({
  weather,
  elevationMeters,
  isLoading,
  isRefreshing,
  isOnline,
  errorType,
  onRefresh,
  onAddFarmLocation,
}: HomeWeatherCardProps) {
  const { language, t } = useLanguage();
  const { preferences, formatTemperature } = useUnitsFormat();
  const { width } = useWindowDimensions();
  const isTamil = language === 'ta';
  const useTwoByTwo = width < 360;

  if (isLoading && !weather) {
    return (
      <View style={styles.card}>
        <View style={styles.stateRow}>
          <ActivityIndicator size="small" color="#164521" />
          <Text style={[styles.stateDesc, isTamil && styles.tamilBody]}>
            {t.home.weatherLoading}
          </Text>
        </View>
      </View>
    );
  }

  if (!weather && (errorType === 'no_farm' || errorType === 'no_coords')) {
    return (
      <View style={styles.card}>
        <View style={styles.stateContent}>
          <View style={styles.stateIconBadge}>
            <LocationPinIcon size={20} color="#164521" />
          </View>
          <View style={styles.stateTextCol}>
            <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
              {t.home.weatherNoCoordsTitle}
            </Text>
            <Text style={[styles.stateDesc, isTamil && styles.tamilBody]}>
              {t.home.weatherNoCoordsDesc}
            </Text>
          </View>
          <Pressable style={styles.actionPill} onPress={onAddFarmLocation}>
            <Text style={[styles.actionPillText, isTamil && styles.tamilBold]}>
              {t.home.addFarmAction}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!weather && errorType === 'offline_no_cache') {
    return (
      <View style={styles.card}>
        <View style={styles.stateContent}>
          <View style={styles.stateIconBadge}>
            <OfflineCloudIcon size={20} color="#7A5A12" />
          </View>
          <View style={styles.stateTextCol}>
            <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
              {t.home.weatherOfflineNoCacheTitle}
            </Text>
            <Text style={[styles.stateDesc, isTamil && styles.tamilBody]}>
              {t.home.weatherOfflineNoCacheDesc}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (!weather) {
    return (
      <View style={styles.card}>
        <View style={styles.stateContent}>
          <View style={styles.stateIconBadge}>
            <WeatherConditionSvg icon="partly_cloudy" size={28} />
          </View>
          <View style={styles.stateTextCol}>
            <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>
              {t.home.weatherUnavailableTitle}
            </Text>
            <Text style={[styles.stateDesc, isTamil && styles.tamilBody]}>
              {t.home.weatherUnavailableDesc}
            </Text>
          </View>
          <Pressable style={styles.actionPill} onPress={onRefresh}>
            <Text style={[styles.actionPillText, isTamil && styles.tamilBold]}>
              {t.home.weatherRefreshAction}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const effectiveElevation =
    weather.elevationMeters !== null && weather.elevationMeters !== undefined
      ? weather.elevationMeters
      : elevationMeters;

  const tempLabel =
    weather.current.tempC !== null
      ? formatTemperature(weather.current.tempC, 0)
      : `--°${preferences.temperature}`;
  const conditionText =
    t.home.weatherConditions[weather.current.conditionIcon] ||
    weather.current.conditionText ||
    '--';
  const rainProbLabel =
    weather.todayForecast.rainChancePct !== null
      ? `${Math.round(weather.todayForecast.rainChancePct)}%`
      : '--';
  const rainDetailLabel =
    weather.todayForecast.precipMm !== null
      ? `${weather.todayForecast.precipMm.toFixed(1)} mm · ${
          weather.todayForecast.precipInterval === 'current'
            ? t.home.weatherRainCurrent
            : t.home.weatherRainNext24h
        }`
      : weather.todayForecast.rainPeriod || t.home.weatherRainNext24h;
  const humidityLabel =
    weather.current.humidity !== null ? `${Math.round(weather.current.humidity)}%` : '--';
  const windSpeedLabel =
    weather.current.windKph !== null ? `${Math.round(weather.current.windKph)} km/h` : '--';
  const elevationLabel =
    effectiveElevation !== null && effectiveElevation !== undefined
      ? `${Math.round(effectiveElevation)} m`
      : '--';

  return (
    <View style={styles.card}>
      {/* Layer 1: Soft sky-blue gradient + distant green mountain landscape */}
      <Image
        source={WEATHER_LANDSCAPE}
        style={styles.landscapeBackdrop}
        contentFit="cover"
        contentPosition="bottom center"
      />
      <LinearGradient
        colors={[
          'rgba(228, 244, 255, 0.96)',
          'rgba(239, 249, 255, 0.88)',
          'rgba(255, 255, 255, 0.82)',
          'rgba(237, 246, 229, 0.68)',
        ]}
        locations={[0, 0.36, 0.72, 1]}
        style={styles.landscapeScrim}
      />

      <View style={styles.cardInner}>
        {/* Upper weather area */}
        <View style={styles.topRow}>
          <View style={styles.mainConditionRow}>
            <View style={styles.weatherIconBox}>
              <WeatherConditionSvg icon={weather.current.conditionIcon} size={36} />
            </View>
            <View style={styles.tempCol}>
              <Text style={styles.tempText}>{tempLabel}</Text>
              <Text
                numberOfLines={1}
                style={[styles.conditionText, isTamil && styles.tamilBody]}
              >
                {conditionText}
              </Text>
            </View>
          </View>

          <View style={styles.metaCol}>
            <View style={styles.sourceRow}>
              <View style={styles.sourceDot} />
              <Text numberOfLines={1} style={[styles.sourceText, isTamil && styles.tamilBody]}>
                {getProviderDisplayName(weather.provider)}
              </Text>
              <Pressable
                onPress={onRefresh}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t.home.weatherRefreshAction}
                style={styles.refreshBtn}
              >
                {isRefreshing ? (
                  <ActivityIndicator size={13} color="#164521" />
                ) : (
                  <RefreshIcon size={13} color="#164521" />
                )}
              </Pressable>
            </View>

            <View style={styles.updatedRow}>
              <ClockIcon size={11.5} color="#536052" />
              <Text numberOfLines={1} style={[styles.updatedText, isTamil && styles.tamilBody]}>
                {formatUpdatedLabel(weather.fetchedAt, t, isTamil)}
              </Text>
            </View>

            {(!isOnline || weather.isStale) && (
              <View style={styles.cacheBadge}>
                <Text style={[styles.cacheBadgeText, isTamil && styles.tamilBold]}>
                  {!isOnline
                    ? t.home.weatherOfflineCacheBadge
                    : t.home.weatherStaleBadge}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Lower weather metrics area */}
        <View style={styles.metricsPanel}>
          {useTwoByTwo ? (
            <View style={styles.gridTwoByTwo}>
              <View style={styles.gridRow}>
                <View style={styles.metricCellHalf}>
                  <View style={styles.metricLabelRow}>
                    <DropletIcon size={14} color="#2563EB" />
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {t.home.weatherRainLabel}
                    </Text>
                  </View>
                  <Text style={styles.metricValue}>{rainProbLabel}</Text>
                  <Text style={[styles.metricSub, isTamil && styles.tamilBody]}>
                    {rainDetailLabel}
                  </Text>
                </View>

                <View style={styles.metricDivider} />

                <View style={styles.metricCellHalf}>
                  <View style={styles.metricLabelRow}>
                    <HumidityIcon size={14} color="#0D9488" />
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {t.home.weatherHumidityLabel}
                    </Text>
                  </View>
                  <Text style={styles.metricValue}>{humidityLabel}</Text>
                </View>
              </View>

              <View style={styles.horizontalDivider} />

              <View style={styles.gridRow}>
                <View style={styles.metricCellHalf}>
                  <View style={styles.metricLabelRow}>
                    <WindIcon size={14} color="#0891B2" />
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {t.home.weatherWindLabel}
                    </Text>
                  </View>
                  <Text style={styles.metricValue}>{windSpeedLabel}</Text>
                  {weather.current.windDir ? (
                    <Text style={styles.metricSub}>{`(${weather.current.windDir})`}</Text>
                  ) : null}
                </View>

                <View style={styles.metricDivider} />

                <View style={styles.metricCellHalf}>
                  <View style={styles.metricLabelRow}>
                    <ElevationIcon size={14} color="#16A34A" />
                    <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                      {t.home.weatherElevationLabel}
                    </Text>
                  </View>
                  <Text style={styles.metricValue}>{elevationLabel}</Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.metricsRowFour}>
              <View style={styles.metricItemRain}>
                <View style={styles.metricLabelRow}>
                  <DropletIcon size={14} color="#2563EB" />
                  <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                    {t.home.weatherRainLabel}
                  </Text>
                </View>
                <Text style={styles.metricValue}>{rainProbLabel}</Text>
                <Text style={[styles.metricSub, isTamil && styles.tamilBody]}>
                  {rainDetailLabel}
                </Text>
              </View>

              <View style={styles.metricDivider} />

              <View style={styles.metricItem}>
                <View style={styles.metricLabelRow}>
                  <HumidityIcon size={14} color="#0D9488" />
                  <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                    {t.home.weatherHumidityLabel}
                  </Text>
                </View>
                <Text style={styles.metricValue}>{humidityLabel}</Text>
              </View>

              <View style={styles.metricDivider} />

              <View style={styles.metricItem}>
                <View style={styles.metricLabelRow}>
                  <WindIcon size={14} color="#0891B2" />
                  <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                    {t.home.weatherWindLabel}
                  </Text>
                </View>
                <Text style={styles.metricValue}>{windSpeedLabel}</Text>
                {weather.current.windDir ? (
                  <Text style={styles.metricSub}>{`(${weather.current.windDir})`}</Text>
                ) : null}
              </View>

              <View style={styles.metricDivider} />

              <View style={styles.metricItem}>
                <View style={styles.metricLabelRow}>
                  <ElevationIcon size={14} color="#16A34A" />
                  <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                    {t.home.weatherElevationLabel}
                  </Text>
                </View>
                <Text style={styles.metricValue}>{elevationLabel}</Text>
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    backgroundColor: '#E4F4FF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D6E7D7',
    overflow: 'hidden',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  landscapeBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  landscapeScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  cardInner: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 11,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  mainConditionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  weatherIconBox: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tempCol: {
    flexShrink: 1,
    minWidth: 0,
  },
  tempText: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 28,
    lineHeight: 31,
    color: '#142A10',
  },
  conditionText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    lineHeight: 16,
    color: '#536052',
  },
  metaCol: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  sourceDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E59500',
  },
  sourceText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: '#142A10',
  },
  refreshBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  updatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  updatedText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: '#536052',
  },
  cacheBadge: {
    backgroundColor: 'rgba(254, 244, 220, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  cacheBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10,
    color: '#825B0C',
  },
  metricsPanel: {
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(216, 228, 210, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  metricsRowFour: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  gridTwoByTwo: {
    gap: 8,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  metricCellHalf: {
    flex: 1,
    paddingHorizontal: 6,
  },
  horizontalDivider: {
    height: 1,
    backgroundColor: '#E5ECE2',
  },
  metricItemRain: {
    flex: 1.25,
    alignItems: 'flex-start',
    paddingHorizontal: 4,
  },
  metricItem: {
    flex: 0.92,
    alignItems: 'flex-start',
    paddingHorizontal: 4,
  },
  metricDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: '#E2EBE0',
    marginHorizontal: 2,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  metricLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: '#536052',
  },
  metricValue: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  metricSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 10.5,
    lineHeight: 14,
    color: '#536052',
    marginTop: 1,
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  stateContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: '#FFFFFF',
  },
  stateIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTextCol: {
    flex: 1,
  },
  stateTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  stateDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
    color: '#536052',
    marginTop: 2,
  },
  actionPill: {
    backgroundColor: '#164521',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  actionPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#FFFFFF',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
