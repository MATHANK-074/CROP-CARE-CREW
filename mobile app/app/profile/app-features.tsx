import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { APP_FEATURE_OVERVIEW } from '../../services/aboutService';
import {
  SUPPORT_COLORS,
  SupportIcon,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function AppFeaturesScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const a = t.about;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={a.appFeaturesTitle}
        subtitle={a.appFeaturesDesc}
        fallbackRoute="/profile/about"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {APP_FEATURE_OVERVIEW.map((feat) => (
          <View key={feat.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.iconBox}>
                <SupportIcon name={feat.iconName} />
              </View>
              <View style={styles.titleWrap}>
                <Text style={[styles.title, isTamil && styles.tamilBold]}>
                  {isTamil ? feat.titleTa : feat.titleEn}
                </Text>
                <View style={styles.badge}>
                  <Text style={[styles.badgeText, isTamil && styles.tamilSemiBold]}>
                    {isTamil ? feat.statusTa : feat.statusEn}
                  </Text>
                </View>
              </View>
            </View>
            <Text style={[styles.desc, isTamil && styles.tamilRegular]}>
              {isTamil ? feat.descriptionTa : feat.descriptionEn}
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
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 15,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: SUPPORT_COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.forest,
  },
  badge: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: SUPPORT_COLORS.primary,
  },
  desc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 19,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
