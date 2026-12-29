import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../profile/ProfileIcons';
import { resolveProfileImageUrl } from '../../../services/profilePhotoService';
import type { CowRecord } from '../../../services/livestockService';

export const V1_COLORS = {
  primaryForest: '#19492C',
  secondaryGreen: '#367B4C',
  pageBg: '#F6F8F4',
  cardBg: '#FFFFFF',
  primaryText: '#17251C',
  secondaryText: '#536052',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  critical: '#DC2626',
  criticalBg: '#FEE2E2',
  softGreen: '#EDF5EA',
  border: '#DCE6D8',
};

export const V1_ASSETS = {
  livestockHero: require('../../../assets/images/livestock/v1/livestock-hero.webp'),
  herdInventoryBg: require('../../../assets/images/livestock/v1/herd-inventory-bg.webp'),
  feedInventoryBg: require('../../../assets/images/livestock/v1/feed-inventory-bg.webp'),
  cattleProfileBg: require('../../../assets/images/livestock/v1/cattle-profile-bg.webp'),
  reproductionBg: require('../../../assets/images/livestock/v1/reproduction-bg.webp'),
  cattleCareBg: require('../../../assets/images/livestock/v1/cattle-care-bg.webp'),
  greenFodder: require('../../../assets/images/livestock/v1/green-fodder.webp'),
  dryFodder: require('../../../assets/images/livestock/v1/dry-fodder.webp'),
  concentrateFeed: require('../../../assets/images/livestock/v1/concentrate-feed.webp'),
  mineralMixture: require('../../../assets/images/livestock/v1/mineral-mixture.webp'),
  newbornCalf: require('../../../assets/images/livestock/feed/catalogue/newborn-calf.webp'),
  cowPlaceholder1: require('../../../assets/images/livestock/cow-placeholder-01.webp'),
  cowPlaceholder2: require('../../../assets/images/livestock/cow-placeholder-02.webp'),
  cowPlaceholder3: require('../../../assets/images/livestock/cow-placeholder-03.webp'),
};

export const V2_ASSETS = {
  livestockHeroV2: require('../../../assets/images/livestock/v2/livestock-hero-v2.webp'),
  herdInventoryV2: require('../../../assets/images/livestock/v2/herd-inventory-v2.webp'),
  feedInventoryV2: require('../../../assets/images/livestock/v2/feed-inventory-v2.webp'),
  cattleStat: require('../../../assets/images/livestock/v2/cattle-stat.webp'),
  milkCan3d: require('../../../assets/images/livestock/v2/milk-can-3d.webp'),
  careChecklist3d: require('../../../assets/images/livestock/v2/care-checklist-3d.webp'),
  reproductionCalendar3d: require('../../../assets/images/livestock/v2/reproduction-calendar-3d.webp'),
  feedSack3d: require('../../../assets/images/livestock/v2/feed-sack-3d.webp'),
  veterinaryHealth3d: require('../../../assets/images/livestock/v2/veterinary-health-3d.webp'),
  jerseyCalf3d: require('../../../assets/images/livestock/v2/jersey-calf-3d.webp'),
  milkProduction3d: require('../../../assets/images/livestock/v2/milk-production-3d.webp'),
  feedPlan3d: require('../../../assets/images/livestock/v2/feed-plan-3d.webp'),
  farmFinance3d: require('../../../assets/images/livestock/v2/farm-finance-3d.webp'),
};

export const DASHBOARD_ASSETS = {
  recordMilk: require('../../../assets/images/livestock/milk/record-milk.webp'),
  recordFeed: require('../../../assets/images/livestock/dashboard/record-feed.webp'),
  recordHealth: require('../../../assets/images/livestock/health/health-observation.webp'),
  addCattle: require('../../../assets/images/livestock/dashboard/add-cattle.webp'),
  herdInventory: require('../../../assets/images/livestock/dashboard/herd-inventory.webp'),
  feedInventory: require('../../../assets/images/livestock/dashboard/feed-inventory.webp'),
  milkProduction: require('../../../assets/images/livestock/dashboard/milk-production.webp'),
  reproduction: require('../../../assets/images/livestock/dashboard/reproduction.webp'),
  careHistory: require('../../../assets/images/livestock/dashboard/care-history.webp'),
  feedPlans: require('../../../assets/images/livestock/dashboard/feed-plans.webp'),
  incomeExpenses: require('../../../assets/images/livestock/dashboard/income-expenses.webp'),
};

