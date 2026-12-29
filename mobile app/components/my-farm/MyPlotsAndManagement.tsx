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
import { LinearGradient } from 'expo-linear-gradient';
import {
  AvailableLayersIcon,
  ChevronRightIcon,
  CropCycleRefreshIcon,
  CultivatedSproutIcon,
  DiaryBookIcon,
  FinanceCoinIcon,
  InventoryBoxIcon,
  MapPinOutlineIcon,
  PassportCardIcon,
  TotalLandIcon,
  WaterDropIcon,
} from './MyFarmIcons';
import type { PhysicalPlotRecord } from '../../types/plot';
import type { CultivationCycle } from '../../services/farmModulesService';

const PLOT_FALLBACK_IMAGE = require('../../assets/images/onboarding/farm-location/farm-landscape.webp');

const MGMT_IMAGES = {
  passport: require('../../assets/images/my-farm/management/digital-passport.webp'),
  crops: require('../../assets/images/my-farm/management/crops-harvest.webp'),
  soil: require('../../assets/images/my-farm/management/soil-nutrition.webp'),
  water: require('../../assets/images/my-farm/management/water-irrigation.webp'),
  finances: require('../../assets/images/my-farm/management/finances-labour.webp'),
  inventory: require('../../assets/images/my-farm/management/inventory-stock.webp'),
  diary: require('../../assets/images/my-farm/management/farm-diary.webp'),
  rotation: require('../../assets/images/my-farm/management/memory-rotation.webp'),
};

export function AllFarmsShortcutRow({
  label,
  count,
  onPress,
  isTamil = false,
}: {
  label: string;
  count: number;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.allFarmsRow, pressed && styles.rowPressed]}
      accessibilityRole="button"
    >
      <View style={styles.allFarmsLeft}>
        <View style={styles.allFarmsIconBox}>
          <TotalLandIcon size={18} color="#164521" />
        </View>
        <Text style={[styles.allFarmsLabel, isTamil && styles.tamilBold]}>{label}</Text>
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{count}</Text>
        </View>
      </View>
      <ChevronRightIcon size={18} color="#164521" />
    </Pressable>
  );
}

interface MyPlotsSectionProps {
  plots: PhysicalPlotRecord[];
  activeCycles: CultivationCycle[];
  isTamil: boolean;
  labels: {
    sectionTitle: string;
    viewMap: string;
    managePlots: string;
    addPlot: string;
    emptyTitle: string;
    emptySubtitle: string;
    noActiveCrop: string;
    viewDetails: string;
    unitAcres: string;
  };
  onViewMap: () => void;
  onManagePlots: () => void;
  onAddPlot: () => void;
  onPressPlot: (plotId: string) => void;
}

