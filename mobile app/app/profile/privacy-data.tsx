import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  SUPPORT_COLORS,
  SupportIcon,
  SupportNavRow,
  SupportNoticeBanner,
  SupportScreenHeader,
  SupportSection,
} from '../../components/profile/support/SupportShared';

export default function PrivacyDataHubScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const p = t.privacyData;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.hubTitle}
        subtitle={p.hubSubtitle}
        fallbackRoute="/profile"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SupportNoticeBanner
          tone="info"
          title={isTamil ? 'தனியுரிமை & கட்டுப்பாடு' : 'Your Farm Data Controls'}
          body={
            isTamil
              ? 'சாதன அனுமதிகள், தனியுரிமை விருப்பங்கள் மற்றும் கொள்கை வரைவுகளை இங்கே பார்க்கலாம்.'
              : 'Review policy drafts, inspect live device permissions, and manage your local privacy controls.'
          }
          isTamil={isTamil}
        />

        <SupportSection title={p.legalSection} isTamil={isTamil}>
          <SupportNavRow
            icon={<SupportIcon name="shield" />}
            title={p.privacyPolicyTitle}
            subtitle={p.privacyPolicyDesc}
            badgeText={p.draftBadge}
            badgeTone="amber"
            onPress={() => router.push('/profile/privacy-policy')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="doc" />}
            title={p.termsTitle}
            subtitle={p.termsDesc}
            badgeText={p.draftBadge}
            badgeTone="amber"
            showDivider={false}
            onPress={() => router.push('/profile/terms-conditions')}
            isTamil={isTamil}
          />
        </SupportSection>

        <SupportSection title={p.controlsSection} isTamil={isTamil}>
          <SupportNavRow
            icon={<SupportIcon name="key" />}
            title={p.permissionsTitle}
            subtitle={p.permissionsDesc}
            onPress={() => router.push('/profile/app-permissions')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="download" />}
            title={p.downloadDataTitle}
            subtitle={p.downloadDataDesc}
            badgeText={p.previewBadge}
            badgeTone="gray"
            onPress={() => router.push('/profile/download-data')}
            isTamil={isTamil}
          />
          <SupportNavRow
            icon={<SupportIcon name="sliders" />}
            title={p.privacyPrefsTitle}
            subtitle={p.privacyPrefsDesc}
            showDivider={false}
            onPress={() => router.push('/profile/privacy-preferences')}
            isTamil={isTamil}
          />
        </SupportSection>

        <SupportSection title={p.dangerSection} isTamil={isTamil}>
          <SupportNavRow
            icon={<SupportIcon name="trash" color={SUPPORT_COLORS.dangerText} />}
            title={p.deleteAccountTitle}
            subtitle={p.deleteAccountDesc}
            badgeText={p.previewBadge}
            badgeTone="red"
            destructive
            showDivider={false}
            onPress={() => router.push('/profile/delete-account')}
            isTamil={isTamil}
          />
        </SupportSection>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
});
