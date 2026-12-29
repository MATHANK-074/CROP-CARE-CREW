import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KrishiGuardBrand } from '../components/welcome/KrishiGuardBrand';
import { GetStartedButton } from '../components/ui/GetStartedButton';
import { useAuth } from '../hooks';
import { colors } from '../theme/colors';
import { fontFamilies } from '../theme/typography';

const WELCOME_BG = require('../assets/images/welcome-farm-background.webp');

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { isAuthenticated, isHydrating } = useAuth();

  // Returning authenticated users go directly through the server-truth gate
  useEffect(() => {
    if (!isHydrating && isAuthenticated) {
      router.replace('/post-auth');
    }
  }, [isHydrating, isAuthenticated, router]);

  const isCompactHeight = height < 680;
  const isSmallWidth = width <= 360;
  const isLargeFontScale = fontScale > 1.25;

  // Responsive editorial typography matching reference proportions across 360x640 -> 412x915
  const headlineSize = isCompactHeight
    ? 40
    : isSmallWidth
      ? 44
      : Math.min(52, Math.max(44, Math.round(width * 0.125)));
  const headlineLineHeight = Math.round(headlineSize * 1.04);
  const horizontalPad = isSmallWidth ? 22 : 26;

  // Lightweight native-driver entrance animations (never block interaction)
  const [reduceMotion, setReduceMotion] = useState(false);
  const bgOpacity = useRef(new Animated.Value(0.88)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const headlineOpacity = useRef(new Animated.Value(0)).current;
  const headlineY = useRef(new Animated.Value(16)).current;
  const bodyOpacity = useRef(new Animated.Value(0)).current;
  const bodyY = useRef(new Animated.Value(12)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaY = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mounted) return;
        setReduceMotion(enabled);
        if (enabled) {
          bgOpacity.setValue(1);
          brandOpacity.setValue(1);
          headlineOpacity.setValue(1);
          headlineY.setValue(0);
          bodyOpacity.setValue(1);
          bodyY.setValue(0);
          ctaOpacity.setValue(1);
          ctaY.setValue(0);
          return;
        }

        Animated.parallel([
          Animated.timing(bgOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.timing(brandOpacity, {
            toValue: 1,
            duration: 380,
            delay: 60,
            useNativeDriver: true,
          }),
          Animated.parallel([
            Animated.timing(headlineOpacity, {
              toValue: 1,
              duration: 440,
              delay: 140,
              useNativeDriver: true,
            }),
            Animated.timing(headlineY, {
              toValue: 0,
              duration: 460,
              delay: 140,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(bodyOpacity, {
              toValue: 1,
              duration: 400,
              delay: 240,
              useNativeDriver: true,
            }),
            Animated.timing(bodyY, {
              toValue: 0,
              duration: 400,
              delay: 240,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(ctaOpacity, {
              toValue: 1,
              duration: 400,
              delay: 320,
              useNativeDriver: true,
            }),
            Animated.timing(ctaY, {
              toValue: 0,
              duration: 420,
              delay: 320,
              useNativeDriver: true,
            }),
          ]),
        ]).start();
      })
      .catch(() => {
        bgOpacity.setValue(1);
        brandOpacity.setValue(1);
        headlineOpacity.setValue(1);
        headlineY.setValue(0);
        bodyOpacity.setValue(1);
        bodyY.setValue(0);
        ctaOpacity.setValue(1);
        ctaY.setValue(0);
      });

    return () => {
      mounted = false;
    };
  }, [bgOpacity, brandOpacity, headlineOpacity, headlineY, bodyOpacity, bodyY, ctaOpacity, ctaY]);

  const handleGetStarted = () => {
    router.push('/language');
  };

  if (isHydrating || isAuthenticated) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.forestBlack,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        <KrishiGuardBrand variant="light" centered />
        <ActivityIndicator size="large" color={colors.naturalLime} />
      </View>
    );
  }

  const innerContent = (
    <View
      style={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 20) + (isCompactHeight ? 12 : 24),
          paddingBottom: Math.max(insets.bottom, 20) + (isCompactHeight ? 12 : 20),
          paddingHorizontal: horizontalPad,
        },
      ]}
    >
      {/* Top Branding */}
      <Animated.View style={{ opacity: reduceMotion ? 1 : brandOpacity }}>
        <KrishiGuardBrand compact={isCompactHeight} />
      </Animated.View>

      {/* Bottom Editorial Content & Primary CTA */}
      <View style={[styles.bottomSection, isCompactHeight && styles.bottomSectionCompact]}>
        <Animated.View
          style={{
            opacity: reduceMotion ? 1 : headlineOpacity,
            transform: [{ translateY: reduceMotion ? 0 : headlineY }],
          }}
        >
          <Text
            style={[
              styles.headline,
              {
                fontSize: headlineSize,
                lineHeight: headlineLineHeight,
              },
            ]}
            accessibilityRole="header"
            allowFontScaling
            maxFontSizeMultiplier={1.25}
          >
            <Text style={styles.headlineLight}>Grow{'\n'}</Text>
            <Text style={styles.headlineAccent}>Smarter{'\n'}</Text>
            <Text style={styles.headlineLight}>with AI</Text>
          </Text>

          <LinearGradient
            colors={[colors.naturalLime, 'rgba(163, 217, 92, 0.25)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.accentBar}
          />
        </Animated.View>

        <Animated.View
          style={{
            opacity: reduceMotion ? 1 : bodyOpacity,
            transform: [{ translateY: reduceMotion ? 0 : bodyY }],
          }}
        >
          <Text
            style={[
              styles.description,
              isCompactHeight && styles.descriptionCompact,
            ]}
            allowFontScaling
            maxFontSizeMultiplier={1.3}
          >
            Disease detection, crop guidance, farm insights and more — all in one place for Tamil{'\u00A0'}Nadu farmers.
          </Text>
        </Animated.View>

        <Animated.View
          style={[
            styles.ctaContainer,
            isCompactHeight && styles.ctaContainerCompact,
            {
              opacity: reduceMotion ? 1 : ctaOpacity,
              transform: [{ translateY: reduceMotion ? 0 : ctaY }],
            },
          ]}
        >
          <GetStartedButton
            label="Get Started"
            onPress={handleGetStarted}
            compact={isCompactHeight}
          />
        </Animated.View>
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Full-bleed aerial agricultural background */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: reduceMotion ? 1 : bgOpacity }]}>
        <Image
          source={WELCOME_BG}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="center"
          priority="high"
          accessibilityLabel="Aerial view of lush green Tamil Nadu farmland with coconut trees, rural tiled house, winding path, and tractor"
        />
      </Animated.View>

      {/* Subtle top scrim for branding contrast */}
      <LinearGradient
        colors={[colors.topScrimStart, 'rgba(11, 27, 13, 0.22)', colors.topScrimEnd]}
        locations={[0, 0.55, 1]}
        style={styles.topScrim}
        pointerEvents="none"
      />

      {/* Smooth atmospheric bottom scrim: keeps center tractor/fields clear */}
      <LinearGradient
        colors={[
          colors.bottomScrimClear,
          'rgba(11, 27, 13, 0.16)',
          colors.bottomScrimMid,
          colors.bottomScrimDeep,
          colors.bottomScrimSolid,
        ]}
        locations={[0, 0.22, 0.48, 0.78, 1]}
        style={styles.bottomScrim}
        pointerEvents="none"
      />

      {/* Scroll fallback only activates for very large accessibility font scaling */}
      {isLargeFontScale ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {innerContent}
        </ScrollView>
      ) : (
        innerContent
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.forestBlack,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '28%',
  },
  bottomScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  bottomSection: {
    gap: 18,
  },
  bottomSectionCompact: {
    gap: 12,
  },
  headline: {
    fontFamily: fontFamilies.displayExtraBold,
    letterSpacing: -1.4,
  },
  headlineLight: {
    color: colors.white,
  },
  headlineAccent: {
    color: colors.naturalLime,
  },
  accentBar: {
    marginTop: 14,
    width: 64,
    height: 4,
    borderRadius: 999,
  },
  description: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 15.5,
    lineHeight: 23.5,
    letterSpacing: -0.1,
    color: 'rgba(245, 247, 240, 0.90)',
    maxWidth: 344,
  },
  descriptionCompact: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  ctaContainer: {
    marginTop: 10,
  },
  ctaContainerCompact: {
    marginTop: 6,
  },
});
