import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type {
  CultivationCycle,
  DiaryCategory,
  UnifiedDiaryEvent,
} from '../../services/farmModulesService';
import {
  isSpeechRecognitionAvailable,
  startWebSpeechRecognition,
  suggestDiaryFieldsFromTranscript,
  type SpeechSessionHandle,
} from '../../services/diaryVoiceService';
import { resolveProfileImageUrl } from '../../services/profilePhotoService';
import {
  CameraOutlineIcon,
  CloseXIcon,
  MicIcon,
  PhotoGalleryIcon,
  TrashOutlineIcon,
} from './DiaryIcons';

export interface DiaryDraftSavePayload {
  diaryId?: string;
  category: DiaryCategory;
  customCategory: string;
  cycleId: string | null;
  cropName: string;
  title: string;
  observation: string;
  date: string;
  existingPhotos: string[];
  newPhotoUris: string[];
  sourceType: 'manual' | 'voice';
  voiceLanguage: 'en' | 'ta' | null;
  expectedVersion?: number;
}

const CATEGORIES: Array<{ key: DiaryCategory; en: string; ta: string }> = [
  { key: 'observation', en: 'Observation', ta: 'கண்காணிப்பு' },
  { key: 'activity', en: 'Activity', ta: 'பணி' },
  { key: 'issue', en: 'Issue', ta: 'பிரச்சனை' },
  { key: 'memory', en: 'Memory', ta: 'நினைவு' },
  { key: 'irrigation', en: 'Irrigation', ta: 'நீர்ப்பாசனம்' },
  { key: 'fertilizer', en: 'Fertilizer', ta: 'உரம்' },
  { key: 'planting', en: 'Planting', ta: 'நடவு' },
  { key: 'harvest', en: 'Harvest', ta: 'அறுவடை' },
  { key: 'other', en: 'Other', ta: 'மற்றவை' },
];

