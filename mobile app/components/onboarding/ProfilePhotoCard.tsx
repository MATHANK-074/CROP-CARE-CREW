import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

interface ProfilePhotoCardProps {
  photoUri?: string;
  label: string;
  optionalTag: string;
  hint: string;
  isTamil?: boolean;
  onPress: () => void;
}

/**
 * Compact sage-tinted profile photo upload card matching refined Phase 5 design.
 */
export function ProfilePhotoCard({
  photoUri,
  label,
  optionalTag,
  hint,
  isTamil = false,
  onPress,
}: ProfilePhotoCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${optionalTag}. ${hint}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.avatarWrap}>
        <View style={styles.avatarCircle}>
          {photoUri ? (
            <Image
              source={{ uri: photoUri }}
              style={styles.avatarImage}
              contentFit="cover"
            />
          ) : (
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Circle cx="12" cy="8.5" r="3.6" fill="#7D8C78" />
              <Path
                d="M5.5 19c0-3.1 2.9-5.4 6.5-5.4s6.5 2.3 6.5 5.4"
                fill="#7D8C78"
              />
            </Svg>
          )}
        </View>

        <View style={styles.cameraBadge} pointerEvents="none">
          <Svg width={11} height={11} viewBox="0 0 24 24" fill="none">
            <Path
              d="M4 8.5A2 2 0 0 1 6 6.5h2l1.4-2h5.2L16 6.5h2a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z"
              stroke={colors.white}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <Circle cx="12" cy="12.8" r="2.7" stroke={colors.white} strokeWidth="2.2" />
          </Svg>
        </View>
      </View>

      <View style={styles.textCol}>
        <Text
          style={[styles.title, isTamil && styles.titleTamil]}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {label}{' '}
          <Text style={[styles.optional, isTamil && styles.optionalTamil]}>
            {optionalTag}
          </Text>
        </Text>
        <Text
          style={[styles.hint, isTamil && styles.hintTamil]}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {hint}
        </Text>
      </View>

      <View style={styles.chevron} pointerEvents="none">
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
          <Path
            d="m9 6 6 6-6 6"
            stroke={colors.onboardingForest}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    minHeight: 62,
    borderRadius: 16,
    backgroundColor: colors.onboardingSage,
    borderWidth: 1,
    borderColor: colors.onboardingBorder,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: {
    opacity: 0.88,
  },
  avatarWrap: {
    position: 'relative',
    width: 44,
    height: 44,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: '#CFD9C8',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 19,
    height: 19,
    borderRadius: radii.pill,
    backgroundColor: colors.onboardingForest,
    borderWidth: 1.5,
    borderColor: colors.onboardingSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 13.5,
    lineHeight: 17,
    color: colors.onboardingText,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    lineHeight: 19,
  },
  optional: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12.5,
    color: colors.onboardingTextMuted,
  },
  optionalTamil: {
    fontFamily: fontFamilies.tamilMedium,
  },
  hint: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.onboardingTextMuted,
  },
  hintTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 18,
  },
  chevron: {
    width: 20,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
