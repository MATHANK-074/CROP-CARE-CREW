import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../hooks';
import { SecurityHeader } from '../components/profile/security/AccountSecurityShared';

export default function PasswordResetSuccessScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ totalSteps?: string }>();
  const totalSteps = params.totalSteps === '4' ? '4' : '3';
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const handleGoToLogin = () => {
    router.replace('/auth');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SecurityHeader
          title={ac.passwordResetSuccessTitle}
          subtitle={ac.accountRecoverySubtitle}
          onBack={handleGoToLogin}
        />

        <View style={styles.body}>
          <View style={styles.stepBadge}>
            <Text style={[styles.stepBadgeText, isTamil && styles.tamilBold]}>
              {ac.stepOfTotal.replace('{{current}}', totalSteps).replace('{{total}}', totalSteps)}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.iconCircle} accessibilityElementsHidden>
              <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
                <Circle cx={12} cy={12} r={10} fill="#08752B" />
                <Path
                  d="M8.5 12.5L10.8 14.8L15.8 9.8"
                  stroke="#FFFFFF"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>

            <Text style={[styles.title, isTamil && styles.tamilBold]}>
              {ac.passwordResetSuccessTitle}
            </Text>

            <Text style={[styles.desc, isTamil && styles.tamilBody]}>
              {ac.passwordResetSuccessDesc}
            </Text>

            <View style={styles.securityNote}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M12 2L4 5V11C4 16.55 7.4 21.74 12 23C16.6 21.74 20 16.55 20 11V5L12 2Z"
                  stroke="#08752B"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                <Path
                  d="M9 12L11 14L15 10"
                  stroke="#08752B"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text style={[styles.securityNoteText, isTamil && styles.tamilBody]}>
                {ac.safeDesc}
              </Text>
            </View>

            <Pressable
              onPress={handleGoToLogin}
              accessibilityRole="button"
              accessibilityLabel={ac.signInWithNewPasswordBtn}
              style={styles.primaryBtn}
            >
              <Text style={[styles.primaryBtnText, isTamil && styles.tamilBold]}>
                {ac.signInWithNewPasswordBtn}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  stepBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDF6E5',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#C5DFB4',
  },
  stepBadgeText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#08752B' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E6ECE3',
    alignItems: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: '#142A10',
    textAlign: 'center',
  },
  desc: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13.5,
    color: '#536052',
    lineHeight: 20,
    textAlign: 'center',
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F6F8F4',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    width: '100%',
  },
  securityNoteText: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#142A10',
    lineHeight: 18,
  },
  primaryBtn: {
    backgroundColor: '#08752B',
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginTop: 4,
  },
  primaryBtnText: { fontFamily: 'Sora_700Bold', fontSize: 14.5, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
