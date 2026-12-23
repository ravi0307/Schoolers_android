import React, {useEffect, useMemo, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {apiErrorMessage} from '@/core/api/client';
import type {MyProfile} from '@/core/api/types';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {
  FIELD_CONFIG,
  editableFields,
  seedProfileForm,
  todayIso,
  type ProfileField,
  type ProfileFormValues,
} from '../fields';
import {useUpdateMyProfile} from '../hooks';
import {
  buildProfileUpdate,
  isProfileDirty,
} from '../validation';

export interface EditProfileSheetProps {
  visible: boolean;
  profile: MyProfile;
  order: readonly ProfileField[];
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSaved: (updated: MyProfile) => void;
}

/**
 * Whitelisted self-service profile edit sheet. Only fields the server
 * advertises in `editable_fields` are shown, and only changed values are sent.
 */
export function EditProfileSheet({
  visible,
  profile,
  order,
  title,
  subtitle = 'Update the personal details your account is allowed to change.',
  onClose,
  onSaved,
}: EditProfileSheetProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const updateProfile = useUpdateMyProfile();
  const fields = useMemo(() => editableFields(profile, order), [profile, order]);
  const initial = useMemo(
    () => seedProfileForm(profile, fields),
    [profile, fields],
  );
  const [form, setForm] = useState<ProfileFormValues>(() => initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  useEffect(() => {
    if (visible) {
      setForm(initial);
      setError(null);
      setConfirmingDiscard(false);
    }
  }, [visible, initial]);

  const dirty = isProfileDirty(fields, form, initial);

  const setField = (field: ProfileField, value: string) => {
    setForm(current => ({...current, [field]: value}));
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
    const result = buildProfileUpdate(fields, form, initial);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (Object.keys(result.payload).length === 0) {
      onClose();
      return;
    }
    setConfirmingDiscard(false);
    setError(null);
    setSaving(true);
    try {
      const updated = await updateProfile.mutateAsync(result.payload);
      onSaved(updated);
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
          testID="profile-keep-editing-button"
          label="Keep editing"
          variant="subtle"
          size="compact"
          onPress={() => setConfirmingDiscard(false)}
          style={styles.footerButton}
        />
        <SchoolersButton
          testID="profile-discard-button"
          label="Discard changes"
          variant="danger"
          size="compact"
          onPress={() => {
            setConfirmingDiscard(false);
            onClose();
          }}
          style={styles.footerButton}
        />
      </View>
    </View>
  ) : (
    <View style={styles.footerRow}>
      <SchoolersButton
        testID="profile-cancel-button"
        label="Cancel"
        variant="subtle"
        onPress={requestClose}
        disabled={saving}
        style={styles.footerButton}
      />
      <SchoolersButton
        testID="profile-save-button"
        label={saving ? 'Saving…' : 'Save changes'}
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
      title={title}
      subtitle={subtitle}
      footer={footer}
      testID="edit-profile-sheet">
      <Text
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.meta,
          lineHeight: typography.sizes.meta * typography.lineHeights.body,
          marginBottom: spacing.space4,
        }}>
        Only fields your account can change are shown. Your email, employee
        record and school details are maintained by the school admin.
      </Text>

      {fields.length === 0 ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
          }}>
          This profile cannot be edited from the app.
        </Text>
      ) : null}

      {fields.map(field => {
        const config = FIELD_CONFIG[field];
        if (!config) {
          return null;
        }
        const value = form[field] ?? '';
        const testID = `profile-field-${field}`;

        if (config.type === 'select') {
          return (
            <SchoolersDropdown
              key={field}
              label={config.label}
              required={config.required}
              options={[
                {
                  label: `Select ${config.label.toLowerCase()}`,
                  value: '',
                },
                ...(config.options ?? []).map(option => ({
                  label: option,
                  value: option,
                })),
              ]}
              value={value}
              onChange={next => setField(field, next)}
              disabled={saving}
              containerStyle={styles.field}
              testID={testID}
            />
          );
        }

        if (config.type === 'date') {
          return (
            <SchoolersDatePicker
              key={field}
              label={config.label}
              required={config.required}
              value={value || null}
              onChange={next => setField(field, next ?? '')}
              maxDate={todayIso()}
              disabled={saving}
              containerStyle={styles.field}
              testID={testID}
            />
          );
        }

        const isTextarea = config.type === 'textarea';
        return (
          <SchoolersInput
            key={field}
            label={config.label}
            required={config.required}
            placeholder={config.placeholder}
            value={value}
            onChangeText={next => setField(field, next)}
            editable={!saving}
            multiline={isTextarea}
            numberOfLines={isTextarea ? 3 : 1}
            keyboardType={config.type === 'tel' ? 'phone-pad' : 'default'}
            inputStyle={isTextarea ? styles.textarea : undefined}
            containerStyle={styles.field}
            testID={testID}
          />
        );
      })}

      {error ? (
        <View style={{marginTop: spacing.space3}}>
          <FormBanner message={error} tone="error" testID="edit-profile-error" />
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: 14,
  },
  textarea: {
    minHeight: 88,
    textAlignVertical: 'top',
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
