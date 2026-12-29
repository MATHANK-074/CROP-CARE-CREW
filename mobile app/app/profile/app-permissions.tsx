import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import {
  checkAllAppPermissions,
  openDeviceAppSettings,
  requestSinglePermission,
} from '../../services/privacyService';
import type { AppPermissionItem, AppPermissionKey, AppPermissionStatus } from '../../types/privacy';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportPrimaryButton,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function AppPermissionsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const p = t.privacyData;
  const [items, setItems] = useState<AppPermissionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const list = await checkAllAppPermissions();
    setItems(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleRequest = async (key: AppPermissionKey) => {
    await requestSinglePermission(key);
    await refresh();
  };

  const getStatusMeta = (status: AppPermissionStatus) => {
    switch (status) {
      case 'granted':
        return { label: p.permGranted, bg: SUPPORT_COLORS.softGreen, text: SUPPORT_COLORS.primary };
      case 'denied':
        return { label: p.permDenied, bg: SUPPORT_COLORS.dangerBg, text: SUPPORT_COLORS.dangerText };
      case 'undetermined':
        return { label: p.permUndetermined, bg: SUPPORT_COLORS.warningBg, text: SUPPORT_COLORS.warningText };
      case 'not_supported':
        return { label: p.permNotSupported, bg: '#F1F5F9', text: '#475569' };
      default:
        return { label: p.permUnavailable, bg: '#F1F5F9', text: '#475569' };
    }
  };

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.permissionsTitle}
        subtitle={p.permissionsDesc}
        fallbackRoute="/profile/privacy-data"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {Platform.OS === 'web' ? (
          <SupportNoticeBanner
            tone="info"
            title={isTamil ? 'வலை முன்னோட்ட நிலை' : 'Web Browser Preview'}
            body={
              isTamil
                ? 'மொபைல் கேமரா, படத்தொகுப்பு மற்றும் அறிவிப்பு அனுமதிகள் Android/iOS சாதனங்களில் மட்டுமே நேரடியாகச் சரிபார்க்கப்படும்.'
                : 'Native notification, camera, and photo library permissions are reported as Not Supported on Web and checked live on Android/iOS.'
            }
            isTamil={isTamil}
          />
        ) : null}

        <View style={styles.list}>
          {items.map((item) => {
            const meta = getStatusMeta(item.status);
            return (
              <View key={item.key} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={[styles.cardTitle, isTamil && styles.tamilBold]}>
                    {isTamil ? item.titleTa : item.titleEn}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.badgeText, { color: meta.text }, isTamil && styles.tamilSemiBold]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.cardPurpose, isTamil && styles.tamilRegular]}>
                  {isTamil ? item.purposeTa : item.purposeEn}
                </Text>

                <View style={styles.actionsRow}>
                  {item.canRequest && item.status !== 'granted' ? (
                    <Pressable
                      onPress={() => handleRequest(item.key)}
                      style={styles.smallBtnPrimary}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.smallBtnPrimaryText, isTamil && styles.tamilSemiBold]}>
                        {p.permRequestBtn}
                      </Text>
                    </Pressable>
                  ) : null}
                  {Platform.OS !== 'web' ? (
                    <Pressable
                      onPress={() => openDeviceAppSettings()}
                      style={styles.smallBtnOutline}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.smallBtnOutlineText, isTamil && styles.tamilSemiBold]}>
                        {p.permOpenSettingsBtn}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.refreshWrap}>
          <SupportPrimaryButton
            label={loading ? '...' : p.permRefreshBtn}
            onPress={refresh}
            variant="secondary"
            disabled={loading}
            isTamil={isTamil}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  list: { gap: 12 },
  card: {
    backgroundColor: SUPPORT_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 15,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.forest,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
  },
  cardPurpose: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  smallBtnPrimary: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: SUPPORT_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnPrimaryText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  smallBtnOutline: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnOutlineText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: SUPPORT_COLORS.forest,
  },
  refreshWrap: { marginTop: 18 },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
