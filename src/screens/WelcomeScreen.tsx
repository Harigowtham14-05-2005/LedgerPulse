import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../theme/theme';
import { RootStackParamList } from '../types/ledger';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

const HIGHLIGHTS = [
  {
    icon: 'layers-outline' as const,
    title: '3-Tier Shared Ledger',
    desc: 'Switch Personal, Family & MSME khata in 1 tap.',
    color: '#38BDF8',
  },
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'Teen Spend Gates',
    desc: 'Live parent approval when allowance caps are crossed.',
    color: '#A78BFA',
  },
  {
    icon: 'cloud-offline-outline' as const,
    title: 'Offline SQLite Sync',
    desc: 'UUIDv4 outbox prevents lost or duplicate UPI records.',
    color: '#34D399',
  },
];

export const WelcomeScreen: React.FC<Props> = ({ navigation }) => {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.heroSection}>
          <View style={styles.logoBox}>
            <Ionicons name="pulse" size={34} color="#34D399" />
          </View>
          <Text style={styles.title} accessibilityRole="header">LedgerPulse</Text>
          <Text style={styles.subtitle}>
            Unified Finance OS for{'\n'}Personal, Family & MSME
          </Text>
          <View style={styles.pillBadge}>
            <Text style={styles.pillText}>TEAM NEXBUILD • PS-FIN-01</Text>
          </View>
        </View>

        <View style={styles.cardsContainer}>
          {HIGHLIGHTS.map((item) => (
            <View key={item.title} style={styles.featureCard}>
              <View style={[styles.iconWrap, { borderColor: item.color }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <View style={styles.featureText}>
                <Text style={styles.featureTitle}>{item.title}</Text>
                <Text style={styles.featureDesc}>{item.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.88}
            onPress={() => navigation.navigate('Auth', { initialMode: 'signup' })}
            accessibilityRole="button"
            accessibilityLabel="Get Started and create account"
          >
            <Text style={styles.primaryButtonText}>Get Started</Text>
            <Ionicons name="arrow-forward" size={18} color={COLORS.navy} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Auth', { initialMode: 'signin' })}
            accessibilityRole="button"
            accessibilityLabel="Already have an account? Sign In"
          >
            <Text style={styles.secondaryButtonText}>
              Already have an account? <Text style={styles.signInBold}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  container: {
    flex: 1,
    paddingHorizontal: 22,
    paddingVertical: 20,
    justifyContent: 'space-between',
  },
  heroSection: {
    alignItems: 'center',
    marginTop: 18,
  },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: COLORS.navyMid,
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    ...SHADOWS.elevated,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.textInverse,
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: '#CBD5E1',
    textAlign: 'center',
    fontWeight: '500',
  },
  pillBadge: {
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6EE7B7',
    letterSpacing: 0.6,
  },
  cardsContainer: {
    gap: 12,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.navyMid,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#2A3655',
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  featureDesc: {
    marginTop: 2,
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 17,
  },
  footer: {
    gap: 14,
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: '#34D399',
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.navy,
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  secondaryButtonText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  signInBold: {
    color: COLORS.textInverse,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
