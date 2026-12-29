import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiGuardBrand } from '../welcome/KrishiGuardBrand';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import {
  ChevronDownIcon,
  LocationPinIcon,
  PlusIcon,
} from '../home/HomeIcons';
import {
  AvailableLayersIcon,
  CropCycleRefreshIcon,
  CultivatedSproutIcon,
  TotalLandIcon,
} from './MyFarmIcons';

const MY_FARM_HERO_BG = require('../../assets/images/my-farm/my-farm-background.webp');
const FARM_THUMBNAIL = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');

interface MyFarmHeroHeaderProps {
  title: string;
  subtitle: string;
  isTamil?: boolean;
}

export function MyFarmHeroHeader({
  title,
  subtitle,
  isTamil = false,
}: MyFarmHeroHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
      <Image
        source={MY_FARM_HERO_BG}
        style={styles.heroBg}
        contentFit="cover"
        contentPosition="right center"
      />
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.88)',
          'rgba(255,255,255,0.52)',
          'rgba(255,255,255,0.04)',
        ]}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 0.85, y: 0.55 }}
        style={styles.heroBg}
      />
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.75)',
          'rgba(255,255,255,0.0)',
          'rgba(255,255,255,0.0)',
          '#FFFFFF',
        ]}
        locations={[0, 0.22, 0.72, 1]}
        style={styles.heroBg}
      />

      <View style={styles.heroContent}>
        <KrishiGuardBrand compact variant="dark" />
        <View style={styles.titleBlock}>
          <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>
            {title}
          </Text>
          <Text style={[styles.heroSubtitle, isTamil && styles.tamilBody]}>
            {subtitle}
          </Text>
        </View>
      </View>
    </View>
  );
}

interface MyFarmSelectorCardProps {
  farmName: string;
  locationLabel: string;
  coverImage?: string | null;
  activeBadgeLabel: string;
  addFarmLabel: string;
  onSelectPress: () => void;
  onAddFarmPress: () => void;
  isTamil?: boolean;
}

export function MyFarmSelectorCard({
  farmName,
  locationLabel,
  coverImage,
  activeBadgeLabel,
  addFarmLabel,
  onSelectPress,
  onAddFarmPress,
  isTamil = false,
}: MyFarmSelectorCardProps) {
  const { width } = useWindowDimensions();
  const stackAddButton = width < 360 || isTamil;
  const resolvedCover = resolveProfileImageUrl(coverImage);

  return (
    <View style={[styles.selectorOuter, stackAddButton && styles.selectorOuterStacked]}>
      <Pressable
        onPress={onSelectPress}
        style={({ pressed }) => [
          styles.selectorCard,
          pressed && styles.cardPressed,
        ]}
        accessibilityRole="button"
      >
        <Image
          source={resolvedCover ? { uri: resolvedCover } : FARM_THUMBNAIL}
          style={styles.farmThumb}
          contentFit="cover"
        />

        <View style={styles.selectorInfoCol}>
          <View style={styles.farmNameRow}>
            <Text
              numberOfLines={1}
              style={[styles.farmNameText, isTamil && styles.tamilBold]}
            >
              {farmName}
            </Text>
            <ChevronDownIcon size={16} color="#164521" />
          </View>

          <View style={styles.locationRow}>
            <LocationPinIcon size={13.5} color="#164521" />
            <Text
              numberOfLines={2}
              style={[styles.locationText, isTamil && styles.tamilBody]}
            >
              {locationLabel}
            </Text>
          </View>
        </View>

        <View style={styles.activeBadge}>
          <View style={styles.activeDot} />
          <Text style={[styles.activeBadgeText, isTamil && styles.tamilBold]}>
            {activeBadgeLabel}
          </Text>
        </View>
      </Pressable>

      <Pressable
        onPress={onAddFarmPress}
        style={({ pressed }) => [
          styles.addFarmButton,
          stackAddButton && styles.addFarmButtonFull,
          pressed && styles.addFarmPressed,
        ]}
        accessibilityRole="button"
      >
        <PlusIcon size={16} color="#164521" />
        <Text style={[styles.addFarmText, isTamil && styles.tamilBold]}>
          {addFarmLabel}
        </Text>
      </Pressable>
    </View>
  );
}

