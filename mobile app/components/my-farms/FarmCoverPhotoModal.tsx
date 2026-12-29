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
import { useLanguage } from '../../hooks';
import {
  optimizeFarmCoverImage,
  removeFarmCoverPhoto,
  uploadFarmCoverPhoto,
} from '../../services/farmCoverService';
import {
  enqueueFarmOperation,
  readImageAsPersistentDataUrl,
} from '../../services/sync/farmOutboxService';
import { checkIsOnline } from '../../services/sync/syncService';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import type { AuthSession } from '../../types';
import type { FarmRecord } from '../../types/location';

interface FarmCoverPhotoModalProps {
  visible: boolean;
  session: AuthSession | null;
  farm: FarmRecord | null;
  onClose: () => void;
  onCoverUpdated: (updatedFarm?: FarmRecord) => Promise<void>;
}

export function FarmCoverPhotoModal({
  visible,
  session,
  farm,
  onClose,
  onCoverUpdated,
}: FarmCoverPhotoModalProps) {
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

  const currentCoverUrl = resolveProfileImageUrl(farm?.coverImage);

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

  const handleTakePhoto = async () => {
    if (isBusy) return;
    setErrorText(null);

    if (Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showPermissionAlert(
          t.profile.photoPermissionCameraDenied,
          perm.canAskAgain
        );
        return;
      }
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.9,
    });

    if (res.canceled || !res.assets?.[0]?.uri) return;
    const optimized = await optimizeFarmCoverImage(res.assets[0].uri);
    setPendingUri(optimized.uri);
  };

  const handleChooseGallery = async () => {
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

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.9,
    });

    if (res.canceled || !res.assets?.[0]?.uri) return;
    const optimized = await optimizeFarmCoverImage(res.assets[0].uri);
    setPendingUri(optimized.uri);
  };

  const handleSave = async () => {
    if (!session || !farm || !pendingUri || isBusy) return;
    setIsBusy(true);
    setErrorText(null);

    try {
      const online = await checkIsOnline();
      if (!online) {
        const dataUrl = await readImageAsPersistentDataUrl(pendingUri);
        await enqueueFarmOperation({
          userId: session.user.id,
          farmId: farm.farmId,
          opType: 'upload_cover_photo',
          payload: { dataUrl },
        });
        await onCoverUpdated(farm);
        onClose();
        return;
      }

      const res = await uploadFarmCoverPhoto(session, farm.farmId, pendingUri);
      if (!res.ok) {
        if (res.errorCode === 'offline') {
          const dataUrl = await readImageAsPersistentDataUrl(pendingUri);
          await enqueueFarmOperation({
            userId: session.user.id,
            farmId: farm.farmId,
            opType: 'upload_cover_photo',
            payload: { dataUrl },
          });
          await onCoverUpdated(farm);
          onClose();
          return;
        }
        setErrorText(
          res.errorCode === 'too_large'
            ? t.profile.photoTooLargeError
            : t.myFarms.coverUploadError
        );
        return;
      }
      await onCoverUpdated(res.farm);
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const executeRemove = async () => {
    if (!session || !farm || isBusy) return;
    setIsBusy(true);
    setErrorText(null);

    try {
      const online = await checkIsOnline();
      if (!online) {
        await enqueueFarmOperation({
          userId: session.user.id,
          farmId: farm.farmId,
          opType: 'remove_cover_photo',
          payload: {},
        });
        await onCoverUpdated(farm);
        onClose();
        return;
      }

      const res = await removeFarmCoverPhoto(session, farm.farmId);
      if (!res.ok) {
        if (res.errorCode === 'offline') {
          await enqueueFarmOperation({
            userId: session.user.id,
            farmId: farm.farmId,
            opType: 'remove_cover_photo',
            payload: {},
          });
          await onCoverUpdated(farm);
          onClose();
          return;
        }
        setErrorText(t.myFarms.coverUploadError);
        return;
      }
      await onCoverUpdated(res.farm);
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmRemove = () => {
    if (isBusy) return;
    if (Platform.OS === 'web') {
      executeRemove();
      return;
    }

    Alert.alert(
      t.myFarms.coverRemoveConfirmTitle,
      t.myFarms.coverRemoveConfirmMessage,
      [
        { text: t.profile.editProfileCancel, style: 'cancel' },
        {
          text: t.profile.photoRemoveConfirmAction,
          style: 'destructive',
          onPress: executeRemove,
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
          <Text style={[styles.title, isTamil && styles.tamilBold]}>
            {t.myFarms.coverPhotoTitle}
          </Text>

          {pendingUri || currentCoverUrl ? (
            <RNImage
              source={{ uri: pendingUri || currentCoverUrl || '' }}
              style={styles.previewImage}
            />
          ) : null}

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
                onPress={handleSave}
                disabled={isBusy}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.savePillText, isTamil && styles.tamilBold]}>
                    {t.myFarms.coverSaveButton}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              <Pressable
                style={styles.actionBtn}
                onPress={handleTakePhoto}
                disabled={isBusy}
              >
                <Text style={[styles.actionBtnText, isTamil && styles.tamilBold]}>
                  {t.myFarms.coverTakePhoto}
                </Text>
              </Pressable>
              <Pressable
                style={styles.actionBtn}
                onPress={handleChooseGallery}
                disabled={isBusy}
              >
                <Text style={[styles.actionBtnText, isTamil && styles.tamilBold]}>
                  {t.myFarms.coverChooseGallery}
                </Text>
              </Pressable>
              {currentCoverUrl ? (
                <Pressable
                  style={styles.removeBtn}
                  onPress={handleConfirmRemove}
                  disabled={isBusy}
                >
                  <Text style={[styles.removeBtnText, isTamil && styles.tamilBold]}>
                    {t.myFarms.coverRemovePhoto}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable style={styles.cancelPill} onPress={onClose} disabled={isBusy}>
                <Text style={[styles.cancelPillText, isTamil && styles.tamilBold]}>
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
    padding: 20,
    gap: 12,
  },
  title: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
  },
  previewImage: {
    width: '100%',
    height: 150,
    borderRadius: 16,
    backgroundColor: '#EDF6E5',
  },
  errorBox: { backgroundColor: '#FFF0F0', borderRadius: 12, padding: 10 },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#C62828' },
  actions: { gap: 10 },
  actionBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  actionBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#164521' },
  removeBtn: {
    backgroundColor: '#FFF0F0',
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  removeBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#C62828' },
  previewActions: { flexDirection: 'row', gap: 10 },
  cancelPill: {
    flex: 1,
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelPillText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#164521' },
  savePill: {
    flex: 1.4,
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savePillText: { fontFamily: 'Manrope_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
