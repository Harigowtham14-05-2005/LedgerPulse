import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { exportLedgerReport } from '../utils/reportGenerators';
import { MainTabParamList, RootStackParamList } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';
import { StatusHeader } from '../components/StatusHeader';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Reports'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export const ReportsSettingsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const {
    teenDailyCap,
    setTeenDailyCap,
    safetyBuffer,
    setSafetyBuffer,
    duplicateGuardEnabled,
    setDuplicateGuardEnabled,
    transactions,
    userProfile,
    signOutUser,
  } = useLedger();

  const handleSignOut = async () => {
    await signOutUser();
    navigation.getParent<NativeStackNavigationProp<RootStackParamList>>()?.reset({
      index: 0,
      routes: [{ name: 'Welcome' }],
    });
  };

  const handleExport = async (format: 'PDF' | 'CSV') => {
    try {
      const savedMessage = await exportLedgerReport(format, transactions, userProfile);
      if (savedMessage) {
        Alert.alert(`${format} Ready`, savedMessage);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not export file.';
      Alert.alert('Export Failed', message);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusHeader subtitle="Reports, Credit & Settings" />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* MSME Credit-Ready Ledger Card */}
        <View style={styles.creditCard}>
          <View style={styles.creditHeader}>
            <View style={styles.creditIcon}>
              <Ionicons name="document-text" size={20} color="#6EE7B7" />
            </View>
            <View style={styles.creditText}>
              <Text style={styles.creditTitle}>MSME Credit-Ready Ledger</Text>
              <Text style={styles.creditSub}>
                Clean 30-day cash-flow ready for formal credit & audit
              </Text>
            </View>
          </View>

          <View style={styles.exportRow}>
            <TouchableOpacity
              style={styles.pdfBtn}
              onPress={() => handleExport('PDF')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Export PDF statement"
              accessibilityHint="Generates and opens or shares a printable 30-day PDF ledger statement"
            >
              <Ionicons name="download-outline" size={16} color={COLORS.navy} />
              <Text style={styles.pdfBtnText}>Export PDF Statement</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.csvBtn}
              onPress={() => handleExport('CSV')}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Share or download CSV statement"
              accessibilityHint="Exports all ledger transactions as a CSV spreadsheet"
            >
              <Ionicons name="share-outline" size={16} color={COLORS.textInverse} />
              <Text style={styles.csvBtnText}>Share CSV</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Controls */}
        <Text style={styles.sectionTitle}>Guardrails & Thresholds</Text>

        <View style={styles.settingCard}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Teen Daily Spend Cap</Text>
              <Text style={styles.settingSub}>
                Requests above this trigger live parent Spend Gate
              </Text>
            </View>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setTeenDailyCap(Math.max(100, teenDailyCap - 100))}
                accessibilityRole="button"
                accessibilityLabel="Decrease teen daily cap by 100 rupees"
              >
                <Text style={styles.stepBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.stepVal}>{formatINR(teenDailyCap)}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setTeenDailyCap(teenDailyCap + 100)}
                accessibilityRole="button"
                accessibilityLabel="Increase teen daily cap by 100 rupees"
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.rowDivider} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Safety Buffer Alert</Text>
              <Text style={styles.settingSub}>
                30-day forecast flags crunch below this floor
              </Text>
            </View>
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() =>
                  setSafetyBuffer(Math.max(2000, safetyBuffer - 2000))
                }
                accessibilityRole="button"
                accessibilityLabel="Decrease safety buffer by 2000 rupees"
              >
                <Text style={styles.stepBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.stepVal}>{formatINR(safetyBuffer)}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setSafetyBuffer(safetyBuffer + 2000)}
                accessibilityRole="button"
                accessibilityLabel="Increase safety buffer by 2000 rupees"
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.rowDivider} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>5-Min Duplicate Hash Guard</Text>
              <Text style={styles.settingSub}>
                Auto-blocks duplicate vendor bills & UPI retries
              </Text>
            </View>
            <Switch
              value={duplicateGuardEnabled}
              onValueChange={setDuplicateGuardEnabled}
              trackColor={{ false: COLORS.border, true: '#93C5FD' }}
              thumbColor={duplicateGuardEnabled ? COLORS.primary : '#F1F5F9'}
              accessibilityLabel="Toggle 5-minute duplicate hash guard"
            />
          </View>
        </View>

        {/* Post-Hackathon Roadmap */}
        <View style={styles.roadmapCard}>
          <View style={styles.roadmapTop}>
            <Text style={styles.roadmapTitle}>RBI Account Aggregator Feeds</Text>
            <View style={styles.soonBadge}>
              <Text style={styles.soonText}>Post-Hackathon</Text>
            </View>
          </View>
          <Text style={styles.roadmapSub}>
            Out of 24H scope: Live RBI AA KYC consent, GST-ready MSME invoicing, and Teen savings goals.
          </Text>
        </View>

        {/* Account Profile Card */}
        <TouchableOpacity
          style={styles.accountCard}
          onPress={() => navigation.navigate('Profile')}
          activeOpacity={0.85}
        >
          <View style={styles.accountInfo}>
            <Text style={styles.accountName}>
              {userProfile ? userProfile.fullName : 'Offline Demo Mode'}
            </Text>
            <Text style={styles.accountMeta}>
              {userProfile
                ? `${userProfile.email}${
                    userProfile.businessName ? ` • ${userProfile.businessName}` : ''
                  } • Tap to edit profile`
                : 'Tap to view profile or sign in to Supabase'}
            </Text>
          </View>
          {userProfile ? (
            <TouchableOpacity
              style={styles.signOutBtn}
              onPress={() => void handleSignOut()}
              activeOpacity={0.85}
            >
              <Ionicons name="log-out-outline" size={16} color={COLORS.rose} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.signInBtn}
              onPress={() => navigation.navigate('Auth', { initialMode: 'signin' })}
              activeOpacity={0.85}
            >
              <Text style={styles.signInText}>Sign In</Text>
            </TouchableOpacity>
          )}
        </TouchableOpacity>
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
  creditCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 16,
    ...SHADOWS.elevated,
  },
  creditHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  creditIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.navyMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  creditText: {
    flex: 1,
  },
  creditTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  creditSub: {
    marginTop: 2,
    fontSize: 12,
    color: '#CBD5E1',
  },
  exportRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  pdfBtn: {
    flex: 1.35,
    backgroundColor: '#34D399',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pdfBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.navy,
  },
  csvBtn: {
    flex: 1,
    backgroundColor: COLORS.navyMid,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  csvBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  settingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  settingSub: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  rowDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 10,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  stepVal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    minWidth: 52,
    textAlign: 'center',
  },
  roadmapCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  roadmapTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roadmapTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  soonBadge: {
    backgroundColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  soonText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  roadmapSub: {
    marginTop: 5,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  accountInfo: {
    flex: 1,
  },
  accountName: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  accountMeta: {
    marginTop: 2,
    fontSize: 11,
    color: COLORS.textMuted,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.roseLight,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  signOutText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.rose,
  },
  signInBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  signInText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
