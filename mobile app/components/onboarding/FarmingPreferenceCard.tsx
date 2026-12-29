import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { fontFamilies } from '../../theme/typography';

const CARD_SURFACE = 'rgba(255, 255, 255, 0.92)';
const SELECTED_SURFACE = '#EDF6E5';
const PRIMARY_TEXT = '#142A10';
const CARD_BORDER = '#D8E4D2';
const PRIMARY_GREEN = '#164521';

export interface FarmingPreferenceCardProps {
  title: string;
  image: ImageProps['source'];
  icon: React.ReactNode;
  selected: boolean;
  selectionMode: 'radio' | 'checkbox';
  isTamil?: boolean;
  compact?: boolean;
  onPress: () => void;
  style?: ViewStyle;
}

/**
 * Light-themed photographic card for Farming Method (radio) and
 * Cultivation Pattern (checkbox) in Step 5 Farming Preferences.
 */
export function FarmingPreferenceCard({
  title,
  image,
  icon,
  selected,
  selectionMode,
  isTamil = false,
  compact = false,
  onPress,
  style,
}: FarmingPreferenceCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={selectionMode}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.card,
        compact && styles.cardCompact,
        selected ? styles.cardSelected : styles.cardUnselected,
        pressed && styles.cardPressed,
        style,
      ]}
    >
      <View style={[styles.imageWrap, compact && styles.imageWrapCompact]}>
        <Image
          source={image}
          style={styles.photo}
          contentFit="cover"
          contentPosition="center"
          accessible={false}
        />
        <View
          style={[
            styles.indicator,
            selectionMode === 'checkbox' ? styles.indicatorBox : styles.indicatorCircle,
            selected ? styles.indicatorSelected : styles.indicatorIdle,
          ]}
          pointerEvents="none"
        >
          {selected && (
            <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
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

      <View style={[styles.footer, compact && styles.footerCompact]}>
        <View style={styles.iconWrap}>{icon}</View>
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
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    minHeight: 146,
  },
  cardCompact: {
    borderRadius: 16,
    minHeight: 118,
  },
  cardUnselected: {
    backgroundColor: CARD_SURFACE,
    borderColor: CARD_BORDER,
  },
  cardSelected: {
    backgroundColor: SELECTED_SURFACE,
    borderColor: PRIMARY_GREEN,
    shadowColor: PRIMARY_TEXT,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  imageWrap: {
    position: 'relative',
    width: '100%',
    height: 88,
    backgroundColor: '#E4ECDF',
  },
  imageWrapCompact: {
    height: undefined,
    aspectRatio: 16 / 9,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  indicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorCircle: {
    borderRadius: 12,
  },
  indicatorBox: {
    borderRadius: 7,
  },
  indicatorIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
  },
  indicatorSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderWidth: 0,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  footerCompact: {
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  iconWrap: {
    flexShrink: 0,
  },
  title: {
    flex: 1,
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: PRIMARY_TEXT,
  },
  titleSelected: {
    color: PRIMARY_GREEN,
    fontFamily: fontFamilies.bodyBold,
  },
  titleTamil: {
    fontFamily: fontFamilies.tamilBold,
    fontSize: 12,
    lineHeight: 17,
  },
});
