import React from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS, formatINR } from '../theme/theme';
import { escapeHtml } from '../utils/htmlEscape';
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
      if (format === 'CSV') {
        const header = 'id,tier,type,merchant,category,amount,payment_method,timestamp,status';
        const rows = transactions.map((t) =>
          [
            t.id,
            t.tier,
            t.type,
            `"${t.merchant.replace(/"/g, '""')}"`,
            `"${t.category.replace(/"/g, '""')}"`,
            t.amount,
            `"${t.paymentMethod}"`,
            `"${t.timestamp}"`,
            t.status,
          ].join(',')
        );
        const csv = [header, ...rows].join('\n');

        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'LedgerPulse_Statement.csv';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          return;
        }

        const csvFile = new File(Paths.cache, 'LedgerPulse_Statement.csv');
        csvFile.create({ overwrite: true });
        csvFile.write(csv);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(csvFile.uri, {
            mimeType: 'text/csv',
            dialogTitle: 'Download LedgerPulse CSV',
          });
        } else {
          Alert.alert('CSV Saved', `Saved to ${csvFile.uri}`);
        }
        return;
      }

      const totalIn = transactions
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const totalOut = transactions
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      const txRowsHtml = transactions
        .map(
          (t) =>
            `<tr>
              <td>${escapeHtml(t.tier.toUpperCase())}</td>
              <td>${t.type === 'income' ? 'Credit' : 'Debit'}</td>
              <td>${escapeHtml(t.merchant)}</td>
              <td>${escapeHtml(t.category)}</td>
              <td>${escapeHtml(t.paymentMethod)}</td>
              <td style="text-align:right;font-weight:700;color:${
                t.type === 'income' ? '#059669' : '#0F172A'
              }">${t.type === 'income' ? '+' : '-'}₹${Math.round(t.amount).toLocaleString('en-IN')}</td>
            </tr>`
        )
        .join('');

      const html = `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: -apple-system, Helvetica, Arial, sans-serif; padding: 24px; color: #0F172A; }
            h1 { color: #0B132B; margin-bottom: 4px; }
            .sub { color: #64748B; font-size: 13px; margin-bottom: 18px; }
            .summary { display: flex; gap: 16px; margin-bottom: 20px; }
            .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th { background: #0B132B; color: #fff; text-align: left; padding: 8px; }
            td { border-bottom: 1px solid #E2E8F0; padding: 8px; }
          </style>
        </head>
        <body>
          <h1>LedgerPulse Verified Statement</h1>
          <div class="sub">${userProfile ? `${escapeHtml(userProfile.fullName)} (${escapeHtml(userProfile.email)})` : 'LedgerPulse User'} • ${transactions.length} Entries</div>
          <div class="summary">
            <div class="box"><strong>Total Credit:</strong> +₹${Math.round(totalIn).toLocaleString('en-IN')}</div>
            <div class="box"><strong>Total Debit:</strong> -₹${Math.round(totalOut).toLocaleString('en-IN')}</div>
            <div class="box"><strong>Net Balance:</strong> ₹${Math.round(totalIn - totalOut).toLocaleString('en-IN')}</div>
          </div>
          <table>
            <thead><tr><th>Tier</th><th>Type</th><th>Merchant</th><th>Category</th><th>Method</th><th style="text-align:right">Amount</th></tr></thead>
            <tbody>${txRowsHtml || '<tr><td colspan="6">No transactions recorded yet.</td></tr>'}</tbody>
          </table>
        </body>
      </html>`;

      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        return;
      }

      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Download LedgerPulse PDF Statement',
        });
      } else {
        Alert.alert('PDF Ready', `Saved to ${uri}`);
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