export function MyPlotsSection({
  plots,
  activeCycles,
  isTamil,
  labels,
  onViewMap,
  onManagePlots,
  onAddPlot,
  onPressPlot,
}: MyPlotsSectionProps) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(268, Math.max(216, Math.round(width * 0.68)));

  return (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <CultivatedSproutIcon size={18} color="#164521" />
          <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
            {`${labels.sectionTitle} (${plots.length})`}
          </Text>
        </View>

        <View style={styles.sectionActions}>
          <Pressable
            onPress={onViewMap}
            style={({ pressed }) => [styles.outlinePill, pressed && styles.rowPressed]}
            accessibilityRole="button"
          >
            <MapPinOutlineIcon size={14} color="#164521" />
            <Text style={[styles.outlinePillText, isTamil && styles.tamilBold]}>
              {labels.viewMap}
            </Text>
          </Pressable>
          <Pressable
            onPress={onManagePlots}
            style={({ pressed }) => [styles.primaryMiniPill, pressed && { opacity: 0.9 }]}
            accessibilityRole="button"
          >
            <Text style={[styles.primaryMiniPillText, isTamil && styles.tamilBold]}>
              {labels.managePlots}
            </Text>
          </Pressable>
        </View>
      </View>

      {plots.length === 0 ? (
        <View style={styles.emptyPlotCard}>
          <Image
            source={PLOT_FALLBACK_IMAGE}
            style={styles.emptyPlotImage}
            contentFit="cover"
          />
          <View style={styles.emptyPlotBody}>
            <Text style={[styles.emptyPlotTitle, isTamil && styles.tamilBold]}>
              {labels.emptyTitle}
            </Text>
            <Text style={[styles.emptyPlotSub, isTamil && styles.tamilBody]}>
              {labels.emptySubtitle}
            </Text>
            <Pressable
              onPress={onAddPlot}
              style={({ pressed }) => [styles.emptyAddBtn, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
            >
              <Text style={[styles.emptyAddBtnText, isTamil && styles.tamilBold]}>
                + {labels.addPlot}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.plotsScrollRow}
        >
          {plots.map((plot, index) => {
            const plotCycle = activeCycles.find((c) => c.plotId === plot.plotId) || null;
            const plotCode = `P${String(index + 1).padStart(2, '0')}`;
            return (
              <Pressable
                key={plot.plotId}
                onPress={() => onPressPlot(plot.plotId)}
                style={({ pressed }) => [
                  styles.plotCard,
                  { width: cardWidth },
                  pressed && styles.rowPressed,
                ]}
                accessibilityRole="button"
              >
                <View style={styles.plotImageWrap}>
                  <Image
                    source={PLOT_FALLBACK_IMAGE}
                    style={styles.plotImage}
                    contentFit="cover"
                  />
                  <View style={styles.plotCodeBadge}>
                    <Text style={styles.plotCodeText}>{plotCode}</Text>
                  </View>
                </View>

                <View style={styles.plotBody}>
                  <Text
                    numberOfLines={1}
                    style={[styles.plotName, isTamil && styles.tamilBold]}
                  >
                    {plot.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.plotCrop, isTamil && styles.tamilBody]}
                  >
                    {plotCycle ? plotCycle.cropName : labels.noActiveCrop}
                  </Text>

                  <View style={styles.plotStatusPill}>
                    <Text
                      numberOfLines={1}
                      style={[styles.plotStatusText, isTamil && styles.tamilBold]}
                    >
                      {plotCycle ? plotCycle.stage : plot.status}
                    </Text>
                  </View>

                  <View style={styles.plotFooter}>
                    <Text style={styles.plotMeta}>
                      {`${plot.canonicalAreaAcres.toFixed(2)} ${labels.unitAcres}`}
                    </Text>
                    {plot.irrigationConfig?.method ? (
                      <Text numberOfLines={1} style={styles.plotMeta}>
                        {plot.irrigationConfig.method}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

export type ManagementRouteKey =
  | 'passport'
  | 'crops'
  | 'soil'
  | 'water'
  | 'finances'
  | 'inventory'
  | 'diary'
  | 'rotation';

interface FarmManagementGridProps {
  sectionTitle: string;
  isTamil: boolean;
  onSelectModule: (route: ManagementRouteKey) => void;
}

export function FarmManagementGrid({
  sectionTitle,
  isTamil,
  onSelectModule,
}: FarmManagementGridProps) {
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 340 || fontScale > 1.35;

  const cards: Array<{
    key: ManagementRouteKey;
    image: number;
    title: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'passport',
      image: MGMT_IMAGES.passport,
      title: isTamil ? 'டிஜிட்டல் கடவுச்சீட்டு' : 'Digital Passport',
      description: isTamil ? 'முழுப் பிரிவு வரலாறு' : 'Complete plot history',
      icon: <PassportCardIcon size={17} color="#164521" />,
    },
    {
      key: 'crops',
      image: MGMT_IMAGES.crops,
      title: isTamil ? 'பயிர் & அறுவடை' : 'Crops & Harvest',
      description: isTamil ? 'சாகுபடி & மகசூல்' : 'Cultivation & yields',
      icon: <CultivatedSproutIcon size={17} color="#164521" />,
    },
    {
      key: 'soil',
      image: MGMT_IMAGES.soil,
      title: isTamil ? 'மண் வளம்' : 'Soil Nutrition',
      description: isTamil ? 'பரிசோதனை & சத்துகள்' : 'Soil tests & nutrients',
      icon: <AvailableLayersIcon size={17} color="#164521" />,
    },
    {
      key: 'water',
      image: MGMT_IMAGES.water,
      title: isTamil ? 'நீர் & நீர்ப்பாசனம்' : 'Water & Irrigation',
      description: isTamil ? 'பாசனம் & நீர் அளவு' : 'Irrigation & water use',
      icon: <WaterDropIcon size={17} color="#164521" />,
    },
    {
      key: 'finances',
      image: MGMT_IMAGES.finances,
      title: isTamil ? 'நிதி & கூலி' : 'Finances & Labour',
      description: isTamil ? 'வருவாய் & செலவுகள்' : 'Income & expenses',
      icon: <FinanceCoinIcon size={17} color="#164521" />,
    },
    {
      key: 'inventory',
      image: MGMT_IMAGES.inventory,
      title: isTamil ? 'இருப்பு & சரக்கு' : 'Inventory & Stock',
      description: isTamil ? 'விதை & சரக்கு இருப்பு' : 'Inputs & stock',
      icon: <InventoryBoxIcon size={17} color="#164521" />,
    },
    {
      key: 'diary',
      image: MGMT_IMAGES.diary,
      title: isTamil ? 'பண்ணை நாட்குறிப்பு' : 'Farm Diary',
      description: isTamil ? 'தினசரி குறிப்பு & படம்' : 'Daily notes & photos',
      icon: <DiaryBookIcon size={17} color="#164521" />,
    },
    {
      key: 'rotation',
      image: MGMT_IMAGES.rotation,
      title: isTamil ? 'நினைவகம் & சுழற்சி' : 'Memory & Rotation',
      description: isTamil ? 'பயிர் வரலாறு & திட்டம்' : 'Crop history & planning',
      icon: <CropCycleRefreshIcon size={17} color="#164521" />,
    },
  ];

  const rows: Array<typeof cards> = [];
  if (singleColumn) {
    for (const c of cards) rows.push([c]);
  } else {
    for (let i = 0; i < cards.length; i += 2) {
      rows.push(cards.slice(i, i + 2));
    }
  }

  return (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionTitleWrap}>
        <AvailableLayersIcon size={18} color="#164521" />
        <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
          {sectionTitle}
        </Text>
      </View>

      <View style={styles.mgmtRows}>
        {rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.mgmtRow}>
            {row.map((card) => (
              <Pressable
                key={card.key}
                onPress={() => onSelectModule(card.key)}
                style={({ pressed }) => [
                  styles.mgmtCard,
                  pressed && { opacity: 0.94 },
                ]}
                accessibilityRole="button"
              >
                <Image
                  source={card.image}
                  style={styles.mgmtBg}
                  contentFit="cover"
                />
                <LinearGradient
                  colors={[
                    'rgba(14, 34, 18, 0.0)',
                    'rgba(14, 34, 18, 0.55)',
                    'rgba(14, 34, 18, 0.94)',
                  ]}
                  locations={[0.28, 0.58, 1]}
                  style={styles.mgmtGradient}
                />
                <View style={styles.mgmtOverlay}>
                  <View style={styles.mgmtTopRow}>
                    <View style={styles.mgmtIconBox}>{card.icon}</View>
                    <View style={styles.mgmtArrowPill}>
                      <ChevronRightIcon size={13} color="#FFFFFF" />
                    </View>
                  </View>
                  <Text style={[styles.mgmtTitle, isTamil && styles.tamilBold]}>
                    {card.title}
                  </Text>
                  <Text style={[styles.mgmtDesc, isTamil && styles.tamilBody]}>
                    {card.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  allFarmsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 52,
  },
  rowPressed: {
    backgroundColor: '#F7FAF4',
  },
  allFarmsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  allFarmsIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  allFarmsLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: '#142A10',
  },
  countPill: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  countPillText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  outlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 999,
    paddingHorizontal: 11,
    minHeight: 38,
  },
  outlinePillText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: '#164521',
  },
  primaryMiniPill: {
    backgroundColor: '#164521',
    borderRadius: 999,
    paddingHorizontal: 13,
    minHeight: 38,
    justifyContent: 'center',
  },
  primaryMiniPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  emptyPlotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  emptyPlotImage: {
    width: '100%',
    height: 116,
  },
  emptyPlotBody: {
    padding: 16,
    gap: 6,
  },
  emptyPlotTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  emptyPlotSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#536052',
  },
  emptyAddBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#08752B',
    borderRadius: 999,
    paddingHorizontal: 18,
    minHeight: 48,
    justifyContent: 'center',
  },
  emptyAddBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  plotsScrollRow: {
    gap: 12,
    paddingRight: 6,
  },
  plotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    overflow: 'hidden',
  },
  plotImageWrap: {
    position: 'relative',
    height: 92,
  },
  plotImage: {
    width: '100%',
    height: '100%',
  },
  plotCodeBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(20, 42, 16, 0.85)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  plotCodeText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 11,
    color: '#FFFFFF',
  },
  plotBody: {
    padding: 12,
    gap: 5,
  },
  plotName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#142A10',
  },
  plotCrop: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
  },
  plotStatusPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  plotStatusText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
    textTransform: 'capitalize',
  },
  plotFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  plotMeta: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#164521',
    textTransform: 'capitalize',
  },
  mgmtRows: {
    gap: 10,
  },
  mgmtRow: {
    flexDirection: 'row',
    gap: 10,
  },
  mgmtCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 132,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#164521',
    justifyContent: 'flex-end',
  },
  mgmtBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mgmtGradient: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  mgmtOverlay: {
    padding: 10,
    gap: 2,
  },
  mgmtTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  mgmtIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mgmtArrowPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mgmtTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  mgmtDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    lineHeight: 15,
    color: 'rgba(255,255,255,0.88)',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
