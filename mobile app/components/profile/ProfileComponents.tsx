import React from 'react';
import {
  Image as RNImage,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BackArrowIcon,
  CalendarIcon,
  CameraIcon,
  ChevronRightIcon,
  EditPencilIcon,
  LogoutIcon,
  MailIcon,
  PhoneIcon,
  SproutBadgeIcon,
} from './ProfileIcons';
import { LocationPinIcon } from '../home/HomeIcons';

const PROFILE_HEADER_BG = require('../../assets/images/profile/profile-background.webp');
const FARMER_PROFILE_CARD_IMG = require('../../assets/images/profile/farmer-profile-card.webp');

interface ProfileHeaderProps {
  title: string;
  subtitle: string;
  onBack: () => void;
  isTamil?: boolean;
}

export function ProfileHeader({
  title,
  subtitle,
  onBack,
  isTamil = false,
}: ProfileHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.headerWrap, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
      <Image
        source={PROFILE_HEADER_BG}
        style={styles.headerBg}
        contentFit="cover"
        contentPosition="right center"
      />
      {/* Localized left/top scrim so heading & back button stay crisp while keeping fields/palms/mountains vivid */}
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.88)',
          'rgba(255,255,255,0.58)',
          'rgba(255,255,255,0.08)',
        ]}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 0.92, y: 0.6 }}
        style={styles.headerBg}
      />
      <LinearGradient
        colors={[
          'rgba(255,255,255,0.78)',
          'rgba(255,255,255,0.0)',
          'rgba(255,255,255,0.0)',
          '#FFFFFF',
        ]}
        locations={[0, 0.25, 0.68, 1]}
        style={styles.headerBg}
      />

      <View style={styles.headerRow}>
        <Pressable
          onPress={onBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <BackArrowIcon size={20} color="#142A10" />
        </Pressable>

        <View style={styles.headerTitleCol}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {title}
          </Text>
          <Text style={[styles.headerSubtitle, isTamil && styles.tamilBody]}>
            {subtitle}
          </Text>
        </View>
      </View>
    </View>
  );
}

