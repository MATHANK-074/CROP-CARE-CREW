import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Image as RNImage,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { KrishiGuardBrand } from '../welcome/KrishiGuardBrand';
import { BellIcon } from '../home/HomeIcons';
import { BackArrowIcon } from '../profile/ProfileIcons';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import type {
  FertilizerCatalogueItem,
  RecoveryObservation,
  ToolDefinition,
} from '../../types/tools';

export const TOOLS_COLORS = {
  primary: '#194D2D',
  dark: '#103D23',
  secondary: '#4C8C3F',
  lightGreen: '#EAF3E2',
  bg: '#F8FAF5',
  white: '#FFFFFF',
  textPrimary: '#18291C',
  textSecondary: '#66756A',
  border: '#E0E8DC',
  warningBg: '#FFF0DB',
  warningText: '#8B5E00',
  infoBg: '#E5EFF8',
  infoText: '#1D4ED8',
  errorBg: '#FDEBE9',
  errorText: '#B91C1C',
};

export function ToolsHeader({
  title,
  subtitle,
  userInitials,
  profileImageUrl,
  backgroundImage,
  onPressBack,
  onPressNotifications,
  onPressProfile,
  isTamil = false,
}: {
  title: string;
  subtitle: string;
  userInitials: string;
  profileImageUrl?: string | null;
  backgroundImage?: number | { uri: string };
  onPressBack?: () => void;
  onPressNotifications: () => void;
  onPressProfile: () => void;
  isTamil?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.heroWrap, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
      <Image
        source={backgroundImage ?? TOOLS_IMAGES.header}
        style={styles.heroBg}
        contentFit="cover"
        contentPosition="right center"
      />
      <LinearGradient
        colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.72)', 'rgba(255,255,255,0.12)']}
        locations={[0, 0.45, 0.88]}
        start={{ x: 0, y: 0.3 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.heroBg}
      />
      <LinearGradient
        colors={['rgba(248,250,245,0)', 'rgba(248,250,245,0.88)', TOOLS_COLORS.bg]}
        locations={[0.45, 0.84, 1]}
        style={styles.heroBg}
      />
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          {onPressBack ? (
            <Pressable
              onPress={onPressBack}
              style={styles.iconCircleBtn}
              accessibilityRole="button"
              accessibilityLabel={isTamil ? 'பின் செல்ல' : 'Go back'}
            >
              <BackArrowIcon color={TOOLS_COLORS.textPrimary} />
            </Pressable>
          ) : null}
          <KrishiGuardBrand compact variant="dark" />
        </View>
        <View style={styles.topActions}>
          <Pressable
            onPress={onPressNotifications}
            style={styles.iconCircleBtn}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <BellIcon size={18} color={TOOLS_COLORS.textPrimary} />
          </Pressable>
          <Pressable
            onPress={onPressProfile}
            style={styles.avatarBtn}
            accessibilityRole="button"
            accessibilityLabel="Profile"
          >
            {profileImageUrl ? (
              <RNImage source={{ uri: profileImageUrl }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarText}>{userInitials}</Text>
            )}
          </Pressable>
        </View>
      </View>
      <View style={styles.heroTextCol}>
        <Text style={[styles.heroTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.heroSub, isTamil && styles.tamilBody]}>{subtitle}</Text>
      </View>
    </View>
  );
}

