import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

export interface ExperienceSelectionCardProps {
  id: string;
  title: string;
  description: string;
  image: ImageProps['source'];
  selected: boolean;
  disabled?: boolean;
  isTamil?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}

/**
 * Reusable photo-on-left selectable radio card for farmer onboarding stages.
 * Uses accessible radio semantics, clear selected border + tinted surface +
 * filled checkmark indicator (never color alone).
 */
export function ExperienceSelectionCard({
  title,
  description,
  image,
  selected,
  disabled = false,
  isTamil = false,
  onPress,
  accessibilityLabel,
}: ExperienceSelectionCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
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
          styles.radio,
          selected ? styles.radioSelected : styles.radioUnselected,
        ]}
        pointerEvents="none"
      >
        {selected && (
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 12.5L9.5 17L19 7.5"
              stroke={colors.white}
              strokeWidth="3.2"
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
    width: '100%',
    minHeight: 88,
    borderRadius: 18,
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardUnselected: {
    backgroundColor: colors.onboardingInput,
    borderWidth: 1.25,
    borderColor: colors.onboardingBorder,
  },
  cardSelected: {
    backgroundColor: colors.onboardingSage,
    borderWidth: 2,
    borderColor: colors.onboardingForest,
  },
  cardPressed: {
    opacity: 0.9,
  },
  cardDisabled: {
    opacity: 0.6,
  },
  photo: {
    width: 96,
    height: 70,
    borderRadius: 13,
    backgroundColor: '#DDE4D7',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 3,
  },
  title: {
    fontFamily: fontFamilies.outfitBold,
    fontSize: 16,
    lineHeight: 21,
    color: colors.onboardingForest,
    letterSpacing: -0.2,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 14.5,
    lineHeight: 21,
    letterSpacing: 0,
  },
  titleSelected: {
    color: colors.onboardingDeepGreen,
  },
  description: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.onboardingTextMuted,
  },
  descriptionTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 12,
    lineHeight: 18,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  radioUnselected: {
    borderWidth: 1.8,
    borderColor: '#9AA894',
    backgroundColor: colors.white,
  },
  radioSelected: {
    backgroundColor: colors.onboardingForest,
    borderWidth: 2,
    borderColor: colors.onboardingForest,
  },
});
