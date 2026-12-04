import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { backendClient } from '../services/backendClient';

type Props = NativeStackScreenProps<RootStackParamList, 'MlPipeline'>;

export const MlPipelineScreen: React.FC<Props> = ({ navigation }) => {
  const { safetyBuffer } = useLedger();

  const [merchant, setMerchant] = useState('Swiggy Instamart groceries');
  const [amountText, setAmountText] = useState('12500');
  const [hourText, setHourText] = useState('2');
  const [tier, setTier] = useState<Tier>('personal');

  const [loading, setLoading] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);

  const [ml1, setMl1] = useState<{
    category: string;
    confidence: number;
    method: string;
    matched_tokens?: string[];
    top_predictions?: { category: string; probability: number }[];
  } | null>(null);

  const [ml2, setMl2] = useState<{
    is_anomaly: boolean;
    z_score: number;
    decision_score?: number;
    baseline_mean?: number;
    baseline_std?: number;
    sample_count?: number;
    reason: string;
  } | null>(null);

  const [ml3, setMl3] = useState<{
    model?: string;
    r2_score?: number;
    daily_burn?: number;
    starting_balance?: number;
    transaction_count?: number;
    crunch_flagged?: boolean;
    lowest_day?: number;
    lowest_balance?: number;
    shortfall?: number;
  } | null>(null);

  const runPipeline = useCallback(async () => {
    const parsedAmount = parseFloat(amountText.replace(/[^0-9.]/g, '')) || 100;
    const parsedHour = Math.min(
      23,
      Math.max(0, parseInt(hourText.replace(/[^0-9]/g, ''), 10) || 14)
    );

    setLoading(true);
    const start = Date.now();
    try {
      const [healthy, res1, res2, res3] = await Promise.all([
        backendClient.checkHealth(),
        backendClient.autotag(merchant, tier),
        backendClient.anomalyCheck(parsedAmount, parsedHour, 'expense'),
        backendClient.getForecast(safetyBuffer),
      ]);
      setBackendOnline(healthy);
      setLatencyMs(Date.now() - start);
      if (res1) setMl1(res1);
      if (res2) setMl2(res2);
      if (res3) setMl3(res3);
    } finally {
      setLoading(false);
    }
  }, [merchant, tier, amountText, hourText, safetyBuffer]);

  useEffect(() => {
    void runPipeline();
  }, []);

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
          Live 3-Model ML Pipeline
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
        {/* Status Banner */}
        <View style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    backendOnline === true
                      ? '#34D399'
                      : backendOnline === false
                      ? COLORS.amber
                      : '#94A3B8',
                },
              ]}
            />
            <Text style={styles.statusTitle}>
              {backendOnline === true
                ? 'FastAPI + scikit-learn Connected'
                : backendOnline === false
                ? 'FastAPI Offline (Start uvicorn on :8000)'
                : 'Checking ML Engine...'}
            </Text>
          </View>
          <Text style={styles.statusSub}>
            Real-time inference across NLP, Anomaly Detection & Time-Series Ridge
            {latencyMs !== null ? ` • ${latencyMs} ms` : ''}
          </Text>
        </View>

        {/* Live Input Controls */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>LIVE TRANSACTION INPUT</Text>
          <TextInput
            style={styles.input}
            value={merchant}
            onChangeText={setMerchant}
            placeholder="Merchant description (e.g. Swiggy, Wholesale rice)"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Merchant description for ML test"
          />
          <View style={styles.rowInputs}>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniLabel}>Amount (₹)</Text>
              <TextInput
                style={styles.input}
                value={amountText}
                onChangeText={setAmountText}
                keyboardType="numeric"
                placeholder="12500"
                placeholderTextColor={COLORS.textMuted}
                accessibilityLabel="Amount in rupees for anomaly test"
              />
            </View>
            <View style={{ width: 95 }}>
              <Text style={styles.miniLabel}>Hour (0-23)</Text>
              <TextInput
                style={styles.input}
                value={hourText}
                onChangeText={setHourText}
                keyboardType="numeric"
                placeholder="2"
                placeholderTextColor={COLORS.textMuted}
                accessibilityLabel="Hour of day from 0 to 23"
              />
            </View>
          </View>

          <View style={styles.tierRow}>
            {(['personal', 'family', 'msme'] as Tier[]).map((t) => {
              const active = tier === t;
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.tierChip, active && styles.tierChipActive]}
                  onPress={() => setTier(t)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[
                      styles.tierText,
                      active && styles.tierTextActive,
                    ]}
                  >
                    {t.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.runBtn}
            onPress={() => void runPipeline()}
            disabled={loading}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Run all 3 machine learning models live"
          >
            {loading ? (
              <ActivityIndicator color={COLORS.navy} />
            ) : (
              <>
                <Ionicons name="flash" size={17} color={COLORS.navy} />
                <Text style={styles.runBtnText}>Run All 3 ML Models Live</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Flow Arrow */}
        <View style={styles.flowArrow}>
          <Ionicons name="arrow-down" size={18} color={COLORS.primary} />
          <Text style={styles.flowText}>Parallel scikit-learn Inference</Text>
        </View>

        {/* ML #1: TF-IDF + LogisticRegression */}
        <View style={styles.modelCard}>
          <View style={styles.modelHeader}>
            <View style={[styles.stepBadge, { backgroundColor: COLORS.violetLight }]}>
              <Text style={[styles.stepNum, { color: COLORS.violet }]}>ML #1</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modelTitle}>TF-IDF + Logistic Regression</Text>
              <Text style={styles.modelSub}>POST /ml/autotag • NLP Categorization</Text>
            </View>
          </View>

          {ml1 ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultMain}>
                {ml1.category} ({ml1.confidence}% • {ml1.method})
              </Text>
              {ml1.matched_tokens && ml1.matched_tokens.length > 0 ? (
                <Text style={styles.tokensText}>
                  TF-IDF Tokens: {ml1.matched_tokens.join(', ')}
                </Text>
              ) : null}
              {ml1.top_predictions?.map((p) => (
                <View key={p.category} style={styles.probRow}>
                  <Text style={styles.probLabel}>{p.category}</Text>
                  <View style={styles.probTrack}>
                    <View
                      style={[
                        styles.probFill,
                        { width: `${Math.min(100, p.probability)}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.probVal}>{p.probability}%</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.waitingText}>Run pipeline to inspect NLP output.</Text>
          )}
        </View>

        {/* ML #2: IsolationForest */}
        <View style={styles.modelCard}>
          <View style={styles.modelHeader}>
            <View style={[styles.stepBadge, { backgroundColor: COLORS.amberLight }]}>
              <Text style={[styles.stepNum, { color: '#B45309' }]}>ML #2</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modelTitle}>Isolation Forest + Z-Score</Text>
              <Text style={styles.modelSub}>POST /ml/anomaly-check • [amount, hour]</Text>
            </View>
          </View>

          {ml2 ? (
            <View style={styles.resultBox}>
              <Text
                style={[
                  styles.resultMain,
                  { color: ml2.is_anomaly ? COLORS.rose : COLORS.emerald },
                ]}
              >
                {ml2.is_anomaly ? 'ANOMALY DETECTED' : 'NORMAL TRANSACTION'} • {ml2.z_score}σ
              </Text>
              <Text style={styles.metaLine}>
                Decision Score: {ml2.decision_score ?? 'N/A'} • Baseline: ₹
                {ml2.baseline_mean ?? 0} ± ₹{ml2.baseline_std ?? 0} ({ml2.sample_count ?? 180} samples)
              </Text>
              <Text style={styles.metaLine}>Reason: {ml2.reason}</Text>
            </View>
          ) : (
            <Text style={styles.waitingText}>Run pipeline to inspect anomaly score.</Text>
          )}
        </View>

        {/* ML #3: Polynomial Ridge Regression */}
        <View style={styles.modelCard}>
          <View style={styles.modelHeader}>
            <View style={[styles.stepBadge, { backgroundColor: COLORS.primaryLight }]}>
              <Text style={[styles.stepNum, { color: COLORS.primary }]}>ML #3</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modelTitle}>Polynomial Ridge Regression</Text>
              <Text style={styles.modelSub}>GET /forecast/30d • Supabase Ledger Fit</Text>
            </View>
          </View>

          {ml3 ? (
            <View style={styles.resultBox}>
              <Text style={styles.resultMain}>
                R² = {ml3.r2_score ?? 'N/A'} • Fit on {ml3.transaction_count ?? 0} live rows
              </Text>
              <Text style={styles.metaLine}>
                Starting Anchor: {formatINR(ml3.starting_balance ?? 0)} • Daily Burn:{' '}
                {formatINR(ml3.daily_burn ?? 0)}/day
              </Text>
              <Text style={styles.metaLine}>
                Lowest Point: Day {ml3.lowest_day} ({formatINR(ml3.lowest_balance ?? 0)})
              </Text>
              <TouchableOpacity
                style={styles.chartLink}
                onPress={() => navigation.navigate('Forecast')}
                activeOpacity={0.8}
              >
                <Text style={styles.chartLinkText}>Open 30-Day Forecast Chart</Text>
                <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.waitingText}>Run pipeline to inspect Ridge forecast.</Text>
          )}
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
    paddingBottom: 32,
    gap: 12,
  },
  statusCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 16,
    padding: 14,
    ...SHADOWS.elevated,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  statusSub: {
    marginTop: 4,
    fontSize: 11,
    color: '#94A3B8',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...SHADOWS.card,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
  },
  miniLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tierRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tierChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  tierChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  tierText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tierTextActive: {
    color: COLORS.textInverse,
  },
  runBtn: {
    backgroundColor: '#34D399',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  runBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.navy,
  },
  flowArrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  flowText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  modelCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...SHADOWS.card,
  },
  modelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  stepNum: {
    fontSize: 11,
    fontWeight: '800',
  },
  modelTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  modelSub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  resultBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 11,
    gap: 6,
  },
  resultMain: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  tokensText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.violet,
  },
  probRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  probLabel: {
    width: 115,
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  probTrack: {
    flex: 1,
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  probFill: {
    height: '100%',
    backgroundColor: COLORS.violet,
    borderRadius: 3,
  },
  probVal: {
    width: 40,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
  },
  metaLine: {
    fontSize: 11,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  chartLink: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chartLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  waitingText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
