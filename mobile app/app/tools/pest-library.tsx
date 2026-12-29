import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolEmptyState,
  ToolLoadingState,
  ToolScreenHeader,
  ToolSectionCard,
  ToolsSearchBar,
} from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import { fetchPestLibrary } from '../../services/toolsPestService';
import type { PestLibraryItem } from '../../types/tools';

const CROP_FILTERS = [
  { id: 'all', en: 'All', ta: 'அனைத்தும்' },
  { id: 'tomato', en: 'Tomato', ta: 'தக்காளி' },
  { id: 'potato', en: 'Potato', ta: 'உருளைக்கிழங்கு' },
  { id: 'onion', en: 'Onion', ta: 'வெங்காயம்' },
  { id: 'garlic', en: 'Garlic', ta: 'பூண்டு' },
  { id: 'carrot', en: 'Carrot', ta: 'கேரட்' },
  { id: 'turmeric', en: 'Turmeric', ta: 'மஞ்சள்' },
  { id: 'beneficial', en: 'Beneficial', ta: 'நன்மை செய்யும் பூச்சிகள்' },
];

const REGION_FILTERS = [
  { id: 'all', en: 'All Regions', ta: 'அனைத்து பகுதிகள்' },
  { id: 'TN_EXTENSION_HOST_REFERENCE', en: 'Tamil Nadu', ta: 'தமிழ்நாடு' },
  { id: 'INDIA_HOST_REFERENCE_LOCAL_REVIEW', en: 'India Reference', ta: 'இந்தியா குறிப்பு' },
  { id: 'INTERNATIONAL_REFERENCE_LOCAL_STATUS_UNKNOWN', en: 'International', ta: 'வெளிநாட்டு குறிப்பு' },
];

function getFriendlyBadge(item: PestLibraryItem, isTamil: boolean) {
  if (item.entryType === 'beneficial') {
    return { label: isTamil ? 'நன்மை செய்யும் உயிரினம்' : 'Beneficial', amber: false };
  }
  if (item.regionalStatus === 'INDIA_REPORTED_ABSENT') {
    return { label: isTamil ? 'இந்தியாவில் பதிவு இல்லை' : 'Absent in India', amber: true };
  }
  if (item.regionalStatus === 'INTERNATIONAL_REFERENCE_LOCAL_STATUS_UNKNOWN') {
    return { label: isTamil ? 'வெளிநாட்டு குறிப்பு' : 'International Ref', amber: true };
  }
  if (item.referenceOnly) {
    return { label: isTamil ? 'உள்ளூர் ஆய்வு தேவை' : 'Reference Only', amber: true };
  }
  return { label: isTamil ? 'ஆய்வு தகுதி' : 'Local Screening', amber: false };
}