function toLocalDateStr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalTimeStr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '08:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function DiaryEntryModal({
  visible,
  isTamil,
  cycles,
  initialCategory,
  initialDateIso,
  initialCycleId,
  editingEntry,
  isSaving,
  onClose,
  onSave,
  onDelete,
}: {
  visible: boolean;
  isTamil: boolean;
  cycles: CultivationCycle[];
  initialCategory?: DiaryCategory;
  initialDateIso?: string;
  initialCycleId?: string | null;
  editingEntry?: UnifiedDiaryEvent | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: DiaryDraftSavePayload) => Promise<void>;
  onDelete?: (diaryId: string) => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState<DiaryCategory>('observation');
  const [customCategory, setCustomCategory] = useState('');
  const [cycleId, setCycleId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [observation, setObservation] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [timeStr, setTimeStr] = useState('08:00');
  const [existingPhotos, setExistingPhotos] = useState<string[]>([]);
  const [newPhotoUris, setNewPhotoUris] = useState<string[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setErrorText(null);
    setDirty(false);
    if (editingEntry) {
      setCategory(editingEntry.category || 'observation');
      setCustomCategory(editingEntry.customCategory || '');
      setCycleId(editingEntry.cycleId || null);
      setTitle(editingEntry.title || '');
      setObservation(editingEntry.description || '');
      setDateStr(toLocalDateStr(editingEntry.date));
      setTimeStr(toLocalTimeStr(editingEntry.date));
      setExistingPhotos(editingEntry.photos || []);
      setNewPhotoUris([]);
    } else {
      const baseIso = initialDateIso || new Date().toISOString();
      setCategory(initialCategory || 'observation');
      setCustomCategory('');
      setCycleId(initialCycleId ?? null);
      setTitle('');
      setObservation('');
      setDateStr(toLocalDateStr(baseIso));
      setTimeStr(toLocalTimeStr(new Date().toISOString()));
      setExistingPhotos([]);
      setNewPhotoUris([]);
    }
  }, [visible, editingEntry, initialCategory, initialDateIso, initialCycleId]);

  const totalPhotos = existingPhotos.length + newPhotoUris.length;

  const pickFromGallery = async () => {
    if (totalPhotos >= 5) {
      setErrorText(
        isTamil ? 'அதிகபட்சம் 5 புகைப்படங்கள் மட்டுமே.' : 'Maximum 5 photos allowed.'
      );
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.78,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setNewPhotoUris((prev) => [...prev, res.assets[0].uri].slice(0, 5 - existingPhotos.length));
      setDirty(true);
    }
  };

  const takePhoto = async () => {
    if (totalPhotos >= 5) return;
    if (Platform.OS === 'web') {
      await pickFromGallery();
      return;
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.78,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setNewPhotoUris((prev) => [...prev, res.assets[0].uri].slice(0, 5 - existingPhotos.length));
      setDirty(true);
    }
  };

  const handleClose = () => {
    if (isSaving) return;
    if (!dirty) {
      onClose();
      return;
    }
    if (Platform.OS === 'web') {
      onClose();
      return;
    }
    Alert.alert(
      isTamil ? 'சேமிக்காத மாற்றங்கள்' : 'Discard Changes?',
      isTamil
        ? 'சேமிக்காமல் வெளியேறினால் உங்கள் குறிப்பு இழக்கப்படும்.'
        : 'You have unsaved diary notes. Discard them?',
      [
        { text: isTamil ? 'தொடரவும்' : 'Keep Editing', style: 'cancel' },
        { text: isTamil ? 'நிராகரி' : 'Discard', style: 'destructive', onPress: onClose },
      ]
    );
  };

  const handleSubmit = async () => {
    if (isSaving) return;
    if (!title.trim() || !observation.trim()) {
      setErrorText(
        isTamil
          ? 'தலைப்பு மற்றும் விளக்கம் கட்டாயம் தேவை.'
          : 'Title and description are required.'
      );
      return;
    }
    if (category === 'other' && !customCategory.trim()) {
      setErrorText(
        isTamil
          ? 'மற்ற வகையின் பெயரை உள்ளிடவும்.'
          : 'Please enter a custom category name.'
      );
      return;
    }

    const parsedDate = new Date(`${dateStr || toLocalDateStr(new Date().toISOString())}T${timeStr || '08:00'}:00`);
    const safeIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const selectedCycle = cycleId ? cycles.find((c) => c.cycleId === cycleId) : null;

    await onSave({
      diaryId: editingEntry?.diaryId,
      category,
      customCategory: category === 'other' ? customCategory.trim() : '',
      cycleId,
      cropName: selectedCycle?.cropName || '',
      title: title.trim(),
      observation: observation.trim(),
      date: safeIso,
      existingPhotos,
      newPhotoUris,
      sourceType: editingEntry?.sourceType || 'manual',
      voiceLanguage: editingEntry?.voiceLanguage || null,
      expectedVersion: editingEntry?.version,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View style={[styles.modalRoot, { paddingTop: Math.max(insets.top, 12) }]}>
        <View style={styles.modalHeader}>
          <Pressable onPress={handleClose} style={styles.iconBtn} accessibilityLabel="Close">
            <CloseXIcon size={20} color="#142A10" />
          </Pressable>
          <Text style={[styles.modalHeaderTitle, isTamil && styles.tamilBold]}>
            {editingEntry
              ? isTamil
                ? 'பதிவைத் திருத்து'
                : 'Edit Diary Entry'
              : isTamil
              ? 'நாட்குறிப்பு சேர்க்க'
              : 'Add Diary Entry'}
          </Text>
          {editingEntry?.diaryId && onDelete ? (
            <Pressable
              onPress={() => onDelete(editingEntry.diaryId!)}
              style={styles.iconBtn}
              disabled={isSaving}
            >
              <TrashOutlineIcon size={18} color="#C53030" />
            </Pressable>
          ) : (
            <View style={{ width: 40 }} />
          )}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.formScroll,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
            {isTamil ? 'வகை' : 'Category'}
          </Text>
          <View style={styles.chipWrap}>
            {CATEGORIES.map((cat) => {
              const active = category === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  onPress={() => {
                    setCategory(cat.key);
                    setDirty(true);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {isTamil ? cat.ta : cat.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {category === 'other' ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
                {isTamil ? 'தனிப்பயன் வகை' : 'Custom Category'}
              </Text>
              <TextInput
                value={customCategory}
                onChangeText={(v) => {
                  setCustomCategory(v);
                  setDirty(true);
                }}
                style={styles.input}
                placeholder={isTamil ? 'எ.கா. வேலி பராமரிப்பு' : 'e.g. Fence repair'}
                placeholderTextColor="#8A9688"
              />
            </View>
          ) : null}

          <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
            {isTamil ? 'பயிர் / பொதுப் பண்ணை' : 'Crop / General Farm'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cropRow}>
            <Pressable
              onPress={() => {
                setCycleId(null);
                setDirty(true);
              }}
              style={[styles.chip, cycleId === null && styles.chipActive]}
            >
              <Text style={[styles.chipText, cycleId === null && styles.chipTextActive]}>
                {isTamil ? 'பொதுப் பண்ணை' : 'General Farm'}
              </Text>
            </Pressable>
            {cycles.map((c) => {
              const active = cycleId === c.cycleId;
              return (
                <Pressable
                  key={c.cycleId}
                  onPress={() => {
                    setCycleId(c.cycleId);
                    setDirty(true);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {c.area ? `${c.cropName} (${c.area} ${c.areaUnit || 'acres'})` : c.cropName}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? 'தலைப்பு *' : 'Title *'}
            </Text>
            <TextInput
              value={title}
              onChangeText={(v) => {
                setTitle(v);
                setDirty(true);
              }}
              style={styles.input}
              placeholder={isTamil ? 'எ.கா. இலை வளர்ச்சி ஆய்வு' : 'e.g. Growth observation'}
              placeholderTextColor="#8A9688"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? 'குறிப்புகள் *' : 'Description / Notes *'}
            </Text>
            <TextInput
              value={observation}
              onChangeText={(v) => {
                setObservation(v);
                setDirty(true);
              }}
              style={[styles.input, styles.textArea]}
              multiline
              placeholder={
                isTamil
                  ? 'இன்றைய பண்ணை நிலை, பூச்சி அல்லது நீர் விவரம்...'
                  : 'Leaf growth, pest signs, weather or field work...'
              }
              placeholderTextColor="#8A9688"
            />
          </View>

          <View style={styles.dateRow}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
                {isTamil ? 'தேதி (YYYY-MM-DD)' : 'Date (YYYY-MM-DD)'}
              </Text>
              <TextInput
                value={dateStr}
                onChangeText={(v) => {
                  setDateStr(v);
                  setDirty(true);
                }}
                style={styles.input}
                placeholder="2026-12-23"
              />
            </View>
            <View style={{ width: 112, gap: 6 }}>
              <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
                {isTamil ? 'நேரம்' : 'Time'}
              </Text>
              <TextInput
                value={timeStr}
                onChangeText={(v) => {
                  setTimeStr(v);
                  setDirty(true);
                }}
                style={styles.input}
                placeholder="08:00"
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? `புகைப்படங்கள் (${totalPhotos}/5)` : `Photos (${totalPhotos}/5)`}
            </Text>
            <View style={styles.photoRow}>
              {existingPhotos.map((p, idx) => (
                <View key={`ex-${idx}`} style={styles.photoThumbBox}>
                  <Image
                    source={{ uri: resolveProfileImageUrl(p) || p }}
                    style={styles.photoThumb}
                    contentFit="cover"
                  />
                  <Pressable
                    onPress={() => {
                      setExistingPhotos((prev) => prev.filter((_, i) => i !== idx));
                      setDirty(true);
                    }}
                    style={styles.photoRemoveBtn}
                  >
                    <CloseXIcon size={12} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
              {newPhotoUris.map((uri, idx) => (
                <View key={`new-${idx}`} style={styles.photoThumbBox}>
                  <Image source={{ uri }} style={styles.photoThumb} contentFit="cover" />
                  <Pressable
                    onPress={() => {
                      setNewPhotoUris((prev) => prev.filter((_, i) => i !== idx));
                      setDirty(true);
                    }}
                    style={styles.photoRemoveBtn}
                  >
                    <CloseXIcon size={12} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
              {totalPhotos < 5 ? (
                <View style={styles.photoActionCol}>
                  <Pressable onPress={pickFromGallery} style={styles.addPhotoBox}>
                    <PhotoGalleryIcon size={18} color="#164521" />
                    <Text style={styles.addPhotoText}>{isTamil ? 'கேலரி' : 'Gallery'}</Text>
                  </Pressable>
                  {Platform.OS !== 'web' ? (
                    <Pressable onPress={takePhoto} style={styles.addPhotoBox}>
                      <CameraOutlineIcon size={18} color="#164521" />
                      <Text style={styles.addPhotoText}>{isTamil ? 'கேமரா' : 'Camera'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>

          {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

          <Pressable
            style={[styles.primarySaveBtn, isSaving && { opacity: 0.6 }]}
            onPress={handleSubmit}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={[styles.primarySaveText, isTamil && styles.tamilBold]}>
                {isTamil ? 'பதிவைச் சேமி' : 'Save Entry'}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

export function VoiceDiaryModal({
  visible,
  isTamil,
  cycles,
  isSaving,
  onClose,
  onConfirmSave,
}: {
  visible: boolean;
  isTamil: boolean;
  cycles: CultivationCycle[];
  isSaving: boolean;
  onClose: () => void;
  onConfirmSave: (payload: DiaryDraftSavePayload) => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const [voiceLang, setVoiceLang] = useState<'ta' | 'en'>(isTamil ? 'ta' : 'en');
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [category, setCategory] = useState<DiaryCategory>('observation');
  const [cycleId, setCycleId] = useState<string | null>(null);
  const [cropName, setCropName] = useState('');
  const [dateIso, setDateIso] = useState(new Date().toISOString());
  const [speechError, setSpeechError] = useState<string | null>(null);

  const speechRef = useRef<SpeechSessionHandle | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speechSupported = isSpeechRecognitionAvailable();

  useEffect(() => {
    if (!visible) {
      speechRef.current?.abort();
      speechRef.current = null;
      if (timerRef.current) clearInterval(timerRef.current);
      setIsRecording(false);
      setSeconds(0);
      return;
    }
    setTranscript('');
    setCategory('observation');
    setCycleId(null);
    setCropName('');
    setDateIso(new Date().toISOString());
    setSpeechError(null);
  }, [visible]);

  useEffect(() => {
    if (!transcript.trim()) return;
    const suggested = suggestDiaryFieldsFromTranscript(transcript, cycles);
    setCategory(suggested.category);
    setCycleId(suggested.cycleId);
    setCropName(suggested.cropName);
    setDateIso(suggested.dateIso);
  }, [transcript, cycles]);

  const stopRecording = () => {
    speechRef.current?.stop();
    speechRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRecording(false);
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (!speechSupported) {
      setSpeechError(
        isTamil
          ? 'இந்தச் சாதனத்தில் நேரடி குரல் அறிதல் இல்லை. கீழே உள்ள பெட்டியில் தட்டச்சு செய்யவும்.'
          : 'Live speech recognition is unavailable on this device. Please type or paste your note below.'
      );
      return;
    }
    setSpeechError(null);
    setSeconds(0);
    setIsRecording(true);
    timerRef.current = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);

    speechRef.current = startWebSpeechRecognition(voiceLang, {
      onTranscript: (text) => setTranscript(text),
      onError: () => {
        stopRecording();
        setSpeechError(
          isTamil
            ? 'குரல் பதிவில் பிழை. கைமுறையாகத் திருத்தவும்.'
            : 'Voice capture interrupted. You can edit the text manually.'
        );
      },
      onEnd: () => {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        setIsRecording(false);
      },
    });
  };

  const handleConfirm = async () => {
    if (!transcript.trim() || isSaving) return;
    const catObj = CATEGORIES.find((c) => c.key === category);
    const titlePrefix = isTamil ? catObj?.ta || 'குறிப்பு' : catObj?.en || 'Diary Note';
    await onConfirmSave({
      category,
      customCategory: '',
      cycleId,
      cropName,
      title: cropName ? `${titlePrefix} — ${cropName}` : titlePrefix,
      observation: transcript.trim(),
      date: dateIso,
      existingPhotos: [],
      newPhotoUris: [],
      sourceType: 'voice',
      voiceLanguage: voiceLang,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalRoot, { paddingTop: Math.max(insets.top, 12) }]}>
        <View style={styles.modalHeader}>
          <Pressable onPress={onClose} style={styles.iconBtn}>
            <CloseXIcon size={20} color="#142A10" />
          </Pressable>
          <Text style={[styles.modalHeaderTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'குரல் நாட்குறிப்பு' : 'Voice Entry'}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.formScroll,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.micStage}>
            <Pressable
              onPress={toggleRecording}
              style={[styles.micCircle, isRecording && styles.micCircleActive]}
            >
              <MicIcon size={34} color="#FFFFFF" />
            </Pressable>
            <Text style={[styles.micPrompt, isTamil && styles.tamilBold]}>
              {isRecording
                ? isTamil
                  ? `பதிவாகிறது... ${seconds} வி`
                  : `Recording... ${seconds}s`
                : isTamil
                ? 'பேச மைக்ரோஃபோனைத் தட்டவும்'
                : 'Speak your farm note...'}
            </Text>

            <View style={styles.langSwitchRow}>
              <Pressable
                onPress={() => setVoiceLang('ta')}
                style={[styles.chip, voiceLang === 'ta' && styles.chipActive]}
              >
                <Text style={[styles.chipText, voiceLang === 'ta' && styles.chipTextActive]}>
                  தமிழ்
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setVoiceLang('en')}
                style={[styles.chip, voiceLang === 'en' && styles.chipActive]}
              >
                <Text style={[styles.chipText, voiceLang === 'en' && styles.chipTextActive]}>
                  English
                </Text>
              </Pressable>
            </View>
          </View>

          {!speechSupported || speechError ? (
            <View style={styles.noticeCard}>
              <Text style={[styles.noticeText, isTamil && styles.tamilBody]}>
                {speechError ||
                  (isTamil
                    ? 'நேரடி குரல் அறிதல் இந்தச் சாதனத்தில் கிடைக்கவில்லை; கீழே தமிழ் அல்லது ஆங்கிலத்தில் தட்டச்சு செய்யலாம்.'
                    : 'Live speech recognition is unavailable on this platform; type your Tamil or English farm note below for smart categorization.')}
              </Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? 'பண்ணைக் குறிப்பு (திருத்தலாம்)' : 'Transcription Preview (Editable)'}
            </Text>
            <TextInput
              value={transcript}
              onChangeText={setTranscript}
              style={[styles.input, styles.textArea]}
              multiline
              placeholder={
                voiceLang === 'ta'
                  ? 'எ.கா. இன்று வெங்காயத்துக்கு தண்ணீர் பாய்ச்சினேன்...'
                  : 'e.g. Irrigated onion plot this morning, leaves look healthy...'
              }
              placeholderTextColor="#8A9688"
            />
          </View>

          <View style={styles.detectedBox}>
            <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>
              {isTamil ? 'கண்டறியப்பட்ட விவரங்கள் (உறுதிப்படுத்தவும்)' : 'Suggested Details (Confirm)'}
            </Text>
            <View style={styles.chipWrap}>
              {CATEGORIES.slice(0, 8).map((cat) => {
                const active = category === cat.key;
                return (
                  <Pressable
                    key={cat.key}
                    onPress={() => setCategory(cat.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {isTamil ? cat.ta : cat.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.detectedMeta, isTamil && styles.tamilBody]}>
              {isTamil ? 'பயிர்:' : 'Crop:'} {cropName || (isTamil ? 'பொதுப் பண்ணை' : 'General Farm')} ·{' '}
              {toLocalDateStr(dateIso)}
            </Text>
          </View>

          <Pressable
            style={[styles.primarySaveBtn, (!transcript.trim() || isSaving) && { opacity: 0.5 }]}
            onPress={handleConfirm}
            disabled={!transcript.trim() || isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={[styles.primarySaveText, isTamil && styles.tamilBold]}>
                {isTamil ? 'உறுதிப்படுத்தி சேமி' : 'Confirm & Save'}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E9DF',
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: '#142A10',
  },
  formScroll: { padding: 16, gap: 14 },
  fieldGroup: { gap: 6 },
  fieldLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#142A10',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cropRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: '#164521',
    borderColor: '#164521',
  },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  chipTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: '#142A10',
    backgroundColor: '#FAFDF9',
  },
  textArea: { minHeight: 96, textAlignVertical: 'top' },
  dateRow: { flexDirection: 'row', gap: 10 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  photoThumbBox: { width: 76, height: 76, borderRadius: 14, overflow: 'hidden' },
  photoThumb: { width: '100%', height: '100%' },
  photoRemoveBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(20,42,16,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionCol: { flexDirection: 'row', gap: 8 },
  addPhotoBox: {
    width: 76,
    height: 76,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#A3D95C',
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoText: { fontFamily: 'Manrope_700Bold', fontSize: 11, color: '#164521' },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#C53030' },
  primarySaveBtn: {
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primarySaveText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#FFFFFF' },
  micStage: { alignItems: 'center', gap: 12, paddingVertical: 12 },
  micCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micCircleActive: {
    backgroundColor: '#C53030',
  },
  micPrompt: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  langSwitchRow: { flexDirection: 'row', gap: 10 },
  noticeCard: {
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  noticeText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#142A10' },
  detectedBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  detectedMeta: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#536052' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
