import React, { useMemo, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  AdvisoryCard,
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolInputField,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSectionCard,
  ToolsSearchBar,
} from '../../components/tools/ToolsShared';
import {
  CROP_PROTECTION_REFERENCES,
  DISEASE_ADVISORIES,
  GOVERNMENT_SCHEMES,
  NUTRIENT_DEFICIENCY_CLUES,
} from '../../data/toolsReferences';
import { useActiveFarmCrops } from '../../hooks/useActiveFarmCrops';
import { useAuth, useLanguage } from '../../hooks';
import {
  askAgriAssistant,
  type AgriAssistantResponse,
} from '../../services/agriAssistantService';

const QUICK_ROUTES: {
  labelEn: string;
  labelTa: string;
  route: string;
}[] = [
  {
    labelEn: 'Disease Prediction',
    labelTa: 'நோய் கணிப்பு',
    route: '/tools/disease-prediction',
  },
  {
    labelEn: 'Fertilizer Calculator',
    labelTa: 'உர கணக்கீடு',
    route: '/tools/fertilizer-calculator',
  },
  {
    labelEn: 'Weather Advisory',
    labelTa: 'வானிலை ஆலோசனை',
    route: '/tools/weather-advisory',
  },
  {
    labelEn: 'Government Schemes',
    labelTa: 'அரசு திட்டங்கள்',
    route: '/tools/government-schemes',
  },
];

