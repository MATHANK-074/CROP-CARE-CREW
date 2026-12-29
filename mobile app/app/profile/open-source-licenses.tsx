import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { OPEN_SOURCE_LICENSES } from '../../services/aboutService';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function OpenSourceLicensesScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const a = t.about;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={a.licensesTitle}
        subtitle={a.licensesDesc}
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
          title={a.licensesNoticeTitle}
          body={a.licensesNoticeBody}
          isTamil={isTamil}
        />

        <View style={styles.listCard}>
          {OPEN_SOURCE_LICENSES.map((pkg, idx) => (
            <View
              key={pkg.name}
              style={[
                styles.row,
                idx < OPEN_SOURCE_LICENSES.length - 1 && styles.rowDivider,
              ]}
            >
              <View style={styles.topRow}>
                <Text style={styles.pkgName}>{pkg.name}</Text>
                <View style={styles.licenseBadge}>
                  <Text style={styles.licenseText}>{pkg.license}</Text>
                </View>
              </View>
              <Text style={styles.pkgVersion}>{pkg.version}</Text>
              <Text style={[styles.pkgPurpose, isTamil && styles.tamilRegular]}>
                {isTamil ? pkg.purposeTa : pkg.purposeEn}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    overflow: 'hidden',
  },
  row: { padding: 14, gap: 4 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pkgName: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: SUPPORT_COLORS.forest,
  },
  licenseBadge: {
    backgroundColor: SUPPORT_COLORS.softGreen,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  licenseText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: SUPPORT_COLORS.primary,
  },
  pkgVersion: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: SUPPORT_COLORS.textSecondary,
  },
  pkgPurpose: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: SUPPORT_COLORS.textPrimary,
  },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
