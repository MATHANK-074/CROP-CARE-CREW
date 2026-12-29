import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSync } from '../../context/SyncContext';
import type { DeleteReasonKey } from '../../types/privacy';
import {
  SUPPORT_COLORS,
  SupportNoticeBanner,
  SupportPrimaryButton,
  SupportScreenHeader,
  SupportSection,
} from '../../components/profile/support/SupportShared';

const REASONS: { key: DeleteReasonKey; en: string; ta: string }[] = [
  { key: 'not_useful', en: 'Not using the app right now', ta: 'தற்போது பயன்படுத்துவதில்லை' },
  { key: 'privacy_concern', en: 'Privacy or data concern', ta: 'தனியுரிமை குறித்த கவலை' },
  { key: 'switching_account', en: 'Switching to another account', ta: 'வேறு கணக்கிற்கு மாறுகிறேன்' },
  { key: 'too_complex', en: 'Difficult to navigate', ta: 'பயன்படுத்த கடினமாக உள்ளது' },
  { key: 'other', en: 'Other reason', ta: 'பிற காரணம்' },
];

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const isTamil = language === 'ta';
  const { session } = useAuth();
  const { overview } = useSync();
  const p = t.privacyData;

  const [reason, setReason] = useState<DeleteReasonKey | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [previewChecked, setPreviewChecked] = useState(false);

  const pendingCount = overview?.pendingCount ?? 0;
  const isReady = confirmText.trim().toUpperCase() === 'DELETE' && acknowledged;

  return (
    <View style={styles.root}>
      <SupportScreenHeader
        title={p.deleteAccountTitle}
        subtitle={p.deleteAccountDesc}
        fallbackRoute="/profile/privacy-data"
        isTamil={isTamil}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <SupportNoticeBanner
          tone="danger"
          title={p.deleteWarningTitle}
          body={p.deleteWarningBody}
          isTamil={isTamil}
        />

        {pendingCount > 0 ? (
          <SupportNoticeBanner
            tone="warning"
            title={`${p.deletePendingSyncTitle} (${pendingCount})`}
            body={p.deletePendingSyncBody}
            isTamil={isTamil}
          />
        ) : null}

        {session?.user?.email ? (
          <View style={styles.accountBox}>
            <Text style={[styles.accountLabel, isTamil && styles.tamilSemiBold]}>
              {isTamil ? 'தற்போதைய கணக்கு' : 'Current Account'}
            </Text>
            <Text style={styles.accountValue}>{session.user.email}</Text>
          </View>
        ) : null}

        <SupportSection title={p.deleteReasonTitle} isTamil={isTamil}>
          {REASONS.map((r, idx) => {
            const active = reason === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => setReason(r.key)}
                style={[styles.reasonRow, idx < REASONS.length - 1 && styles.rowDivider]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                  {active ? <View style={styles.radioInner} /> : null}
                </View>
                <Text style={[styles.reasonText, isTamil && styles.tamilRegular]}>
                  {isTamil ? r.ta : r.en}
                </Text>
              </Pressable>
            );
          })}
        </SupportSection>

        <View style={styles.confirmCard}>
          <Text style={[styles.inputLabel, isTamil && styles.tamilSemiBold]}>
            {p.deleteConfirmInputLabel}
          </Text>
          <TextInput
            value={confirmText}
            onChangeText={(val) => {
              setPreviewChecked(false);
              setConfirmText(val);
            }}
            placeholder={p.deleteConfirmPlaceholder}
            placeholderTextColor="#94A3B8"
            autoCapitalize="characters"
            style={styles.input}
          />

          <Pressable
            onPress={() => {
              setPreviewChecked(false);
              setAcknowledged((prev) => !prev);
            }}
            style={styles.ackRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: acknowledged }}
          >
            <View style={[styles.checkbox, acknowledged && styles.checkboxActive]}>
              {acknowledged ? <Text style={styles.checkmark}>✓</Text> : null}
            </View>
            <Text style={[styles.ackText, isTamil && styles.tamilRegular]}>{p.deleteAckLabel}</Text>
          </Pressable>
        </View>

        <SupportPrimaryButton
          label={p.deletePreviewBtn}
          onPress={() => setPreviewChecked(true)}
          disabled={!isReady}
          variant="danger"
          isTamil={isTamil}
        />

        {previewChecked ? (
          <View style={styles.resultWrap}>
            <SupportNoticeBanner
              tone="info"
              title={p.deletePreviewBannerTitle}
              body={p.deletePreviewBannerBody}
              isTamil={isTamil}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SUPPORT_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36 },
  accountBox: {
    backgroundColor: SUPPORT_COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 14,
    marginBottom: 16,
  },
  accountLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: SUPPORT_COLORS.textSecondary,
  },
  accountValue: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.forest,
    marginTop: 2,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: SUPPORT_COLORS.primary },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: SUPPORT_COLORS.primary,
  },
  reasonText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: SUPPORT_COLORS.textPrimary,
  },
  confirmCard: {
    backgroundColor: SUPPORT_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    padding: 15,
    marginBottom: 16,
    gap: 10,
  },
  inputLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13.5,
    color: SUPPORT_COLORS.forest,
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    paddingHorizontal: 12,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: SUPPORT_COLORS.textPrimary,
    backgroundColor: '#FAFBF9',
  },
  ackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxActive: {
    backgroundColor: SUPPORT_COLORS.primary,
    borderColor: SUPPORT_COLORS.primary,
  },
  checkmark: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  ackText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 19,
    color: SUPPORT_COLORS.textSecondary,
  },
  resultWrap: { marginTop: 16 },
  tamilSemiBold: { fontFamily: 'NotoSansTamil_600SemiBold' },
  tamilRegular: { fontFamily: 'NotoSansTamil_400Regular' },
});
