import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabBarIconSvg } from '../home/HomeIcons';
import { useLanguage } from '../../hooks';

export type KrishiTabId = 'home' | 'my-farm' | 'tasks' | 'market' | 'livestock' | 'tools';

interface KrishiBottomNavProps {
  activeTab: KrishiTabId;
}

interface TabConfig {
  id: KrishiTabId;
  route: '/home' | '/my-farm' | '/tasks' | '/market' | '/livestock' | '/tools';
  labelKey: 'home' | 'myFarm' | 'tasks' | 'market' | 'livestock' | 'tools';
}

const TABS: TabConfig[] = [
  { id: 'home', route: '/home', labelKey: 'home' },
  { id: 'my-farm', route: '/my-farm', labelKey: 'myFarm' },
  { id: 'tasks', route: '/tasks', labelKey: 'tasks' },
  { id: 'market', route: '/market', labelKey: 'market' },
  { id: 'livestock', route: '/livestock', labelKey: 'livestock' },
  { id: 'tools', route: '/tools', labelKey: 'tools' },
];

function renderTabIcon(id: KrishiTabId, active: boolean) {
  return <TabBarIconSvg id={id} active={active} />;
}

export function KrishiBottomNav({ activeTab }: KrishiBottomNavProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const isTablet = width >= 600;
  const isNarrowWidth = width < 360;
  const isCompactWidth = width < 380;

  const handlePress = (tab: TabConfig) => {
    if (tab.id === activeTab) return;
    router.replace(tab.route);
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <View style={[styles.bar, isTablet && styles.barTablet]}>
        {TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          const label = t.nav[tab.labelKey];

          return (
            <Pressable
              key={tab.id}
              onPress={() => handlePress(tab)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
              style={({ pressed }) => [
                styles.tabButton,
                pressed && styles.tabButtonPressed,
              ]}
            >
              <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                {renderTabIcon(tab.id, isActive)}
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit={isNarrowWidth || isTamil}
                minimumFontScale={0.8}
                ellipsizeMode="tail"
                style={[
                  styles.label,
                  isCompactWidth && styles.labelCompact,
                  isTamil && styles.labelTamil,
                  isActive ? styles.labelActive : styles.labelInactive,
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderTopColor: '#E3ECE2',
    paddingTop: 8,
    paddingHorizontal: 6,
    shadowColor: '#0B2615',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 10,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barTablet: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    gap: 3,
  },
  tabButtonPressed: {
    opacity: 0.78,
  },
  iconPill: {
    minWidth: 42,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  iconPillActive: {
    backgroundColor: '#164521',
  },
  label: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
  },
  labelCompact: {
    fontSize: 10,
  },
  labelTamil: {
    fontFamily: 'NotoSansTamil_600SemiBold',
    fontSize: 9.5,
  },
  labelActive: {
    color: '#142A10',
    fontFamily: 'Manrope_700Bold',
  },
  labelInactive: {
    color: '#52634D',
  },
});