export interface LandSummaryMetric {
  key: 'total' | 'cultivated' | 'available' | 'cycles';
  label: string;
  value: string;
  isUnavailable?: boolean;
}

export function LandSummaryGrid({
  metrics,
  isTamil = false,
}: {
  metrics: LandSummaryMetric[];
  isTamil?: boolean;
}) {
  const { width } = useWindowDimensions();
  const stackSingleColumn = width < 300;

  const renderMetricIcon = (key: LandSummaryMetric['key']) => {
    switch (key) {
      case 'total':
        return <TotalLandIcon size={20} color="#164521" />;
      case 'cultivated':
        return <CultivatedSproutIcon size={20} color="#164521" />;
      case 'available':
        return <AvailableLayersIcon size={20} color="#164521" />;
      case 'cycles':
        return <CropCycleRefreshIcon size={20} color="#164521" />;
    }
  };

  if (stackSingleColumn) {
    return (
      <View style={styles.gridCol}>
        {metrics.map((item) => (
          <View key={item.key} style={styles.summaryCard}>
            <View style={styles.summaryIconBox}>{renderMetricIcon(item.key)}</View>
            <View style={styles.summaryTextCol}>
              <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
                {item.label}
              </Text>
              <Text
                style={[
                  styles.summaryValue,
                  item.isUnavailable && styles.summaryValueMuted,
                  isTamil && styles.tamilBold,
                ]}
              >
                {item.value}
              </Text>
            </View>
          </View>
        ))}
      </View>
    );
  }

  const firstRow = metrics.slice(0, 2);
  const secondRow = metrics.slice(2, 4);

  return (
    <View style={styles.gridCol}>
      {[firstRow, secondRow].map((pair, rowIdx) => (
        <View key={rowIdx} style={styles.gridRow}>
          {pair.map((item) => (
            <View key={item.key} style={styles.summaryCard}>
              <View style={styles.summaryIconBox}>{renderMetricIcon(item.key)}</View>
              <View style={styles.summaryTextCol}>
                <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
                  {item.label}
                </Text>
                <Text
                  style={[
                    styles.summaryValue,
                    item.isUnavailable && styles.summaryValueMuted,
                    isTamil && styles.tamilBold,
                  ]}
                >
                  {item.value}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heroWrap: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingBottom: 38,
    overflow: 'hidden',
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroContent: {
    gap: 10,
  },
  titleBlock: {
    paddingRight: 72,
  },
  heroTitle: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 28,
    lineHeight: 33,
    color: '#142A10',
  },
  heroSubtitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    lineHeight: 18,
    color: '#536052',
    marginTop: 2,
  },
  selectorOuter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: -22,
  },
  selectorOuterStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  selectorCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    paddingHorizontal: 10,
    paddingVertical: 10,
    minHeight: 62,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  cardPressed: {
    backgroundColor: '#F8FBF6',
  },
  farmThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  selectorInfoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  farmNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  farmNameText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#142A10',
    flexShrink: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
    color: '#536052',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#08752B',
  },
  activeBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
  },
  addFarmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5D8BC',
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 48,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  addFarmButtonFull: {
    alignSelf: 'flex-start',
  },
  addFarmPressed: {
    backgroundColor: '#EDF6E5',
  },
  addFarmText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#164521',
  },
  gridCol: {
    gap: 10,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E1EAE0',
    paddingHorizontal: 12,
    paddingVertical: 12,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  summaryLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    lineHeight: 15,
    color: '#536052',
  },
  summaryValue: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    lineHeight: 19,
    color: '#142A10',
  },
  summaryValueMuted: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#536052',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
