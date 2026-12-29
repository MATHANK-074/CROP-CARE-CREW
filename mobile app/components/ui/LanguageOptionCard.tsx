import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

interface LanguageOptionCardProps {
  glyph: string;
  label: string;
  isTamil?: boolean;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  stacked?: boolean;
  compact?: boolean;
  reduceMotion?: boolean;
}

export function LanguageOptionCard({
  glyph,
  label,
  isTamil = false,
  selected,
  onPress,
  accessibilityLabel,
  stacked = false,
  compact = false,
  reduceMotion = false,
}: LanguageOptionCardProps) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, {
      toValue: selected ? 1.015 : 1,
      friction: 7,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [selected, reduceMotion, scale]);

  const handlePressIn = () => {
    if (reduceMotion) return;
    Animated.timing(scale, {
      toValue: 0.975,
      duration: 90,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (reduceMotion) return;
    Animated.spring(scale, {
      toValue: selected ? 1.015 : 1,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();
  };

  const glyphSize = compact ? 38 : isTamil ? 44 : 44;
  const labelSize = compact ? 18 : 20;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        stacked ? styles.wrapperStacked : styles.wrapperRow,
        { transform: [{ scale }] },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.card,
          compact && styles.cardCompact,
          stacked && styles.cardStacked,
          selected ? styles.cardSelected : styles.cardUnselected,
          pressed && styles.cardPressed,
        ]}
      >
        {/* Lightweight subtle horizon decoration inspired by Tamil Nadu fields */}
        <Svg
          viewBox="0 0 200 72"
          preserveAspectRatio="none"
          style={styles.horizonSvg}
          pointerEvents="none"
        >
          <Path
            d="M0 44 C35 28, 72 30, 108 42 C142 52, 174 34, 200 30 L200 72 L0 72 Z"
            fill={selected ? 'rgba(130, 190, 70, 0.24)' : 'rgba(169, 190, 155, 0.14)'}
          />
          <Path
            d="M0 54 C42 44, 88 58, 134 48 C164 42, 184 44, 200 48 L200 72 L0 72 Z"
            fill={selected ? 'rgba(75, 131, 40, 0.16)' : 'rgba(169, 190, 155, 0.09)'}
          />
        </Svg>

        {/* Selection indicator (top-right) */}
        <View
          style={[
            styles.radioOuter,
            selected ? styles.radioOuterSelected : styles.radioOuterUnselected,
          ]}
          importantForAccessibility="no-hide-descendants"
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

        {/* Content: Glyph + Single native label */}
        <View style={[styles.content, stacked && styles.contentStacked]}>
          <Text
            style={[
              styles.glyph,
              isTamil ? styles.glyphTamil : styles.glyphEnglish,
              {
                fontSize: glyphSize,
                lineHeight: Math.round(glyphSize * (isTamil ? 1.28 : 1.16)),
              },
              selected && styles.textSelected,
            ]}
            allowFontScaling
            maxFontSizeMultiplier={1.3}
          >
            {glyph}
          </Text>

          <Text
            style={[
              styles.label,
              isTamil ? styles.labelTamil : styles.labelEnglish,
              {
                fontSize: labelSize,
                lineHeight: Math.round(labelSize * (isTamil ? 1.38 : 1.25)),
              },
              selected && styles.labelSelected,
            ]}
            allowFontScaling
            maxFontSizeMultiplier={1.35}
          >
            {label}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    minWidth: 0,
  },
  wrapperRow: {
    flex: 1,
  },
  wrapperStacked: {
    width: '100%',
  },
  card: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radii.xl,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 18,
    minHeight: 142,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  cardCompact: {
    minHeight: 124,
    paddingTop: 14,
    paddingBottom: 14,
  },
  cardStacked: {
    minHeight: 88,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  cardSelected: {
    backgroundColor: colors.selectedCardBg,
    borderColor: colors.selectedCardBorder,
    shadowColor: colors.deepForest,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  cardUnselected: {
    backgroundColor: colors.ivoryCard,
    borderColor: colors.ivoryCardBorder,
    shadowColor: colors.deepForest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.92,
  },
  horizonSvg: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '52%',
    width: '100%',
  },
  radioOuter: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    backgroundColor: colors.selectedCardBorder,
    borderWidth: 2,
    borderColor: colors.selectedCardBorder,
  },
  radioOuterUnselected: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1.75,
    borderColor: '#9AA894',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 8,
  },
  contentStacked: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 18,
    paddingTop: 0,
    paddingRight: 36,
  },
  glyph: {
    color: colors.headingDark,
    textAlign: 'center',
  },
  glyphTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
  },
  glyphEnglish: {
    fontFamily: fontFamilies.displaySemiBold,
    letterSpacing: -1,
  },
  textSelected: {
    color: colors.deepForest,
  },
  label: {
    color: colors.headingMuted,
    textAlign: 'center',
  },
  labelTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
  },
  labelEnglish: {
    fontFamily: fontFamilies.bodyBold,
    letterSpacing: -0.2,
  },
  labelSelected: {
    color: colors.deepForest,
  },
});
