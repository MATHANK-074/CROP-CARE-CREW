import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolDisclaimer,
  ToolEmptyState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSourceCard,
} from '../../components/tools/ToolsShared';
import { GOVERNMENT_SCHEMES } from '../../data/toolsReferences';
import { useAuth, useLanguage } from '../../hooks';
import { saveAdvisoryItem } from '../../services/toolsStorageService';

export default function SchemeDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { language } = useLanguage();
  const { session } = useAuth();
  const isTamil = language === 'ta';
  const [saved, setSaved] = useState(false);

  const scheme = useMemo(
    () => GOVERNMENT_SCHEMES.find((item) => item.id === params.id) ?? null,
    [params.id]
  );

  const handleOpenPortal = async () => {
    if (!scheme) return;
    try {
      const supported = await Linking.canOpenURL(scheme.officialUrl);
      if (supported) {
        await Linking.openURL(scheme.officialUrl);
      } else {
        Alert.alert(
          isTamil ? 'இணையதளத்தை திறக்க முடியவில்லை' : 'Cannot open portal',
          scheme.officialUrl
        );
      }
    } catch {
      Alert.alert(
        isTamil ? 'இணையதளத்தை திறக்க முடியவில்லை' : 'Cannot open portal',
        scheme.officialUrl
      );
    }
  };

  const handleSave = async () => {
    if (!scheme || !session?.user?.id) return;
    await saveAdvisoryItem(session.user.id, {
      id: `scheme-${scheme.id}`,
      category: 'scheme',
      title: isTamil ? scheme.nameTa : scheme.nameEn,
      subtitle: isTamil ? scheme.departmentTa : scheme.departmentEn,
      summary: isTamil ? scheme.overviewTa : scheme.overviewEn,
      route: `/tools/scheme-details?id=${scheme.id}`,
    });
    setSaved(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ToolScreenHeader
        title={
          scheme
            ? isTamil
              ? scheme.nameTa
              : scheme.nameEn
            : isTamil
              ? 'திட்ட விவரம்'
              : 'Scheme Details'
        }
        subtitle={
          scheme
            ? isTamil
              ? scheme.departmentTa
              : scheme.departmentEn
            : undefined
        }
        fallbackRoute="/tools/government-schemes"
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!scheme ? (
          <ToolEmptyState
            title={isTamil ? 'திட்டம் கிடைக்கவில்லை' : 'Scheme not found'}
            body={
              isTamil
                ? 'அரசு திட்டங்கள் பட்டியலில் இருந்து ஒரு திட்டத்தைத் தேர்ந்தெடுக்கவும்.'
                : 'Please select a valid scheme from the Government Schemes directory.'
            }
            isTamil={isTamil}
          />
        ) : (
          <>
            <ToolSectionCard
              title={isTamil ? 'திட்ட சுருக்கம்' : 'Overview'}
              isTamil={isTamil}
            >
              <Text style={styles.bodyText}>
                {isTamil ? scheme.overviewTa : scheme.overviewEn}
              </Text>
            </ToolSectionCard>

            <ToolSectionCard
              title={isTamil ? 'முக்கிய நன்மைகள்' : 'Key Benefits'}
              isTamil={isTamil}
            >
              <Text style={styles.bodyText}>
                {isTamil ? scheme.benefitsTa : scheme.benefitsEn}
              </Text>
            </ToolSectionCard>

            <ToolSectionCard
              title={isTamil ? 'தகுதி' : 'Eligibility'}
              isTamil={isTamil}
            >
              <Text style={styles.bodyText}>
                {isTamil ? scheme.eligibilityTa : scheme.eligibilityEn}
              </Text>
            </ToolSectionCard>

            <ToolSectionCard
              title={isTamil ? 'தேவையான ஆவணங்கள்' : 'Required Documents'}
              isTamil={isTamil}
            >
              {(isTamil ? scheme.documentsTa : scheme.documentsEn).map(
                (d, i) => (
                  <View key={i} style={styles.bulletRow}>
                    <Text style={styles.bullet}>•</Text>
                    <Text style={styles.bodyText}>{d}</Text>
                  </View>
                )
              )}
            </ToolSectionCard>

            <ToolSectionCard
              title={isTamil ? 'விண்ணப்பிக்கும் முறை' : 'How to Apply'}
              isTamil={isTamil}
            >
              <Text style={styles.bodyText}>
                {isTamil
                  ? scheme.applicationProcessTa
                  : scheme.applicationProcessEn}
              </Text>
            </ToolSectionCard>

            <ToolSourceCard
              source={`${isTamil ? scheme.departmentTa : scheme.departmentEn} — ${scheme.lastVerifiedNote}`}
              isTamil={isTamil}
            />

            {saved ? (
              <ToolAvailabilityNotice
                title={isTamil ? 'சேமிக்கப்பட்டது' : 'Scheme Saved'}
                body={
                  isTamil
                    ? 'சேமிக்கப்பட்ட ஆலோசனைகளில் இதை எப்போது வேண்டுமானாலும் பார்க்கலாம்.'
                    : 'Saved to your Saved Advisories for offline reference.'
                }
                isTamil={isTamil}
              />
            ) : null}

            <ToolPrimaryButton
              label={
                isTamil ? 'அதிகாரப்பூர்வ இணையதளம் திற' : 'Open Official Portal'
              }
              onPress={handleOpenPortal}
              isTamil={isTamil}
            />
            <ToolSecondaryButton
              label={isTamil ? 'திட்டத்தைச் சேமி' : 'Save Scheme'}
              onPress={handleSave}
              isTamil={isTamil}
            />
          </>
        )}

        <ToolDisclaimer
          text={
            isTamil
              ? 'அரசு விதிமுறைகள் மற்றும் காலக்கெடு மாற்றங்களுக்கு உட்பட்டவை. அதிகாரப்பூர்வ அறிவிப்பைப் பார்க்கவும்.'
              : 'Scheme terms and seasonal enrollment windows are subject to official government notifications.'
          }
          isTamil={isTamil}
        />
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 100 },
  bodyText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: TOOLS_COLORS.textPrimary,
    lineHeight: 20,
  },
  bulletRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bullet: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: TOOLS_COLORS.primary,
    lineHeight: 20,
  },
});