export default function PestLibraryScreen() {
  const params = useLocalSearchParams<{ tab?: string; filter?: string }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const focusManagement = params.tab === 'management';

  const [selectedCrop, setSelectedCrop] = useState(
    params.filter === 'beneficial' ? 'beneficial' : 'all'
  );
  const [selectedRegion, setSelectedRegion] = useState('all');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<PestLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLibrary = useCallback(async () => {
    if (!session?.token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const isBen = selectedCrop === 'beneficial';
      const res = await fetchPestLibrary({
        token: session.token,
        cropId: isBen ? 'all' : selectedCrop,
        query,
        regionalStatus: isBen ? 'all' : selectedRegion,
        includeBeneficial: selectedCrop === 'all' && selectedRegion === 'all',
        onlyBeneficial: isBen,
      });
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }, [query, selectedCrop, selectedRegion, session?.token]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const fontBody = isTamil ? 'NotoSansTamil_400Regular' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';
  const fontHeading = isTamil ? 'NotoSansTamil_700Bold' : 'Sora_700Bold';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={
          focusManagement
            ? isTamil
              ? 'பூச்சி மேலாண்மை வழிகாட்டி'
              : 'Pest Management Guide'
            : isTamil
              ? 'பயிர் பூச்சி வழிகாட்டி'
              : 'Crop Pest Library'
        }
        subtitle={
          isTamil
            ? 'ஆதார அடிப்படையிலான பூச்சி அறிகுறிகள் & IPM'
            : 'Source-backed crop pests, symptoms & IPM'
        }
        isTamil={isTamil}
        fallbackRoute="/tools/pest-identification"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ToolsSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={
            isTamil
              ? 'பூச்சி பெயர் அல்லது பயிர் தேடுக...'
              : 'Search pest name, scientific name, or crop...'
          }
          isTamil={isTamil}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {CROP_FILTERS.map((c) => {
            const active = selectedCrop === c.id;
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedCrop(c.id)}
                style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { fontFamily: fontSemi },
                    active ? styles.chipTextActive : styles.chipTextIdle,
                  ]}
                >
                  {isTamil ? c.ta : c.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {selectedCrop !== 'beneficial' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {REGION_FILTERS.map((r) => {
              const active = selectedRegion === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => setSelectedRegion(r.id)}
                  style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { fontFamily: fontSemi },
                      active ? styles.chipTextActive : styles.chipTextIdle,
                    ]}
                  >
                    {isTamil ? r.ta : r.en}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {loading ? (
          <ToolLoadingState
            message={isTamil ? 'பூச்சி வழிகாட்டி ஏற்றப்படுகிறது...' : 'Loading pest library...'}
          />
        ) : items.length === 0 ? (
          <ToolEmptyState
            title={isTamil ? 'பூச்சி பதிவுகள் இல்லை' : 'No Matching Pests Found'}
            body={
              isTamil
                ? 'வேறு பயிர் அல்லது தேடல் சொல்லை முயற்சிக்கவும்.'
                : 'Try selecting another crop or clearing your search query.'
            }
            isTamil={isTamil}
          />
        ) : (
          items.map((item) => {
            const expanded = expandedId === item.id || focusManagement;
            const mgmt = item.managementGuidance;
            const orgItems = isTamil ? mgmt.organic.itemsTa : mgmt.organic.itemsEn;
            const ipmItems = isTamil ? mgmt.ipm.itemsTa : mgmt.ipm.itemsEn;

            return (
              <ToolSectionCard
                key={item.id}
                title={`${isTamil ? item.name.ta : item.name.en} · ${
                  isTamil ? item.cropName.ta : item.cropName.en
                }`}
                isTamil={isTamil}
              >
                <View style={styles.topMetaRow}>
                  <Text style={styles.scientific}>{item.scientificName}</Text>
                  {(() => {
                    const badge = getFriendlyBadge(item, isTamil);
                    return (
                      <View
                        style={[
                          styles.badge,
                          badge.amber ? styles.badgeAmber : styles.badgeGreen,
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { fontFamily: fontSemi },
                            badge.amber ? styles.badgeTextAmber : styles.badgeTextGreen,
                          ]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    );
                  })()}
                </View>

                {item.overview ? (
                  <Text style={[styles.bodyText, { fontFamily: fontBody }]}>
                    {isTamil ? item.overview.ta : item.overview.en}
                  </Text>
                ) : null}

                {item.symptoms.map((s, idx) => (
                  <Text key={idx} style={[styles.bodyText, { fontFamily: fontBody }]}>
                    • {isTamil ? s.ta : s.en}
                  </Text>
                ))}

                <Text style={[styles.inspectText, { fontFamily: fontSemi }]}>
                  {isTamil ? 'ஆய்வு: ' : 'Inspect: '}
                  {isTamil ? item.inspection.ta : item.inspection.en}
                </Text>

                {!focusManagement ? (
                  <Pressable
                    onPress={() => setExpandedId(expanded ? null : item.id)}
                    style={styles.expandBtn}
                  >
                    <Text style={[styles.expandBtnText, { fontFamily: fontSemi }]}>
                      {expanded
                        ? isTamil
                          ? 'மேலாண்மையை மறை ▲'
                          : 'Hide Management & Sources ▲'
                        : isTamil
                          ? 'மேலாண்மை & ஆதாரங்களைப் பார் ▼'
                          : 'View Management & Sources ▼'}
                    </Text>
                  </Pressable>
                ) : null}

                {expanded ? (
                  <View style={styles.expandedBox}>
                    {orgItems.length > 0 ? (
                      <View style={styles.subCardGreen}>
                        <Text style={[styles.subTitle, { fontFamily: fontHeading }]}>
                          {isTamil ? 'இயற்கை & சாகுபடி முறைகள்' : 'Cultural & Biological Control'}
                        </Text>
                        {orgItems.map((g, i) => (
                          <Text key={i} style={[styles.bodyText, { fontFamily: fontBody }]}>
                            • {g}
                          </Text>
                        ))}
                      </View>
                    ) : null}

                    <View style={styles.subCardAmber}>
                      <Text style={[styles.subTitle, { fontFamily: fontHeading }]}>
                        {isTamil ? 'ஒருங்கிணைந்த பூச்சி மேலாண்மை (IPM)' : 'IPM Guidance'}
                      </Text>
                      {ipmItems.map((g, i) => (
                        <Text key={i} style={[styles.bodyText, { fontFamily: fontBody }]}>
                          • {g}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.subCardBlue}>
                      <Text style={[styles.subTitle, { fontFamily: fontHeading }]}>
                        {isTamil ? 'ரசாயன கட்டுப்பாடு' : 'Chemical Guidance'}
                      </Text>
                      <Text style={[styles.bodyText, { fontFamily: fontBody }]}>
                        {isTamil ? mgmt.chemical.messageTa : mgmt.chemical.messageEn}
                      </Text>
                    </View>

                    {item.sourceReferences.length > 0 ? (
                      <View style={styles.sourcesWrap}>
                        <Text style={[styles.sourcesTitle, { fontFamily: fontSemi }]}>
                          {isTamil ? 'ஆதாரங்கள்:' : 'Sources:'}
                        </Text>
                        {item.sourceReferences.map((src) => (
                          <Pressable
                            key={src.sourceId}
                            onPress={() => void Linking.openURL(src.url)}
                          >
                            <Text style={[styles.sourceLink, { fontFamily: fontBody }]}>
                              [{src.sourceId}] {src.publisher} — {src.scope} ({src.reviewedDate})
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </ToolSectionCard>
            );
          })
        )}

        <ToolDisclaimer
          text={
            isTamil
              ? 'அனைத்து பூச்சி தகவல்களும் வேளாண் விரிவாக்க ஆதாரங்களை அடிப்படையாகக் கொண்டவை. மருந்து தெளிப்பதற்கு முன் வேளாண் அலுவலரிடம் உறுதிப்படுத்தவும்.'
              : 'All pest entries are grounded in agricultural extension references. Confirm locally with an Agricultural Officer before spraying.'
          }
          isTamil={isTamil}
        />
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 120, gap: 12 },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipActive: { backgroundColor: '#194E32', borderColor: '#194E32' },
  chipIdle: { backgroundColor: '#FFFFFF', borderColor: '#D6E6CE' },
  chipText: { fontSize: 12.5 },
  chipTextActive: { color: '#FFFFFF' },
  chipTextIdle: { color: '#194E32' },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  scientific: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    fontStyle: 'italic',
    color: TOOLS_COLORS.primary,
    flex: 1,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeGreen: { backgroundColor: '#DCFCE7' },
  badgeAmber: { backgroundColor: '#FEF3C7' },
  badgeText: { fontSize: 11 },
  badgeTextGreen: { color: '#166534' },
  badgeTextAmber: { color: '#92400E' },
  bodyText: { fontSize: 13, color: TOOLS_COLORS.textPrimary, lineHeight: 19 },
  inspectText: { fontSize: 12.5, color: TOOLS_COLORS.textSecondary, lineHeight: 18 },
  expandBtn: { paddingTop: 4 },
  expandBtnText: { fontSize: 12.5, color: '#194E32' },
  expandedBox: { gap: 8, paddingTop: 6 },
  subCardGreen: {
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  subCardAmber: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  subCardBlue: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  subTitle: { fontSize: 13, color: TOOLS_COLORS.textPrimary },
  sourcesWrap: { gap: 4, paddingTop: 4 },
  sourcesTitle: { fontSize: 12, color: TOOLS_COLORS.textSecondary },
  sourceLink: { fontSize: 12, color: '#194E32', textDecorationLine: 'underline' },
});
