import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import { useLanguage, useModuleNavigation } from '../../hooks';

const SECTION_META: Record<
  string,
  { en: string; ta: string; descEn: string; descTa: string }
> = {
  'add-cow': {
    en: 'Add Cow Registration',
    ta: 'மாடு பதிவு செய்தல்',
    descEn:
      'Cow registration and ear-tag onboarding will be enabled in the next Livestock phase. Existing farm and user data remain preserved.',
    descTa:
      'மாடு பதிவு மற்றும் அடையாள எண் சேர்த்தல் அடுத்த கட்டத்தில் இயக்கப்படும்.',
  },
  milk: {
    en: 'Milk Production',
    ta: 'பால் உற்பத்தி',
    descEn:
      'Morning and evening milk yield recording and cow-wise production history are scheduled for the upcoming Dairy Management phase.',
    descTa:
      'காலை மற்றும் மாலை பால் அளவு பதிவு அடுத்த கட்டத்தில் இயக்கப்படும்.',
  },
  feed: {
    en: 'Feed & Nutrition',
    ta: 'தீவனம் மற்றும் ஊட்டச்சத்து',
    descEn:
      'Fodder consumption, feeding logs, and nutrition history are scheduled for the upcoming Dairy Management phase.',
    descTa:
      'தீவனப் பதிவு மற்றும் ஊட்டச்சத்து வரலாறு அடுத்த கட்டத்தில் இயக்கப்படும்.',
  },
  health: {
    en: 'Health & Vaccination',
    ta: 'உடல்நலம் மற்றும் தடுப்பூசி',
    descEn:
      'Health observations, veterinary treatment records, and vaccination tracking are scheduled for the upcoming Dairy Management phase.',
    descTa:
      'உடல்நலக் கண்காணிப்பு மற்றும் தடுப்பூசி பதிவுகள் அடுத்த கட்டத்தில் இயக்கப்படும்.',
  },
  breeding: {
    en: 'Breeding & Calving',
    ta: 'இனப்பெருக்கம் மற்றும் கன்று ஈனுதல்',
    descEn:
      'Heat observations, insemination records, pregnancy checks, and calving history are scheduled for the upcoming Dairy Management phase.',
    descTa:
      'சினைப் பதிவுகள் மற்றும் கன்று ஈனுதல் வரலாறு அடுத்த கட்டத்தில் இயக்கப்படும்.',
  },
  finances: {
    en: 'Dairy Income & Expenses',
    ta: 'பால் பண்ணை வரவு மற்றும் செலவு',
    descEn:
      'Milk sale records, feed expenses, and veterinary cost tracking are scheduled for the upcoming Dairy Management phase.',
    descTa:
      'பால் விற்பனை மற்றும் தீவனச் செலவுப் பதிவுகள் அடுத்த கட்டத்தில் இயக்கப்படும்.',
  },
};

export default function LivestockSectionFoundationScreen() {
  const insets = useSafeAreaInsets();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { handleBack } = useModuleNavigation({ initialTab: 'main', fallbackRoute: '/livestock' });

  const meta = SECTION_META[String(section || '')] || {
    en: 'Dairy Cattle Module',
    ta: 'பால் மாடு பிரிவு',
    descEn: 'This dairy cattle feature is scheduled for an upcoming phase.',
    descTa: 'இந்தப் பால் மாடு வசதி அடுத்த கட்டத்தில் சேர்க்கப்படும்.',
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
        <Pressable onPress={handleBack} style={styles.backBtn} accessibilityRole="button">
          <BackArrowIcon size={20} color="#142A10" />
        </Pressable>
        <Text style={[styles.title, isTamil && styles.tamilBold]} numberOfLines={1}>
          {isTamil ? meta.ta : meta.en}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.badge}>
            <Text style={[styles.badgeText, isTamil && styles.tamilBold]}>
              {isTamil ? 'விரைவில் வருகிறது' : 'Coming in Next Phase'}
            </Text>
          </View>
          <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
            {isTamil ? meta.ta : meta.en}
          </Text>
          <Text style={[styles.cardDesc, isTamil && styles.tamilBody]}>
            {isTamil ? meta.descTa : meta.descEn}
          </Text>
          <Pressable onPress={handleBack} style={styles.returnBtn} accessibilityRole="button">
            <Text style={[styles.returnBtnText, isTamil && styles.tamilBold]}>
              {isTamil ? 'கால்நடை முகப்பிற்குத் திரும்பு' : 'Back to Livestock'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F6FAF3',
    borderWidth: 1,
    borderColor: '#DCE8D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontFamily: 'Sora_800ExtraBold', fontSize: 19, color: '#142A10' },
  body: { padding: 16 },
  card: {
    backgroundColor: '#FAFDF9',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8D6',
    padding: 18,
    gap: 10,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontFamily: 'Manrope_700Bold', fontSize: 11.5, color: '#08752B' },
  cardTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#142A10' },
  cardDesc: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, lineHeight: 20, color: '#536052' },
  returnBtn: {
    marginTop: 6,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  returnBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
