import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

interface GetStartedButtonProps {
  label?: string;
  onPress: () => void;
  compact?: boolean;
}

export function GetStartedButton({
  label = 'Get Started',
  onPress,
  compact = false,
}: GetStartedButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Continues to language selection"
      style={({ pressed }) => [
        styles.outerWrapper,
        pressed && styles.pressed,
      ]}
    >
      <LinearGradient
        colors={['#B3E66C', colors.naturalLime, '#8FCA49']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.button, compact && styles.buttonCompact]}
      >
        {/* Spacer balancing the right arrow badge so label stays optically centered */}
        <View style={styles.leftSpacer} />

        <Text
          style={styles.label}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {label}
        </Text>

        <View style={styles.arrowCircle}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 12H19M19 12L13 6M19 12L13 18"
              stroke={colors.white}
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
  outerWrapper: {
    width: '100%',
    borderRadius: radii.pill,
    shadowColor: colors.forestBlack,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.38,
    shadowRadius: 18,
    elevation: 8,
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.93,
  },
  button: {
    width: '100%',
    height: 62,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  buttonCompact: {
    height: 56,
  },
  leftSpacer: {
    width: 44,
    height: 44,
  },
  label: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamilies.bodyBold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.2,
    color: colors.deepForest,
  },
  arrowCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.deepForest,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
