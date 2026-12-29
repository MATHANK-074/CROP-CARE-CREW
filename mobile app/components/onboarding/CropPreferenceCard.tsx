import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { fontFamilies } from '../../theme/typography';

const PRIMARY_GREEN = '#164521';
const PRIMARY_TEXT = '#142A10';
const SELECTED_SURFACE = '#EDF6E5';
const CARD_BORDER = '#D8E4D2';
const LIME_ACCENT = '#A3D95C';

export interface CropPreferenceCardProps {
  name: string;
  image: ImageProps['source'] | null;
  selected: boolean;
  isTamil?: boolean;
  onPress: () => void;
  style?: ViewStyle;
}

/**
 * Compact crop selection card for Step 7 Crop Preferences.
 * Uses 16:10 photographic layout when a verified photo is available,
 * and a compact horizontal text-and-icon card when no photo is bundled yet.
 */
export function CropPreferenceCard({
  name,
  image,
  selected,
  isTamil = false,
  onPress,
  style,
}: CropPreferenceCardProps) {
  if (!image) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={name}
        style={({ pressed }) => [
          styles.compactCard,
          selected ? styles.cardSelected : styles.cardUnselected,
          pressed && styles.cardPressed,
          style,
        ]}
      >
        <View style={styles.compactLeft}>
          <View style={styles.compactIconBadge}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 20V11M12 11C12 7.5 14.5 5 18 5C18 8.5 15.5 11 12 11ZM12 13C12 10 9.5 7.5 6 7.5C6 10.5 8.5 13 12 13Z"
                stroke={PRIMARY_GREEN}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
          <Text
            style={[
              styles.title,
              isTamil && styles.titleTamil,
              selected && styles.titleSelected,
            ]}
            numberOfLines={2}
            allowFontScaling
            maxFontSizeMultiplier={1.25}
          >
            {name}
          </Text>
        </View>

        <View
          style={[
            styles.inlineCheckBadge,
            selected ? styles.checkBadgeSelected : styles.checkBadgeIdle,
          ]}
          pointerEvents="none"
        >
          {selected && (
            <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
              <Path
                d="M5 12.5L9.5 17L19 7.5"
                stroke="#FFFFFF"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          )}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={name}
      style={({ pressed }) => [
        styles.card,
        selected ? styles.cardSelected : styles.cardUnselected,
        pressed && styles.cardPressed,
        style,
      ]}
    >
      <View style={styles.imageWrap}>
        <Image
          source={image}
          style={styles.photo}
          contentFit="cover"
          contentPosition="center"
          accessible={false}
        />

        <View
          style={[
            styles.checkBadge,
            selected ? styles.checkBadgeSelected : styles.checkBadgeIdle,
          ]}
          pointerEvents="none"
        >
          {selected && (
            <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
              <Path
                d="M5 12.5L9.5 17L19 7.5"
                stroke="#FFFFFF"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          )}
        </View>
      </View>

      <View style={[styles.captionWrap, selected && styles.captionSelected]}>
        <Text
          style={[
            styles.title,
            isTamil && styles.titleTamil,
            selected && styles.titleSelected,
          ]}
          numberOfLines={2}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {name}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  compactCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    minHeight: 56,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  compactLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: SELECTED_SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: CARD_BORDER,
  },
  cardSelected: {
    backgroundColor: SELECTED_SURFACE,
    borderColor: PRIMARY_GREEN,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  imageWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 10,
    backgroundColor: SELECTED_SURFACE,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  checkBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCheckBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkBadgeIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
  },
  checkBadgeSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderWidth: 1.5,
    borderColor: LIME_ACCENT,
  },
  captionWrap: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    minHeight: 36,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  captionSelected: {
    backgroundColor: SELECTED_SURFACE,
  },
  title: {
    flexShrink: 1,
    fontFamily: fontFamilies.displayBold,
    fontSize: 15,
    lineHeight: 19,
    color: PRIMARY_TEXT,
  },
  titleSelected: {
    color: PRIMARY_GREEN,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 13.5,
    lineHeight: 18,
  },
});