export default function AiAssistantScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    farmId?: string;
    soilTestId?: string;
    cropName?: string;
  }>();
  const { session } = useAuth();
  const { activeFarmId, farms, selectedCrop } = useActiveFarmCrops();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const token = session?.token || null;
  const userId = session?.user?.id || 'guest';
  const resolvedFarmId = String(params.farmId || activeFarmId || farms[0]?.farmId || '');
  const resolvedCropName = String(params.cropName || selectedCrop?.cropName || '');

  const [query, setQuery] = useState('');
  const [ragQuestion, setRagQuestion] = useState(
    params.soilTestId
      ? isTamil
        ? 'என் மண்ணில் கரிமச் சத்து குறைவாக உள்ளது. என்ன செய்யலாம்?'
        : 'My soil report says organic carbon is low. What can I do?'
      : ''
  );
  const [ragLoading, setRagLoading] = useState(false);
  const [ragAnswer, setRagAnswer] = useState<AgriAssistantResponse | null>(null);

  const handleAskRag = async (overrideQuestion?: string) => {
    const qText = (overrideQuestion ?? ragQuestion).trim();
    if (!qText || !resolvedFarmId) return;
    if (overrideQuestion) setRagQuestion(overrideQuestion);
    setRagLoading(true);
    try {
      const res = await askAgriAssistant({
        token,
        userId,
        farmId: resolvedFarmId,
        soilTestId: params.soilTestId ? String(params.soilTestId) : undefined,
        cropName: resolvedCropName || undefined,
        language: isTamil ? 'ta' : 'en',
        question: qText,
      });
      setRagAnswer(res);
    } finally {
      setRagLoading(false);
    }
  };

  const referenceMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const matches: {
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      route: string;
    }[] = [];

    DISEASE_ADVISORIES.forEach((d) => {
      const symEn = d.symptomsEn.join(' ');
      if (
        d.diseaseNameEn.toLowerCase().includes(q) ||
        d.diseaseNameTa.toLowerCase().includes(q) ||
        d.cropNameEn.toLowerCase().includes(q) ||
        symEn.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `dis-${d.id}`,
          title: isTamil ? d.diseaseNameTa : d.diseaseNameEn,
          subtitle: `${isTamil ? d.cropNameTa : d.cropNameEn} · ${
            isTamil ? d.symptomsTa[0] ?? '' : d.symptomsEn[0] ?? ''
          }`,
          badge: isTamil ? 'நோய் வழிகாட்டி' : 'Disease Guide',
          route: '/tools/disease-recovery',
        });
      }
    });

    NUTRIENT_DEFICIENCY_CLUES.forEach((n) => {
      if (
        n.nutrient.toLowerCase().includes(q) ||
        n.nutrientTa.toLowerCase().includes(q) ||
        n.commonVisualCluesEn.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `nut-${n.nutrient}`,
          title: isTamil ? n.nutrientTa : n.nutrient,
          subtitle: isTamil ? n.commonVisualCluesTa : n.commonVisualCluesEn,
          badge: isTamil ? 'ஊட்டச்சத்து' : 'Nutrient',
          route: '/tools/nutrient-detection',
        });
      }
    });

    CROP_PROTECTION_REFERENCES.forEach((p) => {
      if (
        p.titleEn.toLowerCase().includes(q) ||
        p.summaryEn.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `prot-${p.id}`,
          title: isTamil ? p.titleTa : p.titleEn,
          subtitle: `${p.officialReference} · ${
            isTamil ? p.summaryTa : p.summaryEn
          }`,
          badge: isTamil ? 'பயிர் பாதுகாப்பு' : 'Protection',
          route: '/tools/crop-protection',
        });
      }
    });

    GOVERNMENT_SCHEMES.forEach((s) => {
      if (
        s.nameEn.toLowerCase().includes(q) ||
        s.overviewEn.toLowerCase().includes(q)
      ) {
        matches.push({
          id: `sch-${s.id}`,
          title: isTamil ? s.nameTa : s.nameEn,
          subtitle: `${isTamil ? s.departmentTa : s.departmentEn} · ${
            isTamil ? s.overviewTa : s.overviewEn
          }`,
          badge: isTamil ? 'திட்டம்' : 'Scheme',
          route: `/tools/scheme-details?id=${s.id}`,
        });
      }
    });

    return matches.slice(0, 12);
  }, [isTamil, query]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'AI விவசாய உதவியாளர்' : 'AI Farming Assistant'}
        subtitle={
          isTamil
            ? 'சரிபார்க்கப்பட்ட வேளாண் குறிப்பு தேடல் & விரைவு கருவிகள்'
            : 'Verified agricultural reference search & quick tools'
        }
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ToolSectionCard
          title={isTamil ? 'மண் & பயிர் ஆலோசனை உதவியாளர்' : 'Grounded Soil & Crop Assistant'}
          isTamil={isTamil}
        >
          {resolvedCropName || params.soilTestId ? (
            <Text style={styles.contextLine}>
              {resolvedCropName ? `${isTamil ? 'பயிர்' : 'Crop'}: ${resolvedCropName}` : ''}
              {params.soilTestId ? ` • ${isTamil ? 'மண் அறிக்கை இணைக்கப்பட்டது' : 'Soil Report Linked'}` : ''}
            </Text>
          ) : null}

          <ToolInputField
            label={isTamil ? 'உங்கள் கேள்வியைக் கேளுங்கள் (தமிழ் / English)' : 'Ask a soil or crop question'}
            value={ragQuestion}
            onChangeText={setRagQuestion}
            placeholder={
              isTamil
                ? 'எ.கா. என் மண்ணில் கரிமச் சத்து குறைவாக உள்ளது. என்ன செய்யலாம்?'
                : 'e.g. My soil report says organic carbon is low. What can I do?'
            }
            multiline
            isTamil={isTamil}
          />

          <View style={styles.chipRow}>
            {[
              {
                en: 'Low organic carbon?',
                ta: 'கரிமச் சத்து குறைவு?',
                qEn: 'My soil report says organic carbon is low. What can I do?',
                qTa: 'என் மண்ணில் கரிமச் சத்து குறைவாக உள்ளது. என்ன செய்யலாம்?',
              },
              {
                en: 'How many bags?',
                ta: 'எத்தனை மூட்டை?',
                qEn: 'How many bags of fertilizer should I apply?',
                qTa: 'எத்தனை மூட்டை உரம் போட வேண்டும்?',
              },
              {
                en: 'Did soil improve?',
                ta: 'மண் மேம்பட்டதா?',
                qEn: 'Did my soil improve?',
                qTa: 'என் மண் மேம்பட்டதா?',
              },
            ].map((chip) => (
              <TouchableOpacity
                key={chip.en}
                style={styles.sampleChip}
                onPress={() => handleAskRag(isTamil ? chip.qTa : chip.qEn)}
              >
                <Text style={styles.sampleChipText}>{isTamil ? chip.ta : chip.en}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <ToolPrimaryButton
            label={
              ragLoading
                ? isTamil ? 'ஆதாரங்களைத் தேடுகிறது...' : 'Checking Evidence...'
                : isTamil ? 'ஆதாரத்துடன் பதில் பெறுக' : 'Ask with Verified Sources'
            }
            onPress={() => handleAskRag()}
            disabled={ragLoading || !ragQuestion.trim() || !resolvedFarmId}
            isTamil={isTamil}
          />

          {ragLoading ? (
            <ToolLoadingState message={isTamil ? 'பதில் தயாராகிறது...' : 'Checking verified agricultural sources...'} />
          ) : null}

          {ragAnswer ? (
            <View style={styles.ragResultBox}>
              <View style={styles.modeBadgeRow}>
                <View style={styles.modeBadge}>
                  <Text style={styles.modeBadgeText}>
                    {ragAnswer.mode === 'grounded_answer'
                      ? isTamil ? 'ஆதாரப் பதில் (LLM)' : 'Grounded answer'
                      : ragAnswer.mode === 'reviewed_template'
                      ? isTamil ? 'சரிபார்க்கப்பட்ட வழிகாட்டி' : 'Reviewed guidance'
                      : ragAnswer.mode === 'device_offline'
                      ? isTamil ? 'ஆஃப்லைன் வழிகாட்டி' : 'Device offline'
                      : isTamil ? 'போதிய ஆதாரம் இல்லை' : 'Insufficient evidence'}
                  </Text>
                </View>
                {ragAnswer.finding?.basis === 'lab' ? (
                  <Text style={styles.findingLabel}>
                    {isTamil ? 'ஆய்வக அறிக்கை' : 'Lab report'}
                    {ragAnswer.finding.sampleDate
                      ? ` • ${String(ragAnswer.finding.sampleDate).slice(0, 10)}`
                      : ''}
                  </Text>
                ) : null}
              </View>

              {ragAnswer.claims.map((c, idx) => (
                <Text key={idx} style={styles.claimText}>
                  • {c.text}
                </Text>
              ))}

              {ragAnswer.sources.length > 0 ? (
                <View style={styles.sourcesWrap}>
                  <Text style={styles.sourcesHeader}>
                    {isTamil ? 'ஆதாரங்கள்:' : 'Verified Sources:'}
                  </Text>
                  {ragAnswer.sources.map((s) => (
                    <TouchableOpacity key={s.sourceId} onPress={() => s.url && Linking.openURL(s.url)}>
                      <Text style={styles.sourceLink}>
                        {s.title} ({s.sourceId})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}

              {ragAnswer.nextQuestion ? (
                <View style={styles.followUpBox}>
                  <Text style={styles.followUpText}>
                    {isTamil ? 'அடுத்த கேள்வி: ' : 'Next question: '}
                    {ragAnswer.nextQuestion}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </ToolSectionCard>

        <ToolsSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={
            isTamil
              ? 'நோய், ஊட்டச்சத்து, அல்லது திட்டத்தைத் தேடுங்கள்...'
              : 'Search verified crop guides (e.g. blight, nitrogen, PMFBY)...'
          }
          isTamil={isTamil}
        />

        {query.trim().length > 0 ? (
          <ToolSectionCard
            title={
              isTamil
                ? `தேடல் முடிவுகள் (${referenceMatches.length})`
                : `Verified Reference Matches (${referenceMatches.length})`
            }
            isTamil={isTamil}
          >
            {referenceMatches.length === 0 ? (
              <Text style={styles.emptyQueryText}>
                {isTamil
                  ? 'பொருந்தும் குறிப்புகள் இல்லை. தக்காளி, வெங்காயம், நைட்ரஜன் அல்லது காப்பீடு என முயற்சிக்கவும்.'
                  : 'No verified reference matches found. Try tomato, onion, nitrogen, blight, or PMFBY.'}
              </Text>
            ) : (
              referenceMatches.map((m) => (
                <AdvisoryCard
                  key={m.id}
                  title={m.title}
                  subtitle={m.subtitle}
                  badgeText={m.badge}
                  isTamil={isTamil}
                  onPress={() => router.push(m.route as never)}
                />
              ))
            )}
          </ToolSectionCard>
        ) : null}

        <ToolSectionCard
          title={isTamil ? 'விரைவு கருவிகள்' : 'Quick Farming Tools'}
          isTamil={isTamil}
        >
          <View style={styles.quickGrid}>
            {QUICK_ROUTES.map((item) => (
              <TouchableOpacity
                key={item.route}
                style={styles.quickCard}
                onPress={() => router.push(item.route as never)}
              >
                <Text style={styles.quickText}>
                  {isTamil ? item.labelTa : item.labelEn}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ToolSectionCard>

        <ToolDisclaimer
          text={
            isTamil
              ? 'மருந்து மற்றும் உர அளவுகளுக்கு எப்போதும் வேளாண் அலுவலரின் பரிந்துரையைப் பின்பற்றவும்.'
              : 'Always follow official TNAU / Agriculture Department guidance for field diagnosis and input dosages.'
          }
          isTamil={isTamil}
        />
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 100 },
  emptyQueryText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: TOOLS_COLORS.textSecondary,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickCard: {
    width: '48%',
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D3E6CA',
  },
  quickText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    color: TOOLS_COLORS.textPrimary,
  },
  contextLine: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: TOOLS_COLORS.primary,
    marginBottom: 6,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  sampleChip: {
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
  },
  sampleChipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: TOOLS_COLORS.dark },
  ragResultBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderWidth: 1,
    borderColor: '#CBE0C1',
    gap: 8,
  },
  modeBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  modeBadge: { backgroundColor: TOOLS_COLORS.dark, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  modeBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#FFFFFF' },
  findingLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: TOOLS_COLORS.textSecondary },
  claimText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.textPrimary, lineHeight: 19 },
  sourcesWrap: { marginTop: 4, gap: 3 },
  sourcesHeader: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: TOOLS_COLORS.dark },
  sourceLink: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: TOOLS_COLORS.primary, textDecorationLine: 'underline' },
  followUpBox: { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 8, borderWidth: 1, borderColor: TOOLS_COLORS.border },
  followUpText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: TOOLS_COLORS.textPrimary },
});
