import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../hooks';

interface FarmModuleShellProps {
  title: string;
  subtitle: string;
  isLoading?: boolean;
  rightActionLabel?: string;
  onRightAction?: () => void;
  children: React.ReactNode;
}

export function FarmModuleShell({
  title,
  subtitle,
  isLoading = false,
  rightActionLabel,
  onRightAction,
  children,
}: FarmModuleShellProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';

  return (
    <View style={moduleStyles.root}>
      <StatusBar style="dark" />
      <View style={[moduleStyles.header, { paddingTop: Math.max(insets.top + 10, 20) }]}>
        <View style={moduleStyles.headerRow}>
          <Pressable
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/my-farm');
            }}
            style={moduleStyles.backBtn}
          >
            <Text style={[moduleStyles.backBtnText, isTamil && moduleStyles.tamilBold]}>
              ← {t.common.back}
            </Text>
          </Pressable>
          {rightActionLabel && onRightAction ? (
            <Pressable onPress={onRightAction} style={moduleStyles.actionBtn}>
              <Text style={[moduleStyles.actionBtnText, isTamil && moduleStyles.tamilBold]}>
                {rightActionLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={[moduleStyles.title, isTamil && moduleStyles.tamilBold]}>{title}</Text>
        <Text style={[moduleStyles.subtitle, isTamil && moduleStyles.tamilBody]}>
          {subtitle}
        </Text>
      </View>

      {isLoading ? (
        <View style={moduleStyles.center}>
          <ActivityIndicator size="large" color="#164521" />
        </View>
      ) : (
        <ScrollView
          style={moduleStyles.scroll}
          contentContainerStyle={moduleStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      )}
    </View>
  );
}

export const moduleStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#D8E4D2',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  backBtnText: { fontSize: 13, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  actionBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#164521',
  },
  actionBtnText: { fontSize: 13, color: '#FFFFFF', fontFamily: 'Manrope_600SemiBold' },
  title: { fontSize: 22, color: '#142A10', fontFamily: 'Sora_700Bold' },
  subtitle: { fontSize: 13, color: '#536052', marginTop: 3, fontFamily: 'Manrope_500Medium' },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 42, gap: 14 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 8,
  },
  softCard: {
    backgroundColor: '#F7FAF4',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#D8E4D2',
    gap: 8,
  },
  cardTitle: { fontSize: 15, color: '#142A10', fontFamily: 'Sora_700Bold' },
  cardMeta: { fontSize: 13, color: '#536052', fontFamily: 'Manrope_500Medium' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  badge: {
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { fontSize: 12, color: '#164521', fontFamily: 'Manrope_700Bold' },
  input: {
    borderWidth: 1,
    borderColor: '#D8E4D2',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#142A10',
    backgroundColor: '#FAFDF8',
    fontFamily: 'Manrope_500Medium',
  },
  primaryBtn: {
    backgroundColor: '#164521',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, color: '#FFFFFF', fontFamily: 'Manrope_700Bold' },
  secondaryBtn: {
    backgroundColor: '#EDF6E5',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
