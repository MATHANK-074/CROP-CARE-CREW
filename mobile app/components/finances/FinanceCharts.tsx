import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { ChartOutlineIllustration, PlusIcon } from './FinanceIcons';
import type { FarmFinanceEntry } from '../../services/farmModulesService';

export function formatInr(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toLocaleString('en-IN');
  return amount < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatCompactInr(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 100000) return `₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `₹${Math.round(abs / 1000)}K`;
  return `₹${Math.round(abs)}`;
}

interface IncomeExpenseBarChartProps {
  entries: FarmFinanceEntry[];
  isTamil: boolean;
  onAddFirst?: () => void;
}

export function IncomeExpenseBarChart({ entries, isTamil, onAddFirst }: IncomeExpenseBarChartProps) {
  const { width } = useWindowDimensions();
  const chartW = Math.max(240, Math.min(width - 64, 460));
  const chartH = 165;
  const padL = 42;
  const padR = 12;
  const padT = 18;
  const padB = 28;

  const months = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: string; income: number; expense: number }>();
    for (const e of entries) {
      const d = new Date(e.date);
      if (Number.isNaN(d.getTime())) continue;
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      const cur = map.get(sortKey) || { label, sortKey, income: 0, expense: 0 };
      if (e.type === 'income') cur.income += e.amountInr || 0;
      else cur.expense += e.amountInr || 0;
      map.set(sortKey, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .slice(-4);
  }, [entries]);

  if (months.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <ChartOutlineIllustration size={52} />
        <Text style={styles.emptyTitle}>
          {isTamil ? 'உங்கள் நிதிப் பயணம் இங்கே தொடங்குகிறது.' : 'Your financial journey starts here.'}
        </Text>
        <Text style={styles.emptyText}>
          {isTamil
            ? 'வரவு மற்றும் செலவுப் பதிவுகள் சேர்க்கப்பட்ட பிறகு மாதாந்திர ஒப்பீட்டு வரைபடம் தோன்றும்.'
            : 'Monthly income and expense comparisons will appear here after you record transactions.'}
        </Text>
        {onAddFirst ? (
          <Pressable onPress={onAddFirst} style={styles.emptyCta}>
            <PlusIcon size={15} color="#FFFFFF" />
            <Text style={styles.emptyCtaText}>
              {isTamil ? 'முதல் பதிவைச் சேர்க்க' : 'Add First Transaction'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const maxVal = Math.max(...months.flatMap((m) => [m.income, m.expense]), 1);
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const groupW = plotW / months.length;
  const barW = Math.min(20, Math.max(10, groupW * 0.26));

  return (
    <View style={{ gap: 8, alignItems: 'center' }}>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#16803C' }]} />
          <Text style={styles.legendText}>{isTamil ? 'வரவு' : 'Income'}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: '#E87924' }]} />
          <Text style={styles.legendText}>{isTamil ? 'செலவு' : 'Expenses'}</Text>
        </View>
      </View>

      <Svg width={chartW} height={chartH}>
        <SvgText x={2} y={padT + 6} fontSize={9.5} fill="#6A7866">
          {formatCompactInr(maxVal)}
        </SvgText>
        <SvgText x={2} y={padT + plotH / 2 + 3} fontSize={9.5} fill="#6A7866">
          {formatCompactInr(maxVal / 2)}
        </SvgText>
        <SvgText x={2} y={padT + plotH} fontSize={9.5} fill="#6A7866">
          ₹0
        </SvgText>

        {months.map((m, idx) => {
          const cx = padL + idx * groupW + groupW / 2;
          const incH = m.income > 0 ? Math.max(4, (m.income / maxVal) * plotH) : 0;
          const expH = m.expense > 0 ? Math.max(4, (m.expense / maxVal) * plotH) : 0;
          return (
            <React.Fragment key={m.sortKey}>
              {incH > 0 ? (
                <Rect
                  x={cx - barW - 2}
                  y={padT + plotH - incH}
                  width={barW}
                  height={incH}
                  rx={4}
                  fill="#16803C"
                />
              ) : null}
              {expH > 0 ? (
                <Rect
                  x={cx + 2}
                  y={padT + plotH - expH}
                  width={barW}
                  height={expH}
                  rx={4}
                  fill="#E87924"
                />
              ) : null}
              <SvgText x={cx} y={chartH - 8} fontSize={10} fill="#465742" textAnchor="middle">
                {m.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const CATEGORY_META: Record<string, { labelEn: string; labelTa: string; color: string }> = {
  labour: { labelEn: 'Labour', labelTa: 'கூலி', color: '#7955C7' },
  fertilizer: { labelEn: 'Fertilizers', labelTa: 'உரம்', color: '#E87924' },
  seeds: { labelEn: 'Seeds', labelTa: 'விதைகள்', color: '#16803C' },
  irrigation: { labelEn: 'Irrigation', labelTa: 'நீர்ப்பாசனம்', color: '#2879C7' },
  pesticide: { labelEn: 'Pesticides', labelTa: 'பூச்சிக்கொல்லி', color: '#D9A11E' },
  equipment: { labelEn: 'Machinery', labelTa: 'இயந்திரம்', color: '#4E7D5B' },
  other: { labelEn: 'Others', labelTa: 'மற்றவை', color: '#8A9688' },
};

interface ExpenseDonutChartProps {
  entries: FarmFinanceEntry[];
  isTamil: boolean;
  onSelectCategory?: (category: string) => void;
  onAddExpense?: () => void;
}

export function ExpenseDonutChart({
  entries,
  isTamil,
  onSelectCategory,
  onAddExpense,
}: ExpenseDonutChartProps) {
  const { width } = useWindowDimensions();
  const isNarrow = width < 380;

  const { total, slices } = useMemo(() => {
    const totals = new Map<string, { label: string; color: string; amount: number }>();
    let sum = 0;
    for (const e of entries) {
      if (e.type === 'income') continue;
      const baseCat = e.type === 'labour' ? 'labour' : e.category || 'other';
      const customLabel =
        baseCat === 'other' && e.customCategory && e.customCategory.trim()
          ? e.customCategory.trim()
          : '';
      const key = customLabel ? `custom:${customLabel}` : baseCat;
      const amt = Number(e.amountInr) || 0;
      if (amt <= 0) continue;
      const meta = CATEGORY_META[baseCat] || CATEGORY_META.other;
      const cur = totals.get(key) || {
        label: customLabel || (isTamil ? meta.labelTa : meta.labelEn),
        color: customLabel ? '#6A7A89' : meta.color,
        amount: 0,
      };
      cur.amount += amt;
      totals.set(key, cur);
      sum += amt;
    }

    const list = Array.from(totals.entries())
      .map(([category, info]) => ({
        category,
        label: info.label,
        color: info.color,
        amount: info.amount,
        pct: sum > 0 ? Math.round((info.amount / sum) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { total: sum, slices: list };
  }, [entries, isTamil]);

  if (total <= 0 || slices.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>
          {isTamil ? 'இன்னும் செலவுகள் பதிவு செய்யப்படவில்லை' : 'No expenses recorded yet'}
        </Text>
        <Text style={styles.emptyText}>
          {isTamil
            ? 'வகை வாரியான செலவுப் பிரிவைக் காண உரம், விதை அல்லது கூலிச் செலவைப் பதிவு செய்யுங்கள்.'
            : 'Add fertilizer, seed, irrigation, or labour expenses to see your category breakdown.'}
        </Text>
        {onAddExpense ? (
          <Pressable onPress={onAddExpense} style={[styles.emptyCta, { backgroundColor: '#E87924' }]}>
            <PlusIcon size={15} color="#FFFFFF" />
            <Text style={styles.emptyCtaText}>
              {isTamil ? 'செலவு சேர்க்க' : 'Add Expense'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const size = 128;
  const strokeW = 20;
  const r = (size - strokeW) / 2;
  const circ = 2 * Math.PI * r;
  let offsetAcc = 0;

  return (
    <View style={[styles.donutWrap, isNarrow && styles.donutWrapNarrow]}>
      <View style={styles.donutBox}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
            {slices.map((s) => {
              const segLen = (s.amount / total) * circ;
              const dashOffset = -offsetAcc;
              offsetAcc += segLen;
              return (
                <Circle
                  key={s.category}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={strokeW}
                  strokeDasharray={`${segLen} ${circ}`}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
          </G>
        </Svg>
        <View style={styles.donutCenter}>
          <Text style={styles.donutTotal}>{formatCompactInr(total)}</Text>
          <Text style={styles.donutSub}>{isTamil ? 'மொத்தம்' : 'Total'}</Text>
        </View>
      </View>

      <View style={styles.donutLegend}>
        {slices.map((s) => (
          <Pressable
            key={s.category}
            onPress={() => onSelectCategory?.(s.category)}
            style={styles.donutLegendRow}
          >
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: s.color }]} />
              <Text style={styles.legendLabel}>{s.label}</Text>
            </View>
            <Text style={styles.legendPct}>
              {s.pct}% • {formatInr(s.amount)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    backgroundColor: '#FAFBF9',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5ECE0',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 14,
    color: '#142A10',
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
    lineHeight: 18,
    textAlign: 'center',
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#164521',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
    minHeight: 42,
  },
  emptyCtaText: { fontFamily: 'Manrope_700Bold', fontSize: 12.5, color: '#FFFFFF' },
  legendRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: '#465742' },
  donutWrap: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  donutWrapNarrow: { flexDirection: 'column', alignItems: 'stretch' },
  donutBox: {
    width: 128,
    height: 128,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: { position: 'absolute', alignItems: 'center' },
  donutTotal: { fontFamily: 'Sora_700Bold', fontSize: 15, color: '#142A10' },
  donutSub: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#536052' },
  donutLegend: { flex: 1, gap: 7 },
  donutLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: '#142A10' },
  legendPct: { fontFamily: 'Manrope_700Bold', fontSize: 12, color: '#465742' },
});
