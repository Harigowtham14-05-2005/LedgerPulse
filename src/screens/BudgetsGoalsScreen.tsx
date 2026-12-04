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

type Props = NativeStackScreenProps<RootStackParamList, 'BudgetsGoals'>;

const CATEGORY_PRESETS = [
  'Groceries & Dining',
  'Daily Commute',
  'Education & Supplies',
  'Stock Restock',
  'Utilities & Bills',
  'Shop Operations',
];

export const BudgetsGoalsScreen: React.FC<Props> = ({ navigation }) => {
  const {
    budgets,
    savingsGoals,
    insights,
    transactions,
    addBudget,
    removeBudget,
    addSavingsGoal,
    contributeToGoal,
  } = useLedger();

  const [tab, setTab] = useState<'budgets' | 'goals'>('budgets');

  // Budget form
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [bTier, setBTier] = useState<Tier>('personal');
  const [bCategory, setBCategory] = useState(CATEGORY_PRESETS[0]);
  const [bLimitText, setBLimitText] = useState('');

  // Goal form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [gTier, setGTier] = useState<Tier>('personal');
  const [gTitle, setGTitle] = useState('');
  const [gTargetText, setGTargetText] = useState('');

  // Contribution input per goal
  const [contribAmounts, setContribAmounts] = useState<Record<string, string>>({});

  const handleCreateBudget = () => {
    const limit = parseFloat(bLimitText.replace(/[^0-9.]/g, ''));
    if (!bCategory.trim() || isNaN(limit) || limit <= 0) {
      Alert.alert('Invalid Budget', 'Enter a category and a valid monthly limit.');
      return;
    }
    addBudget({ tier: bTier, category: bCategory, monthlyLimit: limit });
    setBLimitText('');
    setShowBudgetForm(false);
  };

  const handleCreateGoal = () => {
    const target = parseFloat(gTargetText.replace(/[^0-9.]/g, ''));
    if (!gTitle.trim() || isNaN(target) || target <= 0) {
      Alert.alert('Invalid Goal', 'Enter a goal title and a valid target amount.');
      return;
    }
    addSavingsGoal({ title: gTitle, tier: gTier, targetAmount: target });
    setGTitle('');
    setGTargetText('');
    setShowGoalForm(false);
  };

  const handleContribute = (goalId: string) => {
    const raw = contribAmounts[goalId] ?? '';
    const amount = parseFloat(raw.replace(/[^0-9.]/g, ''));
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid Contribution', 'Enter an amount to add to this goal.');
      return;
    }
    contributeToGoal(goalId, amount);
    setContribAmounts((prev) => ({ ...prev, [goalId]: '' }));
  };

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
          Budgets, Goals & Insights
        </Text>
        <View style={{ width: 56 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Live Personalized Insights */}
          <Text style={styles.sectionTitle}>Personalized Financial Insights</Text>
          <View style={styles.insightsList}>
            {insights.map((ins) => (
              <View
                key={ins.id}
                style={[
                  styles.insightCard,
                  ins.tone === 'warning'
                    ? styles.insightWarn
                    : ins.tone === 'positive'
                    ? styles.insightPos
                    : styles.insightInfo,
                ]}
              >
                <Ionicons
                  name={
                    ins.tone === 'warning'
                      ? 'alert-circle'
                      : ins.tone === 'positive'
                      ? 'trending-up'
                      : 'sparkles'
                  }
                  size={18}
                  color={
                    ins.tone === 'warning'
                      ? '#B45309'
                      : ins.tone === 'positive'
                      ? COLORS.emerald
                      : COLORS.primary
                  }
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.insightTitle}>{ins.title}</Text>
                  <Text style={styles.insightDetail}>{ins.detail}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Toggle Budgets / Savings Goals */}
          <View style={styles.segment}>
            {(['budgets', 'goals'] as const).map((item) => {
              const active = tab === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                  onPress={() => setTab(item)}
                  activeOpacity={0.85}
                  accessibilityRole="tab"
                  accessibilityLabel={item === 'budgets' ? 'Budgets tab' : 'Savings Goals tab'}
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.segText, active && styles.segTextActive]}>
                    {item === 'budgets'
                      ? `Budgets (${budgets.length})`
                      : `Savings Goals (${savingsGoals.length})`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {tab === 'budgets' ? (
            <>
              <View style={styles.rowHeader}>
                <Text style={styles.sectionTitle}>Monthly Category Budgets</Text>
                <TouchableOpacity
                  style={styles.addPill}
                  onPress={() => setShowBudgetForm(!showBudgetForm)}
                >
                  <Ionicons
                    name={showBudgetForm ? 'close' : 'add'}
                    size={15}
                    color={COLORS.primary}
                  />
                  <Text style={styles.addPillText}>
                    {showBudgetForm ? 'Cancel' : 'New Budget'}
                  </Text>
                </TouchableOpacity>
              </View>

              {showBudgetForm ? (
                <View style={styles.formCard}>
                  <View style={styles.tierRow}>
                    {(['personal', 'family', 'msme'] as Tier[]).map((t) => (
                      <TouchableOpacity
                        key={t}
                        style={[styles.chip, bTier === t && styles.chipActive]}
                        onPress={() => setBTier(t)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            bTier === t && styles.chipTextActive,
                          ]}
                        >
                          {t.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.presetRow}>
                      {CATEGORY_PRESETS.map((cat) => (
                        <TouchableOpacity
                          key={cat}
                          style={[
                            styles.presetChip,
                            bCategory === cat && styles.presetChipActive,
                          ]}
                          onPress={() => setBCategory(cat)}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              bCategory === cat && styles.presetTextActive,
                            ]}
                          >
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                  <TextInput
                    style={styles.input}
                    value={bCategory}
                    onChangeText={setBCategory}
                    placeholder="Category name"
                    placeholderTextColor={COLORS.textMuted}
                    accessibilityLabel="Budget category name"
                  />
                  <TextInput
                    style={styles.input}
                    value={bLimitText}
                    onChangeText={setBLimitText}
                    keyboardType="numeric"
                    placeholder="Monthly limit (₹)"
                    placeholderTextColor={COLORS.textMuted}
                    accessibilityLabel="Monthly budget limit in rupees"
                  />
                  <TouchableOpacity
                    style={styles.submitBtn}
                    onPress={handleCreateBudget}
                  >
                    <Text style={styles.submitText}>Save Budget</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {budgets.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    No budgets set yet. Tap "New Budget" to cap category spending.
                  </Text>
                </View>
              ) : null}

              {budgets.map((b) => {
                const spent = transactions
                  .filter(
                    (t) =>
                      t.tier === b.tier &&
                      t.type === 'expense' &&
                      t.category.toLowerCase() === b.category.toLowerCase()
                  )
                  .reduce((s, t) => s + t.amount, 0);
                const pct = Math.min(100, Math.round((spent / b.monthlyLimit) * 100));
                const over = spent > b.monthlyLimit;
                return (
                  <View key={b.id} style={styles.itemCard}>
                    <View style={styles.itemTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{b.category}</Text>
                        <Text style={styles.itemSub}>
                          {b.tier.toUpperCase()} • {formatINR(spent)} of{' '}
                          {formatINR(b.monthlyLimit)} ({pct}%)
                        </Text>
                      </View>
                      {over ? (
                        <View style={styles.overBadge}>
                          <Text style={styles.overText}>OVER</Text>
                        </View>
                      ) : null}
                      <TouchableOpacity
                        onPress={() => removeBudget(b.id)}
                        style={{ padding: 4 }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={COLORS.textMuted}
                        />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.track}>
                      <View
                        style={[
                          styles.fill,
                          {
                            width: `${pct}%`,
                            backgroundColor: over
                              ? COLORS.rose
                              : pct >= 80
                              ? COLORS.amber
                              : COLORS.emerald,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </>
          ) : (
            <>
              <View style={styles.rowHeader}>
                <Text style={styles.sectionTitle}>Savings Goals</Text>
                <TouchableOpacity
                  style={styles.addPill}
                  onPress={() => setShowGoalForm(!showGoalForm)}
                >
                  <Ionicons
                    name={showGoalForm ? 'close' : 'add'}
                    size={15}
                    color={COLORS.primary}
                  />
                  <Text style={styles.addPillText}>
                    {showGoalForm ? 'Cancel' : 'New Goal'}
                  </Text>
                </TouchableOpacity>
              </View>

              {showGoalForm ? (
                <View style={styles.formCard}>
                  <View style={styles.tierRow}>
                    {(['personal', 'family', 'msme'] as Tier[]).map((t) => (
                      <TouchableOpacity
                        key={t}
                        style={[styles.chip, gTier === t && styles.chipActive]}
                        onPress={() => setGTier(t)}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            gTier === t && styles.chipTextActive,
                          ]}
                        >
                          {t.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.input}
                    value={gTitle}
                    onChangeText={setGTitle}
                    placeholder="Goal name (e.g. Emergency Fund, Teen Laptop)"
                    placeholderTextColor={COLORS.textMuted}
                    accessibilityLabel="Savings goal title"
                  />
                  <TextInput
                    style={styles.input}
                    value={gTargetText}
                    onChangeText={setGTargetText}
                    keyboardType="numeric"
                    placeholder="Target amount (₹)"
                    placeholderTextColor={COLORS.textMuted}
                    accessibilityLabel="Savings goal target amount in rupees"
                  />
                  <TouchableOpacity
                    style={styles.submitBtn}
                    onPress={handleCreateGoal}
                  >
                    <Text style={styles.submitText}>Create Savings Goal</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {savingsGoals.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    No savings goals yet. Tap "New Goal" to start saving.
                  </Text>
                </View>
              ) : null}

              {savingsGoals.map((g) => {
                const pct = Math.min(
                  100,
                  Math.round((g.savedAmount / Math.max(1, g.targetAmount)) * 100)
                );
                return (
                  <View key={g.id} style={styles.itemCard}>
                    <View style={styles.itemTop}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemTitle}>{g.title}</Text>
                        <Text style={styles.itemSub}>
                          {g.tier.toUpperCase()} • {formatINR(g.savedAmount)} /{' '}
                          {formatINR(g.targetAmount)} ({pct}%)
                        </Text>
                      </View>
                    </View>
                    <View style={styles.track}>
                      <View
                        style={[
                          styles.fill,
                          { width: `${pct}%`, backgroundColor: COLORS.primary },
                        ]}
                      />
                    </View>
                    <View style={styles.contribRow}>
                      <TextInput
                        style={styles.contribInput}
                        value={contribAmounts[g.id] ?? ''}
                        onChangeText={(txt) =>
                          setContribAmounts((prev) => ({ ...prev, [g.id]: txt }))
                        }
                        keyboardType="numeric"
                        placeholder="Add ₹..."
                        placeholderTextColor={COLORS.textMuted}
                      />
                      <TouchableOpacity
                        style={styles.contribBtn}
                        onPress={() => handleContribute(g.id)}
                      >
                        <Text style={styles.contribBtnText}>+ Contribute</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 3, width: 56 },
  backText: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary },
  topTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
  container: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  insightsList: { gap: 8 },
  insightCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
  },
  insightInfo: { backgroundColor: COLORS.primaryLight, borderColor: '#BFDBFE' },
  insightPos: { backgroundColor: COLORS.emeraldLight, borderColor: '#A7F3D0' },
  insightWarn: { backgroundColor: COLORS.amberLight, borderColor: '#FDE68A' },
  insightTitle: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary },
  insightDetail: { marginTop: 2, fontSize: 11.5, color: COLORS.textSecondary, lineHeight: 16 },
  segment: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: COLORS.navy },
  segText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  segTextActive: { color: COLORS.textInverse },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  addPillText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...SHADOWS.card,
  },
  tierRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.textInverse },
  presetRow: { flexDirection: 'row', gap: 6 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetChipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  presetText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  presetTextActive: { color: COLORS.primary, fontWeight: '700' },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitText: { fontSize: 13, fontWeight: '800', color: COLORS.textInverse },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyText: { fontSize: 12, color: COLORS.textMuted, textAlign: 'center' },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
    ...SHADOWS.card,
  },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary },
  itemSub: { marginTop: 2, fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  overBadge: {
    backgroundColor: COLORS.roseLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  overText: { fontSize: 10, fontWeight: '800', color: COLORS.rose },
  track: {
    height: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 4 },
  contribRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  contribInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contribBtn: {
    backgroundColor: COLORS.emerald,
    borderRadius: 9,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  contribBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.textInverse },
});
