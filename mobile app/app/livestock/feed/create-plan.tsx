import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  FeedCategoryThumb,
  FeedScreenHeader,
  FeedStepProgress,
  FeedStickyActionBar,
} from '../../../components/livestock/feed/FeedSharedComponents';
import { useFeedPlanFlow } from '../../../context/FeedPlanFlowContext';
import { useAuth, useLanguage } from '../../../hooks';
import { getPlanSessionLabel, type PlanSession } from '../../../services/feedPlanLabels';
import { getCategoryLabel } from '../../../services/feedRecommendationLabels';
import {
  fetchFeedCatalogue,
  type FeedCatalogueItem,
} from '../../../services/feedRecommendationService';
import type { FeedPlanEntry } from '../../../services/cattleFeedPlanService';

const SESSIONS: PlanSession[] = ['morning', 'afternoon', 'evening', 'custom'];

function getCompatibleUnits(unit: string): Array<'kg' | 'g' | 'L' | 'ml'> {
  if (unit === 'L' || unit === 'ml') return ['L', 'ml'];
  return ['kg', 'g'];
}

function toBaseFactor(qty: number, unit: string): { baseQty: number; baseUnit: 'kg' | 'L' } {
  if (unit === 'g') return { baseQty: qty / 1000, baseUnit: 'kg' };
  if (unit === 'ml') return { baseQty: qty / 1000, baseUnit: 'L' };
  if (unit === 'L') return { baseQty: qty, baseUnit: 'L' };
  return { baseQty: qty, baseUnit: 'kg' };
}

