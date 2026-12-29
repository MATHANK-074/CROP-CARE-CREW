import React, { useEffect, useMemo, useState } from 'react';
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
import { useAuth, useLanguage } from '../../hooks';
import { useUnitsFormat } from '../../context/UnitsFormatContext';
import { fetchSecurityActivityApi } from '../../services/accountSecurityService';
import {
  HistoryIcon,
  SecurityEmptyState,
  SecurityHeader,
} from '../../components/profile/security/AccountSecurityShared';
import type { SecurityActivity, SecurityActivityCategory } from '../../types/accountSecurity';

type RangeKey = '7d' | '30d' | 'all';

export default function SecurityActivityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const { formatDateTime } = useUnitsFormat();
  const isTamil = language === 'ta';
  const ac = t.accountSecurity;

  const [loading, setLoading] = useState(true);
  const [available, setAvailable] = useState(false);
  const [items, setItems] = useState<SecurityActivity[]>([]);
  const [range, setRange] = useState<RangeKey>('7d');
  const [categoryFilter, setCategoryFilter] = useState<'all' | SecurityActivityCategory>('all');

  useEffect(() => {
    let active = true;
    if (!session) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    fetchSecurityActivityApi(session, { limit: 30 })
      .then((res) => {
        if (!active) return;
        if (res) {
          setAvailable(true);
          setItems(res.items);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const data = { available, items };

  const filtered = useMemo(() => {
    return data.items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, data.items]);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile/account-security');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 18 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SecurityHeader
          title={ac.securityActivityTitle}
          subtitle={ac.securityActivitySubtitle}
          onBack={handleBack}
        />

        <View style={styles.body}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(
              [
                { key: '7d', label: ac.activityRange7d },
                { key: '30d', label: ac.activityRange30d },
                { key: 'all', label: ac.activityRangeAll },
              ] as Array<{ key: RangeKey; label: string }>
            ).map((opt) => {
              const active = range === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setRange(opt.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {(
              [
                'all',
                'sign_in_success',
                'sign_in_failed',
                'password_changed',
                'email_verified',
                'mobile_verified',
              ] as Array<'all' | SecurityActivityCategory>
            ).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategoryFilter(cat)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive, isTamil && styles.tamilBody]}>
                    {cat === 'all' ? t.syncSettings.filterAll : cat.replace(/_/g, ' ')}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading ? (
            <ActivityIndicator color="#08752B" style={{ marginVertical: 16 }} />
          ) : !data.available || filtered.length === 0 ? (
            <SecurityEmptyState
              title={ac.activityUnavailableTitle}
              description={ac.activityUnavailableDesc}
              isTamil={isTamil}
            />
          ) : (
            filtered.map((item) => (
              <View key={item.id} style={styles.itemCard}>
                <View style={styles.itemRow}>
                  <View style={styles.iconBox}>
                    <HistoryIcon size={18} color="#164521" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.itemTitle, isTamil && styles.tamilBold]}>
                      {item.category.replace(/_/g, ' ')}
                    </Text>
                    <Text style={styles.itemMeta}>{formatDateTime(item.timestamp)}</Text>
                    {item.deviceLabel ? (
                      <Text style={styles.itemMeta}>{item.deviceLabel}</Text>
                    ) : null}
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F8F4' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE5D7',
  },
  chipActive: { backgroundColor: '#142A10', borderColor: '#142A10' },
  chipText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E6ECE3',
  },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#EDF6E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontFamily: 'Sora_700Bold', fontSize: 14, color: '#142A10' },
  itemMeta: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', marginTop: 2 },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
