import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import {
  TOOLS_COLORS,
  ToolEmptyState,
  ToolErrorState,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolSecondaryButton,
} from './ToolsShared';
import { isCropAiScanSupported } from '../../services/toolsDiseaseService';
import type { ActiveFarmCropItem } from '../../hooks/useActiveFarmCrops';
import type { FarmRecord } from '../../types/location';

interface ActiveFarmCropSelectorProps {
  farms: FarmRecord[];
  activeFarmId: string | null;
  onSelectFarm: (farmId: string) => void;
  activeCrops: ActiveFarmCropItem[];
  selectedCycleId: string | null;
  onSelectCrop: (cycleId: string) => void;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  isTamil?: boolean;
  emptyActionLabel?: string;
  showAiSupportBadge?: boolean;
}

function formatPlantedShort(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ActiveFarmCropSelector({
  farms,
  activeFarmId,
  onSelectFarm,
  activeCrops,
  selectedCycleId,
  onSelectCrop,
  isLoading,
  error,
  onRetry,
  isTamil = false,
  showAiSupportBadge = false,
}: ActiveFarmCropSelectorProps) {
  const router = useRouter();

  return (
    <View style={styles.wrap}>
      {farms.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.farmRow}
        >
          {farms.map((farm) => {
            const active = farm.farmId === activeFarmId;
            return (
              <Pressable
                key={farm.farmId}
                onPress={() => onSelectFarm(farm.farmId)}
                style={[styles.farmChip, active && styles.farmChipActive]}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.farmChipText,
                    active && styles.farmChipTextActive,
                    isTamil && styles.tamilText,
                  ]}
                >
                  {farm.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {isLoading ? (
        <ToolLoadingState
          message={
            isTamil
              ? 'பண்ணை பயிர் விவரங்கள் ஏற்றப்படுகின்றன...'
              : 'Loading active crops from My Farm...'
          }
        />
      ) : error ? (
        <View style={styles.stateWrap}>
          <ToolErrorState
            title={
              isTamil
                ? 'பயிர் விவரங்களை ஏற்ற முடியவில்லை'
                : 'Could not load farm crops'
            }
            body={error}
            isTamil={isTamil}
          />
          <ToolSecondaryButton
            label={isTamil ? 'மீண்டும் முயற்சிக்கவும்' : 'Retry'}
            onPress={onRetry}
            isTamil={isTamil}
          />
        </View>
      ) : activeCrops.length === 0 ? (
        <View style={styles.emptyCard}>
          <ToolEmptyState
            title={
              isTamil ? 'செயலில் உள்ள பயிர்கள் இல்லை.' : 'No active crops found.'
            }
            body={
              isTamil
                ? 'பயிர் நோய் கணிப்பைத் தொடங்க எனது பண்ணையில் ஒரு பயிரைச் சேர்க்கவும்.'
                : 'Add a crop to My Farm to start crop disease prediction.'
            }
            isTamil={isTamil}
          />
          <ToolPrimaryButton
            label={isTamil ? '+ பயிர் சேர்க்க' : '+ Add Crop'}
            onPress={() =>
              router.push({
                pathname: '/my-farm/add-crop',
                params: activeFarmId ? { farmId: activeFarmId } : undefined,
              } as never)
            }
            isTamil={isTamil}
          />
        </View>
      ) : (
        <View style={styles.cardsList}>
          {activeCrops.map((crop) => {
            const selected = crop.cycleId === selectedCycleId;
            const aiSupported = isCropAiScanSupported(crop.cropName);
            const statusText =
              crop.status === 'harvesting'
                ? isTamil
                  ? 'அறுவடை நிலை'
                  : 'Harvesting'
                : isTamil
                  ? 'செயலில்'
                  : 'Active';

            return (
              <Pressable
                key={crop.cycleId}
                onPress={() => onSelectCrop(crop.cycleId)}
                style={[styles.cropCard, selected && styles.cropCardSelected]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Image
                  source={crop.imageSource}
                  style={styles.cropImage}
                  contentFit="cover"
                />

                <View style={styles.cropBody}>
                  <View style={styles.titleRow}>
                    <Text
                      style={[styles.cropTitle, isTamil && styles.tamilText]}
                      numberOfLines={1}
                    >
                      {isTamil ? crop.cropNameTa : crop.cropName}
                    </Text>
                    <View style={styles.statusPill}>
                      <Text
                        style={[styles.statusText, isTamil && styles.tamilText]}
                      >
                        {statusText}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    {crop.fieldName ? (
                      <Text
                        style={[styles.metaText, isTamil && styles.tamilText]}
                        numberOfLines={1}
                      >
                        {crop.fieldName}
                      </Text>
                    ) : null}
                    {crop.fieldName && crop.stageLabel ? (
                      <Text style={styles.metaDot}>•</Text>
                    ) : null}
                    {crop.stageLabel ? (
                      <Text
                        style={[styles.stageText, isTamil && styles.tamilText]}
                        numberOfLines={1}
                      >
                        {crop.stageLabel}
                      </Text>
                    ) : null}
                  </View>

                  {crop.variety || crop.plantingDate || showAiSupportBadge ? (
                    <Text style={styles.subMeta} numberOfLines={1}>
                      {[
                        crop.variety,
                        crop.plantingDate
                          ? `${isTamil ? 'நடவு' : 'Planted'} ${formatPlantedShort(
                              crop.plantingDate
                            )}`
                          : null,
                        showAiSupportBadge
                          ? aiSupported
                            ? isTamil
                              ? 'AI ஸ்கேன் தயார்'
                              : 'AI Scan Ready'
                            : isTamil
                              ? 'AI ஸ்கேன் இல்லை'
                              : 'AI Scan Unavailable'
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[styles.radioOuter, selected && styles.radioOuterSelected]}
                >
                  {selected ? <Text style={styles.checkMark}>✓</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  farmRow: { gap: 8, paddingVertical: 2 },
  farmChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: TOOLS_COLORS.white,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
  },
  farmChipActive: {
    backgroundColor: TOOLS_COLORS.primary,
    borderColor: TOOLS_COLORS.primary,
  },
  farmChipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: TOOLS_COLORS.textPrimary,
  },
  farmChipTextActive: { color: TOOLS_COLORS.white },
  stateWrap: { gap: 10 },
  emptyCard: { gap: 10 },
  cardsList: { gap: 10 },
  cropCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: TOOLS_COLORS.border,
    padding: 10,
    gap: 12,
  },
  cropCardSelected: {
    borderColor: TOOLS_COLORS.primary,
    backgroundColor: '#F3F9EE',
  },
  cropImage: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: TOOLS_COLORS.lightGreen,
  },
  cropBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cropTitle: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: TOOLS_COLORS.textPrimary,
  },
  statusPill: {
    backgroundColor: TOOLS_COLORS.lightGreen,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 10.5,
    color: TOOLS_COLORS.primary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  metaText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TOOLS_COLORS.textPrimary,
  },
  metaDot: {
    fontSize: 12,
    color: TOOLS_COLORS.textSecondary,
  },
  stageText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TOOLS_COLORS.secondary,
  },
  subMeta: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: TOOLS_COLORS.textSecondary,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#BCC9BA',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: TOOLS_COLORS.white,
  },
  radioOuterSelected: {
    borderColor: TOOLS_COLORS.primary,
    backgroundColor: TOOLS_COLORS.primary,
  },
  checkMark: {
    color: TOOLS_COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  tamilText: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
