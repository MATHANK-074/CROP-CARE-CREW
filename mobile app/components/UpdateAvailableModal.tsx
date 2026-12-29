import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  type AppVersionMetadata,
  type UpdateKind,
} from '../services/appUpdateService';
import { useLanguage } from '../hooks';

interface UpdateAvailableModalProps {
  visible: boolean;
  kind: UpdateKind;
  metadata?: AppVersionMetadata;
  currentVersion: string;
  isApplying?: boolean;
  errorMessage?: string | null;
  onUpdateNow: () => void;
  onRemindLater: () => void;
  onRetry?: () => void;
}

export function UpdateAvailableModal({
  visible,
  kind,
  metadata,
  currentVersion,
  isApplying = false,
  errorMessage = null,
  onUpdateNow,
  onRemindLater,
  onRetry,
}: UpdateAvailableModalProps) {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const isRequired = kind === 'apk_required';
  const isOta = kind === 'ota_ready';
  const canDismiss = !isRequired || Boolean(errorMessage) || (!isOta && !metadata?.downloadUrl);

  const notes = metadata
    ? isTamil
      ? metadata.releaseNotes.ta
      : metadata.releaseNotes.en
    : isOta
      ? t.profile.updateOtaReadyDesc
      : '';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (canDismiss && !isApplying) onRemindLater();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (canDismiss && !isApplying) onRemindLater();
        }}
      >
        <Pressable style={styles.card} onPress={() => {}}>
          <View style={styles.badgeRow}>
            <View style={[styles.badge, isRequired && styles.badgeRequired]}>
              <Text style={[styles.badgeText, isRequired && styles.badgeTextRequired]}>
                {isRequired
                  ? t.profile.updateRequiredBadge
                  : isOta
                    ? t.profile.updateOtaBadge
                    : t.profile.updateOptionalBadge}
              </Text>
            </View>
          </View>

          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {isRequired ? t.profile.updateRequiredTitle : t.profile.updateAvailableTitle}
          </Text>

          <Text style={[styles.versionLine, isTamil && styles.tamilBody]}>
            {`${t.profile.updateCurrentVersionLabel}: v${currentVersion}`}
            {metadata?.latestVersion ? `  →  v${metadata.latestVersion}` : ''}
          </Text>

          {!!notes && (
            <View style={styles.notesBox}>
              <Text style={[styles.notesLabel, isTamil && styles.tamilBold]}>
                {t.profile.updateReleaseNotesLabel}
              </Text>
              <Text style={[styles.notesText, isTamil && styles.tamilBody]}>{notes}</Text>
            </View>
          )}

          {!!errorMessage && (
            <View style={styles.errorBox}>
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>{errorMessage}</Text>
            </View>
          )}

          <View style={styles.actions}>
            {canDismiss && (
              <Pressable
                style={[styles.secondaryBtn, isApplying && styles.btnDisabled]}
                onPress={onRemindLater}
                disabled={isApplying}
              >
                <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>
                  {t.profile.updateRemindLater}
                </Text>
              </Pressable>
            )}

            <Pressable
              style={[
                styles.primaryBtn,
                isRequired && styles.primaryBtnFull,
                isApplying && styles.btnDisabled,
              ]}
              onPress={errorMessage && onRetry ? onRetry : onUpdateNow}
              disabled={isApplying}
            >
              {isApplying ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                  {errorMessage
                    ? t.profile.updateRetry
                    : isOta
                      ? t.profile.updateRestartNow
                      : t.profile.updateNow}
                </Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 30, 14, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#DCE8D6',
  },
  badgeRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  badge: {
    backgroundColor: '#E7F5E3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeRequired: {
    backgroundColor: '#FDECEC',
  },
  badgeText: {
    fontFamily: 'Sora_600SemiBold',
    fontSize: 11,
    color: '#08752B',
  },
  badgeTextRequired: {
    color: '#B42318',
  },
  title: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
    marginBottom: 6,
  },
  versionLine: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#465A42',
    marginBottom: 12,
  },
  notesBox: {
    backgroundColor: '#F6F8F4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3ECDF',
    marginBottom: 14,
  },
  notesLabel: {
    fontFamily: 'Sora_600SemiBold',
    fontSize: 12,
    color: '#164521',
    marginBottom: 4,
  },
  notesText: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: '#2A3F25',
  },
  errorBox: {
    backgroundColor: '#FEF3F2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FECDCA',
    marginBottom: 12,
  },
  errorText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: '#B42318',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBDAC6',
    backgroundColor: '#F6F8F4',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontFamily: 'Sora_600SemiBold',
    fontSize: 13,
    color: '#142A10',
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#08752B',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  primaryBtnFull: {
    flex: 1,
  },
  primaryBtnText: {
    fontFamily: 'Sora_600SemiBold',
    fontSize: 13,
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_400Regular',
  },
});
