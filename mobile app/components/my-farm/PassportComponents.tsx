import React, { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import {
  AvailableLayersIcon,
  ChevronRightIcon,
  CropCycleRefreshIcon,
  CultivatedSproutIcon,
  PassportCardIcon,
  TotalLandIcon,
} from './MyFarmIcons';
import { ChevronDownIcon, LocationPinIcon } from '../home/HomeIcons';

const HERO_BG = require('../../assets/images/my-farm/my-farm-background.webp');
const FARM_FALLBACK = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');
const WATER_BG = require('../../assets/images/my-farm/management/water-irrigation.webp');

export function PassportHeroHeader({
  title,
  subtitle,
  backLabel,
  editLabel,
  isTamil,
  onBack,
  onEdit,
}: {
  title: string;
  subtitle: string;
  backLabel: string;
  editLabel?: string;
  isTamil: boolean;
  onBack: () => void;
  onEdit?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top + 8, 16) }]}>
      <Image
        source={HERO_BG}
        style={styles.fillAbs}
        contentFit="cover"
        contentPosition="right center"
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.90)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0.0)']}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 0.9, y: 0.6 }}
        style={styles.fillAbs}
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.0)', 'rgba(255,255,255,0.0)', '#FFFFFF']}
        locations={[0, 0.68, 1]}
        style={styles.fillAbs}
      />

      <View style={styles.heroNavRow}>
        <Pressable onPress={onBack} style={styles.navPill}>
          <Text style={[styles.navPillText, isTamil && styles.tamilBold]}>
            ← {backLabel}
          </Text>
        </Pressable>
        {editLabel && onEdit ? (
          <Pressable onPress={onEdit} style={styles.editTopPill}>
            <Text style={[styles.editTopPillText, isTamil && styles.tamilBold]}>
              {editLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.heroTitleRow}>
        <View style={styles.heroIconBox}>
          <PassportCardIcon size={20} color="#164521" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>{title}</Text>
          <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>{subtitle}</Text>
        </View>
      </View>
    </View>
  );
}

export function PassportIdentityCard({
  farmId,
  farmName,
  locationText,
  coverImage,
  isTamil,
  onSelectFarmPress,
}: {
  farmId: string;
  farmName: string;
  locationText: string;
  coverImage?: string | null;
  isTamil: boolean;
  onSelectFarmPress?: () => void;
}) {
  const resolvedCover = resolveProfileImageUrl(coverImage);
  const shortId = farmId.slice(0, 8).toUpperCase();

  const handleCopyFarmId = () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(farmId).catch(() => {});
    }
    Alert.alert(
      isTamil ? 'பண்ணை அடையாள எண்' : 'Farm ID',
      `${farmId}${Platform.OS === 'web' ? '\n\n(Copied to clipboard)' : ''}`
    );
  };

  return (
    <LinearGradient
      colors={['#1E592C', '#164521', '#0D2C15']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.idCard, { marginTop: -14 }]}
    >
      <View pointerEvents="none" style={styles.idLeafDecor}>
        <Svg width={120} height={120} viewBox="0 0 120 120" fill="none">
          <Path
            d="M108 12C64 14 28 46 22 96c48-4 82-36 86-84z"
            fill="rgba(163, 217, 92, 0.14)"
          />
          <Path
            d="M96 36C66 42 44 66 38 98"
            stroke="rgba(163, 217, 92, 0.22)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <View style={styles.idTopRow}>
        <Text style={styles.idBrand}>KrishiGuard</Text>
        <Text style={[styles.idTag, isTamil && styles.tamilBody]}>
          {isTamil ? 'டிஜிட்டல் பண்ணை அடையாளம்' : 'Digital Farm Identity'}
        </Text>
      </View>

      <Pressable
        onPress={onSelectFarmPress}
        disabled={!onSelectFarmPress}
        style={({ pressed }) => [
          styles.idMainRow,
          pressed && onSelectFarmPress && { opacity: 0.88 },
        ]}
        accessibilityRole={onSelectFarmPress ? 'button' : undefined}
        accessibilityLabel={isTamil ? 'பண்ணையை மாற்றவும்' : 'Switch farm'}
      >
        <Image
          source={resolvedCover ? { uri: resolvedCover } : FARM_FALLBACK}
          style={styles.idThumb}
          contentFit="cover"
        />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.idFarmTitleRow}>
            <Text numberOfLines={2} style={[styles.idFarmName, isTamil && styles.tamilBold]}>
              {farmName}
            </Text>
            {onSelectFarmPress ? (
              <View style={styles.switchChevronPill}>
                <ChevronDownIcon size={15} color="#FFFFFF" />
              </View>
            ) : null}
          </View>
          <Text numberOfLines={2} style={[styles.idLocation, isTamil && styles.tamilBody]}>
            {locationText}
          </Text>
        </View>
      </Pressable>

      <View style={styles.idBottomRow}>
        <Pressable onPress={handleCopyFarmId} style={styles.farmIdPill}>
          <Text style={styles.farmIdText}>
            {`ID: ${shortId}  •  ${isTamil ? 'பார் / நகலெடு' : 'View / Copy'}`}
          </Text>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

