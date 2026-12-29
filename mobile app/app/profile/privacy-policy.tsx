import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { PRIVACY_POLICY_SECTIONS } from '../../services/privacyService';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const p = t.privacyData;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.privacyPolicyTitle}
        subtitle={p.privacyPolicyDesc}
        fallbackRoute="/profile/privacy-data"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SupportNoticeBanner
          tone="warning"
          title={isTamil ? 'முன்மாதிரி வரைவு — சட்ட ஒப்புதல் நிலுவையில்' : 'Prototype Draft — Pending Legal Review'}
          body={
            isTamil
              ? 'இந்த உரை முன்மாதிரி ஆய்விற்காக மட்டுமே. இறுதி வெளியீட்டிற்கு முன் திட்ட உரிமையாளர் மற்றும் சட்ட வல்லுநர்களால் உறுதி செய்யப்படும்.'
              : 'This text is a prototype draft for UI review. Final legal disclosures, retention schedules, and compliance statements require project owner approval.'
          }
          isTamil={isTamil}
        />

        {PRIVACY_POLICY_SECTIONS.map((sec) => (
          <View key={sec.id} style={styles.card}>
            <Text style={[styles.heading, isTamil && styles.tamilBold]}>
              {isTamil ? sec.headingTa : sec.headingEn}
            </Text>
            <Text style={[styles.body, isTamil && styles.tamilRegular]}>
              {isTamil ? sec.bodyTa : sec.bodyEn}
            </Text>
            {(isTamil ? sec.highlightsTa : sec.highlightsEn)?.map((item, idx) => (
              <View key={idx} style={styles.bulletRow}>
                <View style={styles.dot} />
                <Text style={[styles.bulletText, isTamil && styles.tamilRegular]}>{item}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  card: {
    backgroundColor: SUPPORT_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 16,
    gap: 8,
  },
  heading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
  },
  body: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: SUPPORT_COLORS.textSecondary,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: SUPPORT_COLORS.primary,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textPrimary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
