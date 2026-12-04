import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { RootStackParamList, Tier } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';
import { StatusHeader } from '../components/StatusHeader';
import { TierSwitcher } from '../components/TierSwitcher';

type Props = NativeStackScreenProps<RootStackParamList, 'MsmeCashFlow'>;

export const MsmeCashFlowScreen: React.FC<Props> = ({ navigation }) => {
  const {
    setActiveTier,
    msmeNetBalance,
    msmeDailySales,
    msmeStockRestock,
    msmeReceivables,
    msmePayables,
    forecastData,
    safetyBuffer,
    transactions,
  } = useLedger();

  const handleSelectTier = (tier: Tier) => {
    setActiveTier(tier);
    if (tier === 'personal') {
      navigation.navigate('MainTabs');
    } else if (tier === 'family') {
      navigation.replace('FamilyGate');
    }
  };

  const handleLogMsme = () => {
    setActiveTier('msme');
    navigation.navigate('MainTabs', {
      screen: 'Log',
      params: { presetTier: 'msme' },
    });
  };

  const netToday = msmeDailySales - msmeStockRestock;
  const msmeTxs = transactions.filter((t) => t.tier === 'msme');
  const lowestPoint = forecastData.reduce(
    (min, pt) => (pt.balance < min.balance ? pt : min),
    forecastData[0] ?? { day: 1, balance: 0 }
  );
  const bufferVariance = lowestPoint.balance - safetyBuffer;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusHeader subtitle="MSME Cash Flow & AR/AP Runway" />
      <TierSwitcher activeTier="msme" onSelectTier={handleSelectTier} />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Shop Khata Hero Card */}
        <View style={styles.khataCard}>
          <View style={styles.khataTop}>
            <View>
              <Text style={styles.khataLabel}>MSME Checking Account</Text>
              <Text style={styles.khataBalance}>{formatINR(msmeNetBalance)}</Text>
            </View>
            <TouchableOpacity
              style={styles.logBtn}
              onPress={handleLogMsme}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Log new MSME transaction"
            >
              <Ionicons name="add-circle" size={14} color={COLORS.navy} />
              <Text style={styles.logBtnText}>+ Log MSME</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.khataRow}>
            <View style={styles.khataStat}>
              <Text style={styles.statCaption}>Daily Sales</Text>
              <Text style={[styles.statVal, { color: '#6EE7B7' }]}>
                {formatINR(msmeDailySales)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.khataStat}>
              <Text style={styles.statCaption}>Stock Restock</Text>
              <Text style={[styles.statVal, { color: '#FCA5A5' }]}>
                {formatINR(msmeStockRestock)}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.khataStat}>
              <Text style={styles.statCaption}>Net Today</Text>
              <Text style={[styles.statVal, { color: COLORS.textInverse }]}>
                {formatINR(netToday, true)}
              </Text>
            </View>
          </View>
        </View>

        {/* 30-Day AR/AP Runway Card -> Routes to Screen 7 Forecast */}
        <TouchableOpacity
          style={styles.runwayCard}
          activeOpacity={0.88}
          onPress={() => navigation.navigate('Forecast')}
          accessibilityRole="button"
          accessibilityLabel="View 30-day AR/AP cash-flow forecast"
        >
          <View style={styles.runwayTop}>
            <View style={styles.runwayTitleRow}>
              <Ionicons name="analytics" size={18} color={COLORS.primary} />
              <Text style={styles.runwayTitle}>30-Day AR/AP Runway</Text>
            </View>
            <View style={styles.forecastLink}>
              <Text style={styles.forecastLinkText}>View Forecast</Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
            </View>
          </View>

          <View style={styles.arApRow}>
            <View style={styles.arBox}>
              <Text style={styles.arLabel}>Receivables (AR)</Text>
              <Text style={[styles.arValue, { color: COLORS.emerald }]}>
                {formatINR(msmeReceivables)}
              </Text>
            </View>
            <View style={styles.arBox}>
              <Text style={styles.arLabel}>Payables (AP)</Text>
              <Text style={[styles.arValue, { color: COLORS.rose }]}>
                {formatINR(msmePayables)}
              </Text>
            </View>
          </View>

          <View style={styles.alertStrip}>
            <Ionicons
              name={bufferVariance < 0 ? 'warning' : 'checkmark-circle'}
              size={14}
              color={bufferVariance < 0 ? '#B45309' : COLORS.emerald}
            />
            <Text style={styles.alertStripText}>
              {bufferVariance < 0
                ? `Day-${lowestPoint.day} shortage flagged (${formatINR(bufferVariance, true)} vs buffer). Tap to inspect.`
                : `30-day runway healthy (${formatINR(bufferVariance, true)} above buffer). Tap to inspect.`}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Recent Stock & Bills */}
        <Text style={styles.sectionTitle}>
          MSME Account Transactions ({msmeTxs.length})
        </Text>
        <View style={styles.txList}>
          {msmeTxs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No MSME transactions yet. Tap "+ Log MSME" above to add sales or stock restocks.
              </Text>
            </View>
          ) : null}
          {msmeTxs.map((tx) => {
            const isIncome = tx.type === 'income';
            return (
              <View key={tx.id} style={styles.txCard}>
                <View
                  style={[
                    styles.txIcon,
                    {
                      backgroundColor: isIncome
                        ? COLORS.emeraldLight
                        : '#CCFBF1',
                    },
                  ]}
                >
                  <Ionicons
                    name={isIncome ? 'cash-outline' : 'cube-outline'}
                    size={17}
                    color={isIncome ? COLORS.emerald : COLORS.msmeAccent}
                  />
                </View>
                <View style={styles.txBody}>
                  <Text style={styles.txMerchant}>{tx.merchant}</Text>
                  <Text style={styles.txSub}>
                    {tx.category} • {tx.paymentMethod} • {tx.timestamp}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.txAmount,
                    { color: isIncome ? COLORS.emerald : COLORS.textPrimary },
                  ]}
                >
                  {formatINR(isIncome ? tx.amount : -tx.amount, true)}
                </Text>
              </View>
            );
          })}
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
  container: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 14,
  },
  khataCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 16,
    ...SHADOWS.elevated,
  },
  khataLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  khataTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  khataBalance: {
    marginTop: 4,
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#34D399',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  logBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.navy,
  },
  khataRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  khataStat: {
    flex: 1,
  },
  divider: {
    width: 1,
    height: 34,
    backgroundColor: '#334155',
    marginHorizontal: 8,
  },
  statCaption: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  statVal: {
    marginTop: 4,
    fontSize: 17,
    fontWeight: '800',
  },
  runwayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  runwayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  runwayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  runwayTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  forecastLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  forecastLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  arApRow: {
    flexDirection: 'row',
    gap: 10,
  },
  arBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
  },
  arLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  arValue: {
    marginTop: 4,
    fontSize: 20,
    fontWeight: '800',
  },
  alertStrip: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.amberLight,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  alertStripText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  txList: {
    gap: 10,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txBody: {
    flex: 1,
  },
  txMerchant: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  txSub: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    fontWeight: '600',
  },
});
