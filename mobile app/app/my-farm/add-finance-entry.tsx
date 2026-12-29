import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { BackArrowIcon, PlusIcon, SearchIcon } from '../../components/finances/FinanceIcons';
import {
  createFinanceEntry,
  createWageRecord,
  fetchCultivations,
  fetchFinances,
  fetchWorkers,
  getCachedFinances,
  getCachedWorkers,
  updateFinanceEntry,
  type CultivationCycle,
  type FarmWorker,
} from '../../services/farmModulesService';

type EntryType = 'income' | 'expense' | 'labour';
export const LAST_REGISTERED_WORKER_KEY = '@krishiguard/last_registered_worker_v1';

const EXPENSE_CATEGORIES = [
  { key: 'fertilizer', en: 'Fertilizer', ta: 'உரம்' },
  { key: 'seeds', en: 'Seeds', ta: 'விதைகள்' },
  { key: 'irrigation', en: 'Irrigation', ta: 'நீர்ப்பாசனம்' },
  { key: 'pesticide', en: 'Pesticides', ta: 'பூச்சிக்கொல்லி' },
  { key: 'equipment', en: 'Machinery', ta: 'இயந்திரம்' },
  { key: 'other', en: 'Others', ta: 'மற்றவை' },
] as const;

export default function AddFinanceEntryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    farmId?: string;
    type?: string;
    cycleId?: string;
    entryId?: string;
    workerId?: string;
  }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const isEditMode = Boolean(params.entryId);
  const initialType: EntryType =
    params.type === 'income' || params.type === 'labour' ? params.type : 'expense';

  const [entryType, setEntryType] = useState<EntryType>(initialType);
  const [category, setCategory] = useState<string>(
    initialType === 'income' ? 'harvest_sale' : initialType === 'labour' ? 'labour' : 'fertilizer'
  );
  const [customCategory, setCustomCategory] = useState('');
  const [suggestedCustomCats, setSuggestedCustomCats] = useState<string[]>([]);

  const [amount, setAmount] = useState('');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState(params.cycleId || '');

  // Labour fields
  const [workers, setWorkers] = useState<FarmWorker[]>([]);
  const [workerSearch, setWorkerSearch] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(params.workerId || '');
  const [isGeneralLabour, setIsGeneralLabour] = useState(false);
  const [activity, setActivity] = useState('');
  const [workerCount, setWorkerCount] = useState('');
  const [hoursWorked, setHoursWorked] = useState('');
  const [description, setDescription] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  const loadContextData = useCallback(async () => {
    if (!session || !targetFarm) return;
    const [cachedFin, cachedW] = await Promise.all([
      getCachedFinances(session.user.id, targetFarm.farmId),
      getCachedWorkers(session.user.id, targetFarm.farmId),
    ]);
    if (cachedFin?.customCategories) setSuggestedCustomCats(cachedFin.customCategories);
    if (cachedW) setWorkers(cachedW);

    const [cycRes, finRes, wRes] = await Promise.all([
      fetchCultivations(session, targetFarm.farmId),
      fetchFinances(session, targetFarm.farmId),
      fetchWorkers(session, targetFarm.farmId),
    ]);

    if (cycRes.ok && cycRes.data?.cycles) {
      setCycles(cycRes.data.cycles.filter((c) => c.status === 'active' || c.status === 'harvesting'));
    }
    if (finRes.ok && finRes.data) {
      if (finRes.data.customCategories) setSuggestedCustomCats(finRes.data.customCategories);
      if (params.entryId) {
        const found = finRes.data.entries.find((e) => e.entryId === params.entryId);
        if (found) {
          setEntryType(found.type);
          setCategory(found.category);
          setCustomCategory(found.customCategory || '');
          setAmount(String(found.amountInr));
          setDate(found.date ? found.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
          setSelectedCycleId(found.cycleId || '');
          setDescription(found.description || '');
        }
      }
    }
    if (wRes.ok && wRes.data?.workers) {
      setWorkers(wRes.data.workers);
    }

    // Check if returning from Add Worker
    try {
      const rawNew = await AsyncStorage.getItem(LAST_REGISTERED_WORKER_KEY);
      if (rawNew) {
        const parsed = JSON.parse(rawNew) as { workerId?: string; defaultWage?: number | null; workType?: string };
        await AsyncStorage.removeItem(LAST_REGISTERED_WORKER_KEY);
        if (parsed.workerId) {
          setIsGeneralLabour(false);
          setSelectedWorkerId(parsed.workerId);
          if (parsed.defaultWage && !amount.trim()) {
            setAmount(String(parsed.defaultWage));
            setAmountPaidInput(String(parsed.defaultWage));
          }
          if (parsed.workType && !activity.trim()) setActivity(parsed.workType);
        }
      }
    } catch {
      // Ignore
    }
  }, [params.entryId, session?.user.id, targetFarm?.farmId]);

  useFocusEffect(
    useCallback(() => {
      loadContextData();
    }, [loadContextData])
  );

  useEffect(() => {
    if (params.workerId && workers.length > 0) {
      const w = workers.find((x) => x.workerId === params.workerId);
      if (w && w.defaultWage && !amount.trim()) {
        setAmount(String(w.defaultWage));
        setAmountPaidInput(String(w.defaultWage));
        if (!activity.trim()) setActivity(w.workType || '');
      }
    }
  }, [params.workerId, workers]);

  const selectedWorker = useMemo(
    () => workers.find((w) => w.workerId === selectedWorkerId) || null,
    [selectedWorkerId, workers]
  );

  const filteredWorkers = useMemo(() => {
    const q = workerSearch.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter(
      (w) => w.name.toLowerCase().includes(q) || (w.phone || '').toLowerCase().includes(q)
    );
  }, [workerSearch, workers]);

  const handleSelectWorker = (w: FarmWorker) => {
    setIsGeneralLabour(false);
    setSelectedWorkerId(w.workerId);
    if (w.defaultWage && !amount.trim()) {
      setAmount(String(w.defaultWage));
      setAmountPaidInput(String(w.defaultWage));
    }
    if (w.workType && !activity.trim()) {
      setActivity(w.customWorkType || w.workType);
    }
  };

  const handleSelectType = (next: EntryType) => {
    setEntryType(next);
    if (next === 'income') {
      setCategory('harvest_sale');
      setCustomCategory('');
    } else if (next === 'labour') {
      setCategory('labour');
      setCustomCategory('');
    } else {
      setCategory('fertilizer');
    }
  };

  const pendingPreview = useMemo(() => {
    const agreed = Number(amount) || 0;
    const paid = amountPaidInput.trim() ? Number(amountPaidInput) : agreed;
    return Math.max(0, Math.round((agreed - paid) * 100) / 100);
  }, [amount, amountPaidInput]);

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg(isTamil ? 'சரியான தொகையை உள்ளிடவும்.' : 'Please enter a valid positive amount.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setErrorMsg(isTamil ? 'சரியான தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter a valid date (YYYY-MM-DD).');
      return;
    }

    const trimmedCustom = customCategory.trim();
    if (entryType === 'expense' && category === 'other' && !trimmedCustom) {
      setErrorMsg(
        isTamil
          ? 'தயவுசெய்து செலவு வகையைக் குறிப்பிடவும்.'
          : 'Please specify the custom expense type.'
      );
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-fin-${targetFarm.farmId}-${Date.now()}`;
    }

    setIsSaving(true);

    // Registered worker wage flow -> WorkerWageRecord + automatic linked FarmFinanceEntry for amountPaid
    if (!isEditMode && entryType === 'labour' && !isGeneralLabour && selectedWorker) {
      const paidVal = amountPaidInput.trim() ? Number(amountPaidInput) : parsedAmount;
      if (!Number.isFinite(paidVal) || paidVal < 0 || paidVal > parsedAmount) {
        setIsSaving(false);
        setErrorMsg(
          isTamil
            ? 'செலுத்திய தொகை ஒப்புக்கொண்ட கூலியை விட அதிகமாக இருக்க முடியாது.'
            : 'Amount paid must be between 0 and agreed wage.'
        );
        return;
      }

      const linkedCrop = cycles.find((c) => c.cycleId === selectedCycleId);
      const res = await createWageRecord(session, targetFarm.farmId, {
        workerId: selectedWorker.workerId,
        workerName: selectedWorker.name,
        cycleId: selectedCycleId || null,
        cropName: linkedCrop?.cropName || '',
        workDate: date.trim(),
        activity: activity.trim() || selectedWorker.customWorkType || selectedWorker.workType,
        agreedWage: parsedAmount,
        amountPaid: paidVal,
        paymentDate: date.trim(),
        notes: description.trim(),
        idempotencyKey: idemKeyRef.current,
      });
      setIsSaving(false);

      if (!res.ok) {
        setErrorMsg(res.message || 'Could not save wage record.');
        return;
      }

      Alert.alert(
        isTamil ? 'கூலிப் பதிவு' : 'Wage Recorded',
        res.pendingSync
          ? t.home.syncPending
          : isTamil
            ? 'கூலி மற்றும் நிதிப் பதிவு சேமிக்கப்பட்டது.'
            : 'Wage record and linked cash expense saved.'
      );
      router.back();
      return;
    }

    // Standard Income / Expense (including customCategory) / General Group Labour
    const payload: Record<string, unknown> = {
      type: entryType,
      category,
      customCategory: entryType === 'expense' && category === 'other' ? trimmedCustom : '',
      amountInr: parsedAmount,
      date: date.trim(),
      cycleId: selectedCycleId || null,
      workerCount: entryType === 'labour' && workerCount.trim() ? Number(workerCount) : null,
      hoursWorked: entryType === 'labour' && hoursWorked.trim() ? Number(hoursWorked) : null,
      description: description.trim(),
      idempotencyKey: idemKeyRef.current,
    };

    const res =
      isEditMode && params.entryId
        ? await updateFinanceEntry(session, targetFarm.farmId, params.entryId, payload)
        : await createFinanceEntry(session, targetFarm.farmId, payload);
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(res.message || (isTamil ? 'பதிவைச் சேமிக்க முடியவில்லை.' : 'Could not save entry.'));
      return;
    }

    Alert.alert(
      isTamil ? 'நிதிப் பதிவு' : 'Entry Saved',
      res.pendingSync
        ? t.home.syncPending
        : isTamil
          ? 'நிதிப் பதிவு வெற்றிகரமாகச் சேமிக்கப்பட்டது.'
          : 'Financial entry saved successfully.'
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
                ? 'பதிவைத் திருத்து'
                : 'Edit Transaction'
              : entryType === 'income'
                ? isTamil
                  ? 'வரவு சேர்க்க'
                  : 'Add Income'
                : entryType === 'labour'
                  ? isTamil
                    ? 'கூலி சேர்க்க'
                    : 'Record Labour Wage'
                  : isTamil
                    ? 'செலவு சேர்க்க'
                    : 'Add Expense'}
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

        {!isEditMode ? (
          <View style={styles.card}>
            <Text style={styles.label}>{isTamil ? 'பதிவு வகை' : 'Transaction Type'}</Text>
            <View style={styles.pillRow}>
              {(
                [
                  { key: 'income', en: 'Income', ta: 'வரவு' },
                  { key: 'expense', en: 'Expense', ta: 'செலவு' },
                  { key: 'labour', en: 'Labour', ta: 'கூலி' },
                ] as const
              ).map((opt) => {
                const sel = entryType === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleSelectType(opt.key)}
                    style={[styles.pill, sel && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                      {isTamil ? opt.ta : opt.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {entryType === 'expense' ? (
          <View style={styles.card}>
            <Text style={styles.label}>{isTamil ? 'செலவு வகை' : 'Expense Category'}</Text>
            <View style={styles.pillRow}>
              {EXPENSE_CATEGORIES.map((c) => {
                const sel = category === c.key;
                return (
                  <Pressable
                    key={c.key}
                    onPress={() => {
                      setCategory(c.key);
                      if (c.key !== 'other') setCustomCategory('');
                    }}
                    style={[styles.pill, sel && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                      {isTamil ? c.ta : c.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {category === 'other' ? (
              <View style={styles.customBox}>
                <Text style={styles.label}>
                  {isTamil ? 'செலவு வகையைக் குறிப்பிடவும் *' : 'Specify Expense Type *'}
                </Text>
                <TextInput
                  value={customCategory}
                  onChangeText={setCustomCategory}
                  placeholder={
                    isTamil
                      ? 'எ.கா. போக்குவரத்து, நில வாடகை, டிராக்டர் பழுது'
                      : 'e.g. Transport, Land Rent, Equipment Repair'
                  }
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
                {suggestedCustomCats.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
                    {suggestedCustomCats.map((sc) => (
                      <Pressable
                        key={sc}
                        onPress={() => setCustomCategory(sc)}
                        style={[
                          styles.suggestChip,
                          customCategory.trim().toLowerCase() === sc.toLowerCase() && styles.suggestChipActive,
                        ]}
                      >
                        <Text style={styles.suggestChipText}>{sc}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Reusable Worker Selection for Labour */}
        {!isEditMode && entryType === 'labour' ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>
                {isTamil ? 'தொழிலாளரைத் தேர்ந்தெடுக்கவும்' : 'Select Registered Worker'}
              </Text>
              <Pressable
                onPress={() =>
                  router.push(
                    `/my-farm/add-worker?farmId=${encodeURIComponent(
                      targetFarm?.farmId || ''
                    )}&returnToWage=1` as never
                  )
                }
                style={styles.addWorkerMini}
              >
                <PlusIcon size={13} color="#164521" />
                <Text style={styles.addWorkerMiniText}>
                  {isTamil ? 'புதிய தொழிலாளர்' : 'Add New Worker'}
                </Text>
              </Pressable>
            </View>

            {workers.length > 3 ? (
              <View style={styles.searchWrap}>
                <SearchIcon size={15} color="#6A7866" />
                <TextInput
                  value={workerSearch}
                  onChangeText={setWorkerSearch}
                  placeholder={isTamil ? 'பெயர் அல்லது எண் தேடு...' : 'Search worker...'}
                  placeholderTextColor="#8B9887"
                  style={styles.searchField}
                />
              </View>
            ) : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
              <Pressable
                onPress={() => {
                  setIsGeneralLabour(true);
                  setSelectedWorkerId('');
                }}
                style={[styles.pill, isGeneralLabour && styles.pillActive]}
              >
                <Text style={[styles.pillText, isGeneralLabour && styles.pillTextActive]}>
                  {isTamil ? 'பொது குழு கூலி' : 'General / Group Labour'}
                </Text>
              </Pressable>
              {filteredWorkers.map((w) => {
                const sel = !isGeneralLabour && selectedWorkerId === w.workerId;
                return (
                  <Pressable
                    key={w.workerId}
                    onPress={() => handleSelectWorker(w)}
                    style={[styles.pill, sel && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                      {w.name}
                      {w.workType ? ` • ${w.workType}` : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {!isGeneralLabour && selectedWorker ? (
              <View style={styles.workerSelectedNote}>
                <Text style={styles.workerSelectedText}>
                  {selectedWorker.name}
                  {selectedWorker.defaultWage ? ` • Default ₹${selectedWorker.defaultWage}` : ''}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Amount & Date */}
        <View style={styles.card}>
          <Text style={styles.label}>
            {entryType === 'labour' && !isGeneralLabour && selectedWorker
              ? isTamil
                ? 'ஒப்புக்கொண்ட கூலி (₹) *'
                : 'Agreed Wage (₹) *'
              : isTamil
                ? 'தொகை (₹) *'
                : 'Amount (₹) *'}
          </Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="e.g., 600"
            placeholderTextColor="#8B9887"
            style={styles.amountInput}
          />

          {!isEditMode && entryType === 'labour' && !isGeneralLabour && selectedWorker ? (
            <>
              <Text style={styles.label}>
                {isTamil ? 'இப்போது செலுத்திய தொகை (₹)' : 'Amount Paid Now (₹)'}
              </Text>
              <TextInput
                value={amountPaidInput}
                onChangeText={setAmountPaidInput}
                keyboardType="decimal-pad"
                placeholder={amount ? amount : '0'}
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
              {pendingPreview > 0 ? (
                <Text style={styles.pendingNote}>
                  {isTamil ? 'நிலுவை கூலி: ' : 'Pending Wage (not recorded as cash expense until paid): '}
                  ₹{pendingPreview.toLocaleString('en-IN')}
                </Text>
              ) : null}

              <Text style={styles.label}>{isTamil ? 'வேலை / பணி' : 'Work Activity'}</Text>
              <TextInput
                value={activity}
                onChangeText={setActivity}
                placeholder="e.g., Onion Harvesting"
                placeholderTextColor="#8B9887"
                style={styles.input}
              />
            </>
          ) : null}

          <Text style={styles.label}>{isTamil ? 'தேதி *' : 'Date *'}</Text>
          <TextInput
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#8B9887"
            style={styles.input}
          />
        </View>

        {entryType === 'labour' && isGeneralLabour ? (
          <View style={styles.card}>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Text style={styles.smallLabel}>{isTamil ? 'ஆட்கள்' : 'Workers'}</Text>
                <TextInput
                  value={workerCount}
                  onChangeText={setWorkerCount}
                  keyboardType="number-pad"
                  placeholder="e.g. 4"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.smallLabel}>{isTamil ? 'மணி நேரம்' : 'Hours Worked'}</Text>
                <TextInput
                  value={hoursWorked}
                  onChangeText={setHoursWorked}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 8"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          {cycles.length > 0 ? (
            <>
              <Text style={styles.label}>
                {isTamil ? 'தொடர்புடைய பயிர் (விருப்பம்)' : 'Associated Crop (Optional)'}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
                <Pressable
                  onPress={() => setSelectedCycleId('')}
                  style={[styles.pill, selectedCycleId === '' && styles.pillActive]}
                >
                  <Text style={[styles.pillText, selectedCycleId === '' && styles.pillTextActive]}>
                    {isTamil ? 'பொது' : 'General'}
                  </Text>
                </Pressable>
                {cycles.map((c) => {
                  const sel = selectedCycleId === c.cycleId;
                  return (
                    <Pressable
                      key={c.cycleId}
                      onPress={() => setSelectedCycleId(c.cycleId)}
                      style={[styles.pill, sel && styles.pillActive]}
                    >
                      <Text style={[styles.pillText, sel && styles.pillTextActive]}>{c.cropName}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          <Text style={styles.label}>{isTamil ? 'விளக்கம் / குறிப்பு' : 'Description / Notes'}</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={2}
            placeholder={
              entryType === 'income'
                ? isTamil
                  ? 'எ.கா. வெங்காயம் விற்பனை'
                  : 'e.g., Onion harvest sale'
                : isTamil
                  ? 'குறிப்பு...'
                  : 'Optional notes...'
            }
            placeholderTextColor="#8B9887"
            style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
          />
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
                  ? 'மாற்றங்களைச் சேமி'
                  : 'Update Transaction'
                : isTamil
                  ? 'பதிவைச் சேமி'
                  : 'Save Transaction'}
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
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  smallLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11.5, color: '#536052' },
  amountInput: {
    borderWidth: 1,
    borderColor: '#CFE0C6',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontFamily: 'Sora_700Bold',
    fontSize: 20,
    color: '#142A10',
    backgroundColor: '#F9FBF7',
  },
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
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    backgroundColor: '#F8FAF6',
    minHeight: 42,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  pillTextActive: { color: '#FFFFFF' },
  customBox: { gap: 8, marginTop: 4 },
  suggestChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#EDF6E5',
    borderWidth: 1,
    borderColor: '#CFE4BE',
  },
  suggestChipActive: { borderColor: '#164521', backgroundColor: '#DCEFD0' },
  suggestChipText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  addWorkerMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  addWorkerMiniText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#164521' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  searchField: { flex: 1, fontFamily: 'Manrope_500Medium', fontSize: 13, color: '#142A10' },
  workerSelectedNote: {
    backgroundColor: '#F4F0FC',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  workerSelectedText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#7955C7' },
  pendingNote: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#E87924' },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 5 },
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