interface FarmerProfileCardProps {
  name: string;
  identityLabel: string;
  phone: string;
  email: string;
  avatarUri?: string | null;
  editButtonLabel: string;
  onEditPhoto: () => void;
  onEditProfile: () => void;
  isTamil?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function FarmerProfileCard({
  name,
  identityLabel,
  phone,
  email,
  avatarUri,
  editButtonLabel,
  onEditPhoto,
  onEditProfile,
  isTamil = false,
}: FarmerProfileCardProps) {
  const { width } = useWindowDimensions();
  const isVeryNarrow = width < 340;

  return (
    <View style={[styles.profileIdentityWrap, isVeryNarrow && styles.profileIdentityStacked]}>
      <View style={styles.avatarColumn}>
        <Pressable
          onPress={onEditPhoto}
          style={styles.avatarRing}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
        >
          {avatarUri ? (
            <RNImage source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarInitials}>{getInitials(name)}</Text>
          )}
        </Pressable>
        <Pressable
          onPress={onEditPhoto}
          style={styles.cameraBadge}
          accessibilityRole="button"
          accessibilityLabel="Edit profile photo"
        >
          <CameraIcon size={13} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={[styles.profileInfoCol, isVeryNarrow && styles.profileInfoCentered]}>
        <Text style={[styles.farmerName, isTamil && styles.tamilBold]}>{name}</Text>

        <View style={styles.identityPill}>
          <Text style={[styles.identityBadgeText, isTamil && styles.tamilSemiBold]}>
            {identityLabel}
          </Text>
        </View>

        <View style={styles.contactRow}>
          <PhoneIcon size={13.5} color="#164521" />
          <Text style={styles.contactText}>{phone}</Text>
        </View>

        {email ? (
          <View style={styles.contactRow}>
            <MailIcon size={13.5} color="#164521" />
            <Text style={styles.contactText}>{email}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={onEditProfile}
          style={styles.editProfileBtn}
          accessibilityRole="button"
        >
          <EditPencilIcon size={14} color="#164521" />
          <Text style={[styles.editProfileText, isTamil && styles.tamilBold]}>
            {editButtonLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

interface SummaryItem {
  label: string;
  value: string;
  subValue?: string;
  icon: 'experience' | 'member' | 'farm';
}

export function ProfileSummaryCards({
  items,
  isTamil = false,
}: {
  items: SummaryItem[];
  isTamil?: boolean;
}) {
  const { width } = useWindowDimensions();
  const useStacked = width < 380 || isTamil;

  const renderIcon = (icon: SummaryItem['icon']) => {
    switch (icon) {
      case 'experience':
        return <SproutBadgeIcon size={18} color="#164521" />;
      case 'member':
        return <CalendarIcon size={17} color="#164521" />;
      case 'farm':
        return <LocationPinIcon size={17} color="#164521" />;
    }
  };

  return (
    <View style={[styles.summaryGrid, useStacked && styles.summaryGridStacked]}>
      {items.map((item, idx) => (
        <View
          key={`${item.icon}-${idx}`}
          style={[styles.summaryCard, useStacked && styles.summaryCardStacked]}
        >
          <View style={styles.summaryTopRow}>
            <View style={styles.summaryIconBox}>{renderIcon(item.icon)}</View>
            <Text style={[styles.summaryLabel, isTamil && styles.tamilBody]}>
              {item.label}
            </Text>
          </View>
          <Text style={[styles.summaryValue, isTamil && styles.tamilBold]}>
            {item.value}
          </Text>
          {item.subValue ? (
            <Text style={[styles.summarySub, isTamil && styles.tamilBody]}>
              {item.subValue}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function MyFarmerProfileCard({
  title,
  subtitle,
  onPress,
  isTamil = false,
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.farmerProfileFeatureCard,
        pressed && styles.featureCardPressed,
      ]}
      accessibilityRole="button"
    >
      <Image
        source={FARMER_PROFILE_CARD_IMG}
        style={styles.farmerFeatureThumb}
        contentFit="cover"
      />
      <View style={styles.featureTextCol}>
        <Text style={[styles.featureTitle, isTamil && styles.tamilBold]}>
          {title}
        </Text>
        <Text style={[styles.featureSubtitle, isTamil && styles.tamilBody]}>
          {subtitle}
        </Text>
      </View>
      <ChevronRightIcon size={20} color="#164521" />
    </Pressable>
  );
}

export function FeatureTileCard({
  icon,
  title,
  subtitle,
  onPress,
  isTamil = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.featureTile,
        pressed && styles.tilePressed,
      ]}
      accessibilityRole="button"
    >
      <View style={styles.tileIconBox}>{icon}</View>
      <View style={styles.tileTextCol}>
        <Text style={[styles.tileTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.tileSubtitle, isTamil && styles.tamilBody]}>
          {subtitle}
        </Text>
      </View>
    </Pressable>
  );
}

export function PreferenceTile({
  icon,
  title,
  subtitle,
  onPress,
  isTamil = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.prefTile,
        pressed && styles.tilePressed,
      ]}
      accessibilityRole="button"
    >
      <View style={styles.prefIconBox}>{icon}</View>
      <Text style={[styles.prefTitle, isTamil && styles.tamilBold]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.prefSubtitle, isTamil && styles.tamilBody]}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function SettingsSection({
  title,
  children,
  isTamil = false,
}: {
  title: string;
  children: React.ReactNode;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.sectionBlock}>
      <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function SettingsGroupCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.groupCard}>{children}</View>;
}

export function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  showDivider = true,
  isTamil = false,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  showDivider?: boolean;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingsRow,
        showDivider && styles.settingsRowDivider,
        pressed && styles.rowPressed,
      ]}
      accessibilityRole="button"
    >
      <View style={styles.rowIconBox}>{icon}</View>
      <View style={styles.rowTextCol}>
        <Text style={[styles.rowTitle, isTamil && styles.tamilBold]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.rowSubtitle, isTamil && styles.tamilBody]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <ChevronRightIcon size={18} color="#536052" />
    </Pressable>
  );
}

export function SignOutButton({
  label,
  onPress,
  isTamil = false,
}: {
  label: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.signOutButton,
        pressed && styles.signOutPressed,
      ]}
      accessibilityRole="button"
    >
      <LogoutIcon size={20} color="#C62828" />
      <Text style={[styles.signOutText, isTamil && styles.tamilBold]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    position: 'relative',
    paddingHorizontal: 16,
    paddingBottom: 46,
    overflow: 'hidden',
  },
  headerBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
    paddingTop: 2,
  },
  headerTitle: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 24,
    lineHeight: 29,
    color: '#142A10',
  },
  headerSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    lineHeight: 18,
    color: '#536052',
    marginTop: 2,
  },
  profileIdentityWrap: {
    marginTop: -28,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingHorizontal: 2,
  },
  profileIdentityStacked: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  avatarColumn: {
    position: 'relative',
    width: 86,
    height: 86,
  },
  avatarRing: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#164521',
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 5,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarInitials: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 26,
    color: '#FFFFFF',
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#08752B',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfoCol: {
    flex: 1,
    minWidth: 0,
    paddingTop: 6,
    gap: 4,
  },
  profileInfoCentered: {
    alignItems: 'center',
  },
  farmerName: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 24,
    lineHeight: 29,
    color: '#142A10',
  },
  identityPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 2,
  },
  identityBadgeText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#08752B',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
  },
  contactText: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#536052',
  },
  editProfileBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C5D8BC',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minHeight: 40,
  },
  editProfileText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: '#164521',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryGridStacked: {
    flexDirection: 'column',
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#EDF6E5',
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  summaryCardStacked: {
    flex: undefined,
    width: '100%',
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryLabel: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11.5,
    color: '#536052',
  },
  summaryValue: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    lineHeight: 18,
    color: '#142A10',
    marginTop: 2,
  },
  summarySub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    color: '#536052',
  },
  farmerProfileFeatureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#EDF6E5',
    borderRadius: 20,
    padding: 14,
    minHeight: 76,
  },
  featureCardPressed: {
    opacity: 0.9,
  },
  farmerFeatureThumb: {
    width: 56,
    height: 56,
    borderRadius: 14,
  },
  featureTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  featureTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 16,
    color: '#142A10',
  },
  featureSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#536052',
  },
  featureTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3ECE0',
    padding: 14,
    gap: 10,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  tilePressed: {
    backgroundColor: '#F6FAF3',
  },
  tileIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTextCol: {
    width: '100%',
    minWidth: 0,
    gap: 3,
  },
  tileTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 15,
    lineHeight: 20,
    color: '#142A10',
  },
  tileSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: '#536052',
  },
  prefTile: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3ECE0',
    paddingHorizontal: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 108,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  prefIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  prefTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14.5,
    lineHeight: 19,
    color: '#142A10',
    textAlign: 'center',
  },
  prefSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    lineHeight: 16,
    color: '#536052',
    textAlign: 'center',
  },
  sectionBlock: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
    paddingHorizontal: 2,
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3ECE0',
    overflow: 'hidden',
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 60,
  },
  settingsRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#EDF2EA',
  },
  rowPressed: {
    backgroundColor: '#F6FAF3',
  },
  rowIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15,
    lineHeight: 20,
    color: '#142A10',
  },
  rowSubtitle: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: '#536052',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FFF0F0',
    borderRadius: 18,
    minHeight: 54,
    paddingHorizontal: 18,
  },
  signOutPressed: {
    backgroundColor: '#FFE2E2',
  },
  signOutText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 15.5,
    color: '#C62828',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilSemiBold: {
    fontFamily: 'NotoSansTamil_600SemiBold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
