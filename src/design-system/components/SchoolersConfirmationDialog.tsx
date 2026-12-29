import React from 'react';
import {Modal, StyleSheet, Text, View} from 'react-native';
import {AlertTriangle} from 'lucide-react-native';
import {useTheme} from '../theme';
import {SchoolersButton} from './SchoolersButton';

export interface SchoolersConfirmationDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  /** Optional inline error shown inside the dialog (e.g. failed confirmation). */
  error?: string | null;
  errorTestID?: string;
  onConfirm: () => void;
  onCancel: () => void;
  testID?: string;
}

/** Centered confirmation dialog for destructive or irreversible actions. */
export function SchoolersConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  error,
  errorTestID,
  onConfirm,
  onCancel,
  testID,
}: SchoolersConfirmationDialogProps): React.JSX.Element {
  const {colors, radii, spacing, typography, shadows} = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={loading ? () => {} : onCancel}>
      <View style={[styles.backdrop, {backgroundColor: colors.overlayStrong}]}>
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.dialog,
            shadows.lg,
            {
              backgroundColor: colors.card,
              borderRadius: radii.lg,
              padding: spacing.space5,
            },
          ]}>
          {tone === 'danger' ? (
            <View
              style={[
                styles.iconWrap,
                {backgroundColor: colors.errorLight, borderRadius: radii.full},
              ]}>
              <AlertTriangle size={22} color={colors.danger} />
            </View>
          ) : null}
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: typography.sizes.cardTitle,
              fontWeight: typography.weights.bold,
              textAlign: tone === 'danger' ? 'center' : 'left',
            }}>
            {title}
          </Text>
          {message ? (
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                lineHeight: typography.sizes.sm * typography.lineHeights.body,
                marginTop: spacing.space2,
                textAlign: tone === 'danger' ? 'center' : 'left',
              }}>
              {message}
            </Text>
          ) : null}
          {error ? (
            <Text
              testID={errorTestID}
              accessibilityRole="alert"
              style={{
                color: colors.danger,
                fontSize: typography.sizes.sm,
                lineHeight: typography.sizes.sm * typography.lineHeights.body,
                marginTop: spacing.space2,
                textAlign: tone === 'danger' ? 'center' : 'left',
              }}>
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <SchoolersButton
              label={cancelLabel}
              variant="outline"
              onPress={onCancel}
              disabled={loading}
              style={styles.actionButton}
              accessibilityLabel={cancelLabel}
            />
            <SchoolersButton
              label={confirmLabel}
              variant={tone === 'danger' ? 'danger' : 'primary'}
              onPress={onConfirm}
              loading={loading}
              style={styles.actionButton}
              accessibilityLabel={confirmLabel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
  },
  iconWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    marginTop: 20,
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4,
  },
});
