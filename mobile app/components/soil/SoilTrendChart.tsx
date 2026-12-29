import React, { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import type { SoilTestRecord } from '../../services/farmModulesService';

export type SoilMetricKey = 'nitrogen' | 'phosphorus' | 'potassium' | 'ph' | 'moisture' | 'oc' | 'ec';

interface SoilTrendChartProps {
  tests: SoilTestRecord[];
  metric: SoilMetricKey;
  isTamil: boolean;
}

function getMetricValue(test: SoilTestRecord, metric: SoilMetricKey): number | null {
  switch (metric) {
    case 'nitrogen':
      return typeof test.nitrogenKgHa === 'number' ? test.nitrogenKgHa : null;
    case 'phosphorus':
      return typeof test.phosphorusKgHa === 'number' ? test.phosphorusKgHa : null;
    case 'potassium':
      return typeof test.potassiumKgHa === 'number' ? test.potassiumKgHa : null;
    case 'ph':
      return typeof test.ph === 'number' ? test.ph : null;
    case 'moisture':
      return typeof test.moisturePercent === 'number' ? test.moisturePercent : null;
    case 'oc':
      return typeof test.organicCarbon === 'number' ? test.organicCarbon : null;
    case 'ec':
      return typeof test.ec === 'number' ? test.ec : null;
  }
}

export function SoilTrendChart({ tests, metric, isTamil }: SoilTrendChartProps) {
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(240, Math.min(width - 64, 460));
  const chartHeight = 160;
  const padL = 38;
  const padR = 18;
  const padT = 18;
  const padB = 28;

  const { points, unitLabel, incompatibleSkipped } = useMemo(() => {
    if (!tests.length) return { points: [], unitLabel: '', incompatibleSkipped: 0 };

    const refTest = tests[0];
    const refNpkUnit = refTest.npkUnit || 'kg/ha';
    const refMethod = refTest.measurementMethod || 'lab_standard';
    const refEcUnit = refTest.ecUnit || 'dS/m';

    let skipped = 0;
    const compatible: Array<{ date: string; label: string; value: number }> = [];

    for (const t of tests) {
      const val = getMetricValue(t, metric);
      if (val === null) continue;

      if (metric === 'nitrogen' || metric === 'phosphorus' || metric === 'potassium') {
        if ((t.npkUnit || 'kg/ha') !== refNpkUnit || (t.measurementMethod || 'lab_standard') !== refMethod) {
          skipped += 1;
          continue;
        }
      } else if (metric === 'ec') {
        if ((t.ecUnit || 'dS/m') !== refEcUnit) {
          skipped += 1;
          continue;
        }
      }

      const d = new Date(t.sampleDate);
      const label = Number.isNaN(d.getTime())
        ? t.sampleDate.slice(5, 10)
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      compatible.push({ date: t.sampleDate, label, value: val });
    }

    compatible.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const unit =
      metric === 'nitrogen' || metric === 'phosphorus' || metric === 'potassium'
        ? refNpkUnit
        : metric === 'moisture' || metric === 'oc'
          ? '%'
          : metric === 'ec'
            ? refEcUnit
            : 'pH';

    return { points: compatible.slice(-8), unitLabel: unit, incompatibleSkipped: skipped };
  }, [metric, tests]);

  if (points.length < 2) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyTitle}>
          {isTamil ? 'ஒப்பிட போதுமான பதிவுகள் இல்லை' : 'Not enough compatible measurements yet'}
        </Text>
        <Text style={styles.emptySub}>
          {isTamil
            ? 'போக்கு வரைபடத்தைக் காண ஒரே அலகு மற்றும் முறையுடன் குறைந்தது 2 மண் பரிசோதனைகளைச் சேர்க்கவும்.'
            : 'Add at least 2 soil tests with matching units and measurement methods to view a reliable trend.'}
        </Text>
        {incompatibleSkipped > 0 ? (
          <Text style={styles.skipNote}>
            {isTamil
              ? `${incompatibleSkipped} பொருந்தாத அலகு/முறை பதிவுகள் ஒப்பிடப்படவில்லை.`
              : `${incompatibleSkipped} record(s) with different units or methods were excluded from comparison.`}
          </Text>
        ) : null}
      </View>
    );
  }

  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal || 1;
  const plotW = chartWidth - padL - padR;
  const plotH = chartHeight - padT - padB;

  const coords = points.map((p, idx) => {
    const x = padL + (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW);
    const y = padT + plotH - ((p.value - minVal) / span) * plotH;
    return { ...p, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const latest = coords[coords.length - 1];

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <Text style={styles.latestBadge}>
          {latest.value} {unitLabel}
        </Text>
        {incompatibleSkipped > 0 ? (
          <Text style={styles.skipNoteInline}>
            {incompatibleSkipped} excluded (different unit/method)
          </Text>
        ) : null}
      </View>

      <Svg width={chartWidth} height={chartHeight}>
        <Line x1={padL} y1={padT} x2={chartWidth - padR} y2={padT} stroke="#E4ECE0" strokeWidth={1} />
        <Line x1={padL} y1={padT + plotH / 2} x2={chartWidth - padR} y2={padT + plotH / 2} stroke="#EEF3EB" strokeWidth={1} />
        <Line x1={padL} y1={padT + plotH} x2={chartWidth - padR} y2={padT + plotH} stroke="#DCE5D7" strokeWidth={1} />

        <SvgText x={4} y={padT + 4} fontSize={10} fill="#6A7866">
          {maxVal.toFixed(maxVal >= 10 ? 0 : 1)}
        </SvgText>
        <SvgText x={4} y={padT + plotH + 3} fontSize={10} fill="#6A7866">
          {minVal.toFixed(minVal >= 10 ? 0 : 1)}
        </SvgText>

        <Polyline fill="none" stroke="#164521" strokeWidth={2.5} points={polylinePoints} />

        {coords.map((c, idx) => (
          <React.Fragment key={`${c.date}-${idx}`}>
            <Circle cx={c.x} cy={c.y} r={4.5} fill="#FFFFFF" stroke="#164521" strokeWidth={2.5} />
            <SvgText
              x={c.x}
              y={chartHeight - 8}
              fontSize={9.5}
              fill="#536052"
              textAnchor="middle"
            >
              {c.label}
            </SvgText>
          </React.Fragment>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, alignItems: 'center' },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  latestBadge: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12.5,
    color: '#FFFFFF',
    backgroundColor: '#164521',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
  },
  skipNoteInline: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11,
    color: '#6A7866',
  },
  emptyBox: {
    backgroundColor: '#F8FAF6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 16,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: 'Sora_700Bold',
    fontSize: 13.5,
    color: '#142A10',
  },
  emptySub: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#536052',
    lineHeight: 18,
  },
  skipNote: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 11.5,
    color: '#7B5E1A',
    marginTop: 2,
  },
});
