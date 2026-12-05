import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { COLORS, SHADOWS } from '../theme/theme';
import { RootStackParamList } from '../types/ledger';
import { supabaseService } from '../services/supabaseClient';
import { useLedger } from '../context/LedgerContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Auth'>;

export const AuthScreen: React.FC<Props> = ({ navigation, route }) => {
  const { applyUserProfile } = useLedger();
  const [mode, setMode] = useState<'signin' | 'signup'>(
    route.params?.initialMode ?? 'signup'
  );
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [awaitingVerification, setAwaitingVerification] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      Alert.alert('Missing Name', 'Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const res = await supabaseService.signUp({
          email,
          password,
          fullName,
          businessName,
        });
        if (!res.user) {
          Alert.alert('Sign Up Failed', res.error ?? 'Could not create account.');
          return;
        }
        if (res.needsEmailConfirm) {
          setAwaitingVerification(true);
          return;
        }
        applyUserProfile(res.user);
        navigation.replace('WorkspaceSetup');
      } else {
        const res = await supabaseService.signIn({ email, password });
        if (!res.user) {
          Alert.alert('Sign In Failed', res.error ?? 'Invalid credentials.');
          return;
        }
        applyUserProfile(res.user);
        navigation.replace('MainTabs');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setLoading(true);
    try {
      const res = await supabaseService.signIn({ email, password });
      if (!res.user) {
        Alert.alert(
          'Not Verified Yet',
          'Please open the verification link sent to your email first, then tap Continue.'
        );
        return;
      }
      applyUserProfile(res.user);
      navigation.replace('WorkspaceSetup');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    try {
      const res = await supabaseService.resendVerificationEmail(email);
      if (res.error) {
        Alert.alert('Resend Failed', res.error);
      } else {
        Alert.alert('Email Sent', `A new verification link was sent to ${email.trim()}.`);
      }
    } finally {
      setLoading(false);
    }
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
            <Ionicons name="chevron-back" size={20} color={COLORS.textInverse} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.logoBox}>
              <Ionicons
                name={awaitingVerification ? 'mail-unread-outline' : 'pulse'}
                size={26}
                color="#34D399"
              />
            </View>
            <Text style={styles.title} accessibilityRole="header">
              {awaitingVerification
                ? 'Verify Your Email'
                : mode === 'signup'
                ? 'Create Your Account'
                : 'Welcome Back'}
            </Text>
            <Text style={styles.subtitle} accessibilityLiveRegion="polite">
              {awaitingVerification
                ? `We sent a verification link to ${email.trim()}. You must verify your email before starting onboarding.`
                : mode === 'signup'
                ? 'Save your Personal, Family & MSME ledger profile to Supabase.'
                : 'Sign in to restore your saved onboarding preferences & ledger.'}
            </Text>
          </View>

          {awaitingVerification ? (
            <View style={styles.formCard}>
              <Text style={styles.verifyHint} accessibilityLiveRegion="polite">
                1. Open your email inbox and tap the Supabase verification link.{'\n'}
                2. Return here and tap the button below to unlock onboarding.
              </Text>

              <TouchableOpacity
                style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                onPress={handleCheckVerified}
                disabled={loading}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="I have verified my email, continue to onboarding"
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.navy} />
                ) : (
                  <>
                    <Text style={styles.submitText}>I've Verified — Continue</Text>
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.navy} />
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resendBtn}
                onPress={handleResend}
                disabled={loading}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Resend verification email"
              >
                <Text style={styles.resendText}>Resend Verification Link</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.changeEmailBtn}
                onPress={() => setAwaitingVerification(false)}
                activeOpacity={0.75}
              >
                <Text style={styles.changeEmailText}>Change Email / Back</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.modeToggle}>
                {(['signup', 'signin'] as const).map((tab) => {
                  const active = mode === tab;
                  return (
                    <TouchableOpacity
                      key={tab}
                      style={[styles.modeBtn, active && styles.modeBtnActive]}
                      onPress={() => setMode(tab)}
                      activeOpacity={0.85}
                      accessibilityRole="tab"
                      accessibilityLabel={tab === 'signup' ? 'Sign Up' : 'Sign In'}
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.modeText, active && styles.modeTextActive]}>
                        {tab === 'signup' ? 'Sign Up' : 'Sign In'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.formCard}>
                {mode === 'signup' ? (
                  <>
                    <Text style={styles.label}>Full Name</Text>
                    <TextInput
                      style={styles.input}
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder="e.g. Hari Gowtham"
                      placeholderTextColor={COLORS.textMuted}
                      autoCapitalize="words"
                      accessibilityLabel="Full name"
                    />

                    <Text style={styles.label}>Shop / Business Name (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      value={businessName}
                      onChangeText={setBusinessName}
                      placeholder="e.g. Sri Murugan Kirana"
                      placeholderTextColor={COLORS.textMuted}
                      accessibilityLabel="Shop or business name"
                    />
                  </>
                ) : null}

                <Text style={styles.label}>Email Address</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  accessibilityLabel="Email address"
                />

                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Minimum 6 characters"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry
                  accessibilityLabel="Password"
                />

                <TouchableOpacity
                  style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                  onPress={handleSubmit}
                  disabled={loading}
                  activeOpacity={0.88}
                  accessibilityRole="button"
                  accessibilityLabel={mode === 'signup' ? 'Create Account and Continue' : 'Sign In to Ledger'}
                >
                  {loading ? (
                    <ActivityIndicator color={COLORS.navy} />
                  ) : (
                    <>
                      <Text style={styles.submitText}>
                        {mode === 'signup' ? 'Create Account & Continue' : 'Sign In to Ledger'}
                      </Text>
                      <Ionicons name="arrow-forward" size={18} color={COLORS.navy} />
                    </>
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.guestBtn}
                onPress={() =>
                  navigation.replace(mode === 'signup' ? 'WorkspaceSetup' : 'MainTabs')
                }
                activeOpacity={0.75}
              >
                <Text style={styles.guestText}>Continue in Offline Demo Mode</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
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
    color: COLORS.textInverse,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.navyMid,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: -0.4,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: '#94A3B8',
    textAlign: 'center',
  },
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.navyMid,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2A3655',
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: '#34D399',
  },
  modeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94A3B8',
  },
  modeTextActive: {
    color: COLORS.navy,
    fontWeight: '800',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    ...SHADOWS.elevated,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    marginTop: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  submitBtn: {
    marginTop: 20,
    backgroundColor: '#34D399',
    borderRadius: 13,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.navy,
  },
  guestBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 10,
  },
  guestText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
    textDecorationLine: 'underline',
  },
  verifyHint: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  resendBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  changeEmailBtn: {
    marginTop: 12,
    alignItems: 'center',
    paddingVertical: 6,
  },
  changeEmailText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
