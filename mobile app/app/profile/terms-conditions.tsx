import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { TERMS_CONDITIONS_SECTIONS } from '../../services/privacyService';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function TermsConditionsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const p = t.privacyData;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.termsTitle}
        subtitle={p.termsDesc}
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
              ? 'இந்த விதிமுறைகள் UI முன்னோட்டத்திற்காக மட்டுமே. பொது வெளியீட்டிற்கு முன் இறுதி செய்யப்படும்.'
              : 'These Terms & Conditions are a prototype draft for preview and require formal review prior to production launch.'
          }
          isTamil={isTamil}
        />

        {TERMS_CONDITIONS_SECTIONS.map((sec) => (
          <View key={sec.id} style={styles.card}>
            <Text style={[styles.heading, isTamil && styles.tamilBold]}>
              {isTamil ? sec.headingTa : sec.headingEn}
            </Text>
            <Text style={[styles.body, isTamil && styles.tamilRegular]}>
              {isTamil ? sec.bodyTa : sec.bodyEn}
            </Text>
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
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
