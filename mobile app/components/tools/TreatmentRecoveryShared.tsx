import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useLanguage } from '../../hooks';

export const TR_COLORS = {
  bg: '#F8FAF7',
  card: '#FFFFFF',
  primary: '#175C32',
  heading: '#132B1B',
  secondary: '#68736A',
  accent: '#EAF4E5',
  border: '#E2E8E0',
  amberBg: '#F9F5EB',
  amberBorder: '#E9DFC8',
};

export function TRBackIcon({ color = TR_COLORS.heading }: { color?: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TRArrowRightIcon({ color = '#FFFFFF', size = 18 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12h14M13 6l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TRSearchIcon({ color = TR_COLORS.secondary }: { color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={7} stroke={color} strokeWidth={2} />
      <Path d="M20 20l-3.5-3.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function TRShieldIcon({ color = TR_COLORS.primary }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 21s7-3.6 7-9V5.5L12 3 5 5.5V12c0 5.4 7 9 7 9z"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <Path
        d="M9.5 12l1.8 1.8 3.7-3.8"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TRHeader({
  title,
  fallbackRoute = '/tools',
}: {
  title: string;
  fallbackRoute?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, setLanguage } = useLanguage();
  const isTamil = language === 'ta';

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackRoute as never);
    }
  };

  return (
    <View style={[styles.headerWrap, { paddingTop: Math.max(insets.top, 10) + 4 }]}>
      <View style={styles.headerTopRow}>
        <Pressable
          onPress={handleBack}
          style={styles.headerIconBtn}
          accessibilityRole="button"
          accessibilityLabel={isTamil ? 'பின் செல்ல' : 'Go back'}
        >
          <TRBackIcon color={TR_COLORS.heading} />
        </Pressable>

        <View style={styles.brandCenter}>
          <View style={styles.brandTitleRow}>
            <Svg width={22} height={22} viewBox="0 0 28 28" fill="none">
              <Path
                d="M5 22c9.5 0 17-7.5 17-17-9.5 0-17 7.5-17 17z"
                fill="#4D9B36"
                fillOpacity={0.28}
                stroke="#175C32"
                strokeWidth={2}
                strokeLinejoin="round"
              />
              <Path
                d="M5 22c0-6.5 4.2-11.8 10.5-13.5"
                stroke="#175C32"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <Text style={styles.brandName}>KrishiGuard</Text>
          </View>
          <Text style={styles.brandSub}>
            {isTamil ? 'தமிழ்நாடு வேளாண் செயலி' : 'Tamil Nadu Agriculture App'}
          </Text>
        </View>

        <Pressable
          onPress={() => setLanguage(isTamil ? 'en' : 'ta')}
          style={styles.headerIconBtn}
          accessibilityRole="button"
          accessibilityLabel={isTamil ? 'Switch to English' : 'தமிழுக்கு மாற்று'}
        >
          <Text style={styles.langToggleText}>{isTamil ? 'EN' : 'த'}</Text>
        </Pressable>
      </View>

      <Text style={[styles.pageTitle, isTamil && styles.tamilBold]}>{title}</Text>
    </View>
  );
}

export function TRHeroBanner({
  image,
  headline,
  isTamil = false,
}: {
  image: number;
  headline: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.heroCard}>
      <Image source={image} style={styles.heroImage} contentFit="cover" />
      <LinearGradient
        colors={['rgba(12, 28, 16, 0.78)', 'rgba(12, 28, 16, 0.36)', 'rgba(12, 28, 16, 0)']}
        locations={[0, 0.52, 0.88]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.heroScrim}
      />
      <View style={styles.heroTextWrap}>
        <Text style={[styles.heroHeadline, isTamil && styles.tamilBold]}>{headline}</Text>
      </View>
    </View>
  );
}

export function TRSearchBar({
  value,
  onChangeText,
  placeholder,
  isTamil = false,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.searchBar}>
      <TRSearchIcon color={TR_COLORS.secondary} />
      <TextInput
        style={[styles.searchInput, isTamil && styles.tamilBody]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={TR_COLORS.secondary}
      />
    </View>
  );
}

export function TRFilterChips<T extends string>({
  options,
  selected,
  onSelect,
  isTamil = false,
}: {
  options: Array<{ id: T; label: string }>;
  selected: T;
  onSelect: (id: T) => void;
  isTamil?: boolean;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
    >
      {options.map((opt) => {
        const active = opt.id === selected;
        return (
          <Pressable
            key={opt.id}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onSelect(opt.id)}
          >
            <Text
              style={[
                styles.chipText,
                isTamil && styles.tamilBody,
                active && styles.chipTextActive,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function TRSafetyCard({
  title,
  body,
  isTamil = false,
}: {
  title: string;
  body: string;
  isTamil?: boolean;
}) {
  return (
    <View style={styles.safetyCard}>
      <TRShieldIcon color={TR_COLORS.primary} />
      <View style={styles.safetyTextWrap}>
        <Text style={[styles.safetyTitle, isTamil && styles.tamilBold]}>{title}</Text>
        <Text style={[styles.safetyBody, isTamil && styles.tamilBody]}>{body}</Text>
      </View>
    </View>
  );
}

export function TRPrimaryButton({
  label,
  onPress,
  isTamil = false,
}: {
  label: string;
  onPress: () => void;
  isTamil?: boolean;
}) {
  return (
    <Pressable style={styles.primaryBtn} onPress={onPress}>
      <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>{label}</Text>
      <TRArrowRightIcon color="#FFFFFF" size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    backgroundColor: TR_COLORS.bg,
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: TR_COLORS.card,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCenter: { alignItems: 'center' },
  brandTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandName: {
    fontFamily: 'Sora_700Bold',
    fontSize: 17,
    color: TR_COLORS.heading,
  },
  brandSub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: TR_COLORS.secondary,
  },
  langToggleText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13,
    color: TR_COLORS.primary,
  },
  pageTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 22,
    color: TR_COLORS.primary,
    textAlign: 'center',
  },
  heroCard: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 195,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#1B3A24',
    position: 'relative',
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroTextWrap: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
    maxWidth: '68%',
  },
  heroHeadline: {
    fontFamily: 'Sora_700Bold',
    fontSize: 21,
    lineHeight: 26,
    color: '#FFFFFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: TR_COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    paddingHorizontal: 13,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: TR_COLORS.heading,
    paddingVertical: 8,
  },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    backgroundColor: TR_COLORS.card,
    borderWidth: 1,
    borderColor: TR_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: TR_COLORS.primary,
    borderColor: TR_COLORS.primary,
  },
  chipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
    color: TR_COLORS.heading,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  safetyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: TR_COLORS.amberBg,
    borderWidth: 1,
    borderColor: TR_COLORS.amberBorder,
    borderRadius: 16,
    padding: 13,
  },
  safetyTextWrap: { flex: 1, gap: 3 },
  safetyTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: TR_COLORS.heading,
  },
  safetyBody: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    lineHeight: 18,
    color: TR_COLORS.secondary,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: TR_COLORS.primary,
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14.5,
    color: '#FFFFFF',
  },
  tamilBold: {
    fontFamily: 'NotoSansTamil_700Bold',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
