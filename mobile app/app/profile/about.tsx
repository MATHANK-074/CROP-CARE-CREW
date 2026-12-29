import React, { useMemo } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { getAboutAppMetadata } from '../../services/aboutService';
import {
  SUPPORT_COLORS,
  SupportIcon,
  SupportNavRow,
  SupportPrimaryButton,
  SupportScreenHeader,
  SupportSection,
} from '../../components/profile/support/SupportShared';

export default function AboutScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const a = t.about;

  const meta = useMemo(() => getAboutAppMetadata(), []);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${a.shareMessagePrefix} (v${meta.version})`,
      });
    } catch {
      // User cancelled or share unsupported
    }
  };

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={a.title}
        subtitle={a.subtitle}
        fallbackRoute="/profile"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandCard}>
          <View style={styles.brandBadge}>
            <SupportIcon name="sprout" size={26} color={SUPPORT_COLORS.primary} />
          </View>
          <Text style={styles.brandTitle}>{meta.name}</Text>
          <Text style={[styles.brandMeta, isTamil && styles.tamilRegular]}>
            {a.versionLabel} {meta.version} • {a.platformLabel}: {meta.platform}
          </Text>
          <Text style={[styles.missionHeading, isTamil && styles.tamilBold]}>
            {a.missionTitle}
          </Text>
          <Text style={[styles.missionBody, isTamil && styles.tamilRegular]}>
            {a.missionBody}
          </Text>
        </View>

        <SupportSection title={a.exploreSection} isTamil={isTamil}>
          <SupportNavRow
            icon={<SupportIcon name="team" />}
            title={a.ourTeamTitle}
            subtitle={a.ourTeamDesc}
            onPress={() => router.push('/profile/our-team')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="leaf" />}
            title={a.appFeaturesTitle}
            subtitle={a.appFeaturesDesc}
            onPress={() => router.push('/profile/app-features')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="sparkles" />}
            title={a.whatsNewTitle}
            subtitle={a.whatsNewDesc}
            onPress={() => router.push('/profile/whats-new')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="code" />}
            title={a.licensesTitle}
            subtitle={a.licensesDesc}
            onPress={() => router.push('/profile/open-source-licenses')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="mail" />}
            title={a.contactTitle}
            subtitle={a.contactDesc}
            showDivider={false}
            onPress={() => router.push('/profile/contact-us')}
            isTamil={isTamil}
          />
        </SupportSection>

        <SupportPrimaryButton
          label={a.shareAppBtn}
          onPress={handleShare}
          variant="secondary"
          isTamil={isTamil}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  brandCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 18,
    marginBottom: 16,
    gap: 8,
  },
  brandBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: SUPPORT_COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  brandTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 20,
    color: SUPPORT_COLORS.forest,
  },
  brandMeta: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: SUPPORT_COLORS.primary,
  },
  missionHeading: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.forest,
    marginTop: 6,
  },
  missionBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 20,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
