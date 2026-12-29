import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { BackArrowIcon, ChevronDownIcon } from '../../components/finances/FinanceIcons';
import {
  createWorker,
  fetchWorkerDetail,
  updateWorker,
} from '../../services/farmModulesService';
import { LAST_REGISTERED_WORKER_KEY } from './add-finance-entry';

const EMPLOYMENT_TYPES = [
  { key: 'daily_wage', en: 'Daily Wage', ta: 'தினக்கூலி' },
  { key: 'permanent', en: 'Permanent', ta: 'நிரந்தரம்' },
  { key: 'contract_seasonal', en: 'Contract / Seasonal', ta: 'ஒப்பந்தம் / பருவ' },
] as const;

const WORK_TYPES = [
  'Planting',
  'Weeding',
  'Harvesting',
  'Irrigation',
  'Fertilizer Application',
  'Land Preparation',
  'General Farm Work',
  'Others',
] as const;

const WAGE_UNITS = [
  { key: 'per_day', en: 'Per Day', ta: 'நாள்' },
  { key: 'per_week', en: 'Per Week', ta: 'வாரம்' },
  { key: 'per_month', en: 'Per Month', ta: 'மாதம்' },
  { key: 'per_task', en: 'Per Task', ta: 'பணி' },
] as const;

export default function AddWorkerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    farmId?: string;
    workerId?: string;
    returnToWage?: string;
  }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const isEditMode = Boolean(params.workerId);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(isEditMode);
  const [employmentType, setEmploymentType] = useState<'daily_wage' | 'permanent' | 'contract_seasonal'>('daily_wage');
  const [defaultWage, setDefaultWage] = useState('');
  const [wageUnit, setWageUnit] = useState<'per_day' | 'per_week' | 'per_month' | 'per_task'>('per_day');
  const [workType, setWorkType] = useState<string>('General Farm Work');
  const [customWorkType, setCustomWorkType] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm || !params.workerId) return;
    fetchWorkerDetail(session, targetFarm.farmId, params.workerId).then((res) => {
      if (!active || !res.ok || !res.data?.worker) return;
      const w = res.data.worker;
      setName(w.name);
      setPhone((w.phone || '').replace(/^\+91\s*/, ''));
      setEmploymentType(w.employmentType || 'daily_wage');
      if (w.defaultWage != null) setDefaultWage(String(w.defaultWage));
      if (w.wageUnit) setWageUnit(w.wageUnit);
      setWorkType(w.workType || 'General Farm Work');
      setCustomWorkType(w.customWorkType || '');
      setNotes(w.notes || '');
      setShowAdvanced(true);
    });
    return () => {
      active = false;
    };
  }, [params.workerId, session?.user.id, targetFarm?.farmId]);

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(isTamil ? 'தொழிலாளர் பெயரை உள்ளிடவும்.' : 'Worker name is required.');
      return;
    }

    const trimmedPhone = phone.trim().replace(/[\s\-()]/g, '').replace(/^\+91/, '');
    if (trimmedPhone && !/^[6-9]\d{9}$/.test(trimmedPhone)) {
      setErrorMsg(
        isTamil
          ? 'சரியான 10 இலக்க இந்திய கைபேசி எண்ணை உள்ளிடவும்.'
          : 'Enter a valid 10-digit Indian mobile number.'
      );
      return;
    }

    const parsedWage = defaultWage.trim() ? Number(defaultWage) : null;
    if (defaultWage.trim() && (!Number.isFinite(parsedWage) || (parsedWage ?? 0) < 0)) {
      setErrorMsg(isTamil ? 'சரியான கூலித் தொகையை உள்ளிடவும்.' : 'Enter a valid default wage.');
      return;
    }

    if (workType === 'Others' && !customWorkType.trim()) {
      setErrorMsg(isTamil ? 'வேலை வகையைக் குறிப்பிடவும்.' : 'Please specify the custom work type.');
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-worker-${targetFarm.farmId}-${Date.now()}`;
    }

    setIsSaving(true);
    const payload = {
      name: trimmedName,
      phone: trimmedPhone ? `+91 ${trimmedPhone}` : '',
      employmentType,
      defaultWage: parsedWage,
      wageUnit,
      workType,
      customWorkType: workType === 'Others' ? customWorkType.trim() : '',
      notes: notes.trim(),
      idempotencyKey: idemKeyRef.current,
    };

    const res =
      isEditMode && params.workerId
        ? await updateWorker(session, targetFarm.farmId, params.workerId, payload)
        : await createWorker(session, targetFarm.farmId, payload);
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(res.message || (isTamil ? 'தொழிலாளரைச் சேமிக்க முடியவில்லை.' : 'Could not save worker.'));
      return;
    }

    if (params.returnToWage === '1' && res.data?.worker) {
      try {
        await AsyncStorage.setItem(
          LAST_REGISTERED_WORKER_KEY,
          JSON.stringify({
            workerId: res.data.worker.workerId,
            defaultWage: res.data.worker.defaultWage ?? null,
            workType: res.data.worker.customWorkType || res.data.worker.workType,
          })
        );
      } catch {
        // Non-fatal
      }
    }

    Alert.alert(
      isTamil ? 'தொழிலாளர்' : 'Worker Saved',
      res.pendingSync
        ? t.home.syncPending
        : isEditMode
          ? isTamil
            ? 'தொழிலாளர் விவரம் புதுப்பிக்கப்பட்டது.'
            : 'Worker profile updated.'
          : isTamil
            ? 'தொழிலாளர் வெற்றிகரமாகப் பதிவு செய்யப்பட்டார்.'
            : 'Worker registered successfully.'
    );
    router.back();
  };

  if (!isAuthenticated) return null;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <BackArrowIcon size={18} color="#142A10" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, isTamil && styles.tamilBold]}>
            {isEditMode
              ? isTamil
                ? 'தொழிலாளர் விவரம் திருத்து'
                : 'Edit Worker'
              : isTamil
                ? 'புதிய தொழிலாளர் சேர்க்க'
                : 'Add Worker'}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom + 28, 36) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.label}>{isTamil ? 'தொழிலாளர் பெயர் *' : 'Worker Name *'}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={isTamil ? 'எ.கா. ரமேஷ்' : 'e.g., Ramesh'}
            placeholderTextColor="#8B9887"
            style={styles.input}
          />

          <Text style={styles.label}>{isTamil ? 'கைபேசி எண் (விருப்பம்)' : 'Mobile Number (Optional)'}</Text>
          <View style={styles.phoneRow}>
            <View style={styles.ccBox}>
              <Text style={styles.ccText}>+91</Text>
            </View>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={10}
              placeholder="9876543210"
              placeholderTextColor="#8B9887"
              style={[styles.input, { flex: 1 }]}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Pressable onPress={() => setShowAdvanced((p) => !p)} style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>
              {isTamil ? 'கூடுதல் விவரங்கள் (விருப்பம்)' : 'Additional Details (Optional)'}
            </Text>
            <ChevronDownIcon size={16} color="#164521" />
          </Pressable>

          {showAdvanced ? (
            <View style={{ gap: 12, marginTop: 6 }}>
              <Text style={styles.label}>{isTamil ? 'வேலை வகை' : 'Employment Type'}</Text>
              <View style={styles.pillRow}>
                {EMPLOYMENT_TYPES.map((et) => {
                  const sel = employmentType === et.key;
                  return (
                    <Pressable
                      key={et.key}
                      onPress={() => setEmploymentType(et.key)}
                      style={[styles.pill, sel && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                        {isTamil ? et.ta : et.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>{isTamil ? 'வழக்கமான கூலி ₹' : 'Default Wage (₹)'}</Text>
              <TextInput
                value={defaultWage}
                onChangeText={setDefaultWage}
                keyboardType="decimal-pad"
                placeholder="e.g., 600"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />

              <View style={styles.pillRow}>
                {WAGE_UNITS.map((wu) => {
                  const sel = wageUnit === wu.key;
                  return (
                    <Pressable
                      key={wu.key}
                      onPress={() => setWageUnit(wu.key)}
                      style={[styles.pill, sel && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                        {isTamil ? wu.ta : wu.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.label}>{isTamil ? 'பணி வகை' : 'Type of Work'}</Text>
              <View style={styles.pillRow}>
                {WORK_TYPES.map((wt) => {
                  const sel = workType === wt;
                  return (
                    <Pressable
                      key={wt}
                      onPress={() => setWorkType(wt)}
                      style={[styles.pill, sel && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextActive]}>{wt}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {workType === 'Others' ? (
                <TextInput
                  value={customWorkType}
                  onChangeText={setCustomWorkType}
                  placeholder={isTamil ? 'பணி வகையைக் குறிப்பிடவும்' : 'Specify work type'}
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              ) : null}

              <Text style={styles.label}>{isTamil ? 'குறிப்புகள்' : 'Notes'}</Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={2}
                placeholder={isTamil ? 'கூடுதல் குறிப்பு...' : 'Optional notes...'}
                placeholderTextColor="#8B9887"
                style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
              />
            </View>
          ) : null}
        </View>

        <Pressable
          disabled={isSaving}
          onPress={handleSave}
          style={[styles.saveBtn, isSaving && { opacity: 0.65 }]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
              {isEditMode
                ? isTamil
                  ? 'தொழிலாளரைப் புதுப்பி'
                  : 'Update Worker'
                : isTamil
                  ? 'தொழிலாளரைச் சேமி'
                  : 'Save Worker'}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E9EFE5',
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  content: { padding: 16, gap: 14 },
  errorBox: {
    backgroundColor: '#FCECEC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F5C2C0',
  },
  errorText: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, color: '#B42318' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1E8DC',
    padding: 14,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  input: {
    borderWidth: 1,
    borderColor: '#D6E0D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: '#142A10',
    backgroundColor: '#FFFFFF',
  },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  ccBox: {
    borderWidth: 1,
    borderColor: '#D6E0D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#F8FAF6',
  },
  ccText: { fontFamily: 'Manrope_700Bold', fontSize: 14, color: '#142A10' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    backgroundColor: '#F8FAF6',
    minHeight: 40,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  pillTextActive: { color: '#FFFFFF' },
  saveBtn: {
    backgroundColor: '#164521',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 50,
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: 'Manrope_700Bold', fontSize: 15, color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
});
