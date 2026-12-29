import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useLanguage } from '../../context/LanguageContext';
import { CONTACT_CHANNELS } from '../../services/aboutService';
import {
  ChevronRightSmall,
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportScreenHeader,
} from '../../components/profile/support/SupportShared';

export default function ContactUsScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const a = t.about;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={a.contactTitle}
        subtitle={a.contactDesc}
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
          title={a.contactNoticeTitle}
          body={a.contactNoticeBody}
          isTamil={isTamil}
        />

        <View style={styles.list}>
          {CONTACT_CHANNELS.map((ch) => {
            const actionable = ch.actionType !== 'info_only' && Boolean(ch.targetRoute);
            return (
              <Pressable
                key={ch.id}
                disabled={!actionable}
                onPress={() => {
                  if (ch.targetRoute) {
                    router.push(ch.targetRoute as '/profile/help-center' | '/profile/feedback');
                  }
                }}
                style={({ pressed }) => [
                  styles.card,
                  actionable && pressed && { opacity: 0.9 },
                ]}
              >
                <View style={styles.topRow}>
                  <Text style={[styles.title, isTamil && styles.tamilBold]}>
                    {isTamil ? ch.titleTa : ch.titleEn}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      ch.actionType === 'info_only' && styles.badgeMuted,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        ch.actionType === 'info_only' && styles.badgeTextMuted,
                        isTamil && styles.tamilSemiBold,
                      ]}
                    >
                      {isTamil ? ch.statusTa : ch.statusEn}
                    </Text>
                  </View>
                </View>
                <View style={styles.bottomRow}>
                  <Text style={[styles.detail, isTamil && styles.tamilRegular]}>
                    {isTamil ? ch.detailTa : ch.detailEn}
                  </Text>
                  {actionable ? <ChevronRightSmall /> : null}
                </View>
              </Pressable>
            );
          })}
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
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 15,
    gap: 8,
  },
  topRow: {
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
    paddingVertical: 4,
  },
  badgeMuted: {
    backgroundColor: '#F1F5F9',
  },
  badgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: SUPPORT_COLORS.primary,
  },
  badgeTextMuted: {
    color: '#475569',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detail: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textSecondary,
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