export const MILK_ASSETS = {
  recordMilk: require('../../../assets/images/livestock/milk/record-milk.webp'),
  selectCow: require('../../../assets/images/livestock/milk/select-cow.webp'),
  milkQuantity: require('../../../assets/images/livestock/milk/milk-quantity.webp'),
  milkSuccess: require('../../../assets/images/livestock/milk/milk-success.webp'),
};

export const INVENTORY_ASSETS = {
  hero: require('../../../assets/images/livestock/inventory/feed-inventory-hero.webp'),
  addStock: require('../../../assets/images/livestock/inventory/add-stock.webp'),
  recordUsage: require('../../../assets/images/livestock/inventory/record-usage.webp'),
  greenFodder: require('../../../assets/images/livestock/inventory/green-fodder.webp'),
  dryFodder: require('../../../assets/images/livestock/inventory/dry-fodder.webp'),
  proteinFeed: require('../../../assets/images/livestock/inventory/protein-feed.webp'),
  energyFeed: require('../../../assets/images/livestock/inventory/energy-feed.webp'),
  mineralMixture: require('../../../assets/images/livestock/inventory/mineral-mixture.webp'),
  calfFeed: require('../../../assets/images/livestock/inventory/calf-feed.webp'),
  silage: require('../../../assets/images/livestock/inventory/silage.webp'),
  commercialFeed: require('../../../assets/images/livestock/inventory/commercial-feed.webp'),
  stockTransactions: require('../../../assets/images/livestock/inventory/stock-transactions.webp'),
  stockAlerts: require('../../../assets/images/livestock/inventory/stock-alerts.webp'),
};

export const HEALTH_ASSETS = {
  calfProfile: require('../../../assets/images/livestock/health/calf-profile.webp'),
  healthObservation: require('../../../assets/images/livestock/health/health-observation.webp'),
  vaccination: require('../../../assets/images/livestock/health/vaccination.webp'),
  temperatureCheck: require('../../../assets/images/livestock/health/temperature-check.webp'),
  healthRecord: require('../../../assets/images/livestock/health/health-record.webp'),
  healthyCattle: require('../../../assets/images/livestock/health/healthy-cattle.webp'),
};

export function getAgeAppropriateCattlePhoto(cow?: Partial<CowRecord> | null, index = 0) {
  if (cow?.profile_img) {
    return { uri: resolveProfileImageUrl(cow.profile_img) || cow.profile_img };
  }
  if (cow?.cattleStage === 'newborn_calf' || cow?.cattleStage === 'growing_calf') {
    return V1_ASSETS.newbornCalf;
  }
  const placeholders = [
    V1_ASSETS.cowPlaceholder1,
    V1_ASSETS.cowPlaceholder2,
    V1_ASSETS.cowPlaceholder3,
  ];
  return placeholders[index % placeholders.length];
}

export function V1Header({
  title,
  subtitle,
  onBack,
  rightNode,
  isTamil,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightNode?: React.ReactNode;
  isTamil?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 4 }]}>
      <Pressable
        onPress={onBack}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <BackArrowIcon size={20} color={V1_COLORS.primaryText} />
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
      {rightNode || null}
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
    backgroundColor: V1_COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: V1_COLORS.border,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: V1_COLORS.pageBg,
    borderWidth: 1,
    borderColor: V1_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 20,
    color: V1_COLORS.primaryText,
  },
  headerSub: {
    fontFamily: 'Figtree_400Regular',
    fontSize: 12.5,
    color: V1_COLORS.secondaryText,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
