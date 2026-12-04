import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

const MODE_OPTIONS: { id: StartingMode; label: string }[] = [
  { id: 'all', label: 'All 3 Tiers' },
  { id: 'family_gate', label: 'Family Gate' },
  { id: 'msme_only', label: 'MSME Only' },
];

export const ProfileScreen: React.FC<Props> = ({ navigation }) => {
  const {
    userProfile,
    startingMode,
    setStartingMode,
    safetyBuffer,
    setSafetyBuffer,
    teenDailyCap,
    setTeenDailyCap,
    offlineEnabled,
    setOfflineEnabled,
    duplicateGuardEnabled,
    setDuplicateGuardEnabled,
    transactions,
    outboxQueue,
    anomalies,
    saveOnboardingProfile,
    signOutUser,
  } = useLedger();

  const [fullName, setFullName] = useState(userProfile?.fullName ?? '');
  const [businessName, setBusinessName] = useState(
    userProfile?.businessName ?? ''
  );
  const [bufferText, setBufferText] = useState(String(safetyBuffer));
  const [capText, setCapText] = useState(String(teenDailyCap));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName);
      setBusinessName(userProfile.businessName ?? '');
    }
  }, [userProfile]);

  const pendingOutbox = outboxQueue.filter((i) => i.status === 'queued').length;
  const pendingAlerts = anomalies.filter((a) => a.status === 'pending').length;

  const handleSave = async () => {
    const parsedBuffer = parseInt(bufferText.replace(/[^0-9]/g, ''), 10);
    const parsedCap = parseInt(capText.replace(/[^0-9]/g, ''), 10);
    const nextBuffer = !isNaN(parsedBuffer) && parsedBuffer > 0 ? parsedBuffer : safetyBuffer;
    const nextCap = !isNaN(parsedCap) && parsedCap > 0 ? parsedCap : teenDailyCap;

    setSafetyBuffer(nextBuffer);
    setTeenDailyCap(nextCap);

    setSaving(true);
    try {
      await saveOnboardingProfile({
        fullName: fullName.trim() || userProfile?.fullName || 'User',
        businessName: businessName.trim() || undefined,
        startingMode,
        safetyBuffer: nextBuffer,
        teenDailyCap: nextCap,
        offlineEnabled,
        duplicateGuardEnabled,
      });
      Alert.alert(
        'Profile Updated',
        userProfile
          ? 'Your profile & guardrail settings were saved to Supabase.'
          : 'Settings saved locally. Sign in to sync your profile to Supabase.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigation.reset({
      index: 0,
      routes: [{ name: 'Welcome' }],
    });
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
          User Profile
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
        {/* Profile Identity Hero */}
        <View style={styles.heroCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(fullName || userProfile?.email || 'G').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.heroInfo}>
            <Text style={styles.heroName}>
              {userProfile ? fullName || userProfile.fullName : 'Guest / Offline User'}
            </Text>
            <Text style={styles.heroEmail}>
              {userProfile ? userProfile.email : 'Not signed in to Supabase'}
            </Text>
            {businessName ? (
              <Text style={styles.heroBusiness}>{businessName}</Text>
            ) : null}
          </View>
        </View>

        {/* Live Ledger Summary */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{transactions.length}</Text>
            <Text style={styles.statLabel}>Entries</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{pendingOutbox}</Text>
            <Text style={styles.statLabel}>Queued</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{pendingAlerts}</Text>
            <Text style={styles.statLabel}>Alerts</Text>
          </View>
        </View>

        {/* Editable Profile Form */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account & Business Info</Text>

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your full name"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Full name"
          />

          <Text style={styles.label}>Shop / Business Name</Text>
          <TextInput
            style={styles.input}
            value={businessName}
            onChangeText={setBusinessName}
            placeholder="Optional MSME shop name"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Shop or business name"
          />

          <Text style={styles.label}>Default Starting Mode</Text>
          <View style={styles.modeRow}>
            {MODE_OPTIONS.map((opt) => {
              const active = startingMode === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.modeChip, active && styles.modeChipActive]}
                  onPress={() => setStartingMode(opt.id)}
                  activeOpacity={0.85}
                >
                  <Text
                    style={[styles.modeText, active && styles.modeTextActive]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Guardrails */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Financial Guardrails</Text>

          <Text style={styles.label}>Safety Buffer (₹)</Text>
          <TextInput
            style={styles.input}
            value={bufferText}
            onChangeText={setBufferText}
            keyboardType="numeric"
            placeholder="10000"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Safety buffer in rupees"
          />

          <Text style={styles.label}>Teen Daily Cap (₹)</Text>
          <TextInput
            style={styles.input}
            value={capText}
            onChangeText={setCapText}
            keyboardType="numeric"
            placeholder="500"
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Teen daily cap in rupees"
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Offline SQLite Outbox</Text>
            <Switch
              value={offlineEnabled}
              onValueChange={setOfflineEnabled}
              trackColor={{ false: COLORS.border, true: '#93C5FD' }}
              thumbColor={offlineEnabled ? COLORS.primary : '#F1F5F9'}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>5-Min Duplicate Hash Guard</Text>
            <Switch
              value={duplicateGuardEnabled}
              onValueChange={setDuplicateGuardEnabled}
              trackColor={{ false: COLORS.border, true: '#93C5FD' }}
              thumbColor={duplicateGuardEnabled ? COLORS.primary : '#F1F5F9'}
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Save profile changes"
        >
          {saving ? (
            <ActivityIndicator color={COLORS.textInverse} />
          ) : (
            <>
              <Ionicons name="save-outline" size={18} color={COLORS.textInverse} />
              <Text style={styles.saveBtnText}>Save Profile Changes</Text>
            </>
          )}
        </TouchableOpacity>

        {userProfile ? (
          <TouchableOpacity
            style={styles.signOutBtn}
            onPress={() => void handleSignOut()}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Sign out of LedgerPulse"
          >
            <Ionicons name="log-out-outline" size={18} color={COLORS.rose} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.signInBtn}
            onPress={() => navigation.navigate('Auth', { initialMode: 'signin' })}
            activeOpacity={0.85}
          >
            <Ionicons name="person-add-outline" size={18} color={COLORS.primary} />
            <Text style={styles.signInText}>Sign In or Create Account</Text>
          </TouchableOpacity>
        )}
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
    gap: 14,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 16,
    ...SHADOWS.elevated,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.navy,
  },
  heroInfo: {
    flex: 1,
  },
  heroName: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  heroEmail: {
    marginTop: 2,
    fontSize: 12,
    color: '#CBD5E1',
  },
  heroBusiness: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statLabel: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginTop: 10,
    marginBottom: 5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  modeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modeChipActive: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  modeTextActive: {
    color: COLORS.textInverse,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.elevated,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  signOutBtn: {
    backgroundColor: COLORS.roseLight,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.rose,
  },
  signInBtn: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  signInText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primary,
  },
});
