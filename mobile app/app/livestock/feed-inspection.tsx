import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { V1Header } from '../../components/livestock/v1/LivestockV1Shared';
import { useFarm } from '../../context/FarmContext';
import { useAuth, useLanguage } from '../../hooks';
import {
  fetchFarmFeedInventory,
  type FeedInventoryItem,
} from '../../services/feedInventoryService';
import {
  submitFeedQualityInspection,
  type FeedFreshness,
  type FeedInspectionResult,
  type FeedMoisture,
  type FeedStorageCondition,
} from '../../services/feedInspectionService';

const C = {
  forest: '#142A10',
  primary: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#F6F8F4',
  card: '#FFFFFF',
  border: '#E2E8DF',
  text: '#17251C',
  sub: '#536052',
  dangerBg: '#FEE2E2',
  dangerText: '#B91C1C',
};

export default function FeedQualityInspectionScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    taskId?: string;
    farmId?: string;
    animalId?: string;
    animalName?: string;
    scheduledDate?: string;
  }>();
  const { session } = useAuth();
  const { activeFarmId } = useFarm();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const resolvedFarmId = String(params.farmId || activeFarmId || '');
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const initialDate =
    params.scheduledDate && params.scheduledDate <= todayIso ? params.scheduledDate : todayIso;

  const [inventory, setInventory] = useState<FeedInventoryItem[]>([]);
  const [selectedFeedId, setSelectedFeedId] = useState('');
  const [selectedFeedName, setSelectedFeedName] = useState('');
  const [inspectionDate, setInspectionDate] = useState(initialDate);
  const [freshness, setFreshness] = useState<FeedFreshness>('fresh');
  const [visibleMold, setVisibleMold] = useState(false);
  const [unusualSmell, setUnusualSmell] = useState(false);
  const [moistureObservation, setMoistureObservation] = useState<FeedMoisture>('dry');
  const [storageCondition, setStorageCondition] = useState<FeedStorageCondition>('clean_dry');
  const [inspectionResult, setInspectionResult] =
    useState<FeedInspectionResult>('safe_to_feed');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [idempotencyKey] = useState(
    () => `feed_insp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );

  useEffect(() => {
    if (!session || !resolvedFarmId) return;
    fetchFarmFeedInventory(session, resolvedFarmId)
      .then((res) => {
        if (Array.isArray(res.items)) {
          setInventory(res.items);
        }
      })
      .catch(() => {});
  }, [session, resolvedFarmId]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/tasks' as any);
  };

  const handleSave = async () => {
    if (!session || !resolvedFarmId || submitting) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(inspectionDate.trim())) {
      setErrorMsg(isTamil ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }
    if (inspectionDate.trim() > todayIso) {
      setErrorMsg(isTamil ? 'எதிர்காலத் தேதியைத் தேர்ந்தெடுக்க முடியாது.' : 'Future inspection date is not allowed.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    const res = await submitFeedQualityInspection({
      session,
      payload: {
        farmId: resolvedFarmId,
        animalId: params.animalId ? String(params.animalId) : null,
        animalName: params.animalName ? String(params.animalName) : '',
        feedId: selectedFeedId,
        feedName: selectedFeedName,
        inspectionDate: inspectionDate.trim(),
        inspectedAt: new Date().toISOString(),
        freshness,
        visibleMold,
        unusualSmell,
        moistureObservation,
        storageCondition,
        inspectionResult,
        notes: notes.trim(),
        linkedTaskId: params.taskId ? String(params.taskId) : null,
        idempotencyKey,
      },
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || (isTamil ? 'பரிசோதனையைச் சேமிக்க முடியவில்லை.' : 'Failed to save inspection.'));
      return;
    }

    if (params.taskId) {
      router.replace({
        pathname: '/tasks',
        params: {
          toast: res.offlineQueued
            ? 'completed_locally'
            : 'activity_recorded',
        },
      } as any);
    } else {
      handleBack();
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <V1Header
        title={isTamil ? 'தீவனத் தரப் பரிசோதனை' : 'Feed Quality Inspection'}
        subtitle={
          params.animalName
            ? `${params.animalName} · ${isTamil ? 'தீவனப் பரிசோதனை' : 'Feed safety check'}`
            : isTamil
              ? 'தீவனத் தரம் மற்றும் சேமிப்பு நிலை'
              : 'Check freshness, mold, moisture & storage'
        }
        onBack={handleBack}
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>
            {isTamil
              ? 'இந்தப் பரிசோதனை தீவன இருப்பைக் கழிக்காது. உண்மையான தீவன பயன்பாட்டை Record Usage மூலம் பதிவு செய்யவும்.'
              : 'Inspection checks feed safety only and does not deduct feed stock.'}
          </Text>
        </View>

        {errorMsg ? (
          <View style={styles.errBanner}>
            <Text style={styles.errText}>{errorMsg}</Text>
          </View>
        ) : null}

        {inventory.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.label}>
              {isTamil ? 'தீவனப் பொருள் (விருப்பம்)' : 'Feed Ingredient (optional)'}
            </Text>
            <View style={styles.chipWrap}>
              {inventory.slice(0, 8).map((item) => {
                const active = selectedFeedId === item.ingredientId;
                return (
                  <Pressable
                    key={item.ingredientId}
                    onPress={() => {
                      if (active) {
                        setSelectedFeedId('');
                        setSelectedFeedName('');
                      } else {
                        setSelectedFeedId(item.ingredientId);
                        setSelectedFeedName(item.feedName);
                      }
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {isTamil && item.feedNameTa ? item.feedNameTa : item.feedName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.label}>
            {isTamil ? 'பரிசோதனை தேதி (YYYY-MM-DD)' : 'Inspection Date (YYYY-MM-DD)'}
          </Text>
          <TextInput
            value={inspectionDate}
            onChangeText={setInspectionDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          <Text style={styles.label}>{isTamil ? 'புத்துணர்ச்சி நிலை' : 'Freshness'}</Text>
          <View style={styles.chipWrap}>
            {(
              [
                { id: 'fresh', en: 'Fresh', ta: 'புதியது' },
                { id: 'fair', en: 'Fair', ta: 'சாதாரணம்' },
                { id: 'stale', en: 'Stale', ta: 'பழையது' },
              ] as const
            ).map((opt) => {
              const active = freshness === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setFreshness(opt.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'பூஞ்சை தென்படுகிறதா?' : 'Visible Mold'}</Text>
          <View style={styles.row2}>
            {[
              { val: false, en: 'No Mold', ta: 'பூஞ்சை இல்லை' },
              { val: true, en: 'Visible Mold', ta: 'பூஞ்சை உள்ளது' },
            ].map((opt) => {
              const active = visibleMold === opt.val;
              return (
                <Pressable
                  key={String(opt.val)}
                  onPress={() => setVisibleMold(opt.val)}
                  style={[styles.halfBtn, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'அசாதாரண வாசனை?' : 'Unusual Smell'}</Text>
          <View style={styles.row2}>
            {[
              { val: false, en: 'Normal Smell', ta: 'சாதாரண வாசனை' },
              { val: true, en: 'Unusual Smell', ta: 'துர்நாற்றம்' },
            ].map((opt) => {
              const active = unusualSmell === opt.val;
              return (
                <Pressable
                  key={String(opt.val)}
                  onPress={() => setUnusualSmell(opt.val)}
                  style={[styles.halfBtn, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'ஈரப்பதம்' : 'Moisture Observation'}</Text>
          <View style={styles.chipWrap}>
            {(
              [
                { id: 'dry', en: 'Dry', ta: 'உலர்ந்தது' },
                { id: 'slightly_damp', en: 'Slightly Damp', ta: 'சற்று ஈரம்' },
                { id: 'wet', en: 'Wet', ta: 'ஈரமானது' },
              ] as const
            ).map((opt) => {
              const active = moistureObservation === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setMoistureObservation(opt.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'சேமிப்பு நிலை' : 'Storage Condition'}</Text>
          <View style={styles.chipWrap}>
            {(
              [
                { id: 'clean_dry', en: 'Clean & Dry', ta: 'சுத்தமான & உலர்ந்த' },
                { id: 'needs_ventilation', en: 'Needs Ventilation', ta: 'காற்றோட்டம் தேவை' },
                { id: 'exposed_damp', en: 'Exposed / Damp', ta: 'திறந்த / ஈரமான' },
              ] as const
            ).map((opt) => {
              const active = storageCondition === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setStorageCondition(opt.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'பரிசோதனை முடிவு' : 'Inspection Result'}</Text>
          <View style={styles.chipWrap}>
            {(
              [
                { id: 'safe_to_feed', en: 'Safe to Feed', ta: 'வழங்கத் தகுந்தது' },
                { id: 'use_with_caution', en: 'Use with Caution', ta: 'கவனத்துடன் பயன்படுத்தவும்' },
                { id: 'do_not_feed', en: 'Do Not Feed', ta: 'வழங்க வேண்டாம்' },
              ] as const
            ).map((opt) => {
              const active = inspectionResult === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setInspectionResult(opt.id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {isTamil ? opt.ta : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Notes (optional)'}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            placeholder={isTamil ? 'கூடுதல் அவதானிப்புகள்...' : 'Any additional observations...'}
            placeholderTextColor="#94A3B8"
            style={[styles.input, { minHeight: 80 }]}
          />
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 6 }]}>
        <Pressable
          onPress={handleSave}
          disabled={submitting}
          style={[styles.saveBtn, submitting && { opacity: 0.6 }]}
          accessibilityRole="button"
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>
              {isTamil ? 'பரிசோதனையைச் சேமி' : 'Save Inspection'}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 12 },
  infoBanner: {
    backgroundColor: C.softGreen,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CFE6BF',
    padding: 12,
  },
  infoBannerText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: C.forest,
  },
  errBanner: {
    backgroundColor: C.dangerBg,
    borderRadius: 12,
    padding: 12,
  },
  errText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: C.dangerText,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    padding: 15,
    gap: 10,
  },
  label: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: C.forest,
    marginTop: 4,
  },
  input: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: C.text,
    backgroundColor: '#FAFBF9',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
  },
  chipActive: {
    backgroundColor: C.softGreen,
    borderColor: C.primary,
  },
  chipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: C.sub,
  },
  chipTextActive: { color: C.primary },
  row2: { flexDirection: 'row', gap: 8 },
  halfBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FAFBF9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  saveBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: '#FFFFFF',
  },
});
