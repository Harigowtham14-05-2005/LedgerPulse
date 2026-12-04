import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, SHADOWS } from '../theme/theme';
import {
  MainTabParamList,
  PaymentMethod,
  Tier,
  TransactionType,
} from '../types/ledger';
import { MlTagResult, useLedger } from '../context/LedgerContext';
import { backendClient } from '../services/backendClient';
import { parseUpiQrPayload } from '../utils/upiParser';
import {
  ingestRawSmsPayload,
  requestAndroidSmsPermission,
} from '../services/smsAutoCapture';
import { StatusHeader } from '../components/StatusHeader';
import { TierSwitcher } from '../components/TierSwitcher';

type NavProp = BottomTabNavigationProp<MainTabParamList, 'Log'>;
type LogRoute = RouteProp<MainTabParamList, 'Log'>;

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Credit (AR/AP)'];

export const QuickLogScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<LogRoute>();
  const { mlAutoTag, addTransaction, isOffline, activeTier, setActiveTier } = useLedger();

  const [tier, setTier] = useState<Tier>(route.params?.presetTier ?? activeTier);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amountText, setAmountText] = useState('');
  const [merchant, setMerchant] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [mlPreview, setMlPreview] = useState<MlTagResult>(() =>
    mlAutoTag(merchant, tier)
  );
  const [anomalyPreview, setAnomalyPreview] = useState<{
    is_anomaly: boolean;
    z_score: number;
    reason: string;
  } | null>(null);

  // Auto-capture modal states
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrScannedLock, setQrScannedLock] = useState(false);

  const [smsModalOpen, setSmsModalOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [autoCaptureBusy, setAutoCaptureBusy] = useState(false);

  useEffect(() => {
    if (route.params?.presetTier) {
      setTier(route.params.presetTier);
      setActiveTier(route.params.presetTier);
    } else {
      setTier(activeTier);
    }
  }, [route.params?.presetTier, activeTier]);

  useEffect(() => {
    const localTag = mlAutoTag(merchant, tier);
    setMlPreview(localTag);
    if (isOffline || !merchant.trim()) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const remote = await backendClient.autotag(merchant, tier);
        if (!cancelled && remote) {
          setMlPreview(remote);
        }
      })();
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [merchant, tier, isOffline]);

  useEffect(() => {
    const parsed = parseFloat(amountText.replace(/[^0-9.]/g, ''));
    if (isNaN(parsed) || parsed <= 0) {
      setAnomalyPreview(null);
      return;
    }
    if (isOffline) {
      setAnomalyPreview({
        is_anomaly: txType === 'expense' && parsed >= 10000,
        z_score: parsed >= 10000 ? 3.2 : 0.5,
        reason:
          txType === 'expense' && parsed >= 10000
            ? 'Offline threshold flag (>= ₹10,000)'
            : 'Normal offline range',
      });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        const remote = await backendClient.anomalyCheck(
          parsed,
          new Date().getHours(),
          txType
        );
        if (!cancelled && remote) {
          setAnomalyPreview(remote);
        }
      })();
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [amountText, txType, isOffline]);

  // #1: Real Camera UPI QR Scanner
  const handleOpenQrScanner = async () => {
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        Alert.alert(
          'Camera Permission Needed',
          'Please allow camera access to scan UPI QR codes.'
        );
        return;
      }
    }
    setQrScannedLock(false);
    setQrModalOpen(true);
  };

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (qrScannedLock) return;
    setQrScannedLock(true);
    const parsed = parseUpiQrPayload(data);
    setQrModalOpen(false);
    if (!parsed) {
      Alert.alert(
        'Not a UPI QR',
        'Scanned QR code does not contain a valid upi://pay payload.'
      );
      return;
    }
    setMerchant(parsed.merchant);
    if (parsed.amount) {
      setAmountText(String(parsed.amount));
    }
    setPaymentMethod('UPI');
    setTxType('expense');
    Alert.alert(
      'UPI QR Captured',
      `Merchant: ${parsed.merchant}${
        parsed.amount ? `\nAmount: ₹${parsed.amount}` : ''
      }`
    );
  };

  // #2: Smart Bank SMS / UPI Text Auto-Parser
  const handleParseSms = async () => {
    if (!smsText.trim()) {
      Alert.alert('Empty SMS', 'Paste a bank or UPI SMS alert first.');
      return;
    }
    setAutoCaptureBusy(true);
    try {
      const parsed = await ingestRawSmsPayload(smsText, tier);
      if (!parsed || parsed.amount <= 0) {
        Alert.alert(
          'Could Not Parse SMS',
          'No valid ₹/INR/Rs amount was found in that message.'
        );
        return;
      }
      setMerchant(parsed.merchant);
      setAmountText(String(parsed.amount));
      setTxType(parsed.type);
      setPaymentMethod(parsed.payment_method);
      setSmsModalOpen(false);
      setSmsText('');
      Alert.alert(
        'SMS Auto-Parsed',
        `Captured ${parsed.type.toUpperCase()} • ${parsed.merchant} • ₹${parsed.amount}`
      );
    } finally {
      setAutoCaptureBusy(false);
    }
  };

  // #3: Android Background SMS Auto-Capture Permission Check
  const handleSetupAutoSms = async () => {
    const res = await requestAndroidSmsPermission();
    Alert.alert(
      res.granted ? 'Android SMS Auto-Capture Ready' : 'SMS Auto-Capture Info',
      `${res.reason}\n\nNote: Live background SMS listening requires a custom Android Development Build (npx expo run:android or EAS Build), while Paste SMS works immediately everywhere.`
    );
  };

  // #4: Receipt Photo OCR
  const handleScanReceiptPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photo Permission Needed',
        'Allow photo access to pick a bill or receipt image.'
      );
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.7,
    });
    if (picked.canceled || !picked.assets?.[0]?.base64) {
      return;
    }

    setAutoCaptureBusy(true);
    try {
      const asset = picked.assets[0];
      const res = await backendClient.ocrReceipt(
        asset.base64!,
        asset.mimeType || 'image/jpeg',
        tier
      );
      if (!res) {
        Alert.alert(
          'Backend Offline',
          'Start the FastAPI backend to run local Receipt OCR.'
        );
        return;
      }
      if (res.merchant) setMerchant(res.merchant);
      if (res.amount && res.amount > 0) setAmountText(String(res.amount));
      if (res.type) setTxType(res.type);
      if (res.payment_method) setPaymentMethod(res.payment_method);
      Alert.alert(
        'Receipt Scanned',
        `Extracted: ${res.merchant ?? 'Vendor'} • ₹${res.amount ?? 0}`
      );
    } finally {
      setAutoCaptureBusy(false);
    }
  };

  const handleSave = () => {
    const parsedAmount = parseFloat(amountText.replace(/[^0-9.]/g, ''));
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid transaction amount.');
      return;
    }

    const result = addTransaction({
      tier,
      type: txType,
      merchant,
      amount: parsedAmount,
      paymentMethod,
    });

    if (result.status === 'blocked_duplicate') {
      Alert.alert('5-Min Duplicate Hash Trap', result.message, [
        { text: 'Inspect in AI Guard', onPress: () => navigation.navigate('Guard') },
        { text: 'OK' },
      ]);
      return;
    }

    if (result.status === 'queued') {
      Alert.alert('Queued in SQLite Outbox', result.message, [
        { text: 'View Outbox', onPress: () => navigation.navigate('Offline') },
        { text: 'OK' },
      ]);
      return;
    }

    Alert.alert('Double-Entry Saved', result.message, [
      { text: 'Back to Home', onPress: () => navigation.navigate('Home') },
      {
        text: 'Log Another',
        onPress: () => {
          setAmountText('');
          setMerchant('');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusHeader subtitle="Quick Log & Auto-Capture" />
      <TierSwitcher
        activeTier={tier}
        onSelectTier={(nextTier) => {
          setTier(nextTier);
          setActiveTier(nextTier);
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        {/* Auto-Capture Tools */}
        <View style={styles.card}>
          <Text style={styles.label}>Automatic Capture</Text>
          <View style={styles.autoGrid}>
            <TouchableOpacity
              style={styles.autoBtn}
              onPress={() => void handleOpenQrScanner()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Scan UPI QR code with camera"
            >
              <Ionicons name="qr-code-outline" size={17} color={COLORS.primary} />
              <Text style={styles.autoBtnText}>Scan UPI QR</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.autoBtn}
              onPress={() => setSmsModalOpen(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Paste bank or UPI SMS alert"
            >
              <Ionicons name="chatbox-ellipses-outline" size={17} color={COLORS.violet} />
              <Text style={styles.autoBtnText}>Paste SMS</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.autoBtn}
              onPress={() => void handleScanReceiptPhoto()}
              disabled={autoCaptureBusy}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Scan bill or receipt photo"
            >
              <Ionicons name="receipt-outline" size={17} color={COLORS.emerald} />
              <Text style={styles.autoBtnText}>
                {autoCaptureBusy ? 'Scanning...' : 'Bill Photo OCR'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.autoBtn}
              onPress={() => void handleSetupAutoSms()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Configure Android automatic SMS capture"
            >
              <Ionicons name="phone-portrait-outline" size={17} color={COLORS.amber} />
              <Text style={styles.autoBtnText}>Auto SMS</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Debit (Expense) / Credit (Income) Toggle */}
        <View style={styles.typeToggle}>
          {(['expense', 'income'] as TransactionType[]).map((t) => {
            const active = txType === t;
            return (
              <TouchableOpacity
                key={t}
                style={[styles.typeBtn, active && styles.typeBtnActive]}
                onPress={() => setTxType(t)}
                activeOpacity={0.85}
                accessibilityRole="tab"
                accessibilityLabel={t === 'expense' ? 'Debit Expense' : 'Credit Income'}
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.typeText, active && styles.typeTextActive]}>
                  {t === 'expense' ? 'Debit (Expense)' : 'Credit (Income)'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Amount Input */}
        <View style={styles.card}>
          <Text style={styles.label}>Amount Input</Text>
          <View style={styles.amountRow}>
            <Text style={styles.rupee}>₹</Text>
            <TextInput
              style={styles.amountInput}
              value={amountText}
              onChangeText={setAmountText}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Transaction amount in rupees"
            />
          </View>
        </View>

        {/* Merchant + Live ML Auto-Tag & Anomaly Preview */}
        <View style={styles.card}>
          <Text style={styles.label}>Merchant / Description</Text>
          <TextInput
            style={styles.merchantInput}
            value={merchant}
            onChangeText={setMerchant}
            placeholder="e.g. Metro Wholesale, Swiggy Instamart..."
            placeholderTextColor={COLORS.textMuted}
            accessibilityLabel="Merchant or transaction description"
          />

          <View style={styles.mlPreviewBox}>
            <View style={styles.mlHeaderRow}>
              <Ionicons name="sparkles" size={15} color={COLORS.emerald} />
              <Text style={styles.mlTitle}>ML Auto-Tag Preview</Text>
              <Text style={styles.mlMethod}>{mlPreview.method}</Text>
            </View>
            <View style={styles.mlChip}>
              <Text style={styles.mlChipText}>
                {mlPreview.category} • {mlPreview.confidence}% match
              </Text>
            </View>
            {anomalyPreview ? (
              <View
                style={[
                  styles.anomChip,
                  anomalyPreview.is_anomaly ? styles.anomDanger : styles.anomSafe,
                ]}
              >
                <Ionicons
                  name={anomalyPreview.is_anomaly ? 'warning' : 'shield-checkmark'}
                  size={13}
                  color={anomalyPreview.is_anomaly ? COLORS.rose : '#047857'}
                />
                <Text
                  style={[
                    styles.anomText,
                    { color: anomalyPreview.is_anomaly ? '#991B1B' : '#065F46' },
                  ]}
                >
                  IsolationForest: {anomalyPreview.is_anomaly ? 'ANOMALY' : 'Normal'} ({anomalyPreview.z_score}σ)
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Payment Method Chips */}
        <View style={styles.card}>
          <Text style={styles.label}>Payment Method</Text>
          <View style={styles.methodRow}>
            {PAYMENT_METHODS.map((method) => {
              const selected = paymentMethod === method;
              return (
                <TouchableOpacity
                  key={method}
                  style={[styles.methodChip, selected && styles.methodChipSelected]}
                  onPress={() => setPaymentMethod(method)}
                  activeOpacity={0.85}
                  accessibilityRole="radio"
                  accessibilityLabel={`Payment method ${method}`}
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.methodText,
                      selected && styles.methodTextSelected,
                    ]}
                  >
                    {method}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSave}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={isOffline ? 'Queue in Offline SQLite Outbox' : 'Save to Double-Entry Ledger'}
        >
          <Ionicons
            name={isOffline ? 'cloud-offline-outline' : 'checkmark-circle'}
            size={18}
            color={COLORS.textInverse}
          />
          <Text style={styles.saveBtnText}>
            {isOffline
              ? 'Queue in Offline SQLite Outbox'
              : 'Save to Double-Entry Ledger'}
          </Text>
        </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* UPI QR Camera Modal */}
      <Modal visible={qrModalOpen} animationType="slide">
        <SafeAreaView style={styles.qrModalSafe}>
          <View style={styles.qrHeader}>
            <Text style={styles.qrTitle} accessibilityRole="header">Scan Indian UPI QR</Text>
            <TouchableOpacity
              onPress={() => setQrModalOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close QR scanner"
            >
              <Ionicons name="close" size={26} color={COLORS.textInverse} />
            </TouchableOpacity>
          </View>
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={handleBarCodeScanned}
          />
          <View style={styles.qrFooter}>
            <Text style={styles.qrHint}>
              Point your camera at any GPay, PhonePe, Paytm, or BHIM QR code.
            </Text>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Smart SMS Paste Modal */}
      <Modal visible={smsModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.smsModalCard}>
            <Text style={styles.smsModalTitle}>Paste Bank / UPI SMS</Text>
            <Text style={styles.smsModalSub}>
              Example: "Rs.640.00 debited from A/c XX1234 to Swiggy Instamart via UPI"
            </Text>
            <TextInput
              style={styles.smsInput}
              value={smsText}
              onChangeText={setSmsText}
              multiline
              numberOfLines={4}
              placeholder="Paste SMS or UPI receipt text here..."
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Paste bank or UPI SMS text"
            />
            <View style={styles.smsActions}>
              <TouchableOpacity
                style={styles.smsCancel}
                onPress={() => setSmsModalOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Cancel SMS paste"
              >
                <Text style={styles.smsCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.smsSubmit}
                onPress={() => void handleParseSms()}
                disabled={autoCaptureBusy}
                accessibilityRole="button"
                accessibilityLabel="Auto-fill form from SMS"
              >
                {autoCaptureBusy ? (
                  <ActivityIndicator color={COLORS.textInverse} />
                ) : (
                  <Text style={styles.smsSubmitText}>Auto-Fill Form</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  autoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  autoBtn: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 11,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  autoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  typeToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  typeBtnActive: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.card,
  },
  typeText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  typeTextActive: {
    color: COLORS.textPrimary,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rupee: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  amountInput: {
    flex: 1,
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.textPrimary,
    paddingVertical: 4,
  },
  merchantInput: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mlPreviewBox: {
    marginTop: 12,
    backgroundColor: COLORS.emeraldLight,
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  mlHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mlTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
    flex: 1,
  },
  mlMethod: {
    fontSize: 10,
    fontWeight: '700',
    color: '#047857',
  },
  mlChip: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  mlChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  anomChip: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  anomSafe: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
  },
  anomDanger: {
    backgroundColor: COLORS.roseLight,
  },
  anomText: {
    fontSize: 11,
    fontWeight: '700',
  },
  methodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  methodChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  methodChipSelected: {
    backgroundColor: COLORS.navy,
    borderColor: COLORS.navy,
  },
  methodText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  methodTextSelected: {
    color: COLORS.textInverse,
  },
  saveBtn: {
    marginTop: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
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
  qrModalSafe: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  qrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  qrTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  camera: {
    flex: 1,
  },
  qrFooter: {
    padding: 18,
    alignItems: 'center',
  },
  qrHint: {
    fontSize: 13,
    color: '#CBD5E1',
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 19, 43, 0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  smsModalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  smsModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  smsModalSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  smsInput: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    minHeight: 95,
    fontSize: 14,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    textAlignVertical: 'top',
  },
  smsActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  smsCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  smsCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  smsSubmit: {
    flex: 1.4,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  smsSubmitText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
});
