import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

type Props = NativeStackScreenProps<RootStackParamList, 'FamilyGate'>;

export const FamilyGateScreen: React.FC<Props> = ({ navigation }) => {
  const {
    setActiveTier,
    teenDailyCap,
    teenRequests,
    resolveTeenRequest,
    createTeenRequest,
    transactions,
    familyNetBalance,
    familyIncome,
    familyExpense,
  } = useLedger();

  const [showNewForm, setShowNewForm] = useState(false);
  const [teenNameInput, setTeenNameInput] = useState('');
  const [merchantInput, setMerchantInput] = useState('');
  const [amountInput, setAmountInput] = useState('');

  const handleSelectTier = (tier: Tier) => {
    setActiveTier(tier);
    if (tier === 'personal') {
      navigation.navigate('MainTabs');
    } else if (tier === 'msme') {
      navigation.replace('MsmeCashFlow');
    }
  };

  const handleLogFamily = () => {
    setActiveTier('family');
    navigation.navigate('MainTabs', {
      screen: 'Log',
      params: { presetTier: 'family' },
    });
  };

  const familyTxs = transactions.filter((t) => t.tier === 'family');
  const spentToday = familyTxs
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const activeTeenName = teenRequests[0]?.teenName ?? 'Family Teen';

  const handleCreateRequest = () => {
    const parsed = parseFloat(amountInput.replace(/[^0-9.]/g, ''));
    if (isNaN(parsed) || parsed <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid request amount.');
      return;
    }
    createTeenRequest({
      teenName: teenNameInput || activeTeenName,
      merchant: merchantInput || 'UPI Spend Request',
      amount: parsed,
    });
    setTeenNameInput('');
    setMerchantInput('');
    setAmountInput('');
    setShowNewForm(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusHeader subtitle="Family Mode & Teen Spend Gate" />
      <TierSwitcher activeTier="family" onSelectTier={handleSelectTier} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        {/* Family Checking Account Card */}
        <View style={styles.accountCard}>
          <View style={styles.accountTop}>
            <Text style={styles.accountLabel}>Family Checking Account</Text>
            <TouchableOpacity
              style={styles.logBtn}
              onPress={handleLogFamily}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Log new family transaction"
            >
              <Ionicons name="add-circle" size={14} color={COLORS.navy} />
              <Text style={styles.logBtnText}>+ Log Family</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.accountBalance}>{formatINR(familyNetBalance)}</Text>
          <View style={styles.creditDebitRow}>
            <Text style={styles.creditText}>
              Credit: {formatINR(familyIncome, true)}
            </Text>
            <Text style={styles.debitText}>
              Debit: {formatINR(-familyExpense, true)}
            </Text>
          </View>
        </View>

        {/* Teen Profile & Cap Card */}
        <View style={styles.teenCard}>
          <View style={styles.teenHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {activeTeenName.slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={styles.teenInfo}>
              <Text style={styles.teenName}>{activeTeenName}</Text>
              <Text style={styles.teenCap}>
                Daily Cap: {formatINR(teenDailyCap)} • Spent: {formatINR(spentToday)} /{' '}
                {formatINR(teenDailyCap)}
              </Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(100, (spentToday / Math.max(1, teenDailyCap)) * 100)}%` },
              ]}
            />
          </View>
        </View>

        {/* Live Spend Gate Requests */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Live Spend Gate</Text>
          <TouchableOpacity
            style={styles.demoBtn}
            onPress={() => setShowNewForm(!showNewForm)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={showNewForm ? 'Cancel new teen request' : 'Create new teen spend request'}
          >
            <Ionicons name={showNewForm ? 'close' : 'add'} size={14} color={COLORS.violet} />
            <Text style={styles.demoBtnText}>
              {showNewForm ? 'Cancel' : 'New Request'}
            </Text>
          </TouchableOpacity>
        </View>

        {showNewForm ? (
          <View style={styles.newReqCard}>
            <TextInput
              style={styles.reqInput}
              value={teenNameInput}
              onChangeText={setTeenNameInput}
              placeholder="Teen / Member Name"
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Teen or family member name"
            />
            <TextInput
              style={styles.reqInput}
              value={merchantInput}
              onChangeText={setMerchantInput}
              placeholder="Merchant / Purpose"
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Merchant or purchase purpose"
            />
            <TextInput
              style={styles.reqInput}
              value={amountInput}
              onChangeText={setAmountInput}
              keyboardType="numeric"
              placeholder="Amount (₹)"
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Request amount in rupees"
            />
            <TouchableOpacity
              style={styles.createReqBtn}
              onPress={handleCreateRequest}
              activeOpacity={0.85}
            >
              <Text style={styles.actionText}>Submit Spend Request</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {teenRequests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No spend gate requests yet.</Text>
          </View>
        ) : null}

        {teenRequests.map((req) => {
          const exceedsBy = Math.max(0, req.amount - req.dailyCap);
          return (
            <View key={req.id} style={styles.gateCard}>
              <View style={styles.gateBadgeRow}>
                <View
                  style={[
                    styles.statusChip,
                    req.status === 'pending'
                      ? styles.chipPending
                      : req.status === 'approved'
                      ? styles.chipApproved
                      : styles.chipDenied,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusChipText,
                      req.status === 'pending'
                        ? { color: '#B45309' }
                        : req.status === 'approved'
                        ? { color: '#065F46' }
                        : { color: '#991B1B' },
                    ]}
                  >
                    {req.status === 'pending'
                      ? 'Live Spend Gate • Approval Needed'
                      : req.status === 'approved'
                      ? 'Approved by Parent'
                      : 'Denied Live by Parent'}
                  </Text>
                </View>
                <Text style={styles.reqTime}>{req.timestamp}</Text>
              </View>

              <Text style={styles.reqAmount}>{formatINR(req.amount)}</Text>
              <Text style={styles.reqMerchant}>
                {req.merchant} • Exceeds {formatINR(req.dailyCap)} cap by{' '}
                {formatINR(exceedsBy)}
              </Text>

              {req.status === 'pending' ? (
                <View style={styles.gateActions}>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={() => resolveTeenRequest(req.id, 'approved')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Approve ${req.teenName} request for ${req.amount} rupees`}
                  >
                    <Ionicons name="checkmark" size={16} color={COLORS.textInverse} />
                    <Text style={styles.actionText}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.denyBtn}
                    onPress={() => resolveTeenRequest(req.id, 'denied')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Deny ${req.teenName} request`}
                  >
                    <Ionicons name="close" size={16} color={COLORS.textInverse} />
                    <Text style={styles.actionText}>Deny</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        })}

        {/* Family Shared Ledger */}
        <Text style={[styles.sectionTitle, { marginTop: 8 }]}>
          Family Account Transactions ({familyTxs.length})
        </Text>
        <View style={styles.txList}>
          {familyTxs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No family transactions yet. Tap "+ Log Family" above to add one.
              </Text>
            </View>
          ) : null}
          {familyTxs.map((tx) => {
            const isIncome = tx.type === 'income';
            return (
              <View key={tx.id} style={styles.txCard}>
                <View style={styles.txIcon}>
                  <Ionicons
                    name={isIncome ? 'arrow-down' : 'people-outline'}
                    size={17}
                    color={isIncome ? COLORS.emerald : COLORS.violet}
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
      </KeyboardAvoidingView>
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
    gap: 12,
  },
  teenCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  teenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.violet,
  },
  teenInfo: {
    flex: 1,
  },
  teenName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  teenCap: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  progressTrack: {
    marginTop: 12,
    height: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.violet,
    borderRadius: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.violetLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  demoBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.violet,
  },
  gateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    ...SHADOWS.card,
  },
  gateBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  chipPending: {
    backgroundColor: COLORS.amberLight,
  },
  chipApproved: {
    backgroundColor: COLORS.emeraldLight,
  },
  chipDenied: {
    backgroundColor: COLORS.roseLight,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reqTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  reqAmount: {
    marginTop: 10,
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  reqMerchant: {
    marginTop: 3,
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  gateActions: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: COLORS.emerald,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  denyBtn: {
    flex: 1,
    backgroundColor: COLORS.rose,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textInverse,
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
    backgroundColor: COLORS.violetLight,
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
    color: COLORS.textPrimary,
  },
  newReqCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  reqInput: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  createReqBtn: {
    backgroundColor: COLORS.violet,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 2,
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
    fontWeight: '600',
  },
  accountCard: {
    backgroundColor: '#2E1065',
    borderRadius: 18,
    padding: 16,
    ...SHADOWS.elevated,
  },
  accountTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  accountLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#DDD6FE',
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#34D399',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  logBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.navy,
  },
  accountBalance: {
    marginTop: 8,
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  creditDebitRow: {
    marginTop: 6,
    flexDirection: 'row',
    gap: 14,
  },
  creditText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  debitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FCA5A5',
  },
});
