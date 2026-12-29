import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';
import type { OnboardingStepNumber } from '../../types/onboarding';

interface OnboardingProgressProps {
  currentStep: OnboardingStepNumber;
  totalSteps?: number;
  completedSteps?: readonly OnboardingStepNumber[];
  currentStepTitle: string;
  isTamil?: boolean;
  stepLabel: string;
}

/**
 * Compact seed-to-plant SVG glyph scaling progressively across stages 1–8.
 */
function PlantStageGlyph({
  stage,
  color,
  size,
}: {
  stage: number;
  color: string;
  size: number;
}) {
  const spread = 2.8 + stage * 0.42;
  const stemTop = Math.max(4.5, 14.5 - stage * 1.05);

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={`M12 18.8V${stemTop.toFixed(1)}`}
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <Path
        d={`M12 ${(stemTop + 4.4).toFixed(1)}C${(12 - spread).toFixed(1)} ${(stemTop + 3.4).toFixed(1)} ${(12 - spread - 1).toFixed(1)} ${(stemTop + 1.1).toFixed(1)} ${(12 - spread - 0.5).toFixed(1)} ${(stemTop + 0.7).toFixed(1)}C${(12 - spread * 0.25).toFixed(1)} ${(stemTop + 0.7).toFixed(1)} 12 ${(stemTop + 2.5).toFixed(1)} 12 ${(stemTop + 4.4).toFixed(1)}Z`}
        fill={color}
      />
      <Path
        d={`M12 ${(stemTop + 3.8).toFixed(1)}C${(12 + spread).toFixed(1)} ${(stemTop + 2.8).toFixed(1)} ${(12 + spread + 1).toFixed(1)} ${(stemTop + 0.5).toFixed(1)} ${(12 + spread + 0.5).toFixed(1)} ${(stemTop + 0.1).toFixed(1)}C${(12 + spread * 0.25).toFixed(1)} ${(stemTop + 0.1).toFixed(1)} 12 ${(stemTop + 1.9).toFixed(1)} 12 ${(stemTop + 3.8).toFixed(1)}Z`}
        fill={color}
      />
      {stage >= 4 && (
        <>
          <Path
            d="M12 15.6C9.6 14.9 7.8 13.5 7.3 12C9 12.1 10.7 13.2 12 15.6Z"
            fill={color}
          />
          <Path
            d="M12 15C14.4 14.3 16.2 12.9 16.7 11.4C15 11.5 13.3 12.6 12 15Z"
            fill={color}
          />
        </>
      )}
      {stage >= 7 && (
        <Circle cx="12" cy={Math.max(2.8, stemTop - 0.6)} r={stage === 8 ? 2 : 1.4} fill={color} />
      )}
    </Svg>
  );
}

/**
 * Sleek, compact 8-step onboarding progress strip (no heavy floating card).
 * Equal spacing across all 8 seed-to-plant markers with clear step hierarchy.
 */
export function OnboardingProgress({
  currentStep,
  totalSteps = 8,
  completedSteps = [],
  currentStepTitle,
  isTamil = false,
  stepLabel,
}: OnboardingProgressProps) {
  const steps = Array.from({ length: totalSteps }, (_, idx) => (idx + 1) as OnboardingStepNumber);

  return (
    <View
      style={styles.wrapper}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${stepLabel}, ${currentStepTitle}`}
      accessibilityValue={{ min: 1, max: totalSteps, now: currentStep }}
    >
      {/* Top hierarchy row: step badge + current section title */}
      <View style={styles.metaRow}>
        <View style={styles.stepBadge}>
          <Text
            style={[styles.stepBadgeText, isTamil && styles.stepBadgeTextTamil]}
            allowFontScaling
            maxFontSizeMultiplier={1.2}
          >
            {stepLabel}
          </Text>
        </View>
        <Text
          style={[styles.stepTitle, isTamil && styles.stepTitleTamil]}
          allowFontScaling
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
        >
          {currentStepTitle}
        </Text>
      </View>

      {/* Evenly spaced 8-step plant-growth track */}
      <View style={styles.trackRow}>
        {steps.map((step, index) => {
          const isCompleted = completedSteps.includes(step) || step < currentStep;
          const isCurrent = step === currentStep;
          const nodeSize = isCurrent ? 28 : 20;
          const glyphColor = isCurrent
            ? colors.onboardingLime
            : isCompleted
              ? colors.white
              : '#90A08B';

          return (
            <React.Fragment key={step}>
              <View
                style={[
                  styles.node,
                  { width: nodeSize, height: nodeSize },
                  isCurrent && styles.nodeCurrent,
                  isCompleted && !isCurrent && styles.nodeCompleted,
                  !isCurrent && !isCompleted && styles.nodeUpcoming,
                ]}
              >
                <PlantStageGlyph
                  stage={step}
                  color={glyphColor}
                  size={isCurrent ? 18 : 13}
                />
              </View>
              {index < steps.length - 1 && (
                <View
                  style={[
                    styles.connector,
                    isCompleted ? styles.connectorDone : styles.connectorPending,
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.onboardingSage,
  },
  stepBadgeText: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12,
    lineHeight: 15,
    color: colors.onboardingForest,
    letterSpacing: 0.2,
  },
  stepBadgeTextTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
    letterSpacing: 0,
  },
  stepTitle: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 12.5,
    lineHeight: 16,
    color: colors.onboardingTextMuted,
    flexShrink: 1,
    textAlign: 'right',
  },
  stepTitleTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    fontSize: 11.5,
    lineHeight: 16,
  },
  trackRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
  },
  node: {
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeCurrent: {
    backgroundColor: colors.onboardingForest,
    borderWidth: 2,
    borderColor: colors.onboardingLime,
  },
  nodeCompleted: {
    backgroundColor: colors.onboardingForest,
  },
  nodeUpcoming: {
    backgroundColor: colors.onboardingSage,
  },
  connector: {
    flex: 1,
    height: 2,
    borderRadius: 1,
  },
  connectorDone: {
    backgroundColor: colors.onboardingForest,
  },
  connectorPending: {
    backgroundColor: colors.onboardingBorder,
  },
});
