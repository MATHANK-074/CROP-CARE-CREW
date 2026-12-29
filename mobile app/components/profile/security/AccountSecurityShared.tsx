import React, { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { ProfileHeader } from '../ProfileComponents';
import type { VerificationStatus } from '../../../types/accountSecurity';

export function SecurityHeader({
  title,
  subtitle,
  onBack,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
}) {
  return <ProfileHeader title={title} subtitle={subtitle} onBack={onBack} />;
}

export function SecuritySection({
  title,
  isTamil,
  children,
}: {
  title: string;
  isTamil: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.sectionWrap}>
      <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

export function VerificationStatusBadge({
  status,
  labels,
  isTamil,
}: {
  status: VerificationStatus;
  labels: {
    verified: string;
    notVerified: string;
    pending: string;
    unavailable: string;
  };
  isTamil: boolean;
}) {
  const meta =
    status === 'verified'
      ? { label: labels.verified, bg: '#EDF6E5', text: '#164521' }
      : status === 'pending'
        ? { label: labels.pending, bg: '#FEF3C7', text: '#92400E' }
        : status === 'not_verified'
          ? { label: labels.notVerified, bg: '#FEF3C7', text: '#92400E' }
          : { label: labels.unavailable, bg: '#F1F5F9', text: '#475569' };

  return (
    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
      <Text style={[styles.badgeText, { color: meta.text }, isTamil && styles.tamilBold]}>
        {meta.label}
      </Text>
    </View>
  );
}

export function SecurityActionRow({
  icon,
  title,
  subtitle,
  rightBadge,
  onPress,
  showDivider = true,
  isTamil,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  rightBadge?: React.ReactNode;
  onPress: () => void;
  showDivider?: boolean;
  isTamil: boolean;
}) {
  return (
    <>
      <Pressable
        onPress={onPress}
        style={styles.actionRow}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <View style={styles.iconBox}>{icon}</View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.rowDesc, isTamil && styles.tamilBody]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightBadge}
        <ChevronRightIcon size={17} color="#64748B" />
      </Pressable>
      {showDivider && <View style={styles.divider} />}
    </>
  );
}

export function SecurityInfoCard({
  title,
  description,
  isTamil,
}: {
  title: string;
  description: string;
  isTamil: boolean;
}) {
  return (
    <View style={styles.safeCard}>
      <View style={styles.safeIconWrap}>
        <ShieldCheckIcon size={20} color="#164521" />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.safeTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.safeDesc, isTamil && styles.tamilBody]}>{description}</Text>
      </View>
    </View>
  );
}

export function SecurityEmptyState({
  title,
  description,
  isTamil,
}: {
  title: string;
  description: string;
  isTamil: boolean;
}) {
  return (
    <View style={styles.emptyCard}>
      <Text style={[styles.emptyTitle, isTamil && styles.tamilBold]}>{title}</Text>
      <Text style={[styles.emptyDesc, isTamil && styles.tamilBody]}>{description}</Text>
    </View>
  );
}

export function PasswordInput({
  label,
  value,
  onChangeText,
  placeholder,
  errorText,
  showLabel,
  hideLabel,
  isTamil,
}: {
  label: string;
  value: string;
  onChangeText: (val: string) => void;
  placeholder: string;
  errorText?: string | null;
  showLabel: string;
  hideLabel: string;
  isTamil: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>{label}</Text>
      <View style={[styles.inputWrap, errorText ? styles.inputErrorBorder : null]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#64748B"
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.textInput, isTamil && styles.tamilBody]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          style={styles.eyeBtn}
          accessibilityRole="button"
          accessibilityLabel={visible ? hideLabel : showLabel}
        >
          <Text style={[styles.eyeBtnText, isTamil && styles.tamilBold]}>
            {visible ? hideLabel : showLabel}
          </Text>
        </Pressable>
      </View>
      {errorText ? (
        <Text style={[styles.errorText, isTamil && styles.tamilBody]}>{errorText}</Text>
      ) : null}
    </View>
  );
}

