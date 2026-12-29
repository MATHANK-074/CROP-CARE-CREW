import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import type { FarmTaskItem } from '../../services/farmModulesService';
import { getActivitySpecificImage } from './TaskViews';

export const TASK_REASON_OPTIONS: Array<{ code: string; en: string; ta: string }> = [
  { code: 'rain_weather', en: 'Rain or unfavourable weather', ta: 'மழை அல்லது சாதகமற்ற வானிலை' },
  { code: 'labour_unavailable', en: 'Labour unavailable', ta: 'தொழிலாளர்கள் கிடைக்கவில்லை' },
  { code: 'water_unavailable', en: 'Water unavailable', ta: 'தண்ணீர் கிடைக்கவில்லை' },
  { code: 'electricity_unavailable', en: 'Electricity unavailable', ta: 'மின்சாரம் இல்லை' },
  { code: 'equipment_unavailable', en: 'Equipment unavailable', ta: 'கருவிகள் கிடைக்கவில்லை' },
  { code: 'materials_unavailable', en: 'Required materials unavailable', ta: 'தேவையான பொருட்கள் இல்லை' },
  { code: 'financial_constraints', en: 'Financial constraints', ta: 'நிதிப் பிரச்சனை' },
  { code: 'no_time', en: 'No time', ta: 'நேரமின்மை' },
  { code: 'personal_reasons', en: 'Personal reasons', ta: 'தனிப்பட்ட காரணங்கள்' },
  { code: 'other', en: 'Other', ta: 'மற்றவை' },
];