export function ToolsSearchBar({
  value,
  onChangeText,
  placeholder,
  onClear,
  isTamil = false,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  onClear?: () => void;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.searchBar}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Circle cx="11" cy="11" r="7" stroke={TOOLS_COLORS.textSecondary} strokeWidth={2} />
        <Path d="M16.5 16.5L21 21" stroke={TOOLS_COLORS.textSecondary} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#8B998E"
        style={[styles.searchInput, isTamil && styles.tamilBody]}
      />
      {value.trim().length > 0 ? (
        <Pressable
          onPress={() => {
            onChangeText('');
            onClear?.();
          }}
          style={styles.clearBtn}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
        >
          <Text style={styles.clearBtnText}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ToolFeaturedBanner({
  title,
  description,
  ctaLabel,
  onPress,
  isTamil = false,
}: {
  title: string;
  description: string;
  ctaLabel: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.featuredWrap, pressed && { opacity: 0.94 }]}
      accessibilityRole="button"
    >
      <Image
        source={TOOLS_IMAGES.cropDoctorBanner}
        style={styles.featuredBg}
        contentFit="cover"
        contentPosition="right center"
      />
      <LinearGradient
        colors={['rgba(16,61,35,0.95)', 'rgba(25,77,45,0.82)', 'rgba(25,77,45,0.35)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.featuredBg}
      />
      <View style={styles.featuredContent}>
        <Text style={[styles.featuredTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.featuredDesc, isTamil && styles.tamilBody]}>{description}</Text>
        <View style={styles.featuredBtn}>
          <Text style={[styles.featuredBtnText, isTamil && styles.tamilBold]}>{ctaLabel} →</Text>
        </View>
      </View>
    </Pressable>
  );
}

export function ToolCategorySection({
  title,
  subtitle,
  children,
  isTamil = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.catSection}>
      <View style={styles.catHeader}>
        <Text style={[styles.catTitle, isTamil && styles.tamilBold]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.catSub, isTamil && styles.tamilBody]}>{subtitle}</Text>
        ) : null}
      </View>
      <View style={styles.catGrid}>{children}</View>
    </View>
  );
}

export function ToolPhotoCard({
  tool,
  widthPercent,
  onPress,
  isTamil = false,
}: {
  tool: ToolDefinition;
  widthPercent: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  const img = TOOLS_IMAGES[tool.imageKey as keyof typeof TOOLS_IMAGES] || TOOLS_IMAGES.header;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.photoCard,
        { width: widthPercent as `${number}%` },
        pressed && { opacity: 0.92 },
      ]}
      accessibilityRole="button"
    >
      <View style={styles.photoWrap}>
        <Image source={img} style={styles.photoImg} contentFit="cover" />
      </View>
      <View style={styles.photoBody}>
        <Text style={[styles.photoTitle, isTamil && styles.tamilBold]} numberOfLines={2}>
          {isTamil ? tool.titleTa : tool.titleEn}
        </Text>
        <Text style={[styles.photoDesc, isTamil && styles.tamilBody]} numberOfLines={2}>
          {isTamil ? tool.descriptionTa : tool.descriptionEn}
        </Text>
      </View>
    </Pressable>
  );
}

export function ToolIconCard({
  title,
  subtitle,
  onPress,
  isTamil = false,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.iconCard, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
    >
      <View style={styles.iconCardBadge}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9" stroke={TOOLS_COLORS.primary} strokeWidth={2} />
          <Path d="M12 8v8M8 12h8" stroke={TOOLS_COLORS.primary} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.photoTitle, isTamil && styles.tamilBold]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.photoDesc, isTamil && styles.tamilBody]}>{subtitle}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export function ToolScreenHeader({
  title,
  subtitle,
  fallbackRoute = '/tools',
  rightSlot,
  isTamil = false,
}: {
  title: string;
  subtitle?: string;
  fallbackRoute?: string;
  rightSlot?: React.ReactNode;
  isTamil?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(fallbackRoute as never);
  };
  return (
    <View style={[styles.screenHeader, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
      <Pressable
        onPress={handleBack}
        style={styles.backBtn}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <BackArrowIcon size={20} color={TOOLS_COLORS.textPrimary} />
      </Pressable>
      <View style={styles.screenHeaderText}>
        <Text style={[styles.screenHeaderTitle, isTamil && styles.tamilBold]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.screenHeaderSub, isTamil && styles.tamilBody]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
}

export function ToolSectionCard({
  title,
  children,
  isTamil = false,
}: {
  title?: string;
  children: React.ReactNode;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.sectionCard}>
      {title ? (
        <Text style={[styles.sectionCardTitle, isTamil && styles.tamilBold]}>{title}</Text>
      ) : null}
      {children}
    </View>
  );
}

export function ToolInputField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  multiline = false,
  isTamil = false,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  multiline?: boolean;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && { minHeight: 84, paddingTop: 10 },
          isTamil && styles.tamilBody,
        ]}
      />
    </View>
  );
}

