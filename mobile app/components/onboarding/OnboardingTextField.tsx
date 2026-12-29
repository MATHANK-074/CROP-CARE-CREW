import React, { forwardRef, useState, type ComponentRef } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { fontFamilies } from '../../theme/typography';

export type OnboardingFieldIcon = 'user' | 'mail' | 'phone' | 'leaf';
export type OnboardingInputRef = ComponentRef<typeof TextInput>;

interface OnboardingTextFieldProps {
  label: string;
  required?: boolean;
  optionalTag?: string;
  value: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  icon: OnboardingFieldIcon;
  prefixText?: string;
  isTamil?: boolean;
  readOnly?: boolean;
  hasError?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  submitBehavior?: TextInputProps['submitBehavior'];
  onSubmitEditing?: () => void;
}

/**
 * Refined compact onboarding input (16dp radius, pure #FFFFFF surface,
 * #D6DED2 subtle sage border, #143D24 focus accent, Figtree typography).
 * Zero dynamic elevation changes on focus for Android Fabric keyboard stability.
 */
export const OnboardingTextField = forwardRef<OnboardingInputRef, OnboardingTextFieldProps>(
  function OnboardingTextField(
    {
      label,
      required = false,
      optionalTag,
      value,
      onChangeText,
      placeholder,
      icon,
      prefixText,
      isTamil = false,
      readOnly = false,
      hasError = false,
      keyboardType = 'default',
      autoCapitalize = 'words',
      autoCorrect = false,
      autoComplete,
      textContentType,
      returnKeyType = 'next',
      submitBehavior,
      onSubmitEditing,
    },
    ref
  ) {
    const [focused, setFocused] = useState(false);

    const iconColor = hasError
      ? colors.inputBorderError
      : readOnly
        ? colors.onboardingTextMuted
        : focused
          ? colors.onboardingForest
          : '#3E5E47';

    return (
      <View style={styles.wrapper}>
        <Text
          style={[
            styles.label,
            isTamil && styles.labelTamil,
            focused && !readOnly && styles.labelFocused,
            hasError && styles.labelError,
          ]}
          allowFontScaling
          maxFontSizeMultiplier={1.25}
        >
          {label}
          {required && <Text style={styles.requiredMark}> *</Text>}
          {optionalTag && (
            <Text style={[styles.optionalTag, isTamil && styles.optionalTagTamil]}>
              {' '}
              {optionalTag}
            </Text>
          )}
        </Text>

        <View
          style={[
            styles.inputRow,
            focused && !readOnly && styles.inputRowFocused,
            readOnly && styles.inputRowReadOnly,
            hasError && styles.inputRowError,
          ]}
        >
          <View style={styles.iconWrap} pointerEvents="none">
            {icon === 'user' && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Circle cx="12" cy="8" r="3.8" stroke={iconColor} strokeWidth="1.85" />
                <Path
                  d="M5 19.8c0-3.4 3.1-6.2 7-6.2s7 2.8 7 6.2"
                  stroke={iconColor}
                  strokeWidth="1.85"
                  strokeLinecap="round"
                />
              </Svg>
            )}
            {icon === 'mail' && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="2.5"
                  stroke={iconColor}
                  strokeWidth="1.85"
                />
                <Path
                  d="m3.5 7 8.5 6 8.5-6"
                  stroke={iconColor}
                  strokeWidth="1.85"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            )}
            {icon === 'phone' && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Rect
                  x="6"
                  y="2.5"
                  width="12"
                  height="19"
                  rx="2.5"
                  stroke={iconColor}
                  strokeWidth="1.85"
                />
                <Circle cx="12" cy="18" r="1" fill={iconColor} />
              </Svg>
            )}
            {icon === 'leaf' && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M5.2 19C5.2 10.6 11.4 5 19.8 5C19.8 13.4 14.2 19 6.6 19H5.2Z"
                  stroke={iconColor}
                  strokeWidth="1.85"
                  strokeLinejoin="round"
                />
                <Path
                  d="M5.8 18.4C9.4 14.6 13.2 11.4 17.3 8.6"
                  stroke={iconColor}
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </Svg>
            )}
          </View>

          {prefixText && (
            <Text style={styles.prefix} allowFontScaling maxFontSizeMultiplier={1.2}>
              {prefixText}
            </Text>
          )}

          <TextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#8B9688"
            accessibilityLabel={label}
            editable={!readOnly}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoCorrect={autoCorrect}
            spellCheck={false}
            autoComplete={autoComplete}
            textContentType={textContentType}
            returnKeyType={returnKeyType}
            submitBehavior={submitBehavior}
            onSubmitEditing={onSubmitEditing}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[
              styles.input,
              isTamil && styles.inputTamil,
              readOnly && styles.inputReadOnly,
            ]}
            allowFontScaling
            maxFontSizeMultiplier={1.25}
          />
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: 6,
  },
  label: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.onboardingText,
    paddingHorizontal: 2,
  },
  labelTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    lineHeight: 19,
  },
  labelFocused: {
    color: colors.onboardingForest,
  },
  labelError: {
    color: colors.inputBorderError,
  },
  requiredMark: {
    color: '#B53824',
    fontFamily: fontFamilies.figtreeBold,
  },
  optionalTag: {
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 12.5,
    color: colors.onboardingTextMuted,
  },
  optionalTagTamil: {
    fontFamily: fontFamilies.tamilMedium,
  },
  inputRow: {
    width: '100%',
    minHeight: 49,
    borderRadius: 16,
    backgroundColor: colors.onboardingInput,
    borderWidth: 1.2,
    borderColor: colors.onboardingBorder,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputRowFocused: {
    borderColor: colors.onboardingForest,
    borderWidth: 1.5,
  },
  inputRowReadOnly: {
    backgroundColor: '#EEF2EA',
    borderColor: colors.onboardingBorder,
  },
  inputRowError: {
    borderColor: colors.inputBorderError,
    borderWidth: 1.4,
  },
  iconWrap: {
    width: 20,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefix: {
    fontFamily: fontFamilies.figtreeSemiBold,
    fontSize: 14.5,
    color: colors.onboardingText,
    marginRight: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 0,
    fontFamily: fontFamilies.figtreeRegular,
    fontSize: 15,
    lineHeight: 20,
    color: colors.onboardingText,
  },
  inputTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 14.5,
    lineHeight: 22,
  },
  inputReadOnly: {
    color: colors.onboardingTextMuted,
  },
});
