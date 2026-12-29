import React, { useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import type { IrrigationLog } from '../../services/farmModulesService';

export type WaterChartMode = 'daily' | 'weekly' | 'monthly' | 'duration' | 'by_crop';

interface WaterTrendChartProps {
  logs: IrrigationLog[];
  mode: WaterChartMode;
  isTamil: boolean;
}

export function WaterTrendChart({ logs, mode, isTamil }: WaterTrendChartProps) {
  const { width } = useWindowDimensions();
  const chartW = Math.max(240, Math.min(width - 64, 460));
  const chartH = 155;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 28;

  const { bars, unit, unrecordedVolumeCount, hasMeasured, hasEstimated } = useMemo(() => {
    let unrecorded = 0;
    let measured = false;
    let estimated = false;

    const bucketMap = new Map<string, number>();

    for (const log of logs) {
      if (log.measurementType === 'measured') measured = true;
      if (log.measurementType === 'estimated') estimated = true;

      const d = new Date(log.date);
      if (Number.isNaN(d.getTime())) continue;

      let key = '';
      if (mode === 'daily' || mode === 'duration') {
        key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } else if (mode === 'weekly') {
        const startOfWeek = new Date(d);
        startOfWeek.setDate(d.getDate() - d.getDay());
        key = startOfWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } else if (mode === 'monthly') {
        key = d.toLocaleDateString('en-US', { month: 'short' });
      } else {
        key = (log.cropName || (isTamil ? 'பொது' : 'General')).slice(0, 10);
      }

      if (mode === 'duration') {
        if (typeof log.durationMinutes === 'number' && log.durationMinutes > 0) {
          bucketMap.set(key, (bucketMap.get(key) || 0) + log.durationMinutes);
        }
      } else {
        if (typeof log.waterVolumeLiters === 'number' && log.waterVolumeLiters > 0) {
          bucketMap.set(key, (bucketMap.get(key) || 0) + log.waterVolumeLiters);
        } else {
          unrecorded += 1;
        }
      }
    }

    const list = Array.from(bucketMap.entries())
      .map(([label, value]) => ({ label, value: Math.round(value) }))
      .slice(-6);

    return {
      bars: list,
      unit: mode === 'duration' ? 'min' : 'L',
      unrecordedVolumeCount: unrecorded,
      hasMeasured: measured,
      hasEstimated: estimated,
    };
  }, [isTamil, logs, mode]);

  if (bars.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyTitle}>
          {isTamil ? 'வரைபடத்திற்குப் போதுமான தரவு இல்லை' : 'No recorded chart data yet'}
        </Text>
        <Text style={styles.emptySub}>
          {mode === 'duration'
            ? isTamil
              ? 'நீர்ப்பாசன நேரத்தைக் கொண்ட பதிவுகளைச் சேர்க்கவும்.'
              : 'Record irrigation events with duration to see usage trends.'
            : isTamil
              ? 'நீர் அளவு (லிட்டர்) பதிவு செய்யப்பட்ட நீர்ப்பாசனங்களைச் சேர்க்கவும்.'
              : 'Record irrigation events with measured or flow-estimated water volume to view trends.'}
        </Text>
      </View>
    );
  }

  const maxVal = Math.max(...bars.map((b) => b.value), 1);
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const barSlot = plotW / bars.length;
  const barW = Math.min(34, Math.max(14, barSlot * 0.56));

  return (
    <View style={styles.wrap}>
      <View style={styles.legendRow}>
        {hasMeasured ? <Text style={styles.badgeMeasured}>Measured</Text> : null}
        {hasEstimated ? <Text style={styles.badgeEstimated}>Estimated</Text> : null}
        {unrecordedVolumeCount > 0 && mode !== 'duration' ? (
          <Text style={styles.noteText}>
            {unrecordedVolumeCount} {isTamil ? 'பதிவுகளில் நீர் அளவு இல்லை' : 'log(s) without volume'}
          </Text>
        ) : null}
      </View>

      <Svg width={chartW} height={chartH}>
        <SvgText x={2} y={padT + 4} fontSize={9.5} fill="#6A7866">
          {maxVal} {unit}
        </SvgText>
        <SvgText x={2} y={padT + plotH} fontSize={9.5} fill="#6A7866">
          0
        </SvgText>

        {bars.map((b, i) => {
          const h = Math.max(4, (b.value / maxVal) * plotH);
          const x = padL + i * barSlot + (barSlot - barW) / 2;
          const y = padT + plotH - h;
          return (
            <React.Fragment key={`${b.label}-${i}`}>
              <Rect x={x} y={y} width={barW} height={h} rx={5} fill="#268BB8" />
              <SvgText
                x={x + barW / 2}
                y={chartH - 8}
                fontSize={9.5}
                fill="#465742"
                textAnchor="middle"
              >
                {b.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, alignItems: 'center' },
  legendRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  badgeMeasured: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#164521',
    backgroundColor: '#EDF6E5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeEstimated: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 11,
    color: '#17549A',
    backgroundColor: '#EBF4FE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  noteText: { fontFamily: 'Manrope_500Medium', fontSize: 11, color: '#6A7866' },
  emptyBox: {
    backgroundColor: '#F8FAF6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3E9DF',
    padding: 16,
    gap: 6,
  },
  emptyTitle: { fontFamily: 'Sora_700Bold', fontSize: 13.5, color: '#142A10' },
  emptySub: { fontFamily: 'Manrope_500Medium', fontSize: 12.5, color: '#536052', lineHeight: 18 },
});

