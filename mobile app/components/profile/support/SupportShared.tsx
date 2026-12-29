import React from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ProfileHeader } from '../ProfileComponents';

export const SUPPORT_COLORS = {
  bg: '#F6F8F4',
  card: '#FFFFFF',
  forest: '#142A10',
  primary: '#08752B',
  softGreen: '#EDF6E5',
  border: '#E2E8DF',
  textPrimary: '#17251C',
  textSecondary: '#536052',
  warningBg: '#FEF3C7',
  warningText: '#92400E',
  warningBorder: '#FDE68A',
  dangerBg: '#FEE2E2',
  dangerText: '#B91C1C',
  dangerBorder: '#FECACA',
  infoBg: '#EFF6FF',
  infoText: '#1D4ED8',
};

export function SupportScreenHeader({
  title,
  subtitle,
  onBack,
  fallbackRoute = '/profile',
  isTamil = false,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
  fallbackRoute?: string;
  isTamil?: boolean;
}) {
  const router = useRouter();
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackRoute as never);
    }
  };
  return <ProfileHeader title={title} subtitle={subtitle} onBack={handleBack} isTamil={isTamil} />;
}

export function SupportSection({
  title,
  isTamil = false,
  rightSlot,
  children,
}: {
  title: string;
  isTamil?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>{title}</Text>
        {rightSlot}
      </View>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

export function SupportNoticeBanner({
  tone = 'info',
  title,
  body,
  isTamil = false,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  body: string;
  isTamil?: boolean;
}) {
  const palette =
    tone === 'danger'
      ? { bg: SUPPORT_COLORS.dangerBg, border: SUPPORT_COLORS.dangerBorder, text: SUPPORT_COLORS.dangerText }
      : tone === 'warning'
        ? { bg: SUPPORT_COLORS.warningBg, border: SUPPORT_COLORS.warningBorder, text: SUPPORT_COLORS.warningText }
        : tone === 'success'
          ? { bg: SUPPORT_COLORS.softGreen, border: '#CFE6BF', text: SUPPORT_COLORS.primary }
          : { bg: SUPPORT_COLORS.infoBg, border: '#BFDBFE', text: SUPPORT_COLORS.infoText };

  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.bannerTitle, { color: palette.text }, isTamil && styles.tamilBold]}>
        {title}
      </Text>
      <Text style={[styles.bannerBody, { color: palette.text }, isTamil && styles.tamilRegular]}>
        {body}
      </Text>
    </View>
  );
}

export function SupportNavRow({
  icon,
  title,
  subtitle,
  badgeText,
  badgeTone = 'green',
  destructive = false,
  showDivider = true,
  onPress,
  isTamil = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeTone?: 'green' | 'amber' | 'red' | 'gray';
  destructive?: boolean;
  showDivider?: boolean;
  onPress: () => void;
  isTamil?: boolean;
}) {
  const badgeColors =
    badgeTone === 'red'
      ? { bg: SUPPORT_COLORS.dangerBg, text: SUPPORT_COLORS.dangerText }
      : badgeTone === 'amber'
        ? { bg: SUPPORT_COLORS.warningBg, text: SUPPORT_COLORS.warningText }
        : badgeTone === 'gray'
          ? { bg: '#F1F5F9', text: '#475569' }
          : { bg: SUPPORT_COLORS.softGreen, text: SUPPORT_COLORS.primary };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        showDivider && styles.rowDivider,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
    >
      <View style={[styles.iconBox, destructive && styles.iconBoxDanger]}>{icon}</View>
      <View style={styles.rowTextWrap}>
        <Text
          style={[
            styles.rowTitle,
            destructive && { color: SUPPORT_COLORS.dangerText },
            isTamil && styles.tamilSemiBold,
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSub, isTamil && styles.tamilRegular]}>{subtitle}</Text>
        ) : null}
      </View>
      {badgeText ? (
        <View style={[styles.badge, { backgroundColor: badgeColors.bg }]}>
          <Text style={[styles.badgeText, { color: badgeColors.text }, isTamil && styles.tamilSemiBold]}>
            {badgeText}
          </Text>
        </View>
      ) : null}
      <ChevronRightSmall color={destructive ? SUPPORT_COLORS.dangerText : '#64748B'} />
    </Pressable>
  );
}

export function SupportToggleRow({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false,
  showDivider = true,
  isTamil = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
  disabled?: boolean;
  showDivider?: boolean;
  isTamil?: boolean;
}) {
  return (
    <View style={[styles.row, showDivider && styles.rowDivider]}>
      <View style={styles.iconBox}>{icon}</View>
      <View style={styles.rowTextWrap}>
        <Text style={[styles.rowTitle, isTamil && styles.tamilSemiBold]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSub, isTamil && styles.tamilRegular]}>{subtitle}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: '#CBD5E1', true: '#74B75A' }}
        thumbColor={value ? SUPPORT_COLORS.primary : '#F8FAFC'}
      />
    </View>
  );
}

