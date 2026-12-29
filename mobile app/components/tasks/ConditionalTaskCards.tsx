import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function WelcomeBackCard({
  unconfirmedCount,
  isTamil,
  onReviewPress,
}: {
  unconfirmedCount: number;
  isTamil: boolean;
  onReviewPress: () => void;
}) {
  if (unconfirmedCount <= 0) return null;
  return (
    <View style={styles.amberCard}>
      <Text style={[styles.title, isTamil && styles.tamilBold]}>
        {isTamil ? 'மீண்டும் வரவேற்கிறோம்' : 'Welcome Back'}
      </Text>
      <Text style={[styles.body, isTamil && styles.tamilBody]}>
        {isTamil
          ? `முந்தைய நாட்களில் உறுதிசெய்யப்படாத ${unconfirmedCount} பணிகள் உள்ளன. அவை செய்யப்படாததாகக் கருதப்படவில்லை — தயவுசெய்து சரிபார்க்கவும்.`
          : `You have ${unconfirmedCount} unconfirmed task(s) from earlier dates. They are marked unconfirmed, not missed — review or reschedule when ready.`}
      </Text>
      <Pressable onPress={onReviewPress} style={styles.actionBtn}>
        <Text style={[styles.actionText, isTamil && styles.tamilBold]}>
          {isTamil ? 'பணிகளைச் சரிபார்க்கவும்' : 'Review Unconfirmed Work'}
        </Text>
      </Pressable>
    </View>
  );
}

export function SmartReschedulingCard({
  taskTitle,
  originalDate,
  revisedDate,
  isTamil,
  onConfirm,
  onDismiss,
}: {
  taskTitle: string;
  originalDate: string;
  revisedDate: string;
  isTamil: boolean;
  onConfirm?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <View style={styles.softCard}>
      <Text style={[styles.title, isTamil && styles.tamilBold]}>
        {isTamil ? 'புதுப்பிக்கப்பட்ட பணித் திட்டம்' : 'Updated Work Plan'}
      </Text>
      <Text style={[styles.body, isTamil && styles.tamilBody]}>
        {taskTitle} · {originalDate} → {revisedDate}
      </Text>
      {onConfirm && onDismiss ? (
        <View style={styles.row}>
          <Pressable onPress={onDismiss} style={styles.outlineBtn}>
            <Text style={styles.outlineText}>{isTamil ? 'ரத்து' : 'Keep Original'}</Text>
          </Pressable>
          <Pressable onPress={onConfirm} style={styles.greenBtn}>
            <Text style={styles.greenText}>{isTamil ? 'உறுதிசெய்' : 'Confirm Date'}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function RecoveryPlanCard({
  summary,
  isTamil,
}: {
  summary: string;
  isTamil: boolean;
}) {
  if (!summary.trim()) return null;
  return (
    <View style={styles.softCard}>
      <Text style={[styles.title, isTamil && styles.tamilBold]}>
        {isTamil ? 'மீட்புத் திட்டம்' : 'Recovery Plan'}
      </Text>
      <Text style={[styles.body, isTamil && styles.tamilBody]}>{summary}</Text>
    </View>
  );
}

export function DailyCheckInCard({
  question,
  options,
  selectedKey,
  isTamil,
  onSelect,
}: {
  question: string;
  options: Array<{ key: string; label: string }>;
  selectedKey: string | null;
  isTamil: boolean;
  onSelect: (key: string) => void;
}) {
  return (
    <View style={styles.softCard}>
      <Text style={[styles.title, isTamil && styles.tamilBold]}>
        {isTamil ? 'தினசரி சரிபார்ப்பு (விருப்பம்)' : 'Daily Check-in (Optional)'}
      </Text>
      <Text style={[styles.body, isTamil && styles.tamilBody]}>{question}</Text>
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = selectedKey === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => onSelect(opt.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function TaskExplanationCard({
  reason,
  ruleRef,
  isTamil,
}: {
  reason: string;
  ruleRef?: string;
  isTamil: boolean;
}) {
  return (
    <View style={styles.amberCard}>
      <Text style={[styles.title, isTamil && styles.tamilBold]}>
        {isTamil ? 'ஏன் இந்தப் பணி?' : 'Why this task?'}
      </Text>
      <Text style={[styles.body, isTamil && styles.tamilBody]}>{reason}</Text>
      {ruleRef ? <Text style={styles.meta}>{ruleRef}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  amberCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 8,
  },
  softCard: {
    backgroundColor: '#EDF6E5',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 8,
  },
  title: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  body: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#536052', lineHeight: 19 },
  meta: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#92400E' },
  actionBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#164521',
    borderRadius: 999,
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  actionText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  row: { flexDirection: 'row', gap: 8 },
  outlineBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#164521' },
  greenBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: '#164521',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
