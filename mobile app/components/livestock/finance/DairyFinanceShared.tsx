import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fontFamilies } from '../../../theme/typography';
import type {
  DairyExpenseCategory,
  DairyIncomeCategory,
  FinanceCategory,
  PaymentStatus,
} from '../../../types/dairyFinance';

export const DF_COLORS = {
  forest: '#164521',
  action: '#08752B',
  softGreen: '#EDF6E5',
  bg: '#FFFFFF',
  cream: '#FAFBF9',
  text: '#142A10',
  sub: '#536052',
  border: '#E2E8DF',
  incomeGreen: '#16803C',
  incomeBg: '#ECF7E8',
  expenseRed: '#C83D3D',
  expenseOrange: '#E87924',
  expenseBg: '#FDECE8',
  surplusBlue: '#1D4ED8',
  surplusBg: '#EBF5FC',
  pendingAmber: '#B45309',
  pendingBg: '#FEF6DF',
};

export const INCOME_CATEGORIES: Array<{ id: DairyIncomeCategory; en: string; ta: string }> = [
  { id: 'milk_sales', en: 'Milk Sales', ta: 'பால் விற்பனை' },
  { id: 'cattle_sales', en: 'Cattle Sales', ta: 'மாடு விற்பனை' },
  { id: 'manure_sales', en: 'Manure Sales', ta: 'எரு விற்பனை' },
  { id: 'subsidies', en: 'Govt. Subsidies', ta: 'அரசு மானியம்' },
  { id: 'other_income', en: 'Other Income', ta: 'மற்ற வருமானம்' },
];

export const EXPENSE_CATEGORIES: Array<{ id: DairyExpenseCategory; en: string; ta: string }> = [
  { id: 'feed_fodder', en: 'Feed & Fodder', ta: 'தீவனம் & பசுந்தீவனம்' },
  { id: 'veterinary', en: 'Veterinary Care', ta: 'கால்நடை மருத்துவம்' },
  { id: 'medicines', en: 'Medicines', ta: 'மருந்துகள்' },
  { id: 'vaccination', en: 'Vaccination', ta: 'தடுப்பூசி' },
  { id: 'labour', en: 'Labour', ta: 'தொழிலாளர் கூலி' },
  { id: 'breeding_ai', en: 'Breeding & AI', ta: 'இனப்பெருக்கம் / AI' },
  { id: 'water_electricity', en: 'Water & Electricity', ta: 'தண்ணீர் & மின்சாரம்' },
  { id: 'cattle_purchase', en: 'Cattle Purchase', ta: 'மாடு வாங்குதல்' },
  { id: 'shed_maintenance', en: 'Shed Maintenance', ta: 'கொட்டகை பராமரிப்பு' },
  { id: 'transport', en: 'Transport', ta: 'போக்குவரத்து' },
  { id: 'equipment', en: 'Equipment', ta: 'உபகரணங்கள்' },
  { id: 'other_expenses', en: 'Other Expenses', ta: 'மற்ற செலவுகள்' },
];

export function getCategoryLabel(cat: FinanceCategory, isTamil: boolean): string {
  const found =
    INCOME_CATEGORIES.find((c) => c.id === cat) ||
    EXPENSE_CATEGORIES.find((c) => c.id === cat);
  if (!found) return cat;
  return isTamil ? found.ta : found.en;
}

export function getPaymentStatusLabel(status: PaymentStatus, isTamil: boolean): string {
  switch (status) {
    case 'received':
      return isTamil ? 'பெறப்பட்டது' : 'Received';
    case 'partially_received':
      return isTamil ? 'பகுதி பெறப்பட்டது' : 'Partially Received';
    case 'pending':
      return isTamil ? 'நிலுவையில்' : 'Pending';
    case 'paid':
      return isTamil ? 'செலுத்தப்பட்டது' : 'Paid';
    case 'partially_paid':
      return isTamil ? 'பகுதி செலுத்தப்பட்டது' : 'Partially Paid';
    case 'unpaid':
      return isTamil ? 'செலுத்தப்படாதது' : 'Unpaid';
    default:
      return status;
  }
}

export function CategoryIcon({
  category,
  size = 18,
  color = DF_COLORS.action,
}: {
  category: FinanceCategory;
  size?: number;
  color?: string;
}) {
  if (category === 'milk_sales') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d="M9 3h6l1 4H8l1-4Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        <Path d="M7 7h10l1 13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L7 7Z" stroke={color} strokeWidth="2" />
      </Svg>
    );
  }
  if (category === 'veterinary' || category === 'medicines' || category === 'vaccination') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      </Svg>
    );
  }
  if (category === 'water_electricity') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d="M13 2L4 14h7l-1 8 9-12h-7l1-8Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="8" stroke={color} strokeWidth="2" />
      <Path d="M12 8v8M9 11h6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function PreviewModeBanner({
  isTamil,
  isCached = false,
  pendingSyncCount = 0,
}: {
  isTamil: boolean;
  isCached?: boolean;
  pendingSyncCount?: number;
  onResetEmpty?: () => void;
  onRestoreDemo?: () => void;
}) {
  if (!isCached && pendingSyncCount === 0) return null;
  return (
    <View style={styles.previewBanner}>
      <Text style={[styles.previewText, isTamil && styles.tamilText]}>
        {isCached
          ? isTamil
            ? 'ஆஃப்லைன் சேமிக்கப்பட்ட நிதித் தரவு'
            : 'Showing offline cached financial records'
          : isTamil
            ? `${pendingSyncCount} பதிவுகள் ஒத்திசைக்கக் காத்திருக்கின்றன`
            : `${pendingSyncCount} pending record(s) awaiting sync`}
      </Text>
    </View>
  );
}

