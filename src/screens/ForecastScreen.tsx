import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { RootStackParamList } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';
import { ForecastChart } from '../components/ForecastChart';

type Props = NativeStackScreenProps<RootStackParamList, 'Forecast'>;

export const ForecastScreen: React.FC<Props> = ({ navigation }) => {
  const { forecastData, forecastModel, safetyBuffer, msmePayables } = useLedger();
  const [showMitigated, setShowMitigated] = useState(false);

  const lowestPoint = forecastData.reduce(
    (min, pt) => (pt.balance < min.balance ? pt : min),
    forecastData[0] ?? { day: 19, label: 'D19', balance: 4200, mitigatedBalance: 14800 }
  );
  const lowestBalance = showMitigated
    ? lowestPoint.mitigatedBalance
    : lowestPoint.balance;
  const shortfall = lowestBalance - safetyBuffer;
  const isCrunch = lowestBalance < safetyBuffer;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle} accessibilityRole="header">
          30-Day Cash-Flow Forecast
        </Text>
        <View style={{ width: 52 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Projected Balance vs. Safety Buffer</Text>
          <Text style={styles.chartSub}>
            {forecastModel} • Personal + MSME AR/AP cycles
          </Text>

          <View style={styles.chartWrap}>
            <ForecastChart
              data={forecastData}
              safetyBuffer={safetyBuffer}
              showMitigated={showMitigated}
            />
          </View>
        </View>

        {/* Alert Banner */}
        <View
          style={[
            styles.alertBanner,
            !isCrunch ? styles.alertSafe : styles.alertCrunch,
          ]}
        >
          <Ionicons
            name={!isCrunch ? 'checkmark-circle' : 'alert-circle'}
            size={20}
            color={!isCrunch ? COLORS.emerald : COLORS.rose}
          />
          <View style={styles.alertBody}>
            <Text
              style={[
                styles.alertTitle,
                { color: !isCrunch ? '#065F46' : '#991B1B' },
              ]}
            >
              {!isCrunch
                ? `Day ${lowestPoint.day} Liquidity Crunch Resolved`
                : `Day ${lowestPoint.day} Liquidity Crunch Flagged`}
            </Text>
            <Text
              style={[
                styles.alertDesc,
                { color: !isCrunch ? '#047857' : '#B91C1C' },
              ]}
            >
              {!isCrunch
                ? `Deferring non-urgent restock keeps Day-${lowestPoint.day} balance at ${formatINR(
                    lowestBalance
                  )} (${formatINR(shortfall, true)} vs buffer).`
                : `Projected balance drops to ${formatINR(lowestBalance)} — ${formatINR(
                    Math.abs(shortfall)
                  )} below your ${formatINR(safetyBuffer)} safety buffer.`}
            </Text>
          </View>
        </View>

        {/* Key Metrics */}
        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Day {lowestPoint.day}</Text>
            <Text
              style={[
                styles.metricValue,
                { color: !isCrunch ? COLORS.emerald : COLORS.rose },
              ]}
            >
              {formatINR(lowestBalance)}
            </Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Buffer</Text>
            <Text style={styles.metricValue}>{formatINR(safetyBuffer)}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>Variance</Text>
            <Text
              style={[
                styles.metricValue,
                { color: shortfall >= 0 ? COLORS.emerald : COLORS.rose },
              ]}
            >
              {formatINR(shortfall, true)}
            </Text>
          </View>
        </View>

        {/* Interactive What-If Toggle */}
        <View style={styles.simCard}>
          <View style={styles.simTextWrap}>
            <Text style={styles.simTitle}>Simulate 5-Day Supplier Deferral</Text>
            <Text style={styles.simDesc}>
              Preview how deferring {formatINR(msmePayables)} supplier credit lifts Day-{lowestPoint.day} liquidity.
            </Text>
          </View>
          <Switch
            value={showMitigated}
            onValueChange={setShowMitigated}
            trackColor={{ false: COLORS.border, true: '#6EE7B7' }}
            thumbColor={showMitigated ? COLORS.emerald : '#F1F5F9'}
            accessibilityLabel="Simulate 5-day supplier deferral"
          />
        </View>

        {/* Day-by-Day Projection Breakdown */}
        <View style={styles.tableCard}>
          <Text style={styles.tableTitle}>30-Day Milestone Breakdown</Text>
          {forecastData.map((pt) => (
            <View key={pt.day} style={styles.tableRow}>
              <Text style={styles.tableDay}>{pt.label}</Text>
              <Text
                style={[
                  styles.tableVal,
                  {
                    color:
                      pt.balance < safetyBuffer
                        ? COLORS.rose
                        : COLORS.textPrimary,
                  },
                ]}
              >
                {formatINR(pt.balance)}
              </Text>
              {showMitigated ? (
                <Text style={styles.tableMit}>
                  → {formatINR(pt.mitigatedBalance)}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    width: 56,
  },
  backText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  container: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 14,
  },
  chartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  chartSub: {
    marginTop: 3,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  chartWrap: {
    marginTop: 14,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
  },
  alertCrunch: {
    backgroundColor: COLORS.roseLight,
    borderColor: '#FECACA',
  },
  alertSafe: {
    backgroundColor: COLORS.emeraldLight,
    borderColor: '#A7F3D0',
  },
  alertBody: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  alertDesc: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  metricValue: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  simCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  simTextWrap: {
    flex: 1,
  },
  simTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  simDesc: {
    marginTop: 3,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  tableCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
    ...SHADOWS.card,
  },
  tableTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  tableDay: {
    width: 44,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tableVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  tableMit: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.emerald,
  },
});
