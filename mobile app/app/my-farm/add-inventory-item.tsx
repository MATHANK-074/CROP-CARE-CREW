import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import {
  BackArrowIcon,
  ChevronDownIcon,
  OtherSuppliesIcon,
} from '../../components/inventory/InventoryIcons';
import {
  createInventoryItem,
  fetchInventoryItemDetail,
  updateInventoryItem,
} from '../../services/farmModulesService';

const CAT_SEEDS = require('../../assets/images/inventory/seeds.webp');
const CAT_FERTILIZERS = require('../../assets/images/inventory/fertilizers.webp');
const CAT_PESTICIDES = require('../../assets/images/inventory/crop-protection.webp');
const CAT_ORGANIC = require('../../assets/images/inventory/organic-inputs.webp');
const CAT_EQUIPMENT = require('../../assets/images/inventory/farm-equipment.webp');
const CAT_OTHER = require('../../assets/images/inventory/other-supplies.webp');

const CATEGORIES = [
  { key: 'seed', en: 'Seeds', ta: 'விதைகள்', image: CAT_SEEDS },
  { key: 'fertilizer', en: 'Fertilizers', ta: 'உரங்கள்', image: CAT_FERTILIZERS },
  { key: 'pesticide', en: 'Crop Protection', ta: 'பயிர் பாதுகாப்பு', image: CAT_PESTICIDES },
  { key: 'organic', en: 'Organic', ta: 'இயற்கை', image: CAT_ORGANIC },
  { key: 'equipment', en: 'Equipment', ta: 'கருவிகள்', image: CAT_EQUIPMENT },
  { key: 'other', en: 'Others', ta: 'மற்றவை', image: CAT_OTHER },
] as const;

const UNITS = [
  'kg',
  'g',
  'litre',
  'ml',
  'bags',
  'packets',
  'bottles',
  'pieces',
  'tonnes',
  'quintals',
  'custom',
] as const;

const CONDITIONS = [
  { key: 'good', en: 'Good', ta: 'நல்ல நிலை' },
  { key: 'needs_repair', en: 'Needs Repair', ta: 'பழுது தேவை' },
  { key: 'retired', en: 'Retired', ta: 'பயன்பாட்டில் இல்லை' },
] as const;

