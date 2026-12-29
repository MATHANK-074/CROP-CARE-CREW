import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';

interface KrishiGuardBrandProps {
  compact?: boolean;
  variant?: 'light' | 'dark';
  centered?: boolean;
}

export function KrishiGuardBrand({
  compact = false,
  variant = 'light',
  centered = false,
}: KrishiGuardBrandProps) {
  const isDarkText = variant === 'dark';
  const iconSize = compact ? 30 : 38;
  const titleSize = compact ? 21 : 25;

  const leafFill = isDarkText ? colors.leafAccent : colors.naturalLime;
  const veinStroke = isDarkText ? colors.ivorySurface : colors.deepForest;
  const waveSecondary = isDarkText ? colors.primaryGreen : colors.sage;

  return (
    <View
      style={[styles.container, centered && styles.containerCentered]}
      accessible
      accessibilityRole="header"
      accessibilityLabel="KrishiGuard Smart Farming Assistant"
    >
      <View style={styles.wordmarkRow}>
        <Svg width={iconSize} height={iconSize * 0.85} viewBox="0 0 48 40" fill="none">
          {/* Left leaf */}
          <Path
            d="M21 21C21 12.5 14.5 6 4 6C4 16.5 10.5 22.5 19 22.5C19.8 22.5 20.5 22.4 21 21Z"
            fill={leafFill}
          />
          <Path
            d="M8.5 11.2C12.5 12.6 16 15.6 18.6 19.6"
            stroke={veinStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Right leaf */}
          <Path
            d="M23.5 20C23.5 11 30.5 4.5 41.5 4.5C41.5 15.5 34.5 22 25.5 22C24.7 22 24 21.9 23.5 20Z"
            fill={leafFill}
          />
          <Path
            d="M36.8 10C32.5 11.6 28.8 14.8 26 19.2"
            stroke={veinStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Flowing field wave accents */}
          <Path
            d="M4 29C10.5 25.2 17 25.2 23.5 28.4C30 31.6 36.2 31 43 26.8"
            stroke={leafFill}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <Path
            d="M7 35.5C13.5 32.5 19.5 32.5 25.5 35C31.5 37.5 36.5 36.8 41.5 33.8"
            stroke={waveSecondary}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </Svg>

        <Text
          style={[styles.brandName, { fontSize: titleSize, lineHeight: titleSize + 4 }]}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          <Text style={isDarkText ? styles.brandDeepForest : styles.brandWhite}>Krishi</Text>
          <Text style={isDarkText ? styles.brandLeafDark : styles.brandLime}>Guard</Text>
        </Text>
      </View>

      <Text
        style={[
          styles.subtitle,
          isDarkText && styles.subtitleDark,
          centered && styles.subtitleCentered,
        ]}
        allowFontScaling
        maxFontSizeMultiplier={1.2}
      >
        SMART FARMING ASSISTANT
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
  },
  containerCentered: {
    alignSelf: 'center',
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandName: {
    fontFamily: fontFamilies.displayBold,
    letterSpacing: -0.6,
  },
  brandWhite: {
    color: colors.white,
  },
  brandLime: {
    color: colors.naturalLime,
  },
  brandDeepForest: {
    color: colors.deepForest,
  },
  brandLeafDark: {
    color: colors.leafAccent,
  },
  subtitle: {
    marginTop: 5,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 2.2,
    color: 'rgba(245, 247, 240, 0.86)',
  },
  subtitleDark: {
    color: colors.primaryGreen,
    fontFamily: fontFamilies.bodySemiBold,
  },
  subtitleCentered: {
    textAlign: 'center',
  },
});
