import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function OurTeamScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const a = t.about;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={a.ourTeamTitle}
        subtitle={a.ourTeamDesc}
        fallbackRoute="/profile/about"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SupportNoticeBanner
          tone="info"
          title={a.teamNoticeTitle}
          body={a.teamNoticeBody}
          isTamil={isTamil}
        />

        <View style={styles.card}>
          <Text style={[styles.heading, isTamil && styles.tamilBold]}>
            {isTamil ? 'KrishiGuard திட்ட நோக்கம்' : 'KrishiGuard Project Focus'}
          </Text>
          <Text style={[styles.body, isTamil && styles.tamilRegular]}>
            {a.missionBody}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={[styles.heading, isTamil && styles.tamilBold]}>
            {isTamil ? 'வடிவமைப்பு கோட்பாடுகள்' : 'Engineering & Field Principles'}
          </Text>
          <Text style={[styles.bullet, isTamil && styles.tamilRegular]}>
            •{' '}
            {isTamil
              ? 'ஆஃப்லைன்-முதல் தரவு சேமிப்பு மற்றும் நம்பகமான ஒத்திசைவு.'
              : 'Offline-first storage so field work continues without connectivity.'}
          </Text>
          <Text style={[styles.bullet, isTamil && styles.tamilRegular]}>
            •{' '}
            {isTamil
              ? 'ஆங்கிலம் மற்றும் தமிழ் ஆகிய இரு மொழிகளிலும் தெளிவான வழிகாட்டுதல்.'
              : 'Clear bilingual English and Tamil guidance for farmers and dairy producers.'}
          </Text>
          <Text style={[styles.bullet, isTamil && styles.tamilRegular]}>
            •{' '}
            {isTamil
              ? 'சரிபார்க்கப்பட்ட வேளாண் மற்றும் சந்தை தரவுகளை மட்டுமே பயன்படுத்துதல்.'
              : 'Deterministic planning without unverified scientific claims or automatic chemical prescriptions.'}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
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
  bullet: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: SUPPORT_COLORS.textPrimary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
