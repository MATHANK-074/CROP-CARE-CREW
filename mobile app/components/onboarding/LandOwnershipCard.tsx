import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import { fontFamilies } from '../../theme/typography';

const LIGHT_CARD_BG = 'rgba(255, 255, 255, 0.90)';
const SELECTED_CARD_BG = '#EDF6E5';
const PRIMARY_TEXT = '#142A10';
const CARD_BORDER = '#D8E4D2';
const PRIMARY_GREEN = '#164521';

export interface LandOwnershipCardProps {
  title: string;
  image: ImageProps['source'];
  icon: React.ReactNode;
  selected: boolean;
  isTamil?: boolean;
  onPress: () => void;
  style?: ViewStyle;
}

/**
 * Light-themed photographic ownership card for Step 4 Land Details.
 * Edge-to-edge photo at top, translucent white / soft sage surface below,
 * forest-green border and circular checkmark when selected.
 */
export function LandOwnershipCard({
  title,
  image,
  icon,
  selected,
  isTamil = false,
  onPress,
  style,
}: LandOwnershipCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={title}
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

      <View style={styles.footer}>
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
    minHeight: 152,
  },
  cardUnselected: {
    backgroundColor: LIGHT_CARD_BG,
    borderColor: CARD_BORDER,
  },
  cardSelected: {
    backgroundColor: SELECTED_CARD_BG,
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
    height: 96,
    backgroundColor: '#E4ECDF',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderWidth: 1.5,
    borderColor: CARD_BORDER,
  },
  checkBadgeSelected: {
    backgroundColor: PRIMARY_GREEN,
    borderWidth: 0,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 11,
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
    fontSize: 12.5,
    lineHeight: 18,
  },
});
