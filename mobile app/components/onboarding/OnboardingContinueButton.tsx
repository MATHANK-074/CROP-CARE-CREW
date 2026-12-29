import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

interface OnboardingContinueButtonProps {
  label: string;
  onPress: () => void;
  isTamil?: boolean;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

/**
 * Refined compact onboarding primary CTA:
 * #143D24 → #0B2615 forest-green gradient, #A8DC59 circular arrow badge,
 * 54dp height, Figtree SemiBold centered label, subtle natural shadow.
 */
export function OnboardingContinueButton({
  label,
  onPress,
  isTamil = false,
  loading = false,
  disabled = false,
  accessibilityHint,
}: OnboardingContinueButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.outer,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <LinearGradient
        colors={[colors.onboardingForest, colors.onboardingDeepGreen]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.button}
      >
        <View style={[styles.leftSpacer, isTamil && styles.leftSpacerCompact]} />

        {loading ? (
          <ActivityIndicator size="small" color={colors.white} style={styles.flex} />
        ) : (
          <Text
            style={[styles.label, isTamil && styles.labelTamil]}
            allowFontScaling
            maxFontSizeMultiplier={1.25}
            numberOfLines={1}
          >
            {label}
          </Text>
        )}

        <View style={styles.arrowCircle}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 12H19M19 12L13 6M19 12L13 18"
              stroke={colors.onboardingDeepGreen}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    borderRadius: radii.pill,
    shadowColor: colors.onboardingDeepGreen,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  pressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.94,
  },
  disabled: {
    opacity: 0.72,
  },
  button: {
    width: '100%',
    minHeight: 54,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftSpacer: {
    width: 38,
    height: 38,
  },
  leftSpacerCompact: {
    width: 14,
    height: 38,
  },
  flex: {
    flex: 1,
  },
  label: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 16.5,
    lineHeight: 22,
    letterSpacing: -0.1,
    color: colors.white,
  },
  labelTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0,
  },
  arrowCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.onboardingLime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
