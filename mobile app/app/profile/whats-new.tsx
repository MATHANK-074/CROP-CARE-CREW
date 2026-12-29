import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { RELEASE_HIGHLIGHTS } from '../../services/aboutService';
import {
  SUPPORT_COLORS,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function WhatsNewScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const a = t.about;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={a.whatsNewTitle}
        subtitle={a.whatsNewDesc}
        fallbackRoute="/profile/about"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {RELEASE_HIGHLIGHTS.map((rel) => (
          <View key={rel.id} style={styles.card}>
            <View style={styles.pillRow}>
              <View style={styles.versionPill}>
                <Text style={styles.versionText}>{rel.versionLabel}</Text>
              </View>
              <Text style={[styles.stageText, isTamil && styles.tamilSemiBold]}>
                {isTamil ? rel.stageLabelTa : rel.stageLabelEn}
              </Text>
            </View>
            <Text style={[styles.title, isTamil && styles.tamilBold]}>
              {isTamil ? rel.titleTa : rel.titleEn}
            </Text>
            {(isTamil ? rel.bulletsTa : rel.bulletsEn).map((b, idx) => (
              <Text key={idx} style={[styles.bullet, isTamil && styles.tamilRegular]}>
                • {b}
              </Text>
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
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 16,
    gap: 8,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  versionPill: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  versionText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 11.5,
    color: SUPPORT_COLORS.primary,
  },
  stageText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: SUPPORT_COLORS.textSecondary,
  },
  title: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
  },
  bullet: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: SUPPORT_COLORS.textPrimary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
