import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../profile/ProfileIcons';
import { BellIcon } from '../../home/HomeIcons';

export const FEED_CATALOGUE_IMAGES = {
  newbornCalf: require('../../../assets/images/livestock/feed/catalogue/newborn-calf.webp'),
  greenFodder: require('../../../assets/images/livestock/feed/catalogue/green-fodder.webp'),
  dryFodder: require('../../../assets/images/livestock/feed/catalogue/dry-fodder.webp'),
  concentrateFeed: require('../../../assets/images/livestock/feed/catalogue/concentrate-feed.webp'),
  calfMilk: require('../../../assets/images/livestock/feed/catalogue/calf-milk.webp'),
  nutritionIntelligence: require('../../../assets/images/livestock/feed/catalogue/nutrition-intelligence.webp'),
};

export function getFeedCategoryPhoto(feedId: string, category: string) {
  if (category === 'green_fodder') return FEED_CATALOGUE_IMAGES.greenFodder;
  if (category === 'dry_fodder') return FEED_CATALOGUE_IMAGES.dryFodder;
  if (category === 'calf_feed') {
    if (feedId === 'calf_starter') return FEED_CATALOGUE_IMAGES.concentrateFeed;
    return FEED_CATALOGUE_IMAGES.calfMilk;
  }
  if (
    category === 'protein_feed' ||
    category === 'energy_feed' ||
    category === 'commercial_feed'
  ) {
    return FEED_CATALOGUE_IMAGES.concentrateFeed;
  }
  return null;
}

export function FeedIngredientPhoto({
  feedId,
  category,
  height = 82,
}: {
  feedId: string;
  category: string;
  height?: number;
}) {
  const photo = getFeedCategoryPhoto(feedId, category);
  if (!photo) {
    return (
      <View
        style={{
          width: '100%',
          height,
          backgroundColor: '#F2F6EF',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <FeedCategoryThumb category={category} size={42} />
      </View>
    );
  }
  return (
    <View style={{ width: '100%', height, overflow: 'hidden', backgroundColor: '#EDF6E5' }}>
      <Image
        source={photo}
        style={{ width: '100%', height: '100%' }}
        contentFit="cover"
        contentPosition="center"
      />
    </View>
  );
}

export function FeedScreenHeader({
  title,
  subtitle,
  onBack,
  onBell,
  isTamil,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  onBell?: () => void;
  isTamil?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
      <Pressable
        onPress={onBack}
        style={styles.iconBtn}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <BackArrowIcon size={20} color="#142A10" />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={[styles.headerTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.headerSub, isTamil && styles.tamilBody]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onBell ? (
        <Pressable
          onPress={onBell}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
        >
          <BellIcon size={20} color="#142A10" />
        </Pressable>
      ) : null}
    </View>
  );
}

export function FeedStepProgress({
  currentStep,
  totalSteps = 5,
  labels,
  isTamil,
}: {
  currentStep: number;
  totalSteps?: number;
  labels?: string[];
  isTamil?: boolean;
}) {
  return (
    <View style={styles.stepWrap}>
      <View style={styles.stepBarRow}>
        {Array.from({ length: totalSteps }).map((_, idx) => {
          const active = idx + 1 <= currentStep;
          return (
            <View
              key={idx}
              style={[styles.stepSeg, active ? styles.stepSegActive : styles.stepSegInactive]}
            />
          );
        })}
      </View>
      {labels && labels[currentStep - 1] ? (
        <Text style={[styles.stepCaption, isTamil && styles.tamilBody]}>
          {currentStep}/{totalSteps} · {labels[currentStep - 1]}
        </Text>
      ) : null}
    </View>
  );
}

export function FeedSummaryGrid({
  items,
  isTamil,
}: {
  items: Array<{ key: string; label: string; value: string; accent?: string }>;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.summaryGrid}>
      {items.map((item) => (
        <View key={item.key} style={styles.summaryCard}>
          <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]} numberOfLines={2}>
            {item.label}
          </Text>
          <Text
            style={[
              styles.summaryValue,
              item.accent ? { color: item.accent } : null,
            ]}
            numberOfLines={1}
          >
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const CATEGORY_COLORS: Record<string, { bg: string; fg: string; short: string }> = {
  green_fodder: { bg: '#EDF6E5', fg: '#08752B', short: 'GF' },
  dry_fodder: { bg: '#FFF4D6', fg: '#92400E', short: 'DF' },
  protein_feed: { bg: '#FDE8E8', fg: '#9B1C1C', short: 'PR' },
  energy_feed: { bg: '#EDF5FF', fg: '#1E40AF', short: 'EN' },
  calf_feed: { bg: '#F3E8FF', fg: '#6B21A8', short: 'CF' },
  silage: { bg: '#E6F4EA', fg: '#164521', short: 'SL' },
  supplement: { bg: '#E0F2FE', fg: '#0369A1', short: 'MN' },
  commercial_feed: { bg: '#F3F4F6', fg: '#374151', short: 'CM' },
};

export function FeedCategoryThumb({
  category,
  size = 42,
}: {
  category: string;
  size?: number;
}) {
  const palette = CATEGORY_COLORS[category] || CATEGORY_COLORS.commercial_feed;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: palette.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: 'Sora_700Bold', fontSize: Math.round(size * 0.32), color: palette.fg }}>
        {palette.short}
      </Text>
    </View>
  );
}

export function FeedStickyActionBar({
  primaryLabel,
  onPrimary,
  primaryDisabled,
  primaryLoading,
  secondaryLabel,
  onSecondary,
  isTamil,
}: {
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
  isTamil?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.stickyBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {secondaryLabel && onSecondary ? (
        <Pressable
          onPress={onSecondary}
          style={styles.secondaryBtn}
          accessibilityRole="button"
        >
          <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]} numberOfLines={1}>
            {secondaryLabel}
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={onPrimary}
        disabled={primaryDisabled || primaryLoading}
        style={[
          styles.primaryBtn,
          secondaryLabel ? { flex: 1.4 } : { flex: 1 },
          (primaryDisabled || primaryLoading) && { opacity: 0.45 },
        ]}
        accessibilityRole="button"
      >
        {primaryLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]} numberOfLines={1}>
            {primaryLabel}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4EA',
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F6FAF3',
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  stepWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, gap: 6 },
  stepBarRow: { flexDirection: 'row', gap: 6 },
  stepSeg: { flex: 1, height: 5, borderRadius: 999 },
  stepSegActive: { backgroundColor: '#08752B' },
  stepSegInactive: { backgroundColor: '#DCE8D6' },
  stepCaption: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  summaryCard: {
    width: '48%',
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 12,
    gap: 4,
  },
  summaryLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#536052' },
  summaryValue: { fontFamily: 'Sora_800ExtraBold', fontSize: 20, color: '#142A10' },
  stickyBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF4EA',
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#08752B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#142A10' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
