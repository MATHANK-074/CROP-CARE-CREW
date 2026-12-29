import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { BackArrowIcon } from '../profile/ProfileIcons';
import { LayersIcon, LocationPinIcon, PlusIcon } from '../home/HomeIcons';
import { TotalLandIcon } from '../my-farm/MyFarmIcons';

const MY_FARM_HERO_BG = require('../../assets/images/my-farm/my-farm-background.webp');
const GENERIC_FARM_COVER = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');

function MoreDotsIcon({ size = 18, color = '#142A10' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="5.5" r="1.8" fill={color} />
      <Circle cx="12" cy="12" r="1.8" fill={color} />
      <Circle cx="12" cy="18.5" r="1.8" fill={color} />
    </Svg>
  );
}

interface MyFarmsHeroHeaderProps {
  title: string;
  subtitle: string;
  addFarmLabel: string;
  onBack: () => void;
  onAddFarm: () => void;
  isTamil?: boolean;
}

export function MyFarmsHeroHeader({
  title,
  subtitle,
  addFarmLabel,
  onBack,
  onAddFarm,
  isTamil = false,
}: MyFarmsHeroHeaderProps) {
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
          'rgba(255,255,255,0.92)',
          'rgba(255,255,255,0.68)',
          'rgba(255,255,255,0.12)',
        ]}
        start={{ x: 0, y: 0.25 }}
        end={{ x: 0.92, y: 0.55 }}
        style={styles.heroBg}
      />
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.84)',
          'rgba(255,255,255,0.0)',
          'rgba(255,255,255,0.0)',
          '#FFFFFF',
        ]}
        locations={[0, 0.28, 0.70, 1]}
        style={styles.heroBg}
      />

      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <BackArrowIcon size={20} color="#142A10" />
        </Pressable>

        <Pressable
          onPress={onAddFarm}
          style={styles.headerAddBtn}
          accessibilityRole="button"
        >
          <PlusIcon size={16} color="#FFFFFF" />
          <Text style={[styles.headerAddText, isTamil && styles.tamilBold]}>
            {addFarmLabel}
          </Text>
        </Pressable>
      </View>

      <View style={styles.heroTitleBlock}>
        <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.heroSubtitle, isTamil && styles.tamilBody]}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

interface MyFarmsSummaryRowProps {
  totalFarmsLabel: string;
  totalFarmsValue: string;
  totalLandLabel: string;
  totalLandValue: string;
  incompleteNote?: string | null;
  isTamil?: boolean;
}

export function MyFarmsSummaryRow({
  totalFarmsLabel,
  totalFarmsValue,
  totalLandLabel,
  totalLandValue,
  incompleteNote,
  isTamil = false,
}: MyFarmsSummaryRowProps) {
  return (
    <View style={styles.summaryWrap}>
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryIconBox}>
            <LayersIcon size={19} color="#164521" />
          </View>
          <View style={styles.summaryTextCol}>
            <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
              {totalFarmsLabel}
            </Text>
            <Text style={[styles.summaryValue, isTamil && styles.tamilBold]}>
              {totalFarmsValue}
            </Text>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryIconBox}>
            <TotalLandIcon size={19} color="#164521" />
          </View>
          <View style={styles.summaryTextCol}>
            <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
              {totalLandLabel}
            </Text>
            <Text style={[styles.summaryValue, isTamil && styles.tamilBold]}>
              {totalLandValue}
            </Text>
          </View>
        </View>
      </View>

      {incompleteNote ? (
        <Text style={[styles.incompleteNote, isTamil && styles.tamilBody]}>
          {incompleteNote}
        </Text>
      ) : null}
    </View>
  );
}

interface FarmListCardProps {
  name: string;
  locationLabel: string;
  areaLabel: string;
  ownershipLabel: string;
  coverImageUrl?: string | null;
  isActive: boolean;
  isDefault?: boolean;
  activeBadgeLabel: string;
  defaultBadgeLabel?: string;
  viewFarmLabel: string;
  switchFarmLabel: string;
  onViewFarm: () => void;
  onSwitchFarm: () => void;
  onMorePress: () => void;
  isTamil?: boolean;
}