export function SupportPrimaryButton({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
  isTamil = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  isTamil?: boolean;
}) {
  const bg =
    variant === 'danger'
      ? SUPPORT_COLORS.dangerText
      : variant === 'secondary'
        ? SUPPORT_COLORS.softGreen
        : SUPPORT_COLORS.primary;
  const textColor = variant === 'secondary' ? SUPPORT_COLORS.forest : '#FFFFFF';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg },
        disabled && styles.btnDisabled,
        pressed && !disabled && { opacity: 0.9 },
      ]}
      accessibilityRole="button"
    >
      <Text style={[styles.btnText, { color: textColor }, isTamil && styles.tamilBold]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChevronRightSmall({ color = '#64748B' }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SupportIcon({
  name,
  color = SUPPORT_COLORS.primary,
  size = 20,
}: {
  name:
    | 'shield'
    | 'doc'
    | 'key'
    | 'download'
    | 'sliders'
    | 'trash'
    | 'help'
    | 'book'
    | 'search'
    | 'feedback'
    | 'history'
    | 'info'
    | 'team'
    | 'sparkles'
    | 'code'
    | 'mail'
    | 'sprout'
    | 'leaf'
    | 'cow'
    | 'chart'
    | 'cloud'
    | 'bell';
  color?: string;
  size?: number;
}) {
  switch (name) {
    case 'shield':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6l7-3z"
            stroke={color}
            strokeWidth={1.9}
            strokeLinejoin="round"
          />
          <Path d="M9.5 12.2l1.8 1.8 3.4-3.6" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'doc':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"
            stroke={color}
            strokeWidth={1.9}
            strokeLinejoin="round"
          />
          <Path d="M14 3v5h5M9 13h6M9 17h4" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'key':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="8.5" cy="14.5" r="4" stroke={color} strokeWidth={1.9} />
          <Path d="M11.5 11.5L19 4M16.5 6.5l2 2" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'download':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 4v11m0 0l-4-4m4 4l4-4" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'sliders':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
          <Circle cx="16" cy="7" r="2" stroke={color} strokeWidth={1.9} />
          <Circle cx="10" cy="17" r="2" stroke={color} strokeWidth={1.9} />
        </Svg>
      );
    case 'trash':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M7 7l1 12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-12" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'search':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="11" cy="11" r="7" stroke={color} strokeWidth={1.9} />
          <Path d="M16.5 16.5L21 21" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'feedback':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V6z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
          <Path d="M8 9h8M8 12.5h5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'history':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.5M4 4v4.5h4.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M12 8v4l2.5 1.5" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'code':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'mail':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="5" width="18" height="14" rx="2" stroke={color} strokeWidth={1.9} />
          <Path d="M4 7l8 6 8-6" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'cloud':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 8.5 3.5 3.5 0 0 0 7 18z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
        </Svg>
      );
    case 'chart':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 19h16M7 15v-4M12 15V7M17 15v-6" stroke={color} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case 'bell':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M6 16h12l-1.5-2.5V10a4.5 4.5 0 1 0-9 0v3.5L6 16z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
          <Path d="M10 18.5a2 2 0 0 0 4 0" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'leaf':
    case 'sprout':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14z" stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
          <Path d="M5 19l7-7" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </Svg>
      );
    case 'cow':
    case 'team':
    case 'book':
    case 'help':
    case 'sparkles':
    case 'info':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.9} />
          <Path d="M12 11v5M12 8h.01" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      );
  }
}

const styles = StyleSheet.create({
  sectionWrap: {
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    color: SUPPORT_COLORS.forest,
  },
  card: {
    backgroundColor: SUPPORT_COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: SUPPORT_COLORS.border,
    overflow: 'hidden',
  },
  banner: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
    gap: 4,
  },
  bannerTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
  },
  bannerBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 56,
    gap: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2EC',
  },
  rowPressed: {
    backgroundColor: '#F7FAF5',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: SUPPORT_COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxDanger: {
    backgroundColor: SUPPORT_COLORS.dangerBg,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14.5,
    color: SUPPORT_COLORS.textPrimary,
  },
  rowSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: SUPPORT_COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
  },
  btn: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  btnText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilSemiBold: {
    fontFamily: 'NotoSansTamil_600SemiBold',
  },
  tamilRegular: {
    fontFamily: 'NotoSansTamil_400Regular',
  },
});
