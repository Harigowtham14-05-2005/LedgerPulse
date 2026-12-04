import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/theme';
import { RootStackParamList } from '../types/ledger';
import { useLedger } from '../context/LedgerContext';

interface StatusHeaderProps {
  subtitle?: string;
  onPressGuard?: () => void;
}

export const StatusHeader: React.FC<StatusHeaderProps> = ({
  subtitle,
  onPressGuard,
}) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { isOffline, setIsOffline, outboxQueue, anomalies, userProfile } = useLedger();
  const pendingOutbox = outboxQueue.filter((i) => i.status === 'queued').length;
  const pendingAnomalies = anomalies.filter((a) => a.status === 'pending').length;

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.logoBadge}>
          <Ionicons name="pulse" size={18} color={COLORS.textInverse} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.brandTitle} numberOfLines={1} accessibilityRole="header">
            LedgerPulse
          </Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
      </View>

      <View style={styles.rightActions}>
        {onPressGuard && pendingAnomalies > 0 ? (
          <TouchableOpacity
            onPress={onPressGuard}
            style={styles.guardPill}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`AI Guard alerts, ${pendingAnomalies} pending`}
          >
            <Ionicons name="shield-half" size={13} color={COLORS.rose} />
            <Text style={styles.guardText}>{pendingAnomalies}</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          onPress={() => setIsOffline(!isOffline)}
          style={[
            styles.syncPill,
            isOffline ? styles.syncPillOffline : styles.syncPillOnline,
          ]}
          activeOpacity={0.8}
          accessibilityRole="switch"
          accessibilityLabel={isOffline ? 'Offline mode active, tap to go online' : 'Online sync active, tap to simulate offline'}
          accessibilityState={{ checked: isOffline }}
        >
          <View
            style={[
              styles.dot,
              { backgroundColor: isOffline ? COLORS.amber : COLORS.emerald },
            ]}
          />
          <Text
            style={[
              styles.syncText,
              { color: isOffline ? '#92400E' : '#065F46' },
            ]}
          >
            {isOffline
              ? `Offline (${pendingOutbox})`
              : pendingOutbox > 0
              ? `SQLite (${pendingOutbox})`
              : 'SQLite Sync'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          style={styles.profilePill}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Open User Profile"
        >
          <Text style={styles.profileInitial}>
            {(userProfile?.fullName || userProfile?.email || 'U')
              .slice(0, 1)
              .toUpperCase()}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guardPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.roseLight,
    borderColor: '#FECACA',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
  },
  guardText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.rose,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  syncPillOnline: {
    backgroundColor: COLORS.emeraldLight,
    borderColor: '#A7F3D0',
  },
  syncPillOffline: {
    backgroundColor: COLORS.amberLight,
    borderColor: '#FDE68A',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  syncText: {
    fontSize: 11,
    fontWeight: '700',
  },
  profilePill: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    fontSize: 12,
    fontWeight: '800',
    color: '#34D399',
  },
});
