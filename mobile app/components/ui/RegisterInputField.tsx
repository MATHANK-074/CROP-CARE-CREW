import React, { forwardRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/spacing';
import { fontFamilies } from '../../theme/typography';

export type RegisterFieldIcon = 'user' | 'mail' | 'phone' | 'lock';

export type RegisterInputRef = ComponentRef<typeof TextInput>;

interface RegisterInputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  icon: RegisterFieldIcon;
  prefixText?: string;
  isTamil?: boolean;
  secure?: boolean;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  hasError?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  submitBehavior?: TextInputProps['submitBehavior'];
  onSubmitEditing?: () => void;
  editable?: boolean;
  maxLength?: number;
}

/**
 * Top-level reusable registration input matching the approved Phase 4 reference:
 * compact label inside the warm-ivory rounded surface, forest-green outline icon,
 * optional `+91` phone prefix, and independent show/hide password toggle.
 * Intentionally avoids dynamic elevation/shadow changes on focus for Android
 * Fabric keyboard stability.
 */
export const RegisterInputField = forwardRef<RegisterInputRef, RegisterInputFieldProps>(
  function RegisterInputField(
    {
      label,
      value,
      onChangeText,
      placeholder,
      icon,
      prefixText,
      isTamil = false,
      secure = false,
      showPasswordLabel = 'Show password',
      hidePasswordLabel = 'Hide password',
      hasError = false,
      keyboardType = 'default',
      autoCapitalize = 'none',
      autoCorrect = false,
      autoComplete,
      textContentType,
      returnKeyType = 'next',
      submitBehavior,
      onSubmitEditing,
      editable = true,
      maxLength,
    },
    ref
  ) {
    const [focused, setFocused] = useState(false);
    const [passwordVisible, setPasswordVisible] = useState(false);

    const isSecureEntry = secure && !passwordVisible;
    const iconColor = hasError
      ? colors.inputBorderError
      : focused
        ? colors.inputBorderFocused
        : '#1C4928';

    return (
      <View
        style={[
          styles.container,
          focused && styles.containerFocused,
          hasError && styles.containerError,
          !editable && styles.containerDisabled,
        ]}
      >
        <View style={styles.iconWrap} pointerEvents="none">
          {icon === 'user' && (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Circle cx="12" cy="8" r="4" stroke={iconColor} strokeWidth="1.9" />
              <Path
                d="M4.5 20c0-3.6 3.36-6.5 7.5-6.5s7.5 2.9 7.5 6.5"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </Svg>
          )}
          {icon === 'mail' && (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Rect
                x="3"
                y="5"
                width="18"
                height="14"
                rx="2.5"
                stroke={iconColor}
                strokeWidth="1.9"
              />
              <Path
                d="m3.5 7 8.5 6 8.5-6"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          )}
          {icon === 'phone' && (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Rect
                x="6"
                y="2.5"
                width="12"
                height="19"
                rx="2.5"
                stroke={iconColor}
                strokeWidth="1.9"
              />
              <Circle cx="12" cy="18" r="1" fill={iconColor} />
            </Svg>
          )}
          {icon === 'lock' && (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M7.5 11V7.5a4.5 4.5 0 0 1 9 0V11"
                stroke={iconColor}
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <Rect
                x="4.5"
                y="11"
                width="15"
                height="10"
                rx="2.5"
                stroke={iconColor}
                strokeWidth="1.9"
              />
            </Svg>
          )}
        </View>

        <View style={styles.fieldColumn}>
          <Text
            style={[
              styles.label,
              isTamil && styles.labelTamil,
              hasError && styles.labelError,
            ]}
            allowFontScaling
            maxFontSizeMultiplier={1.25}
          >
            {label}
          </Text>

          <View style={styles.inputLine}>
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
              placeholderTextColor={colors.inputPlaceholder}
              accessibilityLabel={label}
              secureTextEntry={isSecureEntry}
              keyboardType={keyboardType}
              autoCapitalize={autoCapitalize}
              autoCorrect={autoCorrect}
              spellCheck={false}
              autoComplete={autoComplete}
              textContentType={textContentType}
              returnKeyType={returnKeyType}
              submitBehavior={submitBehavior}
              onSubmitEditing={onSubmitEditing}
              editable={editable}
              maxLength={maxLength}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              style={[styles.input, isTamil && styles.inputTamil]}
              allowFontScaling
              maxFontSizeMultiplier={1.25}
            />
          </View>
        </View>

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
                <Circle cx="12" cy="12" r="2.7" stroke={colors.headingMuted} strokeWidth="1.9" />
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
    );
  }
);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    minHeight: 56,
    borderRadius: radii.lg,
    backgroundColor: colors.inputBg,
    borderWidth: 1.25,
    borderColor: '#BCC6B6',
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },
  containerFocused: {
    borderColor: '#1C4928',
    borderWidth: 1.6,
    backgroundColor: colors.white,
  },
  containerError: {
    borderColor: colors.inputBorderError,
    borderWidth: 1.5,
  },
  containerDisabled: {
    backgroundColor: '#EEF1EA',
    opacity: 0.85,
  },
  iconWrap: {
    width: 24,
    marginRight: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldColumn: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  label: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 11.5,
    lineHeight: 15,
    color: '#142A10',
  },
  labelTamil: {
    fontFamily: fontFamilies.tamilSemiBold,
    lineHeight: 17,
  },
  labelError: {
    color: colors.inputBorderError,
  },
  inputLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  prefix: {
    fontFamily: fontFamilies.bodyBold,
    fontSize: 14.5,
    lineHeight: 20,
    color: '#142A10',
    marginRight: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 2,
    paddingHorizontal: 0,
    fontFamily: fontFamilies.bodyMedium,
    fontSize: 15,
    lineHeight: 20,
    color: colors.forestBlack,
  },
  inputTamil: {
    fontFamily: fontFamilies.tamilMedium,
    fontSize: 14.5,
    lineHeight: 22,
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
