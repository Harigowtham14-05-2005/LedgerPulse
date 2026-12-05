import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CameraView } from 'expo-camera';
import { COLORS } from '../theme/theme';

interface AutoCaptureModalsProps {
  qrModalOpen: boolean;
  onCloseQr: () => void;
  onBarCodeScanned: (payload: { data: string }) => void;
  smsModalOpen: boolean;
  onCloseSms: () => void;
  smsText: string;
  onChangeSmsText: (val: string) => void;
  onParseSms: () => void;
  autoCaptureBusy: boolean;
}

/**
 * Renders the UPI QR Camera Scanner and Bank SMS Paste modals,
 * respecting the OS prefers-reduced-motion accessibility setting.
 */
export const AutoCaptureModals: React.FC<AutoCaptureModalsProps> = ({
  qrModalOpen,
  onCloseQr,
  onBarCodeScanned,
  smsModalOpen,
  onCloseSms,
  smsText,
  onChangeSmsText,
  onParseSms,
  autoCaptureBusy,
}) => {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  return (
    <>
      <Modal
        visible={qrModalOpen}
        animationType={reduceMotion ? 'none' : 'slide'}
      >
        <SafeAreaView style={styles.qrModalSafe}>
          <View style={styles.qrHeader}>
            <Text style={styles.qrTitle} accessibilityRole="header">
              Scan Indian UPI QR
            </Text>
            <TouchableOpacity
              onPress={onCloseQr}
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
            onBarcodeScanned={onBarCodeScanned}
          />
          <View style={styles.qrFooter}>
            <Text style={styles.qrHint}>
              Point your camera at any GPay, PhonePe, Paytm, or BHIM QR code.
            </Text>
          </View>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={smsModalOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.smsModalCard}>
            <Text style={styles.smsModalTitle} accessibilityRole="header">
              Paste Bank / UPI SMS
            </Text>
            <Text style={styles.smsModalSub}>
              Example: &quot;Rs.640.00 debited from A/c XX1234 to Swiggy Instamart via UPI&quot;
            </Text>
            <TextInput
              style={styles.smsInput}
              value={smsText}
              onChangeText={onChangeSmsText}
              multiline
              numberOfLines={4}
              placeholder="Paste SMS or UPI receipt text here..."
              placeholderTextColor={COLORS.textMuted}
              accessibilityLabel="Paste bank or UPI SMS text"
            />
            <View style={styles.smsActions}>
              <TouchableOpacity
                style={styles.smsCancel}
                onPress={onCloseSms}
                accessibilityRole="button"
                accessibilityLabel="Cancel SMS paste"
              >
                <Text style={styles.smsCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.smsSubmit}
                onPress={onParseSms}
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
    </>
  );
};

const styles = StyleSheet.create({
  qrModalSafe: { flex: 1, backgroundColor: COLORS.navy },
  qrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  qrTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textInverse },
  camera: { flex: 1 },
  qrFooter: { padding: 18, alignItems: 'center' },
  qrHint: { fontSize: 13, color: '#CBD5E1', textAlign: 'center' },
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
  smsModalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  smsModalSub: { fontSize: 12, color: COLORS.textMuted },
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
  smsActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  smsCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
  },
  smsCancelText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  smsSubmit: {
    flex: 1.4,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  smsSubmitText: { fontSize: 13, fontWeight: '800', color: COLORS.textInverse },
});
