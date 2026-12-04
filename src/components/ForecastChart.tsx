import React, { useState } from 'react';
import { Dimensions, LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { COLORS } from '../theme/theme';
import { ForecastPoint } from '../types/ledger';

interface ForecastChartProps {
  data: ForecastPoint[];
  safetyBuffer: number;
  showMitigated?: boolean;
}

export const ForecastChart: React.FC<ForecastChartProps> = ({
  data,
  safetyBuffer,
  showMitigated = false,
}) => {
  const screenWidth = Dimensions.get('window').width;
  const [chartWidth, setChartWidth] = useState<number>(
    Math.min(Math.max(screenWidth - 64, 260), 540)
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    if (w > 120 && Math.abs(w - chartWidth) > 4) {
      setChartWidth(w);
    }
  };

  if (!data || data.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={styles.emptyText}>No forecast points available.</Text>
      </View>
    );
  }

  const chartHeight = 210;
  const padLeft = 42;
  const padRight = 14;
  const padTop = 22;
  const padBottom = 28;

  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const allVals = data.flatMap((d) => [d.balance, d.mitigatedBalance]);
  const rawMax = Math.max(20000, ...allVals, safetyBuffer * 1.15);
  const maxVal = Math.ceil(rawMax / 5000) * 5000;
  const minVal = 0;

  const getX = (index: number) =>
    padLeft + (index / Math.max(data.length - 1, 1)) * plotW;

  const getY = (val: number) => {
    const clamped = Math.max(minVal, Math.min(maxVal, val));
    const ratio = (clamped - minVal) / Math.max(maxVal - minVal, 1);
    return padTop + plotH - ratio * plotH;
  };

  const buildPath = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return '';
    return points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
  };

  const mainPoints = data.map((d, i) => ({
    x: getX(i),
    y: getY(d.balance),
    raw: d,
  }));

  const mitigatedPoints = data.map((d, i) => ({
    x: getX(i),
    y: getY(d.mitigatedBalance),
  }));

  const linePath = buildPath(mainPoints);
  const areaPath = `${linePath} L ${mainPoints[mainPoints.length - 1].x.toFixed(
    1
  )} ${(padTop + plotH).toFixed(1)} L ${mainPoints[0].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} Z`;

  const mitigatedPath = buildPath(mitigatedPoints);
  const bufferY = getY(safetyBuffer);
  const bufferLabelY = Math.max(padTop + 10, bufferY - 6);

  const lowestIdx = data.reduce(
    (minIdx, pt, idx, arr) => (pt.balance < arr[minIdx].balance ? idx : minIdx),
    0
  );
  const lowestPoint = mainPoints[lowestIdx];

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(maxVal * r));

  return (
    <View
      style={styles.container}
      onLayout={handleLayout}
      accessible={true}
      accessibilityLabel={`30-day cash flow forecast chart with safety buffer of ${safetyBuffer} rupees`}
    >
      <Svg width={chartWidth} height={chartHeight}>
        <Defs>
          <LinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.24" />
            <Stop offset="100%" stopColor={COLORS.primary} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {/* Horizontal grid lines */}
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <React.Fragment key={tick}>
              <Line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke={COLORS.border}
                strokeWidth={1}
              />
              <SvgText
                x={padLeft - 6}
                y={y + 3}
                fontSize={10}
                fill={COLORS.textMuted}
                textAnchor="end"
              >
                {tick === 0 ? '0' : `${(tick / 1000).toFixed(tick >= 10000 ? 0 : 1)}k`}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* Safety buffer zone & dashed line */}
        <Rect
          x={padLeft}
          y={bufferY}
          width={plotW}
          height={Math.max(0, padTop + plotH - bufferY)}
          fill={COLORS.rose}
          opacity={0.05}
        />
        <Line
          x1={padLeft}
          y1={bufferY}
          x2={chartWidth - padRight}
          y2={bufferY}
          stroke={COLORS.amber}
          strokeWidth={2}
          strokeDasharray="6 4"
        />
        <SvgText
          x={padLeft + 6}
          y={bufferLabelY}
          fontSize={10}
          fontWeight="700"
          fill="#B45309"
        >
          {`Safety buffer: ₹${(safetyBuffer / 1000).toFixed(1)}k`}
        </SvgText>

        {/* Area & main projected line */}
        <Path d={areaPath} fill="url(#areaGrad)" />
        <Path
          d={linePath}
          fill="none"
          stroke={COLORS.primary}
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Optional mitigated curve */}
        {showMitigated ? (
          <Path
            d={mitigatedPath}
            fill="none"
            stroke={COLORS.emerald}
            strokeWidth={2.5}
            strokeDasharray="5 4"
          />
        ) : null}

        {/* Data points & X-axis labels */}
        {mainPoints.map((pt, idx) => {
          const isCrunch = idx === lowestIdx && pt.raw.balance < safetyBuffer;
          return (
            <React.Fragment key={pt.raw.day}>
              <Circle
                cx={pt.x}
                cy={pt.y}
                r={isCrunch ? 6 : 3.5}
                fill={isCrunch ? COLORS.rose : COLORS.primary}
                stroke={COLORS.surface}
                strokeWidth={2}
              />
              <SvgText
                x={pt.x}
                y={chartHeight - 8}
                fontSize={10}
                fontWeight={isCrunch ? '700' : '500'}
                fill={isCrunch ? COLORS.rose : COLORS.textMuted}
                textAnchor="middle"
              >
                {pt.raw.label}
              </SvgText>
            </React.Fragment>
          );
        })}

        {/* Lowest Crunch Callout */}
        {lowestPoint && lowestPoint.raw.balance < safetyBuffer ? (
          <SvgText
            x={lowestPoint.x}
            y={Math.max(padTop + 10, lowestPoint.y - 12)}
            fontSize={10}
            fontWeight="800"
            fill={COLORS.rose}
            textAnchor="middle"
          >
            {`₹${(lowestPoint.raw.balance / 1000).toFixed(1)}k`}
          </SvgText>
        ) : null}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
          <Text style={styles.legendText}>Projected Balance</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: COLORS.amber }]} />
          <Text style={styles.legendText}>Safety Buffer</Text>
        </View>
        {showMitigated ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.emerald }]} />
            <Text style={styles.legendText}>With Deferral</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
  },
  emptyWrap: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