export function ToolSelectField<T extends string>({
  label,
  options,
  selected,
  onSelect,
  isTamil = false,
}: {
  label: string;
  options: Array<{ id: T; label: string }>;
  selected: T;
  onSelect: (val: T) => void;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, isTamil && styles.tamilBold]}>{label}</Text>
      <View style={styles.chipWrap}>
        {options.map((opt) => {
          const active = opt.id === selected;
          return (
            <Pressable
              key={opt.id}
              onPress={() => onSelect(opt.id)}
              style={[styles.chip, active && styles.chipActive]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.chipText,
                  active && styles.chipTextActive,
                  isTamil && styles.tamilBody,
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ToolResultCard({
  title,
  children,
  isTamil = false,
}: {
  title: string;
  children: React.ReactNode;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.resultCard}>
      <Text style={[styles.resultCardTitle, isTamil && styles.tamilBold]}>{title}</Text>
      {children}
    </View>
  );
}

export function CalculatorResultCard({
  title,
  rows,
  formula,
  disclaimer,
  isTamil = false,
}: {
  title: string;
  rows: Array<{ label: string; value: string; highlight?: boolean }>;
  formula?: string;
  disclaimer?: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.calcResultCard}>
      <Text style={[styles.calcResultTitle, isTamil && styles.tamilBold]}>{title}</Text>
      {rows.map((r, idx) => (
        <View
          key={idx}
          style={[styles.calcRow, idx < rows.length - 1 && styles.calcRowBorder]}
        >
          <Text style={[styles.calcLabel, isTamil && styles.tamilBody]}>{r.label}</Text>
          <Text
            style={[
              styles.calcValue,
              r.highlight && { color: TOOLS_COLORS.primary, fontSize: 16 },
            ]}
          >
            {r.value}
          </Text>
        </View>
      ))}
      {formula ? (
        <View style={styles.formulaBox}>
          <Text style={[styles.formulaText, isTamil && styles.tamilBody]}>{formula}</Text>
        </View>
      ) : null}
      {disclaimer ? (
        <Text style={[styles.disclaimerSmall, isTamil && styles.tamilBody]}>{disclaimer}</Text>
      ) : null}
    </View>
  );
}

export function ToolImagePicker({
  imageUri,
  onPickCamera,
  onPickGallery,
  onRemove,
  cameraLabel,
  galleryLabel,
  replaceLabel,
  removeLabel,
  isTamil = false,
}: {
  imageUri?: string | null;
  onPickCamera: () => void;
  onPickGallery: () => void;
  onRemove: () => void;
  cameraLabel: string;
  galleryLabel: string;
  replaceLabel: string;
  removeLabel: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.pickerWrap}>
      {imageUri ? (
        <View style={styles.previewBox}>
          <Image source={{ uri: imageUri }} style={styles.previewImg} contentFit="cover" />
          <View style={styles.previewActions}>
            <Pressable onPress={onPickGallery} style={styles.smallOutlineBtn}>
              <Text style={[styles.smallOutlineText, isTamil && styles.tamilBold]}>
                {replaceLabel}
              </Text>
            </Pressable>
            <Pressable onPress={onRemove} style={styles.smallDangerBtn}>
              <Text style={[styles.smallDangerText, isTamil && styles.tamilBold]}>
                {removeLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.pickerRow}>
          <Pressable onPress={onPickCamera} style={styles.pickerBtn} accessibilityRole="button">
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Rect x="3" y="6" width="18" height="14" rx="2.5" stroke={TOOLS_COLORS.primary} strokeWidth={2} />
              <Circle cx="12" cy="13" r="3.5" stroke={TOOLS_COLORS.primary} strokeWidth={2} />
            </Svg>
            <Text style={[styles.pickerBtnText, isTamil && styles.tamilBold]}>{cameraLabel}</Text>
          </Pressable>
          <Pressable onPress={onPickGallery} style={styles.pickerBtn} accessibilityRole="button">
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Rect x="3" y="4" width="18" height="16" rx="2.5" stroke={TOOLS_COLORS.primary} strokeWidth={2} />
              <Path d="M4 16l5-5 4 4 3-3 4 4" stroke={TOOLS_COLORS.primary} strokeWidth={2} strokeLinecap="round" />
            </Svg>
            <Text style={[styles.pickerBtnText, isTamil && styles.tamilBold]}>{galleryLabel}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function ToolLoadingState({ message }: { message: string }) {
  return (
    <View style={styles.stateBox}>
      <ActivityIndicator size="small" color={TOOLS_COLORS.primary} />
      <Text style={styles.stateText}>{message}</Text>
    </View>
  );
}

export function ToolEmptyState({
  title,
  body,
  isTamil = false,
}: {
  title: string;
  body: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.stateBox}>
      <Text style={[styles.stateTitle, isTamil && styles.tamilBold]}>{title}</Text>
      <Text style={[styles.stateText, isTamil && styles.tamilBody]}>{body}</Text>
    </View>
  );
}

export function ToolErrorState({
  title,
  body,
  isTamil = false,
}: {
  title: string;
  body: string;
  isTamil?: boolean;
}) {
  return (
    <View style={[styles.noticeBox, { backgroundColor: TOOLS_COLORS.errorBg, borderColor: '#FECACA' }]}>
      <Text style={[styles.noticeTitle, { color: TOOLS_COLORS.errorText }, isTamil && styles.tamilBold]}>
        {title}
      </Text>
      <Text style={[styles.noticeBody, { color: TOOLS_COLORS.errorText }, isTamil && styles.tamilBody]}>
        {body}
      </Text>
    </View>
  );
}

export function ToolOfflineNotice({
  title,
  body,
  isTamil = false,
}: {
  title: string;
  body: string;
  isTamil?: boolean;
}) {
  return (
    <View style={[styles.noticeBox, { backgroundColor: TOOLS_COLORS.warningBg, borderColor: '#FDE68A' }]}>
      <Text style={[styles.noticeTitle, { color: TOOLS_COLORS.warningText }, isTamil && styles.tamilBold]}>
        {title}
      </Text>
      <Text style={[styles.noticeBody, { color: TOOLS_COLORS.warningText }, isTamil && styles.tamilBody]}>
        {body}
      </Text>
    </View>
  );
}

export function ToolAvailabilityNotice({
  title,
  body,
  isTamil = false,
}: {
  title: string;
  body: string;
  isTamil?: boolean;
}) {
  return (
    <View style={[styles.noticeBox, { backgroundColor: TOOLS_COLORS.infoBg, borderColor: '#BFDBFE' }]}>
      <Text style={[styles.noticeTitle, { color: TOOLS_COLORS.infoText }, isTamil && styles.tamilBold]}>
        {title}
      </Text>
      <Text style={[styles.noticeBody, { color: TOOLS_COLORS.infoText }, isTamil && styles.tamilBody]}>
        {body}
      </Text>
    </View>
  );
}

export function ToolPrimaryButton({
  label,
  onPress,
  disabled = false,
  isTamil = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryBtn,
        disabled && { opacity: 0.5 },
        pressed && !disabled && { opacity: 0.9 },
      ]}
      accessibilityRole="button"
    >
      <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>{label}</Text>
    </Pressable>
  );
}

export function ToolSecondaryButton({
  label,
  onPress,
  disabled = false,
  isTamil = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.secondaryBtn,
        disabled && { opacity: 0.5 },
        pressed && !disabled && { opacity: 0.9 },
      ]}
      accessibilityRole="button"
    >
      <Text style={[styles.secondaryBtnText, isTamil && styles.tamilBold]}>{label}</Text>
    </Pressable>
  );
}

export function ToolDisclaimer({ text, isTamil = false }: { text: string; isTamil?: boolean }) {
  return (
    <View style={styles.disclaimerBox}>
      <Text style={[styles.disclaimerText, isTamil && styles.tamilBody]}>{text}</Text>
    </View>
  );
}

export function ToolSourceCard({
  source,
  isTamil = false,
}: {
  source: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.sourceCard}>
      <Text style={[styles.sourceLabel, isTamil && styles.tamilBold]}>
        {isTamil ? 'ஆதாரம்' : 'Reference Source'}
      </Text>
      <Text style={[styles.sourceValue, isTamil && styles.tamilBody]}>{source}</Text>
    </View>
  );
}

