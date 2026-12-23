import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {useChangePassword} from '../hooks';
import {
  validateChangePassword,
  type ChangePasswordValues,
} from '../validation';

const EMPTY_FORM: ChangePasswordValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export interface ChangePasswordSheetProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** Self-service password change with the same unsaved-changes guard. */
export function ChangePasswordSheet({
  visible,
  onClose,
  onSaved,
}: ChangePasswordSheetProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const changePassword = useChangePassword();
  const [form, setForm] = useState<ChangePasswordValues>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (visible) {
      setForm(EMPTY_FORM);
      setError(null);
      setConfirmingDiscard(false);
    }
  }, [visible]);

  const dirty = Boolean(
    form.currentPassword || form.newPassword || form.confirmPassword,
  );

  const setField = (key: keyof ChangePasswordValues, value: string) => {
    setForm(current => ({...current, [key]: value}));
    setError(null);
  };

  const requestClose = () => {
    if (saving) {
      return;
    }
    if (dirty) {
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  };

  const handleSubmit = async () => {
    if (saving) {
      return;
    }
    const problem = validateChangePassword(form);
    if (problem) {
      setError(problem);
      return;
    }
    setConfirmingDiscard(false);
    setError(null);
    setSaving(true);
    try {
      await changePassword.mutateAsync({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm(EMPTY_FORM);
      onSaved();
      onClose();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const footer = confirmingDiscard ? (
    <View>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.sm,
          fontWeight: typography.weights.semibold,
          marginBottom: spacing.space2,
        }}>
        You have unsaved changes.
      </Text>
      <View style={styles.footerRow}>
        <SchoolersButton
          testID="password-keep-editing-button"
          label="Keep editing"
          variant="subtle"
          size="compact"
          onPress={() => setConfirmingDiscard(false)}
          style={styles.footerButton}
        />
        <SchoolersButton
          testID="password-discard-button"
          label="Discard changes"
          variant="danger"
          size="compact"
          onPress={() => {
            setConfirmingDiscard(false);
            setForm(EMPTY_FORM);
            onClose();
          }}
          style={styles.footerButton}
        />
      </View>
    </View>
  ) : (
    <View style={styles.footerRow}>
      <SchoolersButton
        testID="password-cancel-button"
        label="Cancel"
        variant="subtle"
        onPress={requestClose}
        disabled={saving}
        style={styles.footerButton}
      />
      <SchoolersButton
        testID="password-save-button"
        label={saving ? 'Saving…' : 'Change password'}
        variant="primary"
        onPress={() => {
          void handleSubmit();
        }}
        loading={saving}
        style={styles.footerButton}
      />
    </View>
  );

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={requestClose}
      title="Change password"
      subtitle="Re-enter your current password to set a new one."
      footer={footer}
      testID="change-password-sheet">
      <View style={styles.field}>
        <SchoolersInput
          testID="change-password-current"
          label="Current password"
          value={form.currentPassword}
          onChangeText={next => setField('currentPassword', next)}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          editable={!saving}
        />
      </View>
      <View style={styles.field}>
        <SchoolersInput
          testID="change-password-new"
          label="New password"
          value={form.newPassword}
          onChangeText={next => setField('newPassword', next)}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          editable={!saving}
          hint="Use at least 8 characters."
        />
      </View>
      <View style={styles.field}>
        <SchoolersInput
          testID="change-password-confirm"
          label="Confirm new password"
          value={form.confirmPassword}
          onChangeText={next => setField('confirmPassword', next)}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          editable={!saving}
        />
      </View>
      {error ? (
        <View style={{marginTop: spacing.space2}}>
          <FormBanner
            message={error}
            tone="error"
            testID="change-password-error"
          />
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: 14,
  },
  footerRow: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  footerButton: {
    flex: 1,
    marginHorizontal: 4,
  },
});
