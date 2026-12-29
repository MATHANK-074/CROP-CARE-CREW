import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

export interface LocationMethodCardProps {
  title: string;
  description: string;
  image: ImageProps['source'];
  selected?: boolean;
  disabled?: boolean;
  isTamil?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}

/**
 * Photo-on-left selection card for Farm Location methods (GPS, Map, Manual LGD).
 * Matches ExperienceSelectionCard's visual hierarchy and touch targets.
 */
export function LocationMethodCard({
  title,
  description,
  image,
  selected = false,
  disabled = false,
  isTamil = false,
  onPress,
  accessibilityLabel,
}: LocationMethodCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.card,
        selected ? styles.cardSelected : styles.cardUnselected,
        pressed && !disabled && styles.cardPressed,
        disabled && styles.cardDisabled,
      ]}
    >
      <Image
        source={image}
        style={styles.photo}
        contentFit="cover"
        contentPosition="center"
        accessible={false}
      />

      <View style={styles.textCol}>
        <Text
          style={[
            styles.title,
            isTamil && styles.titleTamil,
            selected && styles.titleSelected,
          ]}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {title}
        </Text>
        <Text
          style={[styles.description, isTamil && styles.descriptionTamil]}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {description}
        </Text>
      </View>

      <View
        style={[
          styles.indicator,
          selected ? styles.indicatorSelected : styles.indicatorIdle,
        ]}
        pointerEvents="none"
      >
        {selected ? (
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 12.5L9.5 17L19 7.5"
              stroke={colors.white}
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        ) : (
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path
              d="M9 6L15 12L9 18"
              stroke={colors.onboardingTextMuted}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 88,
    borderRadius: radii.lg,
    padding: 10,
    gap: 12,
    borderWidth: 1.5,
  },
  cardUnselected: {
    backgroundColor: colors.white,
    borderColor: colors.onboardingBorder,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardSelected: {
    backgroundColor: colors.onboardingSage,
    borderColor: colors.onboardingForest,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 8,
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  cardDisabled: {
    opacity: 0.6,
  },
  photo: {
    width: 96,
    height: 70,
    borderRadius: radii.md,
    backgroundColor: colors.onboardingSage,
  },
  textCol: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  title: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 16,
    lineHeight: 21,
    color: colors.onboardingText,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 15,
    lineHeight: 22,
  },
  titleSelected: {
    color: colors.onboardingForest,
  },
  description: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onboardingTextMuted,
  },
  descriptionTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 12.5,
    lineHeight: 19,
  },
  indicator: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  indicatorIdle: {
    backgroundColor: colors.onboardingBg,
  },
  indicatorSelected: {
    backgroundColor: colors.onboardingForest,
  },
});
