import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import {
  captureCurrentGpsLocation,
  type GpsErrorCode,
} from '../../services/location/gpsLocationService';
import { reverseGeocodeWithMapTiler } from '../../services/location/geocodingService';
import type { SelectedFarmLocation } from '../../types/location';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import { useLanguage } from '../../hooks';

export interface GpsConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirmAtFarm: (location: SelectedFarmLocation) => void;
  onUseMapInstead: (initialCoords?: { latitude: number; longitude: number }) => void;
}

export function GpsConfirmModal({
  visible,
  onClose,
  onConfirmAtFarm,
  onUseMapInstead,
}: GpsConfirmModalProps) {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const [loading, setLoading] = useState(false);
  const [errorCode, setErrorCode] = useState<GpsErrorCode | null>(null);
  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number | null;
    capturedAt: string;
  } | null>(null);
  const [placeLabel, setPlaceLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    setErrorCode(null);
    setCoords(null);
    setPlaceLabel(null);

    captureCurrentGpsLocation().then(async (res) => {
      if (!active) return;
      if (!res.ok || res.latitude === undefined || res.longitude === undefined) {
        setErrorCode(res.errorCode || 'unavailable');
        setLoading(false);
        return;
      }

      const captured = {
        latitude: res.latitude,
        longitude: res.longitude,
        accuracyMeters: res.accuracyMeters ?? null,
        capturedAt: res.capturedAt || new Date().toISOString(),
      };
      setCoords(captured);
      setLoading(false);

      const label = await reverseGeocodeWithMapTiler(res.latitude, res.longitude);
      if (active && label) {
        setPlaceLabel(label);
      }
    });

    return () => {
      active = false;
    };
  }, [visible]);

  const getErrorMessage = (code: GpsErrorCode): string => {
    switch (code) {
      case 'permission_denied':
        return t.onboarding.gpsPermissionDenied;
      case 'permission_blocked':
        return t.onboarding.gpsPermissionBlocked;
      case 'services_disabled':
        return t.onboarding.gpsServicesDisabled;
      case 'timeout':
        return t.onboarding.gpsTimeout;
      default:
        return t.onboarding.gpsUnavailable;
    }
  };

  const handleConfirm = () => {
    if (!coords) return;
    onConfirmAtFarm({
      source: 'gps',
      precision: 'point',
      coordinates: {
        latitude: coords.latitude,
        longitude: coords.longitude,
      },
      accuracyMeters: coords.accuracyMeters,
      confirmedByFarmer: true,
      capturedAt: coords.capturedAt,
      administrative: null,
      displayLabel:
        placeLabel ||
        `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      secondaryLabel:
        coords.accuracyMeters !== null
          ? `${t.onboarding.gpsAccuracyLabel}: ~${coords.accuracyMeters}m`
          : undefined,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 21C16 17.4 19 13.8 19 9.5C19 5.35786 15.866 2 12 2C8.13401 2 5 5.35786 5 9.5C5 13.8 8 17.4 12 21Z"
                stroke={colors.onboardingForest}
                strokeWidth={2}
              />
              <Path
                d="M12 12C13.3807 12 14.5 10.8807 14.5 9.5C14.5 8.11929 13.3807 7 12 7C10.6193 7 9.5 8.11929 9.5 9.5C9.5 10.8807 10.6193 12 12 12Z"
                stroke={colors.onboardingForest}
                strokeWidth={2}
              />
            </Svg>
          </View>

          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {t.onboarding.gpsConfirmTitle}
          </Text>

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="small" color={colors.onboardingForest} />
              <Text style={[styles.body, isTamil && styles.tamilMedium]}>
                {t.onboarding.gpsLocating}
              </Text>
            </View>
          ) : errorCode ? (
            <>
              <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                {getErrorMessage(errorCode)}
              </Text>
              <Pressable
                onPress={() => {
                  onClose();
                  onUseMapInstead();
                }}
                style={styles.primaryBtn}
              >
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {t.onboarding.gpsConfirmNoUseMap}
                </Text>
              </Pressable>
            </>
          ) : coords ? (
            <>
              <Text style={[styles.question, isTamil && styles.tamilMedium]}>
                {t.onboarding.gpsConfirmQuestion}
              </Text>

              <View style={styles.coordBox}>
                <Text style={styles.coordText}>
                  {placeLabel || `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`}
                </Text>
                {coords.accuracyMeters !== null && (
                  <Text style={styles.accuracyText}>
                    {t.onboarding.gpsAccuracyLabel}: ~{coords.accuracyMeters} m
                  </Text>
                )}
                {coords.accuracyMeters !== null && coords.accuracyMeters > 100 && (
                  <Text style={[styles.errorText, isTamil && styles.tamilMedium]}>
                    {t.onboarding.gpsPoorAccuracyWarning}
                  </Text>
                )}
              </View>

              <Pressable onPress={handleConfirm} style={styles.primaryBtn}>
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {t.onboarding.gpsConfirmYes}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  onClose();
                  onUseMapInstead({
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                  });
                }}
                style={styles.secondaryBtn}
              >
                <Text style={[styles.secondaryBtnText, isTamil && styles.tamilMedium]}>
                  {t.onboarding.gpsConfirmNoUseMap}
                </Text>
              </Pressable>
            </>
          ) : null}

          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={[styles.closeBtnText, isTamil && styles.tamilMedium]}>
              {t.common.back}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 38, 21, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.onboardingBg,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.onboardingSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamilies.outfitBold,
    fontSize: 19,
    color: colors.onboardingForest,
    textAlign: 'center',
  },
  loadingWrap: {
    paddingVertical: 14,
    alignItems: 'center',
    gap: 10,
  },
  question: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 15,
    lineHeight: 22,
    color: colors.onboardingText,
    textAlign: 'center',
  },
  body: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14,
    color: colors.onboardingTextMuted,
    textAlign: 'center',
  },
  errorText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 14,
    lineHeight: 21,
    color: '#B42318',
    textAlign: 'center',
  },
  coordBox: {
    width: '100%',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    borderRadius: radii.md,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  coordText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 13.5,
    color: colors.onboardingText,
    textAlign: 'center',
  },
  accuracyText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12,
    color: colors.onboardingTextMuted,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.onboardingForest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 15,
    color: colors.white,
    textAlign: 'center',
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.onboardingForest,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14,
    color: colors.onboardingForest,
    textAlign: 'center',
  },
  closeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  closeBtnText: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 13.5,
    color: colors.onboardingTextMuted,
  },
  tamilBold: {
    fontFamily: fontFamilies.tamilBold,
  },
  tamilMedium: {
    fontFamily: fontFamilies.tamilMedium,
  },
});