export function ProfileCompletenessCard({
  percent,
  isTamil,
  onCompleteProfile,
}: {
  percent: number;
  isTamil: boolean;
  onCompleteProfile: () => void;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const size = 62;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (clamped / 100) * circ;
  const isComplete = clamped >= 100;

  return (
    <View style={styles.card}>
      <View style={styles.compRow}>
        <View style={styles.ringWrap}>
          <Svg width={size} height={size}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#E3ECE0"
              strokeWidth={stroke}
              fill="none"
            />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#08752B"
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={offset}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          <View style={styles.ringLabelWrap}>
            <Text style={styles.ringPct}>{clamped}%</Text>
          </View>
        </View>

        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isComplete
              ? isTamil
                ? 'சுயவிவரம் முழுமையானது'
                : 'Profile Complete'
              : isTamil
              ? 'பண்ணை விவர முழுமை'
              : 'Profile Completeness'}
          </Text>
          <Text style={[styles.cardDesc, isTamil && styles.tamilBody]}>
            {isComplete
              ? isTamil
                ? 'அனைத்து முக்கிய பண்ணை விவரங்களும் பதிவு செய்யப்பட்டுள்ளன.'
                : 'All essential farm profile details are recorded.'
              : isTamil
              ? 'சிறந்த பயிர் ஆலோசனை மற்றும் திட்டமிடலுக்குப் பண்ணை விவரங்களை நிறைவு செய்யவும்.'
              : 'Complete your farm details for better crop advice and planning.'}
          </Text>
          {!isComplete ? (
            <Pressable onPress={onCompleteProfile} style={styles.compBtn}>
              <Text style={[styles.compBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'விவரங்களை நிறைவு செய் →' : 'Complete Profile →'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function PassportOverviewGrid({
  items,
  isTamil,
}: {
  items: Array<{
    key: 'total' | 'available' | 'active' | 'completed';
    label: string;
    value: string;
    muted?: boolean;
  }>;
  isTamil: boolean;
}) {
  const renderIcon = (key: string) => {
    switch (key) {
      case 'total':
        return <TotalLandIcon size={19} color="#164521" />;
      case 'available':
        return <AvailableLayersIcon size={19} color="#164521" />;
      case 'active':
        return <CultivatedSproutIcon size={19} color="#164521" />;
      default:
        return <CropCycleRefreshIcon size={19} color="#164521" />;
    }
  };

  return (
    <View style={styles.gridCol}>
      {[items.slice(0, 2), items.slice(2, 4)].map((pair, idx) => (
        <View key={idx} style={styles.gridRow}>
          {pair.map((item) => (
            <View key={item.key} style={styles.metricCard}>
              <View style={styles.metricIconBox}>{renderIcon(item.key)}</View>
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={[styles.metricLabel, isTamil && styles.tamilBody]}>
                  {item.label}
                </Text>
                <Text
                  style={[
                    styles.metricValue,
                    item.muted && styles.metricValueMuted,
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

export function PassportLocationCard({
  placeLabel,
  stateLabel,
  elevationText,
  latitude,
  longitude,
  hasLocation,
  isTamil,
  onAddLocation,
}: {
  placeLabel: string;
  stateLabel: string;
  elevationText: string;
  latitude: number | null;
  longitude: number | null;
  hasLocation: boolean;
  isTamil: boolean;
  onAddLocation: () => void;
}) {
  const [showCoords, setShowCoords] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.locHeaderRow}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.locTitleRow}>
            <LocationPinIcon size={17} color="#164521" />
            <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'இடம் & உயரம்' : 'Location & Elevation'}
            </Text>
          </View>
          <Text style={[styles.locPrimary, isTamil && styles.tamilBold]}>
            {placeLabel}
          </Text>
          <Text style={[styles.cardDesc, isTamil && styles.tamilBody]}>
            {`${stateLabel}  •  ${isTamil ? 'உயரம்' : 'Elevation'}: ${elevationText}`}
          </Text>
        </View>
        <Image source={FARM_FALLBACK} style={styles.locThumb} contentFit="cover" />
      </View>

      <View style={styles.locActions}>
        {latitude !== null && longitude !== null ? (
          <Pressable
            onPress={() => setShowCoords((p) => !p)}
            style={styles.subtleLinkBtn}
          >
            <Text style={[styles.subtleLinkText, isTamil && styles.tamilBody]}>
              {showCoords
                ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                : isTamil
                ? 'தொழில்நுட்ப ஆயத்தொலைவுகள்'
                : 'Technical Coordinates'}
            </Text>
          </Pressable>
        ) : null}
        {!hasLocation ? (
          <Pressable onPress={onAddLocation} style={styles.compBtn}>
            <Text style={[styles.compBtnText, isTamil && styles.tamilBold]}>
              + {isTamil ? 'இடம் சேர்' : 'Add Location'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function PassportPracticesCard({
  rows,
  isTamil,
  onEditDetails,
}: {
  rows: Array<{ label: string; value: string }>;
  isTamil: boolean;
  onEditDetails: () => void;
}) {
  return (
    <View style={styles.pracCard}>
      <Image source={WATER_BG} style={styles.pracBgRight} contentFit="cover" />
      <LinearGradient
        colors={['#FFFFFF', 'rgba(255,255,255,0.94)', 'rgba(255,255,255,0.22)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        locations={[0, 0.58, 1]}
        style={styles.fillAbs}
      />
      <View style={styles.pracBody}>
        <View style={styles.pracHeader}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'விவசாய முறை & நீர் ஆதாரங்கள்' : 'Farming Practices & Water'}
          </Text>
          <Pressable onPress={onEditDetails} style={styles.editMiniBtn}>
            <Text style={[styles.editMiniText, isTamil && styles.tamilBold]}>
              {isTamil ? 'திருத்து' : 'Edit Details'}
            </Text>
          </Pressable>
        </View>

        {rows.map((r) => (
          <View key={r.label} style={styles.pracRow}>
            <Text style={[styles.pracKey, isTamil && styles.tamilBody]}>{r.label}</Text>
            <Text style={[styles.pracVal, isTamil && styles.tamilBold]}>{r.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function PassportHistoryCard({
  image,
  title,
  subtitle,
  isTamil,
  onPress,
}: {
  image: number;
  title: string;
  subtitle: string;
  isTamil: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.histCard, pressed && { backgroundColor: '#F7FAF4' }]}
      accessibilityRole="button"
    >
      <Image source={image} style={styles.histThumb} contentFit="cover" />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[styles.histTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.histSub, isTamil && styles.tamilBody]}>{subtitle}</Text>
      </View>
      <ChevronRightIcon size={18} color="#164521" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fillAbs: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroWrap: { position: 'relative', paddingHorizontal: 16, paddingBottom: 20, gap: 12 },
  heroNavRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navPill: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    minHeight: 38,
    justifyContent: 'center',
  },
  navPillText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  editTopPill: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#164521',
    minHeight: 38,
    justifyContent: 'center',
  },
  editTopPillText: { fontSize: 13, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 23, color: '#142A10', fontFamily: 'Sora_800ExtraBold' },
  heroSub: { fontSize: 13, color: '#536052', fontFamily: 'Manrope_500Medium', marginTop: 2 },
  idCard: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#2B6E3A',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 5,
  },
  idLeafDecor: {
    position: 'absolute',
    top: -10,
    right: -12,
  },
  idTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  idBrand: { fontSize: 13, color: '#A3D95C', fontFamily: 'Sora_700Bold' },
  idTag: { fontSize: 11.5, color: 'rgba(255,255,255,0.85)', fontFamily: 'Manrope_600SemiBold' },
  idMainRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  idFarmTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchChevronPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  idThumb: { width: 58, height: 58, borderRadius: 16, borderWidth: 1.5, borderColor: '#A3D95C' },
  idFarmName: { fontSize: 19, color: '#FFFFFF', fontFamily: 'Sora_700Bold' },
  idLocation: { fontSize: 13, color: 'rgba(255,255,255,0.88)', fontFamily: 'Manrope_500Medium' },
  idBottomRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  farmIdPill: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    minHeight: 34,
    justifyContent: 'center',
  },
  farmIdText: { fontSize: 11.5, color: '#FFFFFF', fontFamily: 'Manrope_600SemiBold' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  compRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  ringWrap: { width: 62, height: 62, position: 'relative', alignItems: 'center', justifyContent: 'center' },
  ringLabelWrap: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ringPct: { fontSize: 14, color: '#142A10', fontFamily: 'Sora_700Bold' },
  cardTitle: { fontSize: 15.5, color: '#142A10', fontFamily: 'Sora_700Bold' },
  cardDesc: { fontSize: 12.5, lineHeight: 17, color: '#536052', fontFamily: 'Manrope_500Medium' },
  compBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  compBtnText: { fontSize: 13, color: '#08752B', fontFamily: 'Manrope_700Bold' },
  gridCol: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
  metricCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
  },
  metricIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: { fontSize: 11.5, color: '#536052', fontFamily: 'Manrope_600SemiBold' },
  metricValue: { fontSize: 14.5, color: '#142A10', fontFamily: 'Sora_700Bold' },
  metricValueMuted: { fontSize: 12.5, color: '#536052', fontFamily: 'Manrope_600SemiBold' },
  locHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  locTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locPrimary: { fontSize: 15, color: '#142A10', fontFamily: 'Manrope_700Bold' },
  locThumb: { width: 64, height: 64, borderRadius: 14 },
  locActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  subtleLinkBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  subtleLinkText: { fontSize: 11.5, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  pracCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
    position: 'relative',
  },
  pracBgRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '55%',
  },
  pracBody: { padding: 15, gap: 8 },
  pracHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  editMiniBtn: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  editMiniText: { fontSize: 12, color: '#164521', fontFamily: 'Manrope_700Bold' },
  pracRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 3,
  },
  pracKey: { fontSize: 12.5, color: '#536052', fontFamily: 'Manrope_500Medium', flex: 1 },
  pracVal: {
    fontSize: 13,
    color: '#142A10',
    fontFamily: 'Manrope_700Bold',
    textAlign: 'right',
    flexShrink: 1,
    textTransform: 'capitalize',
  },
  histCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    minHeight: 72,
  },
  histThumb: { width: 54, height: 54, borderRadius: 14 },
  histTitle: { fontSize: 14.5, color: '#142A10', fontFamily: 'Sora_700Bold' },
  histSub: { fontSize: 12.5, color: '#536052', fontFamily: 'Manrope_500Medium' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