export function FarmListCard({
  name,
  locationLabel,
  areaLabel,
  ownershipLabel,
  coverImageUrl,
  isActive,
  isDefault = false,
  activeBadgeLabel,
  defaultBadgeLabel,
  viewFarmLabel,
  switchFarmLabel,
  onViewFarm,
  onSwitchFarm,
  onMorePress,
  isTamil = false,
}: FarmListCardProps) {
  return (
    <View style={[styles.farmCard, isActive && styles.farmCardActive]}>
      <View style={styles.coverWrap}>
        <Image
          source={coverImageUrl ? { uri: coverImageUrl } : GENERIC_FARM_COVER}
          style={styles.coverImage}
          contentFit="cover"
        />
      </View>

      <View style={styles.cardBody}>
        <View style={styles.cardTopRow}>
          <View style={styles.coverBadgesRow}>
            {isActive ? (
              <View style={styles.activePill}>
                <View style={styles.activeDot} />
                <Text style={[styles.activePillText, isTamil && styles.tamilBold]}>
                  {activeBadgeLabel}
                </Text>
              </View>
            ) : null}
            {isDefault && defaultBadgeLabel ? (
              <View style={styles.defaultPill}>
                <Text style={[styles.defaultPillText, isTamil && styles.tamilBold]}>
                  {defaultBadgeLabel}
                </Text>
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={onMorePress}
            style={styles.moreButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Farm options"
          >
            <MoreDotsIcon size={17} color="#142A10" />
          </Pressable>
        </View>

        <Text style={[styles.farmName, isTamil && styles.tamilBold]} numberOfLines={2}>
          {name}
        </Text>

        <View style={styles.locationRow}>
          <LocationPinIcon size={13} color="#164521" />
          <Text style={[styles.locationText, isTamil && styles.tamilBody]} numberOfLines={1}>
            {locationLabel}
          </Text>
        </View>

        <Text style={[styles.metaLineText, isTamil && styles.tamilBody]} numberOfLines={1}>
          {areaLabel} · {ownershipLabel}
        </Text>

        <View style={styles.actionRow}>
          <Pressable
            onPress={onViewFarm}
            style={[styles.primaryActionBtn, !isActive && styles.flexBtn]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.primaryActionText, isTamil && styles.tamilBold]}
              numberOfLines={1}
            >
              {viewFarmLabel}
            </Text>
          </Pressable>

          {!isActive ? (
            <Pressable
              onPress={onSwitchFarm}
              style={[styles.secondaryActionBtn, styles.flexBtn]}
              accessibilityRole="button"
            >
              <Text
                style={[styles.secondaryActionText, isTamil && styles.tamilBold]}
                numberOfLines={1}
              >
                {switchFarmLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroWrap: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingBottom: 26,
    overflow: 'hidden',
    gap: 14,
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  headerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 44,
  },
  headerAddText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  heroTitleBlock: {
    paddingRight: 56,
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
  summaryWrap: {
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  summaryIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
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
    color: '#536052',
  },
  summaryValue: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  incompleteNote: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#536052',
    paddingHorizontal: 4,
  },
  farmCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 148,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 11,
    gap: 11,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  farmCardActive: {
    borderColor: '#164521',
    borderWidth: 1.5,
  },
  coverWrap: {
    width: '30%',
    minWidth: 92,
    maxWidth: 116,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#EDF6E5',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  coverBadgesRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    minWidth: 0,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  defaultPill: {
    backgroundColor: '#E3F2C9',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  defaultPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10.5,
    color: '#142A10',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#08752B',
  },
  activePillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10.5,
    color: '#164521',
  },
  moreButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F6FAF3',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    gap: 4,
  },
  farmName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17.5,
    lineHeight: 22,
    color: '#142A10',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationText: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: '#536052',
  },
  metaLineText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
    color: '#164521',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  flexBtn: {
    flex: 1,
  },
  primaryActionBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 48,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#C5D8BC',
    borderRadius: 999,
    minHeight: 48,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#164521',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