export function PasswordStrengthIndicator({
  password,
  labels,
  isTamil,
}: {
  password: string;
  labels: { weak: string; fair: string; strong: string; title: string };
  isTamil: boolean;
}) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10 || (/[A-Z]/.test(password) && /[0-9]/.test(password))) score += 1;
  if (/[^A-Za-z0-9]/.test(password) && password.length >= 8) score += 1;

  const meta =
    score >= 3
      ? { label: labels.strong, color: '#08752B', bars: 3 }
      : score === 2
        ? { label: labels.fair, color: '#D97706', bars: 2 }
        : { label: labels.weak, color: '#DC2626', bars: 1 };

  return (
    <View style={styles.strengthWrap}>
      <View style={styles.strengthHeader}>
        <Text style={[styles.strengthTitle, isTamil && styles.tamilBody]}>{labels.title}</Text>
        <Text style={[styles.strengthLabel, { color: meta.color }, isTamil && styles.tamilBold]}>
          {meta.label}
        </Text>
      </View>
      <View style={styles.strengthBars}>
        {[1, 2, 3].map((step) => (
          <View
            key={step}
            style={[
              styles.strengthBar,
              { backgroundColor: step <= meta.bars ? meta.color : '#E2E8F0' },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

export function OTPInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  const { width } = useWindowDimensions();
  const inputRefs = useRef<Array<{ focus: () => void } | null>>([]);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  // Responsive 40–48px box width fitting 6 boxes + 5*6px gaps inside 360/390/430px screens
  const available = Math.max(240, width - 32 - 30);
  const boxWidth = Math.min(48, Math.max(38, Math.floor(available / 6)));

  const handleDigitChange = (idx: number, text: string) => {
    const clean = text.replace(/\D/g, '');
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6);
      onChange(pasted);
      const targetIdx = Math.min(5, pasted.length - 1);
      inputRefs.current[targetIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    onChange(next.join(''));
    if (clean && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyPress = (idx: number, key: string) => {
    if (key === 'Backspace' && !digits[idx] && idx > 0) {
      const next = [...digits];
      next[idx - 1] = '';
      onChange(next.join(''));
      inputRefs.current[idx - 1]?.focus();
    }
  };

  return (
    <View style={styles.otpRow}>
      {digits.map((digit, idx) => (
        <TextInput
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          value={digit}
          onChangeText={(t) => handleDigitChange(idx, t)}
          onKeyPress={({ nativeEvent }) => handleKeyPress(idx, nativeEvent.key)}
          onFocus={() => setFocusedIdx(idx)}
          onBlur={() => setFocusedIdx((cur) => (cur === idx ? null : cur))}
          keyboardType="number-pad"
          maxLength={6}
          textContentType="oneTimeCode"
          style={[
            styles.otpBox,
            { width: boxWidth, height: Math.max(46, boxWidth + 4) },
            focusedIdx === idx && styles.otpBoxActive,
          ]}
        />
      ))}
    </View>
  );
}

export function ShieldCheckIcon({ size = 20, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3L4 6.5V11.8C4 16.6 7.4 20.9 12 22C16.6 20.9 20 16.6 20 11.8V6.5L12 3Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M9 12.2L11.2 14.4L15.5 10" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 16, color = '#64748B' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6L15 12L9 18" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function MailIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 6H20V18H4V6Z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
      <Path d="M4 7L12 13L20 7" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PhoneIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 4H10L11.5 8L9.5 9.5C10.6 11.8 12.2 13.4 14.5 14.5L16 12.5L20 14V17.5C20 18.9 18.9 20 17.5 20C10.6 20 4 13.4 4 6.5C4 5.1 5.1 4 6.5 4Z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function KeyIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={8} cy={15} r={4} stroke={color} strokeWidth={1.9} />
      <Path d="M11 12L19 4M16 7L19 10" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}

export function LinkIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10 13A5 5 0 0 0 17.54 13.54L19.54 11.54A5 5 0 0 0 12.47 4.47L11.29 5.64M14 11A5 5 0 0 0 6.46 10.46L4.46 12.46A5 5 0 0 0 11.53 19.53L12.71 18.36"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function SmartphoneIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M7 4H17V20H7V4Z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
      <Path d="M11.5 17H12.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function HistoryIcon({ size = 18, color = '#164521' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 12A9 9 0 1 0 6 5.3L3 8M3 3V8H8M12 7V12L15 14" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  sectionWrap: { gap: 8 },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#142A10', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    minHeight: 56,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  rowDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', marginTop: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontFamily: 'Manrope_700Bold', fontSize: 11 },
  divider: { height: 1, backgroundColor: '#EEF2EC' },
  safeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D6EAC5',
  },
  safeIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  safeDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#3F523D', marginTop: 3, lineHeight: 17 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10', textAlign: 'center' },
  emptyDesc: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', textAlign: 'center', lineHeight: 18 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontFamily: 'Manrope_700Bold', fontSize: 13, color: '#142A10' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    paddingHorizontal: 12,
    minHeight: 48,
  },
  inputErrorBorder: { borderColor: '#DC2626' },
  textInput: { flex: 1, fontFamily: 'Manrope_500Medium', fontSize: 14, color: '#142A10', paddingVertical: 10 },
  eyeBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  eyeBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  errorText: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: '#DC2626' },
  strengthWrap: { gap: 6 },
  strengthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  strengthTitle: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052' },
  strengthLabel: { fontFamily: 'Manrope_700Bold', fontSize: 12 },
  strengthBars: { flexDirection: 'row', gap: 6 },
  strengthBar: { flex: 1, height: 6, borderRadius: 999 },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  otpBox: {
    minWidth: 0,
    maxWidth: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DCE5D7',
    backgroundColor: '#FFFFFF',
    textAlign: 'center',
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
    paddingHorizontal: 0,
  },
  otpBoxActive: {
    borderColor: '#08752B',
    backgroundColor: '#F6FBF3',
  },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