export default function AddInventoryItemScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    farmId?: string;
    category?: string;
    itemId?: string;
  }>();
  const { session, isAuthenticated } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(
    () => (params.farmId ? farms.find((f) => f.farmId === params.farmId) : null) || activeFarm,
    [activeFarm, farms, params.farmId]
  );

  const isEditMode = Boolean(params.itemId);
  const [category, setCategory] = useState<string>(params.category || 'fertilizer');
  const [customCategory, setCustomCategory] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<string>('kg');
  const [customUnit, setCustomUnit] = useState('');
  const [minThreshold, setMinThreshold] = useState('');
  const [equipmentCondition, setEquipmentCondition] = useState<'good' | 'needs_repair' | 'retired'>('good');

  const [isNewPurchase, setIsNewPurchase] = useState(false);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [addToExpenses, setAddToExpenses] = useState(true);

  const [showAdvanced, setShowAdvanced] = useState(isEditMode);
  const [brand, setBrand] = useState('');
  const [variety, setVariety] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState<string | undefined>(undefined);

  const [isLoadingEdit, setIsLoadingEdit] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const idemKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!session || !targetFarm || !params.itemId) return;
    fetchInventoryItemDetail(session, targetFarm.farmId, params.itemId)
      .then((res) => {
        if (!active || !res.ok || !res.data?.item) return;
        const it = res.data.item;
        setCategory(it.category || 'other');
        setCustomCategory(it.customCategory || '');
        setName(it.name || '');
        setQuantity(String(it.quantity ?? ''));
        setUnit(it.customUnit ? 'custom' : it.unit || 'kg');
        setCustomUnit(it.customUnit || '');
        if (it.minStockThreshold != null) setMinThreshold(String(it.minStockThreshold));
        if (it.equipmentCondition) setEquipmentCondition(it.equipmentCondition);
        setBrand(it.brand || '');
        setVariety(it.variety || '');
        setSupplierName(it.supplierName || '');
        setSupplierPhone(it.supplierPhone || '');
        setBatchNumber(it.batchNumber || '');
        setExpiryDate(it.expiryDate ? it.expiryDate.slice(0, 10) : '');
        setStorageLocation(it.storageLocation || '');
        setNotes(it.notes || '');
        setExpectedUpdatedAt(it.updatedAt);
      })
      .finally(() => {
        if (active) setIsLoadingEdit(false);
      });
    return () => {
      active = false;
    };
  }, [params.itemId, session?.user.id, targetFarm?.farmId]);

  const handleSave = async () => {
    if (!session || !targetFarm || isSaving) return;
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(isTamil ? 'பொருளின் பெயரை உள்ளிடவும்.' : 'Item name is required.');
      return;
    }
    if (category === 'other' && !customCategory.trim()) {
      setErrorMsg(isTamil ? 'தனிப்பயன் வகையைக் குறிப்பிடவும்.' : 'Please specify the custom category name.');
      return;
    }
    if (unit === 'custom' && !customUnit.trim()) {
      setErrorMsg(isTamil ? 'தனிப்பயன் அலகைக் குறிப்பிடவும்.' : 'Please specify the custom unit.');
      return;
    }

    const qtyNum = quantity.trim() ? Number(quantity) : 0;
    if (!isEditMode && (!Number.isFinite(qtyNum) || qtyNum < 0)) {
      setErrorMsg(isTamil ? 'சரியான அளவை உள்ளிடவும்.' : 'Enter a valid non-negative quantity.');
      return;
    }

    const minNum = minThreshold.trim() ? Number(minThreshold) : null;
    if (minThreshold.trim() && (!Number.isFinite(minNum) || (minNum ?? 0) < 0)) {
      setErrorMsg(isTamil ? 'சரியான குறைந்தபட்ச அளவை உள்ளிடவும்.' : 'Enter a valid minimum stock threshold.');
      return;
    }

    const priceNum = purchasePrice.trim() ? Number(purchasePrice) : null;
    if (!isEditMode && purchasePrice.trim() && (!Number.isFinite(priceNum) || (priceNum ?? 0) < 0)) {
      setErrorMsg(isTamil ? 'சரியான விலையை உள்ளிடவும்.' : 'Enter a valid purchase price.');
      return;
    }

    if (expiryDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) {
      setErrorMsg(isTamil ? 'சரியான காலாவதி தேதியை உள்ளிடவும் (YYYY-MM-DD).' : 'Enter expiry date as YYYY-MM-DD.');
      return;
    }

    if (!idemKeyRef.current) {
      idemKeyRef.current = `idem-inv-${targetFarm.farmId}-${Date.now()}`;
    }

    setIsSaving(true);
    const res =
      isEditMode && params.itemId
        ? await updateInventoryItem(session, targetFarm.farmId, params.itemId, {
            name: trimmedName,
            customCategory: category === 'other' ? customCategory.trim() : '',
            brand: brand.trim(),
            variety: variety.trim(),
            minStockThreshold: minNum,
            supplierName: supplierName.trim(),
            supplierPhone: supplierPhone.trim(),
            batchNumber: batchNumber.trim(),
            expiryDate: expiryDate.trim() || null,
            storageLocation: storageLocation.trim(),
            equipmentCondition: category === 'equipment' ? equipmentCondition : '',
            notes: notes.trim(),
            expectedUpdatedAt,
          })
        : await createInventoryItem(session, targetFarm.farmId, {
            category,
            customCategory: category === 'other' ? customCategory.trim() : '',
            name: trimmedName,
            brand: brand.trim(),
            variety: variety.trim(),
            quantity: qtyNum,
            unit,
            customUnit: unit === 'custom' ? customUnit.trim() : '',
            minStockThreshold: minNum,
            isNewPurchase,
            purchasePriceInr: priceNum,
            addToFarmExpenses: isNewPurchase && priceNum !== null && priceNum > 0 ? addToExpenses : false,
            purchaseDate: purchaseDate.trim() || undefined,
            supplierName: supplierName.trim(),
            supplierPhone: supplierPhone.trim(),
            batchNumber: batchNumber.trim(),
            expiryDate: expiryDate.trim() || null,
            storageLocation: storageLocation.trim(),
            equipmentCondition: category === 'equipment' ? equipmentCondition : '',
            notes: notes.trim(),
            idempotencyKey: idemKeyRef.current,
          });
    setIsSaving(false);

    if (!res.ok) {
      setErrorMsg(
        res.message ||
          (isTamil ? 'பொருளைச் சேமிக்க முடியவில்லை.' : 'Could not save inventory item.')
      );
      return;
    }

    Alert.alert(
      isTamil ? 'சரக்கு இருப்பு' : 'Inventory Saved',
      res.pendingSync
        ? isTamil
          ? 'இணையம் இணைந்ததும் தானாக ஒத்திசைக்கப்படும்.'
          : 'Saved offline — will sync automatically when online.'
        : isEditMode
          ? isTamil
            ? 'பொருள் விவரம் புதுப்பிக்கப்பட்டது.'
            : 'Inventory item updated.'
          : isTamil
            ? 'புதிய பொருள் இருப்பில் சேர்க்கப்பட்டது.'
            : 'Inventory item added successfully.'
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
                ? 'பொருள் விவரம் திருத்து'
                : 'Edit Inventory Item'
              : isTamil
                ? 'புதிய பொருள் சேர்க்க'
                : 'Add Inventory Item'}
          </Text>
          <Text style={styles.headerSub}>{targetFarm?.name || ''}</Text>
        </View>
      </View>

      {isLoadingEdit ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color="#164521" />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom + 92, 104) }]}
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
              <Text style={[styles.sectionTitle, isTamil && styles.tamilBold]}>
                {isTamil ? 'வகை தேர்வு *' : 'Item Category *'}
              </Text>
              <View style={styles.catGrid}>
                {CATEGORIES.map((c) => {
                  const sel = category === c.key;
                  return (
                    <Pressable
                      key={c.key}
                      onPress={() => setCategory(c.key)}
                      style={[styles.catTile, sel && styles.catTileActive]}
                    >
                      {c.image ? (
                        <Image source={c.image} style={styles.catImg} contentFit="cover" />
                      ) : (
                        <View style={styles.catIconFallback}>
                          <OtherSuppliesIcon size={26} color="#164521" />
                        </View>
                      )}
                      <Text
                        style={[styles.catLabel, sel && styles.catLabelActive]}
                        numberOfLines={1}
                      >
                        {isTamil ? c.ta : c.en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {category === 'other' ? (
                <View style={styles.fieldGap}>
                  <Text style={styles.label}>
                    {isTamil ? 'தனிப்பயன் வகை பெயர் *' : 'Custom Category Name *'}
                  </Text>
                  <TextInput
                    value={customCategory}
                    onChangeText={setCustomCategory}
                    placeholder={isTamil ? 'எ.கா. தார்பாய், கயிறு' : 'e.g., Tarpaulin, Twine, Mulch Sheet'}
                    placeholderTextColor="#8B9887"
                    style={styles.input}
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.label}>{isTamil ? 'பொருளின் பெயர் *' : 'Item Name *'}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={isTamil ? 'எ.கா. யூரியா, வெங்காய விதை' : 'e.g., Urea, Onion Seeds, Vermicompost'}
              placeholderTextColor="#8B9887"
              style={styles.input}
            />

            {!isEditMode ? (
              <>
                <Text style={styles.label}>{isTamil ? 'தொடக்க அளவு *' : 'Initial Quantity *'}</Text>
                <TextInput
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                  placeholder="e.g., 50"
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />

                <Text style={styles.label}>{isTamil ? 'அலகு' : 'Measurement Unit'}</Text>
                <View style={styles.pillRow}>
                  {UNITS.map((u) => {
                    const sel = unit === u;
                    return (
                      <Pressable
                        key={u}
                        onPress={() => setUnit(u)}
                        style={[styles.pill, sel && styles.pillActive]}
                      >
                        <Text style={[styles.pillText, sel && styles.pillTextActive]}>
                          {u === 'custom' ? (isTamil ? 'தனிப்பயன்' : 'Custom') : u}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {unit === 'custom' ? (
                  <TextInput
                    value={customUnit}
                    onChangeText={setCustomUnit}
                    placeholder={isTamil ? 'அலகை உள்ளிடவும்' : 'e.g., bundle, crate, 50kg-bag'}
                    placeholderTextColor="#8B9887"
                    style={styles.input}
                  />
                ) : null}
              </>
            ) : null}

            {category === 'equipment' ? (
              <>
                <Text style={styles.label}>{isTamil ? 'கருவி நிலை' : 'Equipment Condition'}</Text>
                <View style={styles.pillRow}>
                  {CONDITIONS.map((cond) => (
                    <Pressable
                      key={cond.key}
                      onPress={() => setEquipmentCondition(cond.key)}
                      style={[
                        styles.pill,
                        equipmentCondition === cond.key && styles.pillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          equipmentCondition === cond.key && styles.pillTextActive,
                        ]}
                      >
                        {isTamil ? cond.ta : cond.en}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>
                  {isTamil ? 'குறைந்தபட்ச இருப்பு எச்சரிக்கை (விருப்பம்)' : 'Minimum Stock Threshold (Optional)'}
                </Text>
                <TextInput
                  value={minThreshold}
                  onChangeText={setMinThreshold}
                  keyboardType="decimal-pad"
                  placeholder={isTamil ? 'எ.கா. 10' : 'e.g., 10 (leave blank for no alert)'}
                  placeholderTextColor="#8B9887"
                  style={styles.input}
                />
              </>
            )}
          </View>

          {!isEditMode ? (
            <View style={styles.card}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>
                    {isTamil ? 'இது புதிய கொள்முதலா?' : 'Is this a new purchase?'}
                  </Text>
                  <Text style={styles.helperText}>
                    {isTamil
                      ? 'தொடக்க இருப்பிற்கு செலவுப் பதிவு உருவாக்கப்படாது.'
                      : 'Opening stock without a purchase will not create a farm expense.'}
                  </Text>
                </View>
                <Switch
                  value={isNewPurchase}
                  onValueChange={setIsNewPurchase}
                  trackColor={{ false: '#D0D7CE', true: '#164521' }}
                />
              </View>

              {isNewPurchase ? (
                <View style={styles.fieldGap}>
                  <Text style={styles.label}>
                    {isTamil ? 'மொத்த கொள்முதல் விலை (₹)' : 'Total Purchase Price (₹)'}
                  </Text>
                  <TextInput
                    value={purchasePrice}
                    onChangeText={setPurchasePrice}
                    keyboardType="decimal-pad"
                    placeholder="e.g., 1200"
                    placeholderTextColor="#8B9887"
                    style={styles.input}
                  />
                  {purchasePrice.trim() && Number(purchasePrice) > 0 ? (
                    <View style={styles.switchRow}>
                      <Text style={styles.helperText}>
                        {isTamil ? 'பண்ணைச் செலவில் தானாகச் சேர்க்கவும்' : 'Add purchase to Farm Expenses'}
                      </Text>
                      <Switch
                        value={addToExpenses}
                        onValueChange={setAddToExpenses}
                        trackColor={{ false: '#D0D7CE', true: '#164521' }}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.card}>
            <Pressable onPress={() => setShowAdvanced((p) => !p)} style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                {isTamil ? 'கூடுதல் விவரங்கள் (விருப்பம்)' : 'Additional Details (Optional)'}
              </Text>
              <ChevronDownIcon size={16} color="#164521" />
            </Pressable>

            {showAdvanced ? (
              <View style={styles.fieldGap}>
                <View style={styles.row2}>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'பிராண்ட்' : 'Brand'}</Text>
                    <TextInput value={brand} onChangeText={setBrand} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'ரகம்' : 'Variety'}</Text>
                    <TextInput value={variety} onChangeText={setVariety} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                </View>

                {!isEditMode ? (
                  <>
                    <Text style={styles.label}>{isTamil ? 'கொள்முதல் தேதி' : 'Purchase Date'}</Text>
                    <TextInput value={purchaseDate} onChangeText={setPurchaseDate} placeholder="YYYY-MM-DD" placeholderTextColor="#8B9887" style={styles.input} />
                  </>
                ) : null}

                <View style={styles.row2}>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'விற்பனையாளர்' : 'Supplier Name'}</Text>
                    <TextInput value={supplierName} onChangeText={setSupplierName} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.label}>{isTamil ? 'தொலைபேசி' : 'Supplier Phone'}</Text>
                    <TextInput value={supplierPhone} onChangeText={setSupplierPhone} keyboardType="phone-pad" placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                  </View>
                </View>

                {category !== 'equipment' ? (
                  <View style={styles.row2}>
                    <View style={styles.col}>
                      <Text style={styles.label}>{isTamil ? 'தொகுப்பு எண்' : 'Batch No.'}</Text>
                      <TextInput value={batchNumber} onChangeText={setBatchNumber} placeholder="Optional" placeholderTextColor="#8B9887" style={styles.input} />
                    </View>
                    <View style={styles.col}>
                      <Text style={styles.label}>{isTamil ? 'காலாவதி தேதி' : 'Expiry (YYYY-MM-DD)'}</Text>
                      <TextInput value={expiryDate} onChangeText={setExpiryDate} placeholder="YYYY-MM-DD" placeholderTextColor="#8B9887" style={styles.input} />
                    </View>
                  </View>
                ) : null}

                <Text style={styles.label}>{isTamil ? 'சேமிப்பு இடம்' : 'Storage Location'}</Text>
                <TextInput value={storageLocation} onChangeText={setStorageLocation} placeholder="e.g., Main Shed, Shelf 2" placeholderTextColor="#8B9887" style={styles.input} />

                <Text style={styles.label}>{isTamil ? 'குறிப்புகள்' : 'Notes'}</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  numberOfLines={2}
                  placeholder="Optional notes..."
                  placeholderTextColor="#8B9887"
                  style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}

      <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom + 10, 14) }]}>
        <Pressable
          disabled={isSaving || isLoadingEdit}
          onPress={handleSave}
          style={[styles.saveBtn, (isSaving || isLoadingEdit) && { opacity: 0.65 }]}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.saveBtnText, isTamil && styles.tamilBold]}>
              {isEditMode
                ? isTamil
                  ? 'மாற்றங்களைச் சேமி'
                  : 'Update Item'
                : isTamil
                  ? 'பொருளைச் சேமி'
                  : 'Save Inventory Item'}
            </Text>
          )}
        </Pressable>
      </View>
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
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Sora_700Bold', fontSize: 18, color: '#142A10' },
  headerSub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052' },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
  sectionTitle: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catTile: {
    width: '31.5%',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E3E9DF',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    paddingBottom: 6,
  },
  catTileActive: { borderColor: '#164521', backgroundColor: '#EDF6E5' },
  catImg: { width: '100%', height: 54 },
  catIconFallback: {
    width: '100%',
    height: 54,
    backgroundColor: '#F3F7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11.5,
    color: '#2B3E26',
    marginTop: 5,
    paddingHorizontal: 3,
  },
  catLabelActive: { color: '#164521' },
  fieldGap: { gap: 10, marginTop: 4 },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#2B3E26' },
  helperText: { fontFamily: 'Manrope_500Medium', fontSize: 12, color: '#536052', flex: 1 },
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
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DCE5D7',
    backgroundColor: '#F8FAF6',
    minHeight: 40,
    justifyContent: 'center',
  },
  pillActive: { backgroundColor: '#164521', borderColor: '#164521' },
  pillText: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#2B3E26' },
  pillTextActive: { color: '#FFFFFF' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 5 },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E9EFE5',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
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