export function ReasonAndRemarksModal({
  task,
  mode,
  isTamil,
  onClose,
  onSubmitPostpone,
  onSubmitNotCompleted,
}: {
  task: FarmTaskItem | null;
  mode: 'postpone' | 'not_completed';
  isTamil: boolean;
  onClose: () => void;
  onSubmitPostpone: (payload: {
    mode: 'later_today' | 'tomorrow' | 'custom_date' | 'not_sure_yet';
    revisedDueDate?: string | null;
    reasonCode?: string;
    remarks?: string;
  }) => Promise<void>;
  onSubmitNotCompleted: (payload: { reasonCode?: string; remarks?: string }) => Promise<void>;
}) {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [whenMode, setWhenMode] = useState<
    'later_today' | 'tomorrow' | 'custom_date' | 'not_sure_yet'
  >('tomorrow');
  const [customDate, setCustomDate] = useState<string>(
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!task) return;
    setSelectedReason('');
    setCustomReason('');
    setRemarks('');
    setWhenMode('tomorrow');
  }, [task, mode]);

  if (!task) return null;

  const isAgricultural =
    task.taskSource !== 'farmer_created' && task.taskSource !== 'recurring_reminder';

  const handleSave = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const combinedRemarks =
        selectedReason === 'other' && customReason.trim()
          ? [customReason.trim(), remarks.trim()].filter(Boolean).join(' — ')
          : remarks.trim();

      if (mode === 'not_completed') {
        await onSubmitNotCompleted({
          reasonCode: selectedReason || undefined,
          remarks: combinedRemarks || undefined,
        });
      } else {
        await onSubmitPostpone({
          mode: whenMode,
          revisedDueDate:
            whenMode === 'custom_date'
              ? new Date(`${customDate}T08:00:00`).toISOString()
              : null,
          reasonCode: selectedReason || undefined,
          remarks: combinedRemarks || undefined,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sheetTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'இந்தப் பணியை முடிக்க முடியவில்லையா?' : "Couldn't finish this work?"}
              </Text>
              <Pressable onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>

            <View style={styles.taskMetaBox}>
              <Text style={[styles.taskName, isTamil && styles.tamilBold]}>{task.title}</Text>
              <Text style={[styles.metaText, isTamil && styles.tamilBody]}>
                {task.cropName ? `${task.cropName} · ` : ''}
                {isTamil ? 'அசல் தேதி:' : 'Scheduled:'}{' '}
                {new Date(task.originalDueDate || task.dueDate).toLocaleDateString()}
              </Text>
            </View>

            {mode === 'postpone' ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, isTamil && styles.tamilBold]}>
                  {isTamil ? 'எப்போது நினைவூட்ட வேண்டும்?' : 'When should we remind you?'}
                </Text>
                <View style={styles.chipWrap}>
                  {(
                    [
                      { key: 'later_today', en: 'Later today', ta: 'இன்று பிற்பகல்' },
                      { key: 'tomorrow', en: 'Tomorrow', ta: 'நாளை' },
                      { key: 'custom_date', en: 'Choose another date', ta: 'வேறு தேதி' },
                      { key: 'not_sure_yet', en: 'Not sure yet', ta: 'உறுதியாகத் தெரியவில்லை' },
                    ] as const
                  ).map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => setWhenMode(opt.key)}
                      style={[styles.chip, whenMode === opt.key && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          whenMode === opt.key && { color: '#FFFFFF' },
                          isTamil && styles.tamilBody,
                        ]}
                      >
                        {isTamil ? opt.ta : opt.en}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {whenMode === 'custom_date' ? (
                  <TextInput
                    value={customDate}
                    onChangeText={setCustomDate}
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                  />
                ) : null}

                {isAgricultural && whenMode !== 'not_sure_yet' ? (
                  <View style={styles.noticeBox}>
                    <Text style={[styles.noticeText, isTamil && styles.tamilBody]}>
                      {isTamil
                        ? 'உங்கள் விருப்பப்படி நினைவூட்டுவோம். பணியைச் செய்வதற்கு முன் பயிர் மற்றும் வயல் நிலையை மீண்டும் சரிபார்க்கவும்.'
                        : "We'll remind you as requested. Please check the crop's condition before performing this activity."}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {isTamil ? 'காரணம் (விருப்பம்)' : 'Reason (optional)'}
            </Text>
            <View style={styles.chipWrap}>
              {TASK_REASON_OPTIONS.map((opt) => {
                const active = selectedReason === opt.code;
                return (
                  <Pressable
                    key={opt.code}
                    onPress={() => setSelectedReason(active ? '' : opt.code)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && { color: '#FFFFFF' },
                        isTamil && styles.tamilBody,
                      ]}
                    >
                      {isTamil ? opt.ta : opt.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {selectedReason === 'other' ? (
              <TextInput
                value={customReason}
                onChangeText={setCustomReason}
                style={styles.input}
                placeholder={isTamil ? 'மற்ற காரணத்தை உள்ளிடவும்...' : 'Specify other reason...'}
              />
            ) : null}

            <Text style={[styles.label, isTamil && styles.tamilBold]}>
              {isTamil ? 'குறிப்புகள் (விருப்பம்)' : 'Remarks (optional)'}
            </Text>
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
              multiline
              placeholder={isTamil ? 'கூடுதல் குறிப்புகள்...' : 'Add optional remarks...'}
            />

            <View style={styles.btnRow}>
              <Pressable style={styles.cancelBtn} onPress={onClose} disabled={busy}>
                <Text style={styles.cancelText}>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable style={styles.saveBtn} onPress={handleSave} disabled={busy}>
                <Text style={styles.saveText}>
                  {isTamil ? 'சேமி' : mode === 'postpone' ? 'Save Reminder' : 'Save Status'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function WelcomeBackRecoveryModal({
  visible,
  tasks,
  isTamil,
  onSkipForNow,
  onSelectCompleted,
  onSelectNotCompleted,
  onSelectNotSure,
}: {
  visible: boolean;
  tasks: FarmTaskItem[];
  isTamil: boolean;
  onSkipForNow: () => void;
  onSelectCompleted: (task: FarmTaskItem) => void;
  onSelectNotCompleted: (task: FarmTaskItem) => void;
  onSelectNotSure: (task: FarmTaskItem) => void;
}) {
  const [decisions, setDecisions] = useState<
    Record<string, 'completed' | 'not_completed' | 'not_sure'>
  >({});

  useEffect(() => {
    if (!visible) return;
    setDecisions({});
  }, [visible]);

  const completedCount = Object.values(decisions).filter((v) => v === 'completed').length;
  const notCompletedCount = Object.values(decisions).filter((v) => v === 'not_completed').length;
  const unconfirmedCount = Math.max(0, tasks.length - completedCount - notCompletedCount);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onSkipForNow}>
      <View style={styles.recoveryRoot}>
        <ScrollView contentContainerStyle={styles.recoveryScroll}>
          <Text style={[styles.recoveryTitle, isTamil && styles.tamilBold]}>
            {isTamil ? 'மீண்டும் வரவேற்கிறோம்!' : "Welcome back! Let's update your farm activities."}
          </Text>
          <Text style={[styles.metaText, isTamil && styles.tamilBody]}>
            {isTamil
              ? `முந்தைய நாட்களில் உறுதிசெய்யப்படாத ${tasks.length} பணிகள் உள்ளன.`
              : `You have ${tasks.length} unconfirmed activities from previous days.`}
          </Text>

          <View style={styles.summaryStrip}>
            <Text style={styles.summaryText}>
              {completedCount} {isTamil ? 'முடித்தவை' : 'completed'} · {notCompletedCount}{' '}
              {isTamil ? 'முடியாதவை' : 'not completed'} · {unconfirmedCount}{' '}
              {isTamil ? 'உறுதிசெய்யாதவை' : 'unconfirmed'}
            </Text>
          </View>

          {tasks.map((task) => {
            const dec = decisions[task.taskId];
            return (
              <View key={task.taskId} style={styles.recCard}>
                <View style={styles.recTop}>
                  <Image
                    source={getActivitySpecificImage(task)}
                    style={styles.recThumb}
                    contentFit="cover"
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.taskName, isTamil && styles.tamilBold]}>{task.title}</Text>
                    <Text style={styles.metaText}>
                      {task.cropName ? `${task.cropName} · ` : ''}
                      {new Date(task.originalDueDate || task.dueDate).toLocaleDateString()}
                    </Text>
                  </View>
                </View>

                <View style={styles.chipWrap}>
                  <Pressable
                    onPress={() => {
                      setDecisions((p) => ({ ...p, [task.taskId]: 'completed' }));
                      onSelectCompleted(task);
                    }}
                    style={[styles.chip, dec === 'completed' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, dec === 'completed' && { color: '#FFFFFF' }]}>
                      {isTamil ? 'செய்து முடித்தேன்' : 'I completed it'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setDecisions((p) => ({ ...p, [task.taskId]: 'not_completed' }));
                      onSelectNotCompleted(task);
                    }}
                    style={[styles.chip, dec === 'not_completed' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, dec === 'not_completed' && { color: '#FFFFFF' }]}>
                      {isTamil ? 'இன்னும் செய்யவில்லை' : "I didn't complete it"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setDecisions((p) => ({ ...p, [task.taskId]: 'not_sure' }));
                      onSelectNotSure(task);
                    }}
                    style={[styles.chip, dec === 'not_sure' && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, dec === 'not_sure' && { color: '#FFFFFF' }]}>
                      {isTamil ? 'உறுதியாகத் தெரியவில்லை' : 'Not sure'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          <Pressable onPress={onSkipForNow} style={styles.cancelBtn}>
            <Text style={[styles.cancelText, isTamil && styles.tamilBold]}>
              {isTamil ? 'இப்போது வேண்டாம்' : 'Skip for now'}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,24,12,0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '88%',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sheetTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10', flex: 1 },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 15, fontWeight: '700', color: '#164521' },
  taskMetaBox: {
    backgroundColor: '#FAFDF9',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 2,
  },
  taskName: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10' },
  metaText: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: '#164521', borderColor: '#164521' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  input: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 44,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#142A10',
    backgroundColor: '#FAFDF9',
  },
  noticeBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  noticeText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#92400E' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#164521' },
  saveBtn: {
    flex: 1.2,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#FFFFFF' },
  recoveryRoot: { flex: 1, backgroundColor: '#FFFFFF' },
  recoveryScroll: { padding: 18, paddingTop: 48, gap: 12 },
  recoveryTitle: { fontFamily: 'Sora_800ExtraBold', fontSize: 21, color: '#142A10' },
  summaryStrip: {
    backgroundColor: '#EDF6E5',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  summaryText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  recCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    gap: 10,
  },
  recTop: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  recThumb: { width: 52, height: 52, borderRadius: 12 },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