export default function CreateFeedPlanScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { language } = useLanguage();
  const lang = language === 'ta' ? 'ta' : 'en';
  const isTamil = lang === 'ta';
  const {
    selectedCow,
    selectedFeedIds,
    customFeeds,
    entries,
    setEntries,
  } = useFeedPlanFlow();

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const [catalogue, setCatalogue] = useState<FeedCatalogueItem[]>([]);
  const [activeSession, setActiveSession] = useState<PlanSession>('morning');
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const s = sessionRef.current;
      if (!s) return;
      const res = await fetchFeedCatalogue(s);
      if (active) setCatalogue(res.feeds);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const allFeeds = useMemo(() => [...catalogue, ...customFeeds], [catalogue, customFeeds]);

  const sessionEntries = useMemo(
    () => entries.filter((e) => e.session === activeSession),
    [entries, activeSession]
  );

  const addFeedToSession = (feed: FeedCatalogueItem) => {
    setErrorMsg(null);
    const exists = entries.some((e) => e.feedId === feed.id && e.session === activeSession);
    if (exists) {
      setErrorMsg(
        isTamil
          ? 'இந்த நேரத்தில் இந்தத் தீவனம் ஏற்கனவே உள்ளது.'
          : 'This feed is already added in this session.'
      );
      setAddModalVisible(false);
      return;
    }
    const unit = (feed.recordingUnit === 'L' ? 'L' : 'kg') as 'kg' | 'L';
    const newEntry: FeedPlanEntry = {
      entryId: `entry_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      feedId: feed.id,
      feedName: feed.name,
      category: feed.category,
      quantity: 0,
      unit,
      session: activeSession,
      pricePerUnit: feed.purchasePricePerUnit ?? null,
      priceUnit: feed.purchasePricePerUnit !== null ? unit : null,
      priceSource: feed.purchasePricePerUnit !== null ? 'inventory' : 'unknown',
      quantitySource: 'farmer_entered',
      notes: null,
    };
    setEntries((prev) => [...prev, newEntry]);
    setAddModalVisible(false);
  };

  const updateEntry = (entryId: string, patch: Partial<FeedPlanEntry>) => {
    setEntries((prev) =>
      prev.map((e) => (e.entryId === entryId ? { ...e, ...patch } : e))
    );
  };

  const removeEntry = (entryId: string) => {
    setEntries((prev) => prev.filter((e) => e.entryId !== entryId));
  };

  const totalsSummary = useMemo(() => {
    let totalKg = 0;
    let totalL = 0;
    let dailyCost = 0;
    let hasPriced = false;
    let missingPrices = 0;

    for (const e of entries) {
      const q = Number(e.quantity);
      if (Number.isFinite(q) && q > 0) {
        const { baseQty, baseUnit } = toBaseFactor(q, e.unit);
        if (baseUnit === 'kg') totalKg += baseQty;
        else totalL += baseQty;

        if (typeof e.pricePerUnit === 'number' && Number.isFinite(e.pricePerUnit)) {
          const priceBase = toBaseFactor(1, e.priceUnit || e.unit);
          dailyCost += (baseQty / priceBase.baseQty) * e.pricePerUnit;
          hasPriced = true;
        } else {
          missingPrices += 1;
        }
      }
    }
    return {
      totalKg: Math.round(totalKg * 100) / 100,
      totalL: Math.round(totalL * 100) / 100,
      dailyCost: hasPriced ? Math.round(dailyCost * 100) / 100 : null,
      missingPrices,
    };
  }, [entries]);

  const handleContinue = () => {
    setErrorMsg(null);
    if (entries.length === 0) {
      setErrorMsg(isTamil ? 'குறைந்தது ஒரு தீவனத்தையாவது சேர்க்கவும்.' : 'Add at least one feed entry.');
      return;
    }
    const invalidQty = entries.find((e) => !Number.isFinite(Number(e.quantity)) || Number(e.quantity) <= 0);
    if (invalidQty) {
      setErrorMsg(
        isTamil
          ? `${invalidQty.feedName.ta}: சரியான நேர்மறை அளவை உள்ளிடவும்.`
          : `Enter a positive quantity for ${invalidQty.feedName.en}.`
      );
      return;
    }
    router.push('/livestock/feed/review' as any);
  };

  // Candidate list prioritizes selectedFeedIds, then falls back to all catalogue feeds
  const candidateFeeds = useMemo(() => {
    const selectedSet = new Set(selectedFeedIds);
    const chosen = allFeeds.filter((f) => selectedSet.has(f.id));
    return chosen.length > 0 ? chosen : allFeeds;
  }, [allFeeds, selectedFeedIds]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <FeedScreenHeader
        title={isTamil ? 'தீவனத் திட்டம் உருவாக்கு' : 'Create Feed Plan'}
        subtitle={selectedCow ? selectedCow.name || selectedCow.tagId : ''}
        onBack={() => router.back()}
        isTamil={isTamil}
      />

      <FeedStepProgress
        currentStep={4}
        totalSteps={5}
        labels={
          isTamil
            ? ['கால்நடை', 'தீவனம்', 'பரிந்துரை', 'திட்டம்', 'உறுதிப்படுத்தல்']
            : ['Select Cattle', 'Available Feed', 'Recommendations', 'Create Plan', 'Review']
        }
        isTamil={isTamil}
      />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Session selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {SESSIONS.map((ses) => {
            const active = activeSession === ses;
            const count = entries.filter((e) => e.session === ses).length;
            return (
              <Pressable
                key={ses}
                onPress={() => setActiveSession(ses)}
                style={[styles.sessionChip, active && styles.sessionChipActive]}
              >
                <Text style={[styles.sessionText, active && styles.sessionTextActive]}>
                  {getPlanSessionLabel(ses, lang)} {count > 0 ? `(${count})` : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        {sessionEntries.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.metaText}>
              {isTamil
                ? `${getPlanSessionLabel(activeSession, lang)} நேரத்திற்கு தீவனங்கள் சேர்க்கப்படவில்லை.`
                : `No feeds added for ${getPlanSessionLabel(activeSession, lang)} yet.`}
            </Text>
          </View>
        ) : (
          sessionEntries.map((entry) => {
            const units = getCompatibleUnits(entry.unit);
            return (
              <View key={entry.entryId} style={styles.entryCard}>
                <View style={styles.entryHeader}>
                  <FeedCategoryThumb category={entry.category} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.entryTitle}>{entry.feedName[lang]}</Text>
                    <Text style={styles.metaText}>{getCategoryLabel(entry.category, lang)}</Text>
                  </View>
                  <Pressable onPress={() => removeEntry(entry.entryId)} hitSlop={8}>
                    <Text style={styles.removeText}>{isTamil ? 'நீக்கு' : 'Remove'}</Text>
                  </Pressable>
                </View>

                <View style={styles.inputRow}>
                  <TextInput
                    value={entry.quantity > 0 ? String(entry.quantity) : ''}
                    onChangeText={(txt) => {
                      const n = Number(txt);
                      updateEntry(entry.entryId, { quantity: Number.isFinite(n) ? n : 0 });
                    }}
                    placeholder={isTamil ? 'அளவு' : 'Quantity'}
                    keyboardType="decimal-pad"
                    style={[styles.input, { flex: 1 }]}
                  />
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {units.map((u) => (
                      <Pressable
                        key={u}
                        onPress={() => updateEntry(entry.entryId, { unit: u })}
                        style={[styles.unitBtn, entry.unit === u && styles.unitBtnActive]}
                      >
                        <Text style={[styles.unitText, entry.unit === u && styles.unitTextActive]}>
                          {u}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    value={
                      entry.pricePerUnit !== null && entry.pricePerUnit !== undefined
                        ? String(entry.pricePerUnit)
                        : ''
                    }
                    onChangeText={(txt) => {
                      const trimmed = txt.trim();
                      if (trimmed === '') {
                        updateEntry(entry.entryId, { pricePerUnit: null, priceSource: 'unknown' });
                      } else if (Number.isFinite(Number(trimmed)) && Number(trimmed) >= 0) {
                        updateEntry(entry.entryId, {
                          pricePerUnit: Number(trimmed),
                          priceUnit: entry.unit,
                          priceSource: 'farmer_entered',
                        });
                      }
                    }}
                    placeholder={isTamil ? 'விலை ₹' : 'Price ₹'}
                    keyboardType="decimal-pad"
                    style={[styles.input, { width: 88 }]}
                  />
                </View>
              </View>
            );
          })
        )}

        <Pressable
          onPress={() => setAddModalVisible(true)}
          style={styles.addFeedBtn}
          accessibilityRole="button"
        >
          <Text style={styles.addFeedBtnText}>
            + {isTamil ? 'தீவனம் சேர்' : 'Add Feed'}
          </Text>
        </Pressable>

        {/* Live Planned Totals */}
        {entries.length > 0 ? (
          <View style={styles.totalsCard}>
            <Text style={styles.totalsTitle}>
              {isTamil ? 'திட்டமிட்ட தினசரி மொத்தம்' : 'Planned Daily Totals'}
            </Text>
            <Text style={styles.metaText}>
              {totalsSummary.totalKg > 0 ? `${totalsSummary.totalKg} kg` : ''}
              {totalsSummary.totalKg > 0 && totalsSummary.totalL > 0 ? ' · ' : ''}
              {totalsSummary.totalL > 0 ? `${totalsSummary.totalL} L` : ''}
              {totalsSummary.totalKg === 0 && totalsSummary.totalL === 0 ? '—' : ''}
            </Text>
            <Text style={styles.costText}>
              {isTamil ? 'மதிப்பிடப்பட்ட தினசரி செலவு: ' : 'Estimated Daily Cost: '}
              {totalsSummary.dailyCost !== null ? `₹${totalsSummary.dailyCost}` : '—'}
            </Text>
            {totalsSummary.missingPrices > 0 ? (
              <Text style={styles.warnText}>
                {isTamil
                  ? 'சில பொருட்களுக்கு விலை உள்ளிடப்படாததால் இது பகுதி மதிப்பீடு மட்டுமே.'
                  : 'Partial cost estimate — some feed prices are not entered.'}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <FeedStickyActionBar
        secondaryLabel={isTamil ? 'பின்செல்' : 'Back'}
        onSecondary={() => router.back()}
        primaryLabel={isTamil ? 'தொடரவும்' : 'Continue'}
        onPrimary={handleContinue}
        isTamil={isTamil}
      />

      <Modal
        visible={addModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAddModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.totalsTitle}>
              {isTamil ? 'சேர்க்க வேண்டிய தீவனம்' : 'Select Feed to Add'}
            </Text>
            <ScrollView style={{ maxHeight: 320 }}>
              {candidateFeeds.map((f) => (
                <Pressable
                  key={f.id}
                  onPress={() => addFeedToSession(f)}
                  style={styles.modalRow}
                >
                  <FeedCategoryThumb category={f.category} size={34} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.entryTitle}>{f.name[lang]}</Text>
                    <Text style={styles.metaText}>{getCategoryLabel(f.category, lang)}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              onPress={() => setAddModalVisible(false)}
              style={styles.addFeedBtn}
            >
              <Text style={styles.addFeedBtnText}>{isTamil ? 'மூடு' : 'Close'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 16, gap: 12 },
  sessionChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionChipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  sessionText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  sessionTextActive: { color: '#FFFFFF' },
  entryCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 10,
  },
  entryHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  entryTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  removeText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#C83D3D' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FAFDF9',
    paddingHorizontal: 10,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: '#142A10',
  },
  unitBtn: {
    minWidth: 40,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  unitBtnActive: { backgroundColor: '#164521', borderColor: '#164521' },
  unitText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#142A10' },
  unitTextActive: { color: '#FFFFFF' },
  addFeedBtn: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C5DFBA',
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFeedBtnText: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#08752B' },
  emptyCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 16,
  },
  totalsCard: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 14,
    gap: 6,
  },
  totalsTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  costText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#08752B' },
  warnText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#92400E' },
  errorBanner: { backgroundColor: '#FEE2E2', borderRadius: 12, padding: 12 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#991B1B' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 42, 16, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 10 },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF4EA',
  },
});
