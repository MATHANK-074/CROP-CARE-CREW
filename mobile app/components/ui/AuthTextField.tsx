import React, { forwardRef, useEffect, useState, type ComponentRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

interface AuthTextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  icon: 'mail' | 'lock';
  isTamil?: boolean;
  secure?: boolean;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  hasError?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  blurOnSubmit?: boolean;
  onSubmitEditing?: () => void;
  editable?: boolean;
}

export type AuthTextInputRef = ComponentRef<typeof TextInput>;

export const AuthTextField = forwardRef<AuthTextInputRef, AuthTextFieldProps>(function AuthTextField(
  {
    label,
    value,
    onChangeText,
    placeholder,
    icon,
    isTamil = false,
    secure = false,
    showPasswordLabel = 'Show password',
    hidePasswordLabel = 'Hide password',
    hasError = false,
    keyboardType = 'default',
    autoComplete,
    textContentType,
    returnKeyType = 'next',
    blurOnSubmit,
    onSubmitEditing,
    editable = true,
  },
  ref
) {
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  useEffect(() => {
    if (__DEV__) {
      console.log(`[AuthTextField:${icon}] MOUNT`);
      return () => console.log(`[AuthTextField:${icon}] UNMOUNT`);
    }
  }, [icon]);

  const isSecureEntry = secure && !passwordVisible;
  const iconColor = hasError
    ? colors.inputBorderError
    : focused
      ? colors.inputBorderFocused
      : colors.headingMuted;

  return (
    <View style={styles.container}>
      <Text
        style={[
          styles.label,
          isTamil && styles.labelTamil,
          focused && styles.labelFocused,
          hasError && styles.labelError,
        ]}
        allowFontScaling
        maxFontSizeMultiplier={1.3}
      >
        {label}
      </Text>

      <View
        style={[
          styles.inputRow,
          focused && styles.inputRowFocused,
          hasError && styles.inputRowError,
        ]}
      >
        <View style={styles.leadingIcon} pointerEvents="none">
          {icon === 'mail' ? (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          ) : (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M7 11V7a5 5 0 0 1 10 0v4"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d="M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          )}
        </View>

        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.inputPlaceholder}
          accessibilityLabel={label}
          secureTextEntry={isSecureEntry}
          keyboardType={keyboardType}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          submitBehavior={blurOnSubmit === false ? 'submit' : undefined}
          onSubmitEditing={onSubmitEditing}
          editable={editable}
          onFocus={() => {
            if (__DEV__) console.log(`[AuthTextField:${icon}] FOCUS`);
            setFocused(true);
          }}
          onBlur={() => {
            if (__DEV__) console.log(`[AuthTextField:${icon}] BLUR`);
            setFocused(false);
          }}
          style={[styles.input, isTamil && styles.inputTamil]}
          allowFontScaling
          maxFontSizeMultiplier={1.3}
        />

        {secure && (
          <Pressable
            onPress={() => setPasswordVisible((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? hidePasswordLabel : showPasswordLabel}
            accessibilityState={{ checked: passwordVisible }}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            style={({ pressed }) => [styles.toggleBtn, pressed && styles.togglePressed]}
          >
            {passwordVisible ? (
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5-9.5-6.5-9.5-6.5Z"
                  stroke={colors.headingMuted}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Circle cx="12" cy="12" r="2.8" stroke={colors.headingMuted} strokeWidth="1.9" />
              </Svg>
            ) : (
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M10.6 5.6A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.2 17.2 0 0 1-2.8 3.6M6.5 6.6A17.1 17.1 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9.7 9.7 0 0 0 4.5-1.1"
                  stroke={colors.headingMuted}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Path
                  d="M9.9 9.9a3 3 0 0 0 4.2 4.2"
                  stroke={colors.headingMuted}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
                <Path
                  d="M3 3l18 18"
                  stroke={colors.headingMuted}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                />
              </Svg>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 6,
  },
  label: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 13.5,
    lineHeight: 18,
    color: colors.headingDark,
    paddingHorizontal: 4,
  },
  labelTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    lineHeight: 20,
  },
  labelFocused: {
    color: colors.inputBorderFocused,
  },
  labelError: {
    color: colors.inputBorderError,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderRadius: radii.lg,
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.inputBorder,
    paddingLeft: 14,
    paddingRight: 6,
  },
  inputRowFocused: {
    borderColor: colors.inputBorderFocused,
    backgroundColor: colors.white,
  },
  inputRowError: {
    borderColor: colors.inputBorderError,
  },
  leadingIcon: {
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    paddingRight: 8,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.inputText,
  },
  inputTamil: {
    fontFamily: fontFamilies.tamilMedium,
    lineHeight: 24,
  },
  toggleBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  togglePressed: {
    backgroundColor: 'rgba(20, 42, 16, 0.06)',
  },
});
