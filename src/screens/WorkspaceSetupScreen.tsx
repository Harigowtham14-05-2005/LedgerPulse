import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../theme/theme';
import { RootStackParamList, StartingMode } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceSetup'>;

const MODES: {
  id: StartingMode;
  title: string;
  subtitle: string;
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    id: 'all',
    title: 'Personal + Family + MSME',
    subtitle: 'Full 3-tier shared ledger with 1-tap switching',
    badge: 'All 3 Tiers',
    icon: 'layers-outline',
  },
  {
    id: 'family_gate',
    title: 'Parent & Teen Allowance Gate',
    subtitle: 'Manage daily caps & live teen UPI approvals',
    badge: 'Family Focus',
    icon: 'people-outline',
  },
  {
    id: 'msme_only',
    title: 'MSME / Kirana Shop Ledger',
    subtitle: 'Track daily sales, stock restocks & AR/AP runway',
    badge: 'Business Only',
    icon: 'storefront-outline',
  },
];

export const WorkspaceSetupScreen: React.FC<Props> = ({ navigation }) => {
  const {
    startingMode,
    setStartingMode,
    safetyBuffer,
    setSafetyBuffer,
    offlineEnabled,
    setOfflineEnabled,
    setActiveTier,
    saveOnboardingProfile,
  } = useLedger();

  const [bufferInput, setBufferInput] = useState(String(safetyBuffer));

  const handleContinue = () => {
    const parsed = parseInt(bufferInput.replace(/[^0-9]/g, ''), 10);
    const resolvedBuffer = !isNaN(parsed) && parsed > 0 ? parsed : safetyBuffer;
    if (!isNaN(parsed) && parsed > 0) {
      setSafetyBuffer(parsed);
    }
    if (startingMode === 'family_gate') {
      setActiveTier('family');
    } else if (startingMode === 'msme_only') {
      setActiveTier('msme');
    } else {
      setActiveTier('personal');
    }
    void saveOnboardingProfile({
      startingMode,
      safetyBuffer: resolvedBuffer,
      offlineEnabled,
    });
    navigation.replace('MainTabs');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <TouchableOpacity
          style={styles.backRow}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <Text style={styles.stepLabel}>STEP 1 OF 2 • WORKSPACE SETUP</Text>
        <Text style={styles.heading} accessibilityRole="header">Choose Your Starting Mode</Text>
        <Text style={styles.subheading}>
          All 3 tiers share one immutable double-entry ledger with role-scoped permissions.
        </Text>

        <View style={styles.modeList}>
          {MODES.map((mode) => {
            const selected = startingMode === mode.id;
            return (
              <TouchableOpacity
                key={mode.id}
                style={[styles.modeCard, selected && styles.modeCardSelected]}
                onPress={() => setStartingMode(mode.id)}
                activeOpacity={0.85}
                accessibilityRole="radio"
                accessibilityLabel={mode.title}
                accessibilityState={{ selected }}
              >
                <View style={styles.modeHeader}>
                  <View
                    style={[
                      styles.modeIcon,
                      selected && { backgroundColor: COLORS.primary },
                    ]}
                  >
                    <Ionicons
                      name={mode.icon}
                      size={20}
                      color={selected ? COLORS.textInverse : COLORS.primary}
                    />
                  </View>
                  <View style={styles.modeBody}>
                    <Text style={styles.modeTitle}>{mode.title}</Text>
                    <Text style={styles.modeSubtitle}>{mode.subtitle}</Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      selected && { borderColor: COLORS.primary },
                    ]}
                  >
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </View>
                <View style={styles.badgeWrap}>
                  <Text
                    style={[
                      styles.badgeText,
                      selected && { color: COLORS.primary },
                    ]}
                  >
                    {mode.badge}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.configCard}>
          <Text style={styles.configLabel}>Set Safety Buffer (₹)</Text>
          <Text style={styles.configHint}>
            Forecast alerts trigger whenever projected balance dips below this floor.
          </Text>
          <View style={styles.inputRow}>
            <Text style={styles.rupeePrefix}>₹</Text>
            <TextInput
              style={styles.input}
              value={bufferInput}
              onChangeText={setBufferInput}
              keyboardType="numeric"
              placeholder="10000"
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Safety Buffer amount in rupees"
            />
          </View>
        </View>

        <View style={styles.toggleCard}>
          <View style={styles.toggleTextWrap}>
            <Text style={styles.configLabel}>Enable Offline SQLite Outbox</Text>
            <Text style={styles.configHint}>
              Queue transactions locally with UUIDv4 keys during UPI/network outages.
            </Text>
          </View>
          <Switch
            value={offlineEnabled}
            onValueChange={setOfflineEnabled}
            trackColor={{ false: COLORS.border, true: '#93C5FD' }}
            thumbColor={offlineEnabled ? COLORS.primary : '#F1F5F9'}
            accessibilityLabel="Enable Offline SQLite Outbox"
          />
        </View>

        <TouchableOpacity
          style={styles.continueButton}
          onPress={handleContinue}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Continue to Ledger"
        >
          <Text style={styles.continueText}>Continue to Ledger</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.textInverse} />
        </TouchableOpacity>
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
    padding: 20,
    paddingBottom: 36,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 14,
  },
  backText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.8,
  },
  heading: {
    marginTop: 6,
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
  },
  subheading: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
    marginBottom: 18,
  },
  modeList: {
    gap: 12,
    marginBottom: 18,
  },
  modeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  modeCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#F8FBFF',
  },
  modeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBody: {
    flex: 1,
  },
  modeTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  modeSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  badgeWrap: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  configCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    ...SHADOWS.card,
  },
  configLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  configHint: {
    marginTop: 3,
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  inputRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rupeePrefix: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginRight: 6,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 22,
    ...SHADOWS.card,
  },
  toggleTextWrap: {
    flex: 1,
  },
  continueButton: {
    backgroundColor: COLORS.navy,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  continueText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
});
