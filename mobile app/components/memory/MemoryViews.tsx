import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { getCropImageSource } from '../../data/cropCatalogue';
import type {
  FarmMemoryResponse,
  RotationRecommendationItem,
  RotationRecommendationsResponse,
} from '../../services/farmModulesService';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import { SoilTrendChart } from '../soil/SoilTrendChart';
import { SendArrowIcon, SparkleAiIcon } from './MemoryIcons';

const SEEDLING_IMG = require('../../assets/images/farm-memory/farm-memory-seedling.webp');
const SOIL_IMG = require('../../assets/images/farm-memory/soil-memory.webp');
const DISEASE_IMG = require('../../assets/images/farm-memory/disease-memory.webp');

function getSafeCropImg(cropName: string) {
  const key = cropName.trim().toLowerCase();
  if (!key) return SEEDLING_IMG;
  if (key.includes('onion')) return require('../../assets/images/farm-memory/onion.webp');
  if (key.includes('tomato')) return require('../../assets/images/farm-memory/tomato.webp');
  if (key.includes('groundnut')) return require('../../assets/images/farm-memory/groundnut.webp');
  return getCropImageSource(cropName);
}

// Screen 2 — Cultivation History
export function CultivationHistoryView({
  memory,
  isTamil,
  onOpenCycle,
}: {
  memory: FarmMemoryResponse;
  isTamil: boolean;
  onOpenCycle: (cycleId: string) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [cropFilter, setCropFilter] = useState<string>('all');

  const timeline = memory.cultivationTimeline || [];
  const cropNames = useMemo(
    () => Array.from(new Set(timeline.map((c) => c.cropName).filter(Boolean))),
    [timeline]
  );

  const filtered = timeline.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (cropFilter !== 'all' && c.cropName !== cropFilter) return false;
    return true;
  });

  const statusChips = [
    { key: 'all', en: 'All Crops', ta: 'அனைத்து பயிர்கள்' },
    { key: 'active', en: 'Active', ta: 'நடப்பில்' },
    { key: 'harvesting', en: 'Harvesting', ta: 'அறுவடை' },
    { key: 'completed', en: 'Completed', ta: 'முடிந்தது' },
    { key: 'failed', en: 'Failed', ta: 'தோல்வி' },
    { key: 'cancelled', en: 'Cancelled', ta: 'ரத்து' },
  ];

  return (
    <View style={styles.stack}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {statusChips.map((ch) => (
          <Pressable
            key={ch.key}
            onPress={() => setStatusFilter(ch.key)}
            style={[styles.chip, statusFilter === ch.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, statusFilter === ch.key && styles.chipTextActive]}>
              {isTamil ? ch.ta : ch.en}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {cropNames.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setCropFilter('all')}
            style={[styles.chip, cropFilter === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, cropFilter === 'all' && styles.chipTextActive]}>
              {isTamil ? 'அனைத்து வகைகள்' : 'All Varieties'}
            </Text>
          </Pressable>
          {cropNames.map((cn) => (
            <Pressable
              key={cn}
              onPress={() => setCropFilter(cn)}
              style={[styles.chip, cropFilter === cn && styles.chipActive]}
            >
              <Text style={[styles.chipText, cropFilter === cn && styles.chipTextActive]}>{cn}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {filtered.length === 0 ? (
        <View style={styles.card}>
          <Text style={[styles.muted, isTamil && styles.tamilBody]}>
            {isTamil ? 'பொருந்தும் சாகுபடி வரலாறு இல்லை.' : 'No matching cultivation records found.'}
          </Text>
        </View>
      ) : (
        filtered.map((c) => {
          const startStr = new Date(c.plantingDate).toLocaleDateString('en-US', {
            month: 'short',
            year: 'numeric',
          });
          const endStr = c.actualHarvestDate
            ? new Date(c.actualHarvestDate).toLocaleDateString('en-US', {
                month: 'short',
                year: 'numeric',
              })
            : isTamil
            ? 'நடப்பில்'
            : 'Ongoing';

          return (
            <Pressable
              key={c.cycleId}
              onPress={() => onOpenCycle(c.cycleId)}
              style={styles.historyCard}
            >
              <Image source={getSafeCropImg(c.cropName)} style={styles.historyThumb} contentFit="cover" />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                    {c.cropName}
                    {c.variety ? ` · ${c.variety}` : ''}
                  </Text>
                  <View style={[styles.statusPill, c.status === 'completed' && styles.statusDone]}>
                    <Text style={styles.statusPillText}>{c.status}</Text>
                  </View>
                </View>
                <Text style={styles.muted}>
                  {startStr} – {endStr} · {c.canonicalAreaAcres ? `${c.canonicalAreaAcres.toFixed(2)} ac` : '—'}
                </Text>
                <Text style={styles.metaGreen}>
                  {c.harvestCount} {isTamil ? 'அறுவடை' : 'harvests'} · {c.diaryEntryCount}{' '}
                  {isTamil ? 'நாட்குறிப்பு' : 'diary'}
                  {c.totalYieldQty > 0 ? ` · ${c.totalYieldQty} kg` : ''}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}
    </View>
  );
}

// Screen 3 & 4 — Crop Rotation Planner & Recommended Next Crops
export function CropRotationPlannerAndRecsView({
  memory,
  recommendations,
  isGenerating,
  isOffline,
  isTamil,
  onGenerate,
  onPlanCrop,
}: {
  memory: FarmMemoryResponse;
  recommendations: RotationRecommendationsResponse | null;
  isGenerating: boolean;
  isOffline: boolean;
  isTamil: boolean;
  onGenerate: (params: {
    sowingMonth: number;
    intendedAreaAcres: number | null;
    waterAvailability: string;
    preferredCategory: string;
    farmingMethod: string | null;
  }) => Promise<void>;
  onPlanCrop: (cropId: string) => void;
}) {
  const ctx = memory.plannerContext;
  const [sowingMonth, setSowingMonth] = useState<number>(new Date().getMonth() + 1);
  const [areaText, setAreaText] = useState<string>(
    memory.farmAreaAcres ? String(memory.farmAreaAcres) : ''
  );
  const [waterAvail, setWaterAvail] = useState<string>(
    ctx?.waterAvailability || 'seasonal'
  );
  const [preferredCategory, setPreferredCategory] = useState<string>('all');
  const [farmingMethod, setFarmingMethod] = useState<string | null>(
    ctx?.farmingMethod || null
  );
  const [selectedRec, setSelectedRec] = useState<RotationRecommendationItem | null>(null);

  const factors = [
    {
      label: isTamil ? 'முந்தைய பயிர்' : 'Previous Crop',
      value: ctx?.previousCrop
        ? `${ctx.previousCrop.cropName} (${ctx.previousCrop.botanicalFamily})`
        : isTamil
        ? 'பதிவு இல்லை'
        : 'Not recorded',
    },
    {
      label: isTamil ? 'மண் நிலை' : 'Soil Status',
      value: ctx?.latestSoilSummary
        ? `pH ${ctx.latestSoilSummary.ph ?? '—'} · N ${ctx.latestSoilSummary.nitrogen ?? '—'}`
        : isTamil
        ? 'பதிவு இல்லை'
        : 'Not recorded',
    },
    {
      label: isTamil ? 'நீர் இருப்பு' : 'Water Availability',
      value: ctx?.waterAvailability?.replace(/_/g, ' ') || (isTamil ? 'பதிவு இல்லை' : 'Not recorded'),
    },
    {
      label: isTamil ? 'மாவட்டம் / மண்டலம்' : 'District / Zone',
      value: ctx?.agroClimaticZone || ctx?.district || (isTamil ? 'பதிவு இல்லை' : 'Not recorded'),
    },
    {
      label: isTamil ? 'நோய் வரலாறு' : 'Disease History',
      value: `${ctx?.diseaseCount ?? 0} ${isTamil ? 'பதிவுகள்' : 'recorded'}`,
    },
    {
      label: isTamil ? 'விவசாய முறை' : 'Farming Method',
      value: ctx?.farmingMethod?.replace(/_/g, ' ') || (isTamil ? 'பதிவு இல்லை' : 'Not recorded'),
    },
  ];

  const months = [
    { m: 1, label: 'Jan' },
    { m: 2, label: 'Feb' },
    { m: 3, label: 'Mar' },
    { m: 6, label: 'Jun' },
    { m: 7, label: 'Jul' },
    { m: 10, label: 'Oct' },
    { m: 11, label: 'Nov' },
    { m: 12, label: 'Dec' },
  ];

  return (
    <View style={styles.stack}>
      <View style={styles.plannerHero}>
        <Image source={SEEDLING_IMG} style={styles.plannerHeroImg} contentFit="cover" />
        <View style={styles.plannerHeroBody}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'பயிர் சுழற்சி திட்டமிடுதல்' : 'Crop Rotation Planner'}
          </Text>
          <Text style={[styles.muted, isTamil && styles.tamilBody]}>
            {isTamil
              ? 'உங்கள் பண்ணை வரலாறு மற்றும் வேளாண் விதிகளின் அடிப்படையில் அடுத்த பயிர் பரிந்துரை.'
              : 'Evidence-based next season suggestions using your farm history.'}
          </Text>
        </View>
      </View>

      <View style={styles.factorGrid}>
        {factors.map((f) => (
          <View key={f.label} style={styles.factorCard}>
            <Text style={styles.factorLabel}>{f.label}</Text>
            <Text style={styles.factorValue} numberOfLines={2}>
              {f.value}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
          {isTamil ? 'விதைப்பு மாதம் & பரப்பளவு' : 'Planting Month & Area'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {months.map((item) => (
            <Pressable
              key={item.m}
              onPress={() => setSowingMonth(item.m)}
              style={[styles.chip, sowingMonth === item.m && styles.chipActive]}
            >
              <Text style={[styles.chipText, sowingMonth === item.m && styles.chipTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={styles.inputRow}>
          <TextInput
            value={areaText}
            onChangeText={setAreaText}
            keyboardType="decimal-pad"
            style={[styles.input, { flex: 1 }]}
            placeholder={isTamil ? 'பரப்பளவு (ஏக்கர்)' : 'Area (acres)'}
          />
          <Pressable
            onPress={() =>
              setWaterAvail((w) =>
                w === 'year_round' ? 'seasonal' : w === 'seasonal' ? 'limited' : 'year_round'
              )
            }
            style={styles.cyclePillBtn}
          >
            <Text style={styles.cyclePillText}>{waterAvail.replace(/_/g, ' ')}</Text>
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {[
            { key: 'all', en: 'All Categories', ta: 'அனைத்தும்' },
            { key: 'vegetable', en: 'Vegetables', ta: 'காய்கறிகள்' },
            { key: 'oilseed', en: 'Oilseeds', ta: 'எண்ணெய் வித்துக்கள்' },
            { key: 'cereal', en: 'Cereals', ta: 'தானியங்கள்' },
            { key: 'millet', en: 'Millets', ta: 'சிறுதானியங்கள்' },
            { key: 'spice', en: 'Spices', ta: 'மசாலா' },
          ].map((cat) => (
            <Pressable
              key={cat.key}
              onPress={() => setPreferredCategory(cat.key)}
              style={[styles.chip, preferredCategory === cat.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, preferredCategory === cat.key && styles.chipTextActive]}>
                {isTamil ? cat.ta : cat.en}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Pressable
          style={[styles.primaryBtn, (isGenerating || isOffline) && { opacity: 0.6 }]}
          disabled={isGenerating}
          onPress={() =>
            onGenerate({
              sowingMonth,
              intendedAreaAcres: areaText.trim() ? Number(areaText) || null : null,
              waterAvailability: waterAvail,
              preferredCategory,
              farmingMethod,
            })
          }
        >
          {isGenerating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
              {isTamil ? 'பயிர் பரிந்துரைகளைப் பெறுக' : 'Get Crop Recommendations'}
            </Text>
          )}
        </Pressable>
      </View>

      {recommendations ? (
        <View style={styles.stack}>
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionHeading, isTamil && styles.tamilBold]}>
              {isTamil ? 'பரிந்துரைக்கப்பட்ட பயிர்கள்' : 'Recommended Next Crops'}
            </Text>
            <Text style={styles.muted}>v{recommendations.ruleVersion}</Text>
          </View>
          {isOffline ? (
            <Text style={styles.staleBanner}>
              {isTamil
                ? `இணைப்பு இல்லை — ${new Date(recommendations.generatedAt).toLocaleDateString()} அன்று சேமிக்கப்பட்ட பரிந்துரைகள்.`
                : `Offline cache — generated on ${new Date(recommendations.generatedAt).toLocaleDateString()}.`}
            </Text>
          ) : null}

          {recommendations.recommendations.map((rec) => {
            const isSupported = rec.assessmentLabel === 'Supported Candidate';
            const isNotRec = rec.assessmentLabel === 'Not Recommended';
            return (
              <Pressable
                key={rec.cropId}
                onPress={() => setSelectedRec(rec)}
                style={styles.recCard}
              >
                <Image
                  source={getSafeCropImg(rec.englishName)}
                  style={styles.recThumb}
                  contentFit="cover"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                      {isTamil ? rec.tamilName : rec.englishName}
                    </Text>
                    <View
                      style={[
                        styles.assessPill,
                        isSupported && styles.assessSupported,
                        isNotRec && styles.assessBlocked,
                      ]}
                    >
                      <Text
                        style={[
                          styles.assessText,
                          isSupported && { color: '#164521' },
                          isNotRec && { color: '#9B2C2C' },
                        ]}
                      >
                        {rec.assessmentLabel}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.muted} numberOfLines={2}>
                    {rec.reasons[0]}
                  </Text>
                  <Text style={styles.metaGreen}>
                    {rec.botanicalFamily} · {rec.durationDays}d · {rec.waterNeed} water
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Modal
        visible={Boolean(selectedRec)}
        animationType="slide"
        onRequestClose={() => setSelectedRec(null)}
      >
        {selectedRec ? (
          <ScrollView style={styles.modalRoot} contentContainerStyle={styles.modalContent}>
            <View style={styles.rowBetween}>
              <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
                {isTamil ? selectedRec.tamilName : selectedRec.englishName}
              </Text>
              <Pressable onPress={() => setSelectedRec(null)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </Pressable>
            </View>
            <Text style={styles.metaGreen}>
              {selectedRec.assessmentLabel} · {selectedRec.botanicalFamily}
            </Text>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isTamil ? 'காரணங்கள்' : 'Why Suggested'}</Text>
              {selectedRec.reasons.map((r, i) => (
                <Text key={i} style={styles.muted}>• {r}</Text>
              ))}
            </View>

            {selectedRec.supportingFarmRecords.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {isTamil ? 'ஆதாரப் பண்ணைப் பதிவுகள்' : 'Supporting Farm Records'}
                </Text>
                {selectedRec.supportingFarmRecords.map((sr, i) => (
                  <Text key={i} style={styles.muted}>• {sr}</Text>
                ))}
              </View>
            ) : null}

            {selectedRec.potentialRisks.length > 0 ? (
              <View style={styles.card}>
                <Text style={[styles.cardTitle, { color: '#9B2C2C' }]}>
                  {isTamil ? 'கவனிக்க வேண்டிய அபாயங்கள்' : 'Potential Risks & Limitations'}
                </Text>
                {selectedRec.potentialRisks.map((rk, i) => (
                  <Text key={i} style={styles.muted}>• {rk}</Text>
                ))}
              </View>
            ) : null}

            {selectedRec.missingInformation.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {isTamil ? 'குறைவான தகவல்கள்' : 'Missing Information'}
                </Text>
                <Text style={styles.muted}>
                  {selectedRec.missingInformation.join(', ').replace(/_/g, ' ')}
                </Text>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{isTamil ? 'வேளாண் ஆதாரம்' : 'Agricultural Evidence'}</Text>
              {selectedRec.evidenceReferences.map((ev, i) => (
                <Text key={i} style={styles.muted}>
                  {ev.source} ({ev.ruleVersion})
                </Text>
              ))}
            </View>

            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                const cid = selectedRec.cropId;
                setSelectedRec(null);
                onPlanCrop(cid);
              }}
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {isTamil ? 'இந்தப் பயிரைத் திட்டமிடு' : 'Plan This Crop'}
              </Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </Modal>
    </View>
  );
}

// Screen 5 — Soil & Nutrient Memory
export function SoilMemoryView({
  memory,
  isTamil,
  onOpenSoilModule,
}: {
  memory: FarmMemoryResponse;
  isTamil: boolean;
  onOpenSoilModule: () => void;
}) {
  const [tab, setTab] = useState<'overview' | 'history' | 'trends'>('overview');
  const tests = memory.soilHistory || [];
  const latest = tests[0] || null;

  return (
    <View style={styles.stack}>
      <View style={styles.plannerHero}>
        <Image source={SOIL_IMG} style={styles.plannerHeroImg} contentFit="cover" />
        <View style={styles.plannerHeroBody}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'மண் & ஊட்டச்சத்து நினைவகம்' : 'Soil & Nutrient Memory'}
          </Text>
          <Text style={styles.muted}>
            {tests.length} {isTamil ? 'மண் பரிசோதனைகள்' : 'recorded soil tests'}
          </Text>
        </View>
      </View>

      <View style={styles.subTabRow}>
        {(['overview', 'history', 'trends'] as const).map((tKey) => (
          <Pressable
            key={tKey}
            onPress={() => setTab(tKey)}
            style={[styles.subTab, tab === tKey && styles.subTabActive]}
          >
            <Text style={[styles.subTabText, tab === tKey && styles.subTabTextActive]}>
              {tKey === 'overview'
                ? isTamil
                  ? 'சுருக்கம்'
                  : 'Overview'
                : tKey === 'history'
                ? isTamil
                  ? 'வரலாறு'
                  : 'History'
                : isTamil
                ? 'போக்கு'
                : 'Trends'}
            </Text>
          </Pressable>
        ))}
      </View>

      {!latest ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            {isTamil ? 'மண் பரிசோதனைப் பதிவுகள் இல்லை.' : 'No soil measurements recorded yet.'}
          </Text>
        </View>
      ) : tab === 'overview' ? (
        <View style={styles.factorGrid}>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>pH</Text>
            <Text style={styles.factorValue}>{latest.ph ?? 'Not recorded'}</Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>Nitrogen (N)</Text>
            <Text style={styles.factorValue}>
              {latest.nitrogenKgHa !== null && latest.nitrogenKgHa !== undefined
                ? `${latest.nitrogenKgHa} ${latest.npkUnit || 'kg/ha'}`
                : 'Not recorded'}
            </Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>Phosphorus (P)</Text>
            <Text style={styles.factorValue}>
              {latest.phosphorusKgHa !== null && latest.phosphorusKgHa !== undefined
                ? `${latest.phosphorusKgHa} ${latest.npkUnit || 'kg/ha'}`
                : 'Not recorded'}
            </Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>Potassium (K)</Text>
            <Text style={styles.factorValue}>
              {latest.potassiumKgHa !== null && latest.potassiumKgHa !== undefined
                ? `${latest.potassiumKgHa} ${latest.npkUnit || 'kg/ha'}`
                : 'Not recorded'}
            </Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>Moisture / EC</Text>
            <Text style={styles.factorValue}>
              {latest.moisturePercent !== undefined && latest.moisturePercent !== null
                ? `${latest.moisturePercent}%`
                : '—'}{' '}
              · {latest.ec ?? '—'} {latest.ecUnit || 'dS/m'}
            </Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>Organic Carbon</Text>
            <Text style={styles.factorValue}>
              {latest.organicCarbon !== undefined && latest.organicCarbon !== null
                ? `${latest.organicCarbon}%`
                : 'Not recorded'}
            </Text>
          </View>
        </View>
      ) : tab === 'history' ? (
        tests.map((st) => (
          <View key={st.testId} style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>
                {new Date(st.sampleDate).toLocaleDateString()}
              </Text>
              <Text style={styles.metaGreen}>{st.source?.replace(/_/g, ' ')}</Text>
            </View>
            <Text style={styles.muted}>
              pH {st.ph ?? '—'} · N {st.nitrogenKgHa ?? '—'} · P {st.phosphorusKgHa ?? '—'} · K{' '}
              {st.potassiumKgHa ?? '—'} ({st.npkUnit || 'kg/ha'})
            </Text>
          </View>
        ))
      ) : (
        <View style={styles.card}>
          <SoilTrendChart tests={tests} metric="ph" isTamil={isTamil} />
        </View>
      )}

      <Pressable style={styles.secondaryBtn} onPress={onOpenSoilModule}>
        <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
          {isTamil ? 'மண் வளப் பிரிவுக்குச் செல்க' : 'View Soil Intelligence'}
        </Text>
      </Pressable>
    </View>
  );
}

// Screen 6 — Disease Memory
export function DiseaseMemoryView({
  memory,
  isTamil,
  onOpenDiagnose,
}: {
  memory: FarmMemoryResponse;
  isTamil: boolean;
  onOpenDiagnose: () => void;
}) {
  const dm = memory.diseaseMemory;
  const records = dm?.records || [];

  return (
    <View style={styles.stack}>
      <View style={styles.plannerHero}>
        <Image source={DISEASE_IMG} style={styles.plannerHeroImg} contentFit="cover" />
        <View style={styles.plannerHeroBody}>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'பயிர் நோய் நினைவகம்' : 'Disease & Pest Memory'}
          </Text>
          <Text style={styles.muted}>
            {dm?.totalDiagnoses ?? 0} {isTamil ? 'பதிவுகள்' : 'recorded observations & alerts'}
          </Text>
        </View>
      </View>

      {records.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            {isTamil
              ? 'இதுவரை நோய் அல்லது பூச்சிப் பதிவுகள் எதுவும் இல்லை.'
              : 'No recorded disease diagnoses or pest issues yet.'}
          </Text>
        </View>
      ) : (
        records.map((rec) => {
          const thumb =
            rec.photos.length > 0
              ? { uri: resolveProfileImageUrl(rec.photos[0]) || rec.photos[0] }
              : DISEASE_IMG;
          return (
            <View key={rec.recordId} style={styles.historyCard}>
              <Image source={thumb} style={styles.historyThumb} contentFit="cover" />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {isTamil && rec.labelTamil ? rec.labelTamil : rec.label}
                  </Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>
                      {rec.sourceType === 'ai_prediction' ? 'AI Alert' : 'Farmer'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.muted} numberOfLines={2}>
                  {rec.description || rec.cropName}
                </Text>
                <Text style={styles.metaGreen}>
                  {rec.cropName} · {new Date(rec.date).toLocaleDateString()}
                </Text>
              </View>
            </View>
          );
        })
      )}

      <Pressable style={styles.primaryBtn} onPress={onOpenDiagnose}>
        <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
          {isTamil ? 'பயிர் நோய் பரிசோதனை' : 'Diagnose Plant'}
        </Text>
      </Pressable>
    </View>
  );
}

// Screen 7 — Seasonal Comparison & Insights
export function SeasonalComparisonView({
  memory,
  isTamil,
}: {
  memory: FarmMemoryResponse;
  isTamil: boolean;
}) {
  const [tab, setTab] = useState<'harvest' | 'finances' | 'water' | 'activities'>('harvest');
  const sc = memory.seasonalComparison;
  const harvestList = sc?.harvest || [];
  const bars = harvestList.filter((h) => h.totalYieldQty > 0).slice(0, 5);
  const maxYield = Math.max(1, ...bars.map((b) => b.totalYieldQty));

  return (
    <View style={styles.stack}>
      <View style={styles.subTabRow}>
        {(
          [
            { key: 'harvest', en: 'Harvest', ta: 'அறுவடை' },
            { key: 'finances', en: 'Finances', ta: 'நிதி' },
            { key: 'water', en: 'Water', ta: 'நீர்' },
            { key: 'activities', en: 'Activities', ta: 'பணிகள்' },
          ] as const
        ).map((tItem) => (
          <Pressable
            key={tItem.key}
            onPress={() => setTab(tItem.key)}
            style={[styles.subTab, tab === tItem.key && styles.subTabActive]}
          >
            <Text style={[styles.subTabText, tab === tItem.key && styles.subTabTextActive]}>
              {isTamil ? tItem.ta : tItem.en}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'harvest' ? (
        harvestList.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.muted}>
              {isTamil ? 'அறுவடை ஒப்பீட்டுத் தரவு இல்லை.' : 'No recorded cultivations to compare yet.'}
            </Text>
          </View>
        ) : (
          <View style={styles.stack}>
            {bars.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {isTamil ? 'பதிவுசெய்யப்பட்ட மகசூல் (kg)' : 'Recorded Harvest Yield (kg)'}
                </Text>
                <Svg width="100%" height={130} viewBox={`0 0 ${Math.max(240, bars.length * 64)} 130`}>
                  {bars.map((b, i) => {
                    const h = Math.max(8, (b.totalYieldQty / maxYield) * 82);
                    const x = 18 + i * 64;
                    const y = 18 + (82 - h);
                    return (
                      <React.Fragment key={b.cycleId}>
                        <Rect x={x} y={y} width={32} height={h} rx={6} fill="#08752B" />
                        <SvgText x={x + 16} y={y - 4} fontSize={10} fontWeight="700" fill="#142A10" textAnchor="middle">
                          {String(b.totalYieldQty)}
                        </SvgText>
                        <SvgText x={x + 16} y={120} fontSize={10} fill="#536052" textAnchor="middle">
                          {b.cropName.slice(0, 8)}
                        </SvgText>
                      </React.Fragment>
                    );
                  })}
                </Svg>
              </View>
            ) : null}
            {harvestList.map((h) => (
              <View key={h.cycleId} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>{h.cropName}</Text>
                  <Text style={styles.metaGreen}>{h.harvestCount} harvests</Text>
                </View>
                <Text style={styles.muted}>
                  Total: {h.totalYieldQty} kg · Area:{' '}
                  {h.canonicalAreaAcres ? `${h.canonicalAreaAcres.toFixed(2)} ac` : '—'}
                  {h.yieldPerAcre ? ` · ${h.yieldPerAcre} kg/ac` : ''}
                </Text>
              </View>
            ))}
          </View>
        )
      ) : null}

      {tab === 'finances' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {isTamil ? 'நிகர பண உபரி (Net Cash Surplus)' : 'Net Cash Surplus'}
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'வருமானம்' : 'Recorded Income'}: ₹{sc?.finances.totalIncomeInr ?? 0}
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'செலவு' : 'Recorded Expenses'}: ₹{sc?.finances.totalExpenseInr ?? 0}
          </Text>
          <Text style={styles.metaGreen}>
            {isTamil ? 'நிகர பண உபரி' : 'Net Cash Surplus'}: ₹{sc?.finances.netCashSurplusInr ?? 0}
            {sc?.finances.cashSurplusPerAcreInr !== null &&
            sc?.finances.cashSurplusPerAcreInr !== undefined
              ? ` (₹${sc.finances.cashSurplusPerAcreInr}/ac)`
              : ''}
          </Text>
        </View>
      ) : null}

      {tab === 'water' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {isTamil ? 'நீர்ப்பாசனப் பயன்பாடு' : 'Recorded Water Usage'}
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'மொத்த நிகழ்வுகள்' : 'Irrigation Events'}: {sc?.water.totalEvents ?? 0} (
            {sc?.water.totalDurationMinutes ?? 0} min)
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'அளவிடப்பட்ட நீர்' : 'Measured Water'}: {sc?.water.measuredWaterLiters ?? 0} L
          </Text>
          <Text style={styles.muted}>
            {isTamil ? 'மதிப்பிடப்பட்ட நீர்' : 'Estimated Water'}: {sc?.water.estimatedWaterLiters ?? 0} L
          </Text>
        </View>
      ) : null}

      {tab === 'activities' ? (
        <View style={styles.factorGrid}>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>{isTamil ? 'உரம்' : 'Fertilizer Logs'}</Text>
            <Text style={styles.factorValue}>{sc?.activities.fertilizerApplications ?? 0}</Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>{isTamil ? 'மண் பரிசோதனை' : 'Soil Tests'}</Text>
            <Text style={styles.factorValue}>{sc?.activities.soilTests ?? 0}</Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>{isTamil ? 'நாட்குறிப்பு' : 'Diary Entries'}</Text>
            <Text style={styles.factorValue}>{sc?.activities.diaryEntries ?? 0}</Text>
          </View>
          <View style={styles.factorCard}>
            <Text style={styles.factorLabel}>{isTamil ? 'நோய் பதிவுகள்' : 'Disease Logs'}</Text>
            <Text style={styles.factorValue}>{sc?.activities.diseaseObservations ?? 0}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

// Screen 8 — AI Farm Advisor Modal
export function AiFarmAdvisorModal({
  visible,
  farmName,
  isTamil,
  isOffline,
  onClose,
  onAsk,
  onNavigateScreen,
}: {
  visible: boolean;
  farmName: string;
  isTamil: boolean;
  isOffline: boolean;
  onClose: () => void;
  onAsk: (question: string) => Promise<{
    answer: string;
    supportingRecords: string[];
    links: Array<{ label: string; screen: string }>;
  } | null>;
  onNavigateScreen: (screen: string) => void;
}) {
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<
    Array<{
      role: 'user' | 'ai';
      text: string;
      supportingRecords?: string[];
      links?: Array<{ label: string; screen: string }>;
    }>
  >([]);

  const suggestions = isTamil
    ? [
        'கடைசி பருவத்தில் என்ன பயிரிட்டேன்?',
        'அடுத்த சீசனில் என்ன பயிர் பயிரிடலாம்?',
        'என் மண் பரிசோதனை விவரம் என்ன?',
        'முன்பு என்ன நோய்கள் பதிவாகியுள்ளன?',
      ]
    : [
        'What did I cultivate last season?',
        'Which crop generated the highest recorded cash surplus?',
        'When did I last irrigate my crop?',
        'What crops can I consider next season?',
      ];

  const handleSend = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (!q || busy) return;
    setQuestion('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (isOffline) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: isTamil
            ? 'AI விவசாய ஆலோசகருக்கு இணைய இணைப்பு தேவை.'
            : 'AI Farm Advisor requires an active internet connection.',
        },
      ]);
      return;
    }
    setBusy(true);
    const reply = await onAsk(q);
    setBusy(false);
    if (reply) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: reply.answer,
          supportingRecords: reply.supportingRecords,
          links: reply.links,
        },
      ]);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <View style={styles.advisorHeader}>
          <View style={styles.advisorIcon}>
            <SparkleAiIcon size={18} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.modalTitle, isTamil && styles.tamilBold]}>
              {isTamil ? 'AI விவசாய ஆலோசகர்' : 'AI Farm Advisor'}
            </Text>
            <Text style={styles.muted}>{farmName}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </Pressable>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 10 }}>
          {messages.length === 0 ? (
            <View style={styles.stack}>
              <Text style={styles.muted}>
                {isTamil
                  ? 'உங்கள் பண்ணை வரலாற்றைப் பற்றி கீழே உள்ள கேள்விகளைக் கேட்கலாம்:'
                  : 'Ask grounded questions about your selected farm:'}
              </Text>
              {suggestions.map((s) => (
                <Pressable key={s} onPress={() => handleSend(s)} style={styles.suggestChip}>
                  <Text style={styles.suggestText}>{s}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            messages.map((m, idx) => (
              <View
                key={idx}
                style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}
              >
                <Text style={[styles.bubbleText, m.role === 'user' && { color: '#FFFFFF' }]}>
                  {m.text}
                </Text>
                {m.links?.length ? (
                  <View style={styles.linkRow}>
                    {m.links.map((lk, li) => (
                      <Pressable
                        key={li}
                        onPress={() => {
                          onClose();
                          onNavigateScreen(lk.screen);
                        }}
                        style={styles.linkChip}
                      >
                        <Text style={styles.linkChipText}>{lk.label} ›</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ))
          )}
          {busy ? <ActivityIndicator size="small" color="#164521" /> : null}
        </ScrollView>

        <View style={styles.advisorInputRow}>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            style={[styles.input, { flex: 1 }]}
            placeholder={isTamil ? 'கேள்வியைக் கேளுங்கள்...' : 'Ask a question...'}
            placeholderTextColor="#8A9688"
          />
          <Pressable onPress={() => handleSend()} style={styles.sendBtn} disabled={busy}>
            <SendArrowIcon size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 8,
  },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  sectionHeading: { fontFamily: 'Sora_700Bold', fontSize: 16.5, color: '#142A10' },
  muted: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052' },
  metaGreen: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  historyCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    alignItems: 'center',
  },
  historyThumb: { width: 64, height: 64, borderRadius: 14 },
  statusPill: {
    backgroundColor: '#F3F7F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusDone: { backgroundColor: '#EDF6E5' },
  statusPillText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#164521' },
  plannerHero: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 12,
    alignItems: 'center',
  },
  plannerHeroImg: { width: 72, height: 72, borderRadius: 14 },
  plannerHeroBody: { flex: 1, gap: 4 },
  factorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  factorCard: {
    width: '48.5%',
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 2,
  },
  factorLabel: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#536052' },
  factorValue: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#142A10' },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 44,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
    backgroundColor: '#FAFDF9',
  },
  cyclePillBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  cyclePillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  primaryBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  secondaryBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#164521' },
  recCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    alignItems: 'center',
  },
  recThumb: { width: 64, height: 64, borderRadius: 14 },
  assessPill: {
    backgroundColor: '#F3F7F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  assessSupported: { backgroundColor: '#EDF6E5' },
  assessBlocked: { backgroundColor: '#FEE2E2' },
  assessText: { fontFamily: 'Manrope_700Bold', fontSize: 10.5, color: '#536052' },
  staleBanner: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 10,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#92400E',
  },
  modalRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  modalContent: { padding: 18, gap: 12, paddingTop: 48 },
  modalTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 20, color: '#142A10' },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { fontSize: 16, fontWeight: '700', color: '#164521' },
  subTabRow: { flexDirection: 'row', gap: 6 },
  subTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTabActive: { backgroundColor: '#164521' },
  subTabText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  subTabTextActive: { color: '#FFFFFF' },
  advisorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E9DF',
  },
  advisorIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestChip: {
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  suggestText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13.5, color: '#164521' },
  bubble: { borderRadius: 16, padding: 12, maxWidth: '88%', gap: 8 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#164521' },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: '#F3F7F0' },
  bubbleText: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: '#142A10' },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  linkChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  linkChipText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#164521' },
  advisorInputRow: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#E3E9DF',
    backgroundColor: '#FFFFFF',
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