export function FertilizerCard({
  item,
  onPress,
  isTamil = false,
}: {
  item: FertilizerCatalogueItem;
  onPress: () => void;
  isTamil?: boolean;
}) {
  const img = TOOLS_IMAGES[item.imageKey as keyof typeof TOOLS_IMAGES] || TOOLS_IMAGES['chemical-fertilizer'];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.fertCard, pressed && { opacity: 0.92 }]}
      accessibilityRole="button"
    >
      <Image source={img} style={styles.fertImg} contentFit="cover" />
      <View style={styles.fertBody}>
        <Text style={[styles.fertName, isTamil && styles.tamilBold]} numberOfLines={2}>
          {isTamil ? item.nameTa : item.nameEn}
        </Text>
        <Text style={styles.fertComp} numberOfLines={1}>
          {item.nutrientComposition}
        </Text>
        <Text style={[styles.fertPurpose, isTamil && styles.tamilBody]} numberOfLines={2}>
          {isTamil ? item.purposeTa : item.purposeEn}
        </Text>
      </View>
    </Pressable>
  );
}

export function AdvisoryCard({
  title,
  subtitle,
  badgeText,
  onPress,
  isTamil = false,
}: {
  title: string;
  subtitle: string;
  badgeText?: string;
  onPress?: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.advCard, onPress && pressed && { opacity: 0.92 }]}
    >
      <View style={styles.advTop}>
        <Text style={[styles.advTitle, isTamil && styles.tamilBold]}>{title}</Text>
        {badgeText ? (
          <View style={styles.advBadge}>
            <Text style={styles.advBadgeText}>{badgeText}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.advSub, isTamil && styles.tamilBody]}>{subtitle}</Text>
    </Pressable>
  );
}

