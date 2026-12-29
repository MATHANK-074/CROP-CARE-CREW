import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../../components/profile/ProfileIcons';
import {
  DF_COLORS,
  PreviewModeBanner,
  getCategoryLabel,
  getPaymentStatusLabel,
} from '../../components/livestock/finance/DairyFinanceShared';
import { useLanguage } from '../../hooks';
import { useDairyFinance } from '../../hooks/useDairyFinance';
import { formatInr } from '../../services/dairyFinanceService';
import { fontFamilies } from '../../theme/typography';

export default function DairyFinanceDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { transactions, updateTransaction, deleteTransaction } = useDairyFinance();

  const tx = useMemo(
    () => transactions.find((t) => t.id === String(id || '')) || null,
    [transactions, id]
  );

  const [showEdit, setShowEdit] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAmt, setEditAmt] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isManual = !tx?.sourceModule || tx?.sourceModule === 'manual';

  const openSource = () => {
    if (!tx) return;
    if (tx.sourceModule === 'milk_sales' || tx.sourceModule === 'livestock_milk_sale') {
      router.push('/livestock/milk-sales' as any);
    } else if (tx.sourceModule === 'feed_inventory' || tx.sourceModule === 'livestock_feed_inventory') {
      router.push('/livestock/feed-inventory' as any);
    } else if (tx.sourceModule === 'cattle_health') {
      router.push('/livestock/health' as any);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/livestock/finance-history' as any);
          }}
          style={styles.backBtn}
        >
          <BackArrowIcon size={18} color={DF_COLORS.text} />
        </Pressable>
        <Text style={[styles.title, isTamil && styles.tamilBold]}>
          {isTamil ? 'பரிவர்த்தனை விவரம்' : 'Transaction Details'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }}>
        <PreviewModeBanner isTamil={isTamil} />

        {!tx ? (
          <View style={styles.card}>
            <Text style={styles.sub}>
              {isTamil ? 'பரிவர்த்தனை கிடைக்கவில்லை.' : 'Transaction record not found.'}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.badge}>
                {tx.type === 'income' ? (isTamil ? 'வருமானம்' : 'INCOME') : isTamil ? 'செலவு' : 'EXPENSE'}
              </Text>
              <Text style={styles.txTitle}>{tx.title}</Text>
              <Text
                style={[
                  styles.bigAmt,
                  { color: tx.type === 'income' ? DF_COLORS.incomeGreen : DF_COLORS.expenseRed },
                ]}
              >
                {tx.type === 'income' ? '+' : '-'} {formatInr(tx.totalAmountInr)}
              </Text>

              <View style={styles.row}>
                <Text style={styles.k}>{isTamil ? 'பெற்ற / செலுத்திய தொகை' : tx.type === 'income' ? 'Received' : 'Paid'}</Text>
                <Text style={styles.v}>{formatInr(tx.settledAmountInr)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.k}>{isTamil ? 'நிலுவைத் தொகை' : 'Outstanding'}</Text>
                <Text style={styles.v}>{formatInr(tx.outstandingAmountInr)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.k}>{isTamil ? 'நிலை' : 'Status'}</Text>
                <Text style={styles.v}>{getPaymentStatusLabel(tx.paymentStatus, isTamil)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.k}>{isTamil ? 'வகை' : 'Category'}</Text>
                <Text style={styles.v}>{getCategoryLabel(tx.category, isTamil)}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.k}>{isTamil ? 'தேதி' : 'Date'}</Text>
                <Text style={styles.v}>{tx.date}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.k}>{tx.type === 'income' ? (isTamil ? 'வாங்குபவர்' : 'Buyer') : (isTamil ? 'விற்பனையாளர்' : 'Supplier')}</Text>
                <Text style={styles.v}>{tx.partyName}</Text>
              </View>
              {tx.paymentMethod ? (
                <View style={styles.row}>
                  <Text style={styles.k}>{isTamil ? 'முறை' : 'Payment Method'}</Text>
                  <Text style={styles.v}>{tx.paymentMethod.toUpperCase()}</Text>
                </View>
              ) : null}
              {tx.cattleName ? (
                <View style={styles.row}>
                  <Text style={styles.k}>{isTamil ? 'மாடு' : 'Cattle'}</Text>
                  <Text style={styles.v}>{tx.cattleName} {tx.cattleTagId ? `(${tx.cattleTagId})` : ''}</Text>
                </View>
              ) : null}
              <View style={styles.row}>
                <Text style={styles.k}>{isTamil ? 'மூலம்' : 'Source Module'}</Text>
                <Text style={styles.v}>{tx.sourceModule}</Text>
              </View>
              {tx.notes ? (
                <Text style={[styles.sub, { marginTop: 4 }]}>
                  {isTamil ? 'குறிப்பு' : 'Notes'}: {tx.notes}
                </Text>
              ) : null}
            </View>

            {tx.payments.length > 0 ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>{isTamil ? 'பணம் பெற்ற வரலாறு' : 'Payment History'}</Text>
                {tx.payments.map((p) => (
                  <View key={p.paymentId} style={styles.row}>
                    <Text style={styles.k}>
                      {p.paymentDate} {p.paymentMethod ? `(${p.paymentMethod})` : ''}
                    </Text>
                    <Text style={styles.v}>{formatInr(p.amountInr)}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {!isManual ? (
              <View style={styles.card}>
                <Text style={styles.sub}>
                  {isTamil
                    ? 'இது இணைக்கப்பட்ட தொகுதிப் பதிவு என்பதால் நேரடியாக மாற்றவோ நீக்கவோ முடியாது.'
                    : 'This record is linked to another module and cannot be edited or deleted directly.'}
                </Text>
                <Pressable onPress={openSource} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>
                    {isTamil ? 'மூலப் பிரிவைத் திற →' : 'Open Source Module →'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  onPress={() => {
                    setEditTitle(tx.title);
                    setEditAmt(String(tx.totalAmountInr));
                    setEditNotes(tx.notes || '');
                    setEditError('');
                    setShowEdit(true);
                  }}
                  style={[styles.secondaryBtn, { flex: 1 }]}
                >
                  <Text style={styles.secondaryBtnText}>{isTamil ? 'திருத்து' : 'Edit Record'}</Text>
                </Pressable>
                <Pressable onPress={() => setConfirmDelete(true)} style={[styles.dangerBtn, { flex: 1 }]}>
                  <Text style={styles.dangerBtnText}>{isTamil ? 'நீக்கு' : 'Delete'}</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <Modal visible={showEdit} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>{isTamil ? 'பதிவைத் திருத்து' : 'Edit Preview Record'}</Text>
            <TextInput style={styles.input} value={editTitle} onChangeText={setEditTitle} placeholder="Title" />
            <TextInput
              style={styles.input}
              value={editAmt}
              onChangeText={(t) => setEditAmt(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Amount"
            />
            <TextInput style={styles.input} value={editNotes} onChangeText={setEditNotes} placeholder="Notes" />
            {editError ? <Text style={{ color: DF_COLORS.expenseRed, fontSize: 12 }}>{editError}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setShowEdit(false)} style={styles.cancelBtn}>
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!tx) return;
                  const amt = Number(editAmt.trim());
                  if (!editTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
                    setEditError(isTamil ? 'சரியான தலைப்பும் தொகையும் தேவை.' : 'Valid title and positive amount required.');
                    return;
                  }
                  await updateTransaction(tx.id, { title: editTitle, totalAmountInr: amt, notes: editNotes });
                  setShowEdit(false);
                }}
                style={styles.saveBtn}
              >
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>{isTamil ? 'சேமி' : 'Save'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={confirmDelete} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>{isTamil ? 'நீக்கத்தை உறுதிப்படுத்தவும்' : 'Confirm Removal'}</Text>
            <Text style={styles.sub}>
              {isTamil
                ? 'இந்த முன்னோட்டப் பதிவை நீக்க விரும்புகிறீர்களா?'
                : 'Remove this manual preview record?'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setConfirmDelete(false)} style={styles.cancelBtn}>
                <Text>{isTamil ? 'ரத்து' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!tx) return;
                  await deleteTransaction(tx.id);
                  setConfirmDelete(false);
                  if (router.canGoBack()) router.back();
                  else router.replace('/livestock/finance-history' as any);
                }}
                style={[styles.saveBtn, { backgroundColor: DF_COLORS.expenseRed }]}
              >
                <Text style={{ color: '#FFF', fontFamily: fontFamilies.bodySemiBold }}>{isTamil ? 'நீக்கு' : 'Remove'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: DF_COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: DF_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: DF_COLORS.text },
  tamilBold: { fontFamily: fontFamilies.tamilBold },
  sub: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: DF_COLORS.sub },
  card: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 14, padding: 14, gap: 8 },
  badge: { alignSelf: 'flex-start', fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: DF_COLORS.forest, backgroundColor: DF_COLORS.softGreen, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  txTitle: { fontFamily: fontFamilies.displayBold, fontSize: 18, color: DF_COLORS.text },
  bigAmt: { fontFamily: fontFamilies.displayBold, fontSize: 24 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderTopWidth: 1, borderTopColor: '#F3F5F2' },
  k: { fontFamily: fontFamilies.bodyMedium, fontSize: 12.5, color: DF_COLORS.sub },
  v: { fontFamily: fontFamilies.bodySemiBold, fontSize: 12.5, color: DF_COLORS.text },
  sectionTitle: { fontFamily: fontFamilies.displayBold, fontSize: 15, color: DF_COLORS.text },
  primaryBtn: { backgroundColor: DF_COLORS.action, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  primaryBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: '#FFF' },
  secondaryBtn: { backgroundColor: DF_COLORS.softGreen, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: DF_COLORS.forest },
  dangerBtn: { backgroundColor: DF_COLORS.expenseBg, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  dangerBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, color: DF_COLORS.expenseRed },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, gap: 10 },
  input: { borderWidth: 1, borderColor: DF_COLORS.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#F3F5F2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  saveBtn: { flex: 1, backgroundColor: DF_COLORS.action, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
});
