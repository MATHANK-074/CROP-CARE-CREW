import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import {
  CROP_CATALOGUE,
  NEUTRAL_CROP_PLACEHOLDER,
  getCropImageSource,
} from '../../data/cropCatalogue';
import { CultivatedSproutIcon } from './MyFarmIcons';
import type { CultivationCycle } from '../../services/farmModulesService';

const CROP_FALLBACK_IMG = NEUTRAL_CROP_PLACEHOLDER;

function getDaysAfterPlanting(plantingDate?: string): number | null {
  if (!plantingDate) return null;
  const startMs = Date.parse(plantingDate);
  if (!Number.isFinite(startMs)) return null;
  const diffDays = Math.floor((Date.now() - startMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

function getLifecycleProgress(
  plantingDate?: string,
  expectedHarvestDate?: string | null
): number | null {
  if (!plantingDate || !expectedHarvestDate) return null;
  const startMs = Date.parse(plantingDate);
  const endMs = Date.parse(expectedHarvestDate);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return null;
  }
  const ratio = (Date.now() - startMs) / (endMs - startMs);
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
}

interface MyCropsSectionProps {
  activeCycles: CultivationCycle[];
  farmName: string;
  isTamil: boolean;
  unitAcresLabel: string;
  onViewAll: () => void;
  onAddCrop: () => void;
  onSelectCycle: (cycle: CultivationCycle) => void;
}

export function MyCropsSection({
  activeCycles,
  farmName,
  isTamil,
  unitAcresLabel,
  onViewAll,
  onAddCrop,
  onSelectCycle,
}: MyCropsSectionProps) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(210, Math.max(190, Math.round(width * 0.54)));

  return (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <CultivatedSproutIcon size={18} color="#164521" />
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {`${isTamil ? 'என் பயிர்கள்' : 'My Crops'} (${activeCycles.length})`}
          </Text>
        </View>

        <View style={styles.sectionActions}>
          <Pressable
            onPress={onViewAll}
            style={({ pressed }) => [styles.outlinePill, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={[styles.outlinePillText, isTamil && styles.tamilBold]}>
              {isTamil ? 'அனைத்தையும் பார்' : 'View All'}
            </Text>
          </Pressable>
          <Pressable
            onPress={onAddCrop}
            style={({ pressed }) => [styles.primaryMiniPill, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryMiniPillText, isTamil && styles.tamilBold]}>
              + {isTamil ? 'பயிர் சேர்' : 'Add Crop'}
            </Text>
          </Pressable>
        </View>
      </View>

      {activeCycles.length === 0 ? (
        <View style={styles.emptyCard}>
          <Image
            source={CROP_FALLBACK_IMG}
            style={styles.emptyImage}
            contentFit="cover"
          />
          <View style={styles.emptyBody}>
            <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>
              {isTamil
                ? 'உங்கள் முதல் சாகுபடியைத் தொடங்குங்கள்'
                : 'Start your first cultivation'}
            </Text>
            <Text style={[styles.emptySub, isTamil && styles.tamilBody]}>
              {isTamil
                ? 'வளர்ச்சி, செயல்பாடுகள் மற்றும் அறுவடையைக் கண்காணிக்கப் பயிரைச் சேர்க்கவும்.'
                : 'Add a crop to track its growth, activities and harvest.'}
            </Text>
            <Pressable
              onPress={onAddCrop}
              style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
            >
              <Text style={[styles.emptyBtnText, isTamil && styles.tamilBold]}>
                + {isTamil ? 'பயிர் சேர்' : 'Add Crop'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollRow}
        >
          {activeCycles.map((cycle) => {
            const daysAfterPlanting = getDaysAfterPlanting(cycle.plantingDate);
            const progressPct = getLifecycleProgress(
              cycle.plantingDate,
              cycle.expectedHarvestDate
            );
            const areaText =
              typeof cycle.area === 'number' && Number.isFinite(cycle.area) && cycle.area > 0
                ? `${cycle.area} ${cycle.areaUnit || unitAcresLabel}`
                : isTamil
                ? 'பரப்பளவு பதிவு இல்லை'
                : 'Area not recorded';

            return (
              <Pressable
                key={cycle.cycleId}
                onPress={() => onSelectCycle(cycle)}
                style={({ pressed }) => [
                  styles.cropCard,
                  { width: cardWidth },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <View style={styles.imageWrap}>
                  <Image
                    source={getCropImageSource(cycle.cropName)}
                    style={styles.cropImage}
                    contentFit="cover"
                  />
                  {daysAfterPlanting !== null ? (
                    <View style={styles.dayBadge}>
                      <Text style={styles.dayBadgeText}>
                        {isTamil ? `நாள் ${daysAfterPlanting}` : `Day ${daysAfterPlanting}`}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.cardBody}>
                  <Text
                    numberOfLines={1}
                    style={[styles.cropTitle, isTamil && styles.tamilBold]}
                  >
                    {cycle.cropName}
                    {cycle.variety ? ` • ${cycle.variety}` : ''}
                  </Text>

                  <Text
                    numberOfLines={1}
                    style={[styles.plotMeta, isTamil && styles.tamilBody]}
                  >
                    {`${farmName} • ${areaText}`}
                  </Text>

                  <View style={styles.badgeRow}>
                    <View style={styles.stagePill}>
                      <Text style={[styles.stageText, isTamil && styles.tamilBold]}>
                        {cycle.stage}
                      </Text>
                    </View>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>{cycle.status}</Text>
                    </View>
                  </View>

                  {progressPct !== null ? (
                    <View style={styles.progressWrap}>
                      <View style={styles.progressTrack}>
                        <View
                          style={[styles.progressFill, { width: `${progressPct}%` }]}
                        />
                      </View>
                      <Text style={styles.progressLabel}>{progressPct}%</Text>
                    </View>
                  ) : null}

                  {cycle.expectedHarvestDate ? (
                    <Text numberOfLines={1} style={styles.harvestText}>
                      {`${isTamil ? 'எதிர்பார்க்கப்படும் அறுவடை' : 'Est. Harvest'}: ${new Date(
                        cycle.expectedHarvestDate
                      ).toLocaleDateString()}`}
                    </Text>
                  ) : null}

                  <Text style={[styles.detailsLink, isTamil && styles.tamilBold]}>
                    {isTamil ? 'பயிர் விவரங்களைப் பார் →' : 'View Crop Details →'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionBlock: { gap: 12 },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionHeading: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  outlinePill: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 999,
    paddingHorizontal: 11,
    minHeight: 38,
    justifyContent: 'center',
  },
  outlinePillText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#164521' },
  primaryMiniPill: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 13,
    minHeight: 38,
    justifyContent: 'center',
  },
  primaryMiniPillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  pressed: { backgroundColor: '#F7FAF4' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  emptyImage: { width: '100%', height: 110 },
  emptyBody: { padding: 16, gap: 6 },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, color: '#536052' },
  emptyBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#08752B',
    borderRadius: 999,
    paddingHorizontal: 18,
    minHeight: 48,
    justifyContent: 'center',
  },
  emptyBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 13.5, color: '#FFFFFF' },
  scrollRow: { gap: 10, paddingRight: 6 },
  cropCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
    minHeight: 160,
  },
  imageWrap: { position: 'relative', height: 70 },
  cropImage: { width: '100%', height: '100%' },
  dayBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(20, 42, 16, 0.85)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  dayBadgeText: { fontFamily: 'Sora_700Bold', fontSize: 10.5, color: '#FFFFFF' },
  cardBody: { padding: 8, gap: 3 },
  cropTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, lineHeight: 19, color: '#142A10' },
  plotMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 16, color: '#536052' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stagePill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  stageText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
    textTransform: 'capitalize',
  },
  statusPill: {
    backgroundColor: '#F4F7F3',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: '#536052',
    textTransform: 'capitalize',
  },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  progressTrack: {
    flex: 1,
    height: 4,
    backgroundColor: '#E3ECE0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#08752B', borderRadius: 999 },
  progressLabel: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#164521' },
  harvestText: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  detailsLink: {
    marginTop: 1,
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#08752B',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