export function RecoveryTimeline({
  observations,
  isTamil = false,
}: {
  observations: RecoveryObservation[];
  isTamil?: boolean;
}) {
  if (observations.length === 0) return null;
  return (
    <View style={styles.timelineWrap}>
      {observations.map((obs) => (
        <View key={obs.id} style={styles.timelineItem}>
          <View style={styles.timelineDot} />
          <View style={styles.timelineContent}>
            <Text style={styles.timelineDate}>
              {obs.observedAt} · {obs.status.replace(/_/g, ' ')}
            </Text>
            {obs.notes ? (
              <Text style={[styles.timelineNotes, isTamil && styles.tamilBody]}>{obs.notes}</Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heroWrap: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBg: { ...StyleSheet.absoluteFill },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: TOOLS_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 40, height: 40 },
  avatarText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#FFFFFF' },
  heroTextCol: { gap: 4 },
  heroTitle: { fontFamily: 'Sora_700Bold', fontSize: 22, color: TOOLS_COLORS.textPrimary },
  heroSub: { fontFamily: 'Manrope_500Medium', fontSize: 13.5, color: TOOLS_COLORS.textSecondary },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: TOOLS_COLORS.textPrimary,
    paddingVertical: 10,
  },
  clearBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: { fontSize: 13, color: '#475569', fontWeight: '700' },
  featuredWrap: {
    borderRadius: 18,
    overflow: 'hidden',
    minHeight: 152,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CFE6BF',
  },
  featuredBg: { ...StyleSheet.absoluteFill },
  featuredContent: { padding: 16, gap: 6, maxWidth: '82%' },
  featuredTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: '#FFFFFF' },
  featuredDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.92)',
  },
  featuredBtn: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  featuredBtnText: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: TOOLS_COLORS.dark },
  catSection: { gap: 10 },
  catHeader: { gap: 2 },
  catTitle: { fontFamily: 'Sora_700Bold', fontSize: 16, color: TOOLS_COLORS.textPrimary },
  catSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: TOOLS_COLORS.textSecondary },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoCard: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    overflow: 'hidden',
  },
  photoWrap: { width: '100%', height: 86, overflow: 'hidden', backgroundColor: TOOLS_COLORS.lightGreen },
  photoImg: { width: '100%', height: '100%' },
  photoBody: { padding: 10, gap: 3 },
  photoTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: TOOLS_COLORS.textPrimary },
  photoDesc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    lineHeight: 16,
    color: TOOLS_COLORS.textSecondary,
  },
  iconCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 13,
    gap: 12,
  },
  iconCardBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: TOOLS_COLORS.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: TOOLS_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: TOOLS_COLORS.border,
    gap: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: TOOLS_COLORS.bg,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenHeaderText: { flex: 1, minWidth: 0 },
  screenHeaderTitle: { fontFamily: 'Sora_700Bold', fontSize: 17, color: TOOLS_COLORS.textPrimary },
  screenHeaderSub: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary },
  sectionCard: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 15,
    gap: 12,
  },
  sectionCardTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: TOOLS_COLORS.primary },
  fieldWrap: { gap: 6 },
  fieldLabel: { fontFamily: 'Sora_700Bold', fontSize: 13, color: TOOLS_COLORS.textPrimary },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FAFBF9',
    paddingHorizontal: 12,
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    color: TOOLS_COLORS.textPrimary,
    minWidth: 0,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: '#FAFBF9',
  },
  chipActive: { backgroundColor: TOOLS_COLORS.lightGreen, borderColor: TOOLS_COLORS.primary },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: TOOLS_COLORS.textSecondary },
  chipTextActive: { color: TOOLS_COLORS.primary },
  resultCard: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CFE6BF',
    padding: 16,
    gap: 10,
  },
  resultCardTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: TOOLS_COLORS.primary },
  calcResultCard: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: TOOLS_COLORS.secondary,
    padding: 16,
    gap: 8,
  },
  calcResultTitle: { fontFamily: 'Sora_700Bold', fontSize: 15.5, color: TOOLS_COLORS.primary, marginBottom: 4 },
  calcRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, gap: 10 },
  calcRowBorder: { borderBottomWidth: 1, borderBottomColor: '#EEF2EC' },
  calcLabel: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 13.5, color: TOOLS_COLORS.textSecondary },
  calcValue: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: TOOLS_COLORS.textPrimary },
  formulaBox: { backgroundColor: TOOLS_COLORS.lightGreen, borderRadius: 10, padding: 10, marginTop: 4 },
  formulaText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.dark, lineHeight: 17 },
  disclaimerSmall: { fontFamily: 'Manrope_500Medium', fontSize: 11.5, color: TOOLS_COLORS.textSecondary, marginTop: 2 },
  pickerWrap: { gap: 10 },
  pickerRow: { flexDirection: 'row', gap: 10 },
  pickerBtn: {
    flex: 1,
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: TOOLS_COLORS.primary,
    backgroundColor: TOOLS_COLORS.lightGreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  pickerBtnText: { fontFamily: 'Sora_700Bold', fontSize: 13, color: TOOLS_COLORS.primary },
  previewBox: { gap: 10 },
  previewImg: { width: '100%', height: 190, borderRadius: 14 },
  previewActions: { flexDirection: 'row', gap: 10 },
  smallOutlineBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallOutlineText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.primary },
  smallDangerBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: TOOLS_COLORS.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallDangerText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: TOOLS_COLORS.errorText },
  stateBox: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  stateTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: TOOLS_COLORS.textPrimary, textAlign: 'center' },
  stateText: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textSecondary, textAlign: 'center', lineHeight: 19 },
  noticeBox: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 4 },
  noticeTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5 },
  noticeBody: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, lineHeight: 18 },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: TOOLS_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderWidth: 1,
    borderColor: '#CFE6BF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14, color: TOOLS_COLORS.primary },
  disclaimerBox: {
    backgroundColor: TOOLS_COLORS.warningBg,
    borderRadius: 12,
    padding: 12,
  },
  disclaimerText: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 17, color: TOOLS_COLORS.warningText },
  sourceCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 12,
    gap: 2,
  },
  sourceLabel: { fontFamily: 'Sora_700Bold', fontSize: 12, color: TOOLS_COLORS.textPrimary },
  sourceValue: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary },
  fertCard: {
    flexDirection: 'row',
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    overflow: 'hidden',
  },
  fertImg: { width: 88, height: 96 },
  fertBody: { flex: 1, padding: 11, gap: 3, minWidth: 0 },
  fertName: { fontFamily: 'Sora_700Bold', fontSize: 14, color: TOOLS_COLORS.textPrimary },
  fertComp: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: TOOLS_COLORS.secondary },
  fertPurpose: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: TOOLS_COLORS.textSecondary, lineHeight: 16 },
  advCard: {
    backgroundColor: TOOLS_COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    padding: 14,
    gap: 6,
  },
  advTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  advTitle: { flex: 1, fontFamily: 'Sora_700Bold', fontSize: 14.5, color: TOOLS_COLORS.textPrimary },
  advBadge: { backgroundColor: TOOLS_COLORS.lightGreen, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  advBadgeText: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, color: TOOLS_COLORS.primary },
  advSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: TOOLS_COLORS.textSecondary, lineHeight: 18 },
  timelineWrap: { gap: 12 },
  timelineItem: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: TOOLS_COLORS.primary, marginTop: 5 },
  timelineContent: { flex: 1, gap: 2 },
  timelineDate: { fontFamily: 'Sora_700Bold', fontSize: 12.5, color: TOOLS_COLORS.primary },
  timelineNotes: { fontFamily: 'Manrope_500Medium', fontSize: 13, color: TOOLS_COLORS.textPrimary },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_400Regular' },
});
