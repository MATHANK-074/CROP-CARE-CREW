import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

interface PrimaryActionButtonProps {
  label: string;
  onPress: () => void;
  isTamil?: boolean;
  compact?: boolean;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

/**
 * Deep forest-green pill button matching the Welcome screen's GetStartedButton
 * design language, tailored for light warm-ivory surfaces.
 */
export function PrimaryActionButton({
  label,
  onPress,
  isTamil = false,
  compact = false,
  loading = false,
  disabled = false,
  accessibilityHint,
}: PrimaryActionButtonProps) {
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
        styles.outerWrapper,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <LinearGradient
        colors={['#254A1D', colors.deepForest, '#0F220C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.button, compact && styles.buttonCompact]}
      >
        <View style={[styles.leftSpacer, isTamil && styles.leftSpacerCompact]} />

        {loading ? (
          <ActivityIndicator size="small" color={colors.white} style={styles.loader} />
        ) : (
          <Text
            style={[styles.label, isTamil && styles.labelTamil]}
            allowFontScaling
            maxFontSizeMultiplier={1.25}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {label}
          </Text>
        )}

        <View style={styles.arrowCircle}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 12H19M19 12L13 6M19 12L13 18"
              stroke={colors.deepForest}
              strokeWidth="2.5"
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
  outerWrapper: {
    width: '100%',
    borderRadius: radii.pill,
    shadowColor: colors.deepForest,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 14,
    elevation: 6,
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  disabled: {
    opacity: 0.72,
  },
  button: {
    width: '100%',
    minHeight: 60,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(163, 217, 92, 0.22)',
  },
  buttonCompact: {
    minHeight: 56,
  },
  leftSpacer: {
    width: 44,
    height: 44,
  },
  leftSpacerCompact: {
    width: 12,
    height: 44,
  },
  loader: {
    flex: 1,
  },
  label: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamilies.bodyBold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
    color: colors.white,
    paddingHorizontal: 6,
  },
  labelTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 15,
    lineHeight: 24,
    letterSpacing: 0,
    paddingHorizontal: 2,
  },
  arrowCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.naturalLime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
