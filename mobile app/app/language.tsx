import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { LanguageOptionCard } from '../components/ui/LanguageOptionCard';
import { PrimaryActionButton } from '../components/ui/PrimaryActionButton';
import { useLanguage } from '../hooks';
import { colors } from '../theme/colors';
import { radii, spacing } from '../theme/spacing';
import { fontFamilies } from '../theme/typography';
import type { SupportedLanguage } from '../types';

const LANGUAGE_BG = require('../assets/images/language-farm-background.webp');

export default function LanguageSelectionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { language, persistLanguage, t } = useLanguage();

  // Local draft selection initialized from persisted preference (default 'ta')
  const [selected, setSelected] = useState<SupportedLanguage>(language);
  const [isSaving, setIsSaving] = useState(false);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Sync draft selection if persisted language finishes hydrating after mount
  useEffect(() => {
    setSelected(language);
  }, [language]);

  // Responsive layout breakpoints
  const isTablet = width >= 600;
  const isSmallWidth = width <= 360;
  const isVeryNarrow = width < 340;
  const isCompactHeight = height < 680;
  const isVeryShort = height < 600;
  const stackCards = isVeryNarrow || fontScale > 1.35;
  const needsScroll = isVeryShort || fontScale > 1.25 || (stackCards && height < 720);

  // Keep landscape generously visible while protecting readability on small screens
  const topHeroHeight = isTablet
    ? Math.min(Math.round(height * 0.44), 460)
    : isVeryShort
      ? Math.max(158, Math.round(height * 0.28))
      : isCompactHeight
        ? Math.max(205, Math.round(height * 0.35))
        : Math.min(410, Math.round(height * 0.44));

  const horizontalPad = isTablet ? spacing.xxxl : isSmallWidth ? spacing.xl : spacing.xxl;
  const headingTamilSize = isCompactHeight ? 23 : isSmallWidth ? 24 : 26;
  const headingEnglishSize = isCompactHeight ? 18 : isSmallWidth ? 19 : 21;

  // Lightweight native-driver entrance animation (respects reduced motion)
  // Start visible so content never flashes blank on slower Android devices
  const headerOpacity = useRef(new Animated.Value(1)).current;
  const panelOpacity = useRef(new Animated.Value(1)).current;
  const panelTranslateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mounted) return;
        setReduceMotion(enabled);
        if (enabled) {
          panelTranslateY.setValue(0);
          return;
        }
        Animated.timing(panelTranslateY, {
          toValue: 0,
          duration: 280,
          useNativeDriver: true,
        }).start();
      })
      .catch(() => {
        panelTranslateY.setValue(0);
      });

    return () => {
      mounted = false;
    };
  }, [panelTranslateY]);

  const handleSelect = (next: SupportedLanguage) => {
    setSaveWarning(null);
    setSelected(next);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleContinue = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveWarning(null);

    const saved = await persistLanguage(selected);
    setIsSaving(false);

    if (!saved) {
      setSaveWarning(t.languageScreen.saveErrorMessage);
    }

    router.push('/auth');
  };

  const activeCopy = selected === 'ta' ? 'தொடரவும்' : 'Continue';
  const activeHint =
    selected === 'ta'
      ? 'தேர்ந்தெடுத்த மொழியைச் சேமித்து அடுத்த பக்கத்திற்குச் செல்லும்'
      : 'Saves your selected language and continues to sign in';

  const heroHeader = (
    <View style={[styles.heroContainer, { height: topHeroHeight }]}>
      <Image
        source={LANGUAGE_BG}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={{ top: '28%', left: '50%' }}
        priority="high"
        accessibilityLabel="Tamil Nadu agricultural landscape at sunrise with coconut trees, green paddy fields, temple gopuram, and red tractor"
      />

      {/* Subtle top sky scrim for high-contrast branding */}
      <LinearGradient
        colors={[colors.skyScrimTop, colors.skyScrimMid, colors.skyScrimClear]}
        locations={[0, 0.55, 1]}
        style={styles.skyScrim}
        pointerEvents="none"
      />

      {/* Top safe-area navigation + centered brand mark */}
      <Animated.View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 14) + (isCompactHeight ? 6 : 12),
            paddingHorizontal: horizontalPad,
            opacity: reduceMotion ? 1 : headerOpacity,
          },
        ]}
      >
        <View style={styles.backRow}>
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={selected === 'ta' ? 'வரவேற்புப் பக்கத்திற்குத் திரும்பு' : 'Go back to welcome screen'}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M19 12H5M5 12L11 6M5 12L11 18"
                stroke={colors.deepForest}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </Pressable>
        </View>

        <View
          style={[
            styles.brandWrap,
            isCompactHeight && styles.brandWrapCompact,
            isVeryNarrow && styles.brandWrapNarrow,
          ]}
        >
          <KrishiGuardBrand variant="dark" centered compact={isCompactHeight || isVeryNarrow} />
        </View>
      </Animated.View>

      {/* Organic curved boundary transitioning seamlessly into the warm ivory panel */}
      <View style={styles.curveWrap} pointerEvents="none">
        <Svg
          viewBox="0 0 400 70"
          preserveAspectRatio="none"
          style={styles.curveSvg}
        >
          <Path
            d="M0 70 L0 60 C28 32, 74 26, 134 26 C158 26, 168 4, 200 4 C232 4, 242 26, 266 26 C326 26, 372 32, 400 60 L400 70 Z"
            fill={colors.ivorySurface}
          />
        </Svg>

        {/* Small organic leaf accent nested cleanly inside the curved crest */}
        <View style={styles.crestLeafWrap} importantForAccessibility="no-hide-descendants">
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 19C5 10.5 11.5 5 20 5C20 13.5 14.5 19 6.5 19H5Z"
              fill={colors.leafAccent}
            />
            <Path
              d="M5.5 18.5C9.2 14.6 13.2 11.4 17.5 8.5"
              stroke={colors.ivorySurface}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </Svg>
        </View>
      </View>
    </View>
  );

  const selectionPanel = (
    <Animated.View
      style={[
        styles.panel,
        isVeryShort && styles.panelVeryShort,
        isTablet && styles.panelTablet,
        {
          paddingHorizontal: horizontalPad,
          paddingBottom: Math.max(insets.bottom, 16) + (isVeryShort ? 4 : isCompactHeight ? 10 : 18),
          opacity: reduceMotion ? 1 : panelOpacity,
          transform: [{ translateY: reduceMotion ? 0 : panelTranslateY }],
        },
      ]}
    >
      {/* Bilingual heading always visible before selection */}
      <View style={[styles.headingBlock, isCompactHeight && styles.headingBlockCompact]}>
        <Text
          style={[
            styles.headingTamil,
            {
              fontSize: headingTamilSize,
              lineHeight: Math.round(headingTamilSize * 1.38),
            },
          ]}
          accessibilityRole="header"
          allowFontScaling
          maxFontSizeMultiplier={1.3}
        >
          உங்கள் மொழியைத்{'\n'}தேர்ந்தெடுக்கவும்
        </Text>
        <Text
          style={[
            styles.headingEnglish,
            {
              fontSize: headingEnglishSize,
              lineHeight: Math.round(headingEnglishSize * 1.32),
            },
          ]}
          allowFontScaling
          maxFontSizeMultiplier={1.3}
        >
          Choose your language
        </Text>
      </View>

      {/* Equal-sized radio language cards */}
      <View
        style={[
          styles.cardsContainer,
          stackCards ? styles.cardsStacked : styles.cardsRow,
          isCompactHeight && styles.cardsContainerCompact,
        ]}
        accessibilityRole="radiogroup"
        accessibilityLabel="Language options"
      >
        <LanguageOptionCard
          glyph="அ"
          label="தமிழ்"
          isTamil
          selected={selected === 'ta'}
          onPress={() => handleSelect('ta')}
          accessibilityLabel={
            selected === 'ta'
              ? 'தமிழ், தேர்ந்தெடுக்கப்பட்டது'
              : 'தமிழ், மொழியைத் தேர்ந்தெடுக்கவும்'
          }
          stacked={stackCards}
          compact={isCompactHeight}
          reduceMotion={reduceMotion}
        />

        <LanguageOptionCard
          glyph="Aa"
          label="English"
          selected={selected === 'en'}
          onPress={() => handleSelect('en')}
          accessibilityLabel={
            selected === 'en'
              ? 'English, selected'
              : 'English, select language'
          }
          stacked={stackCards}
          compact={isCompactHeight}
          reduceMotion={reduceMotion}
        />
      </View>

      {saveWarning && (
        <Text
          style={styles.warningText}
          accessibilityRole="alert"
          allowFontScaling
        >
          {saveWarning}
        </Text>
      )}

      {/* Primary Continue CTA */}
      <View
        style={[
          styles.ctaContainer,
          isCompactHeight && styles.ctaContainerCompact,
          isTablet && styles.ctaContainerTablet,
        ]}
      >
        <PrimaryActionButton
          label={activeCopy}
          isTamil={selected === 'ta'}
          onPress={handleContinue}
          loading={isSaving}
          compact={isCompactHeight}
          accessibilityHint={activeHint}
        />
      </View>
    </Animated.View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {needsScroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {heroHeader}
          <View style={[styles.panelHost, isTablet && styles.panelHostTablet]}>
            {selectionPanel}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.flex}>
          {heroHeader}
          <View style={[styles.panelHost, isTablet && styles.panelHostTablet]}>
            {selectionPanel}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.ivorySurface,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroContainer: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#E8EEE0',
  },
  skyScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '52%',
  },
  topBar: {
    zIndex: 2,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.backBtnLightBg,
    borderWidth: 1,
    borderColor: colors.backBtnLightBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  brandWrap: {
    marginTop: -30,
    alignItems: 'center',
  },
  brandWrapCompact: {
    marginTop: -34,
  },
  brandWrapNarrow: {
    marginTop: -42,
    paddingLeft: 44,
  },
  curveWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -1,
    height: 62,
    zIndex: 3,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  curveSvg: {
    width: '100%',
    height: 62,
  },
  crestLeafWrap: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
  },
  panelHost: {
    flex: 1,
    backgroundColor: colors.ivorySurface,
    width: '100%',
    alignItems: 'center',
  },
  panelHostTablet: {
    paddingTop: spacing.sm,
  },
  panel: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    gap: spacing.xl,
  },
  panelVeryShort: {
    gap: spacing.md,
  },
  panelTablet: {
    justifyContent: 'flex-start',
    gap: spacing.xxl,
    paddingTop: spacing.lg,
  },
  headingBlock: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  headingBlockCompact: {
    gap: 4,
  },
  headingTamil: {
    fontFamily: fontFamilies.tamilBold,
    color: colors.headingDark,
    textAlign: 'center',
    includeFontPadding: false,
  },
  headingEnglish: {
    fontFamily: fontFamilies.displaySemiBold,
    color: colors.headingMuted,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  cardsContainer: {
    width: '100%',
    gap: 14,
  },
  cardsContainerCompact: {
    gap: 12,
  },
  cardsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cardsStacked: {
    flexDirection: 'column',
  },
  warningText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 13,
    lineHeight: 19,
    color: '#8B3A2B',
    textAlign: 'center',
  },
  ctaContainer: {
    width: '100%',
    marginTop: 'auto',
    paddingTop: spacing.sm,
  },
  ctaContainerCompact: {
    paddingTop: spacing.xs,
  },
  ctaContainerTablet: {
    marginTop: spacing.md,
  },
});