export function DualTrendChart({
  points,
  isTamil,
}: {
  points: Array<{ label: string; income: number; expense: number }>;
  isTamil: boolean;
}) {
  const w = 280;
  const h = 110;
  const pad = 14;

  if (points.length === 0) {
    return (
      <View style={styles.emptyChart}>
        <Text style={styles.emptyChartText}>
          {isTamil ? 'வரைபடத்திற்குப் போதுமான தரவு இல்லை.' : 'Not enough data to display trend.'}
        </Text>
      </View>
    );
  }

  const maxVal = Math.max(1000, ...points.flatMap((p) => [p.income, p.expense]));
  const stepX = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;

  const incCoords = points.map((p, i) => ({
    x: points.length > 1 ? pad + i * stepX : w / 2,
    y: h - pad - (p.income / maxVal) * (h - pad * 2),
  }));
  const expCoords = points.map((p, i) => ({
    x: points.length > 1 ? pad + i * stepX : w / 2,
    y: h - pad - (p.expense / maxVal) * (h - pad * 2),
  }));

  const incD = incCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const expD = expCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');

  return (
    <View>
      <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`}>
        {incCoords.length > 1 ? (
          <Path d={incD} stroke={DF_COLORS.incomeGreen} strokeWidth="2.4" fill="none" />
        ) : null}
        {expCoords.length > 1 ? (
          <Path d={expD} stroke={DF_COLORS.expenseOrange} strokeWidth="2.4" fill="none" />
        ) : null}
        {incCoords.map((c, i) => (
          <Circle key={`i_${i}`} cx={c.x} cy={c.y} r="3.4" fill="#FFF" stroke={DF_COLORS.incomeGreen} strokeWidth="2" />
        ))}
        {expCoords.map((c, i) => (
          <Circle key={`e_${i}`} cx={c.x} cy={c.y} r="3.4" fill="#FFF" stroke={DF_COLORS.expenseOrange} strokeWidth="2" />
        ))}
      </Svg>
      <View style={styles.axisRow}>
        <Text style={styles.axisText}>{points[0]?.label}</Text>
        <Text style={styles.axisText}>{points[points.length - 1]?.label}</Text>
      </View>
    </View>
  );
}

const DONUT_PALETTE = ['#16803C', '#2563EB', '#E87924', '#F59E0B', '#7C3AED', '#64748B'];

export function ExpenseDonutChart({
  slices,
  totalLabel,
  totalValue,
}: {
  slices: Array<{ label: string; amountInr: number; pct: number }>;
  totalLabel: string;
  totalValue: string;
}) {
  const size = 120;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#EEF2EC"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {slices.map((s, idx) => {
            const dash = (s.pct / 100) * circumference;
            const offset = circumference - (cumulative / 100) * circumference;
            cumulative += s.pct;
            return (
              <Circle
                key={s.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={DONUT_PALETTE[idx % DONUT_PALETTE.length]}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                fill="none"
                rotation="-90"
                origin={`${size / 2}, ${size / 2}`}
              />
            );
          })}
        </Svg>
        <View style={styles.donutCenter}>
          <Text style={styles.donutCenterLabel}>{totalLabel}</Text>
          <Text style={styles.donutCenterVal}>{totalValue}</Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        {slices.slice(0, 5).map((s, idx) => (
          <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: DONUT_PALETTE[idx % DONUT_PALETTE.length],
              }}
            />
            <Text style={styles.legendText} numberOfLines={1}>
              {s.label} ({s.pct}%)
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF8E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#FDE68A',
    gap: 8,
  },
  previewText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11, color: '#92400E', flex: 1 },
  tamilText: { fontFamily: fontFamilies.tamilBold },
  previewBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  previewBtnText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 10.5, color: '#92400E' },
  emptyChart: { height: 96, justifyContent: 'center', alignItems: 'center' },
  emptyChartText: { fontFamily: fontFamilies.bodyMedium, fontSize: 12, color: DF_COLORS.sub },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
  axisText: { fontFamily: fontFamilies.bodyMedium, fontSize: 10.5, color: DF_COLORS.sub },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutCenterLabel: { fontFamily: fontFamilies.bodyMedium, fontSize: 10, color: DF_COLORS.sub },
  donutCenterVal: { fontFamily: fontFamilies.displayBold, fontSize: 13, color: DF_COLORS.text },
  legendText: { fontFamily: fontFamilies.bodySemiBold, fontSize: 11.5, color: DF_COLORS.text, flex: 1 },
});
