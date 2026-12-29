import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image as RNImage,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useLanguage } from '../../hooks';
import {
  optimizeProfileImage,
  removeProfilePhoto,
  uploadProfilePhoto,
} from '../../services/profilePhotoService';
import type { AuthSession } from '../../types';

interface ProfilePhotoModalProps {
  visible: boolean;
  session: AuthSession | null;
  farmerName: string;
  currentPhotoUri: string | null;
  onClose: () => void;
  onPhotoUpdated: () => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function SheetGalleryIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="16" rx="2.5" stroke="#164521" strokeWidth="2" />
      <Circle cx="8.5" cy="9.5" r="1.5" fill="#164521" />
      <Path
        d="M5 17l4.5-4.5 3.5 3.5 2.5-2.5L19 17"
        stroke="#164521"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SheetTrashIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12"
        stroke="#C62828"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ProfilePhotoModal({
  visible,
  session,
  farmerName,
  currentPhotoUri,
  onClose,
  onPhotoUpdated,
}: ProfilePhotoModalProps) {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setPendingUri(null);
      setIsBusy(false);
      setErrorText(null);
    }
  }, [visible]);

  const showPermissionAlert = (message: string, canAskAgain: boolean) => {
    if (!canAskAgain && Platform.OS !== 'web') {
      Alert.alert(t.profile.photoPermissionDeniedTitle, message, [
        { text: t.profile.editProfileCancel, style: 'cancel' },
        {
          text: t.profile.photoOpenSettings,
          onPress: () => Linking.openSettings().catch(() => {}),
        },
      ]);
      return;
    }
    Alert.alert(t.profile.photoPermissionDeniedTitle, message);
  };

  const handlePickFromGallery = async () => {
    if (isBusy) return;
    setErrorText(null);

    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showPermissionAlert(
          t.profile.photoPermissionGalleryDenied,
          perm.canAskAgain
        );
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    const optimized = await optimizeProfileImage(result.assets[0].uri);
    setPendingUri(optimized.uri);
  };

  const handleSavePickedPhoto = async () => {
    if (!session || !pendingUri || isBusy) return;
    setIsBusy(true);
    setErrorText(null);

    try {
      const res = await uploadProfilePhoto(session, pendingUri);
      if (!res.ok) {
        if (res.errorCode === 'offline') {
          setErrorText(t.profile.photoOfflineError);
        } else if (res.errorCode === 'too_large') {
          setErrorText(t.profile.photoTooLargeError);
        } else {
          setErrorText(t.profile.photoUploadError);
        }
        return;
      }

      await onPhotoUpdated();
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const executeRemovePhoto = async () => {
    if (!session || isBusy) return;
    setIsBusy(true);
    setErrorText(null);

    try {
      const res = await removeProfilePhoto(session);
      if (!res.ok) {
        setErrorText(
          res.errorCode === 'offline'
            ? t.profile.photoOfflineError
            : t.profile.photoRemoveError
        );
        return;
      }

      await onPhotoUpdated();
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmRemove = () => {
    if (isBusy) return;
    if (Platform.OS === 'web') {
      executeRemovePhoto();
      return;
    }

    Alert.alert(
      t.profile.photoRemoveConfirmTitle,
      t.profile.photoRemoveConfirmMessage,
      [
        { text: t.profile.editProfileCancel, style: 'cancel' },
        {
          text: t.profile.photoRemoveConfirmAction,
          style: 'destructive',
          onPress: executeRemovePhoto,
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isBusy) onClose();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!isBusy) onClose();
        }}
      >
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.previewWrap}>
            <View style={styles.avatarRing}>
              {pendingUri || currentPhotoUri ? (
                <RNImage
                  source={{ uri: pendingUri || currentPhotoUri || '' }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarInitials}>{getInitials(farmerName)}</Text>
              )}
            </View>
            <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
              {pendingUri ? t.profile.photoPreviewTitle : t.profile.photoSheetTitle}
            </Text>
          </View>

          {errorText ? (
            <View style={styles.errorBox}>
              <Text style={[styles.errorText, isTamil && styles.tamilBody]}>
                {errorText}
              </Text>
            </View>
          ) : null}

          {pendingUri ? (
            <View style={styles.previewActions}>
              <Pressable
                style={styles.cancelPill}
                onPress={() => setPendingUri(null)}
                disabled={isBusy}
              >
                <Text style={[styles.cancelPillText, isTamil && styles.tamilBold]}>
                  {t.profile.editProfileCancel}
                </Text>
              </Pressable>
              <Pressable
                style={styles.savePill}
                onPress={handleSavePickedPhoto}
                disabled={isBusy}
              >
                {isBusy ? (
                  <View style={styles.busyRow}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={[styles.savePillText, isTamil && styles.tamilBold]}>
                      {t.profile.photoUploading}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.savePillText, isTamil && styles.tamilBold]}>
                    {t.profile.photoSaveButton}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.actionList}>
              <Pressable
                style={styles.actionRow}
                onPress={handlePickFromGallery}
                disabled={isBusy}
              >
                <View style={styles.actionIconBox}>
                  <SheetGalleryIcon />
                </View>
                <Text style={[styles.actionLabel, isTamil && styles.tamilBold]}>
                  {t.profile.photoChooseGallery}
                </Text>
              </Pressable>

              {currentPhotoUri ? (
                <Pressable
                  style={[styles.actionRow, styles.removeRow]}
                  onPress={handleConfirmRemove}
                  disabled={isBusy}
                >
                  <View style={[styles.actionIconBox, styles.removeIconBox]}>
                    {isBusy ? (
                      <ActivityIndicator size="small" color="#C62828" />
                    ) : (
                      <SheetTrashIcon />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.actionLabel,
                      styles.removeLabel,
                      isTamil && styles.tamilBold,
                    ]}
                  >
                    {isBusy ? t.profile.photoRemoving : t.profile.photoRemovePhoto}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                style={styles.cancelRow}
                onPress={onClose}
                disabled={isBusy}
              >
                <Text style={[styles.cancelRowText, isTamil && styles.tamilBold]}>
                  {t.profile.editProfileCancel}
                </Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 38, 21, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    gap: 14,
  },
  previewWrap: {
    alignItems: 'center',
    gap: 10,
  },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#164521',
    borderWidth: 3,
    borderColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 28,
    color: '#FFFFFF',
  },
  sheetTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  errorBox: {
    backgroundColor: '#FFF0F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: '#C62828',
    textAlign: 'center',
  },
  actionList: {
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E3ECE0',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 54,
  },
  removeRow: {
    backgroundColor: '#FFF8F8',
    borderColor: '#F5C2C2',
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeIconBox: {
    backgroundColor: '#FFF0F0',
  },
  actionLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#142A10',
  },
  removeLabel: {
    color: '#C62828',
  },
  cancelRow: {
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
  },
  cancelRowText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    color: '#164521',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 50,
  },
  cancelPillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14.5,
    color: '#164521',
  },
  savePill: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  savePillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
