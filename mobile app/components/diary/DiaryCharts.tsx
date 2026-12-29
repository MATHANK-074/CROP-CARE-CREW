import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';

export interface DistributionSlice {
  key: string;
  label: string;
  count: number;
  color: string;
}

export function ActivityDonutChart({
  slices,
  totalLabel,
  totalValue,
  isTamil,
}: {
  slices: DistributionSlice[];
  totalLabel: string;
  totalValue: number;
  isTamil: boolean;
}) {
  const size = 132;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const nonZero = slices.filter((s) => s.count > 0);
  const sum = nonZero.reduce((acc, s) => acc + s.count, 0) || 1;

  let offset = 0;

  return (
    <View style={styles.donutWrap}>
      <View style={styles.donutSvgBox}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#EDF6E5"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {nonZero.map((slice) => {
            const len = (slice.count / sum) * circumference;
            const dashArray = `${len} ${circumference - len}`;
            const dashOffset = -offset;
            offset += len;
            return (
              <Circle
                key={slice.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={slice.color}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                fill="none"
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            );
          })}
        </Svg>
        <View style={styles.donutCenter}>
          <Text style={styles.donutTotal}>{totalValue}</Text>
          <Text style={[styles.donutSub, isTamil && styles.tamilBody]}>{totalLabel}</Text>
        </View>
      </View>

      <View style={styles.legendCol}>
        {nonZero.map((slice) => {
          const pct = Math.round((slice.count / sum) * 100);
          return (
            <View key={slice.key} style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: slice.color }]} />
              <Text
                style={[styles.legendLabel, isTamil && styles.tamilBody]}
                numberOfLines={1}
              >
                {slice.label}
              </Text>
              <Text style={styles.legendPct}>{pct}%</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function MonthlyTrendBarChart({
  bars,
}: {
  bars: Array<{ label: string; count: number }>;
}) {
  const max = Math.max(1, ...bars.map((b) => b.count));
  const chartW = Math.max(240, bars.length * 46);
  const chartH = 128;
  const barAreaH = 88;

  return (
    <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
      {bars.map((bar, idx) => {
        const barW = 22;
        const x = 14 + idx * 46;
        const h = bar.count > 0 ? Math.max(6, (bar.count / max) * barAreaH) : 3;
        const y = 16 + (barAreaH - h);
        return (
          <React.Fragment key={`${bar.label}-${idx}`}>
            <Rect
              x={x}
              y={y}
              width={barW}
              height={h}
              rx={6}
              fill={bar.count > 0 ? '#08752B' : '#E3E9DF'}
            />
            {bar.count > 0 ? (
              <SvgText
                x={x + barW / 2}
                y={y - 4}
                fontSize={10}
                fontWeight="700"
                fill="#142A10"
                textAnchor="middle"
              >
                {String(bar.count)}
              </SvgText>
            ) : null}
            <SvgText
              x={x + barW / 2}
              y={chartH - 6}
              fontSize={10.5}
              fill="#536052"
              textAnchor="middle"
            >
              {bar.label}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  donutSvgBox: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutTotal: {
    fontFamily: 'Sora_800ExtraBold',
    fontSize: 22,
    color: '#142A10',
  },
  donutSub: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: '#536052',
  },
  legendCol: {
    flex: 1,
    gap: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendLabel: {
    flex: 1,
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: '#142A10',
  },
  legendPct: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 12,
    color: '#164521',
  },
  tamilBody: {
    fontFamily: 'NotoSansTamil_500Medium',
  },
});
