import React, {useMemo, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersConfirmationDialog,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {useCreateStaff, useUpdateStaff} from '../hooks';
import type {NormalizedStaff, StaffDraft, StaffDraftErrors} from '../types';
import {
  EMPTY_STAFF_DRAFT,
  STAFF_GENDER_OPTIONS,
  STAFF_MARITAL_STATUS_OPTIONS,
  buildStaffPayload,
  isNewStaffDraftDirty,
  isStaffDraftDirty,
  staffIdOf,
  staffRoleFormOptions,
  staffToDraft,
  staffTodayIso,
  validateStaffDraft,
} from '../utils';

type EditableDraftField = keyof StaffDraft;

export interface StaffFormSheetProps {
  mode: 'add' | 'edit';
  staff?: NormalizedStaff | null;
  canAssignSubAdmin: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function StaffFormSheet({
  mode,
  staff,
  canAssignSubAdmin,
  onClose,
  onSaved,
}: StaffFormSheetProps): React.JSX.Element {
  const {spacing} = useTheme();
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();
  const savingRef = useRef(false);

  const isEdit = mode === 'edit' && Boolean(staff);
  const [draft, setDraft] = useState<StaffDraft>(() =>
    isEdit && staff ? staffToDraft(staff) : EMPTY_STAFF_DRAFT,
  );
  const [errors, setErrors] = useState<StaffDraftErrors>({});
  const [discardOpen, setDiscardOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isSaving = createStaff.isPending || updateStaff.isPending;
  const dirty = useMemo(
    () => (isEdit && staff ? isStaffDraftDirty(staff, draft) : false),
    [isEdit, staff, draft],
  );
  const hasUnsavedAddDraft = !isEdit && isNewStaffDraftDirty(draft);
  const shouldConfirmDiscard = isEdit ? dirty : hasUnsavedAddDraft;

  const attemptClose = () => {
    if (savingRef.current || isSaving) return;
    if (shouldConfirmDiscard) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  };

  const cancel = () => {
    if (savingRef.current || isSaving) return;
    onClose();
  };

  const setField = (field: EditableDraftField, value: string) => {
    setDraft(prev => ({...prev, [field]: value}));
    setErrors({});
    setFormError(null);
    setInfoMessage(null);
  };

  const setRole = (value: string) => {
    setDraft(prev => ({
      ...prev,
      roleCategory: value,
      customRoleTitle: value === 'Other staff' ? prev.customRoleTitle : '',
    }));
    setErrors({});
    setFormError(null);
    setInfoMessage(null);
  };

  const handleSave = async () => {
    if (savingRef.current || isSaving) return;
    const validationErrors = validateStaffDraft(draft);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setInfoMessage(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setInfoMessage(null);

    if (isEdit && staff) {
      if (!dirty) {
        setInfoMessage('No changes to save');
        return;
      }
      const payload = buildStaffPayload(draft);
      savingRef.current = true;
      updateStaff.reset();
      try {
        await updateStaff.mutateAsync({
          staffId: staffIdOf(staff),
          payload,
        });
        onSaved(`${payload.name} updated`);
        onClose();
      } catch (error) {
        setFormError(apiErrorMessage(error));
      } finally {
        savingRef.current = false;
      }
      return;
    }

    const payload = buildStaffPayload(draft);
    savingRef.current = true;
    createStaff.reset();
    try {
      await createStaff.mutateAsync(payload);
      onSaved(`${payload.name} added`);
      onClose();
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      savingRef.current = false;
    }
  };

  const roleOptions = staffRoleFormOptions(
    canAssignSubAdmin,
    draft.roleCategory,
  );
  const isOtherStaff = draft.roleCategory === 'Other staff';
  const isPilot = draft.roleCategory === 'Pilot';
  const today = staffTodayIso();

  return (
    <>
      <SchoolersBottomSheet
        visible
        onClose={attemptClose}
        title={isEdit ? 'Edit Staff' : 'Add Staff'}
        subtitle={
          isEdit
            ? "Update this staff member's details."
            : 'Add a new staff member to your school.'
        }
        testID="admin-staff-form-sheet"
        footer={
          <View style={[styles.footer, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-staff-form-cancel"
              label="Cancel"
              variant="outline"
              onPress={cancel}
              disabled={isSaving}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-staff-form-save"
              label={
                isSaving
                  ? isEdit
                    ? 'Saving…'
                    : 'Adding…'
                  : isEdit
                  ? 'Save Changes'
                  : 'Add Staff'
              }
              variant="primary"
              onPress={() => void handleSave()}
              loading={isSaving}
              disabled={isEdit && !dirty}
              style={styles.footerButton}
            />
          </View>
        }>
        <View style={{gap: spacing.space3}}>
          {formError ? (
            <FormBanner
              testID="admin-staff-form-error"
              tone="error"
              message={formError}
            />
          ) : null}
          {infoMessage ? (
            <FormBanner
              testID="admin-staff-form-notice"
              tone="info"
              message={infoMessage}
            />
          ) : null}

          <SchoolersInput
            testID="admin-staff-name-input"
            label="Full name"
            required
            value={draft.name}
            onChangeText={value => setField('name', value)}
            placeholder="e.g. Aanya Sen"
            error={errors.name}
            editable={!isSaving}
          />

          <SchoolersDropdown
            testID="admin-staff-role-input"
            label="Role / Title"
            required
            value={draft.roleCategory}
            options={roleOptions}
            onChange={setRole}
            placeholder="Select role"
            error={errors.roleCategory}
            disabled={isSaving}
          />

          {isOtherStaff ? (
            <SchoolersInput
              testID="admin-staff-custom-role-input"
              label="Staff title"
              required
              value={draft.customRoleTitle}
              onChangeText={value => setField('customRoleTitle', value)}
              placeholder="e.g. Admin Assistant"
              error={errors.customRoleTitle}
              editable={!isSaving}
            />
          ) : null}

          {isPilot ? (
            <SchoolersInput
              testID="admin-staff-driving-license-input"
              label="Driving License"
              required
              value={draft.drivingLicense}
              onChangeText={value => setField('drivingLicense', value)}
              placeholder="Enter driving license number"
              error={errors.drivingLicense}
              editable={!isSaving}
            />
          ) : null}

          <SchoolersInput
            testID="admin-staff-phone-input"
            label="Phone"
            required
            value={draft.phone}
            onChangeText={value => setField('phone', value)}
            placeholder="e.g. 98xxxx0000"
            keyboardType="phone-pad"
            maxLength={15}
            error={errors.phone}
            editable={!isSaving}
          />

          <SchoolersInput
            testID="admin-staff-email-input"
            label="Email ID"
            required
            value={draft.email}
            onChangeText={value => setField('email', value)}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            error={errors.email}
            editable={!isSaving}
          />

          <SchoolersDatePicker
            testID="admin-staff-dob-input"
            label="Date of birth"
            required
            value={draft.dateOfBirth || null}
            onChange={value => setField('dateOfBirth', value ?? '')}
            placeholder="Select date of birth"
            error={errors.dateOfBirth}
            maxDate={today}
            disabled={isSaving}
          />

          <SchoolersDatePicker
            testID="admin-staff-joining-input"
            label="Date of joining"
            value={draft.dateOfJoining || null}
            onChange={value => setField('dateOfJoining', value ?? '')}
            placeholder="Select date of joining"
            hint="When this staff member started at the school."
            error={errors.dateOfJoining}
            maxDate={today}
            disabled={isSaving}
          />

          <SchoolersDropdown
            testID="admin-staff-marital-status-input"
            label="Marital status"
            required
            value={draft.maritalStatus}
            options={STAFF_MARITAL_STATUS_OPTIONS}
            onChange={value => setField('maritalStatus', value)}
            placeholder="Select marital status"
            error={errors.maritalStatus}
            disabled={isSaving}
          />

          <SchoolersDropdown
            testID="admin-staff-gender-input"
            label="Gender"
            required
            value={draft.gender}
            options={STAFF_GENDER_OPTIONS}
            onChange={value => setField('gender', value)}
            placeholder="Select gender"
            error={errors.gender}
            disabled={isSaving}
          />

          <SchoolersInput
            testID="admin-staff-aadhaar-input"
            label="Aadhaar card number"
            required
            value={draft.aadhaarNumber}
            onChangeText={value => setField('aadhaarNumber', value)}
            maxLength={20}
            placeholder="XXXX XXXX XXXX"
            error={errors.aadhaarNumber}
            editable={!isSaving}
          />

          <SchoolersInput
            testID="admin-staff-present-address-input"
            label="Present address"
            required
            value={draft.presentAddress}
            onChangeText={value => setField('presentAddress', value)}
            placeholder="Current residential address"
            multiline
            numberOfLines={3}
            inputStyle={styles.multilineInput}
            error={errors.presentAddress}
            editable={!isSaving}
          />

          <SchoolersInput
            testID="admin-staff-permanent-address-input"
            label="Permanent address"
            required
            value={draft.permanentAddress}
            onChangeText={value => setField('permanentAddress', value)}
            placeholder="Permanent address"
            multiline
            numberOfLines={3}
            inputStyle={styles.multilineInput}
            error={errors.permanentAddress}
            editable={!isSaving}
          />

          <SchoolersInput
            testID="admin-staff-emergency-contact-input"
            label="Emergency contact number"
            required
            value={draft.emergencyContact}
            onChangeText={value => setField('emergencyContact', value)}
            placeholder="e.g. 98xxxx0000"
            keyboardType="phone-pad"
            maxLength={15}
            error={errors.emergencyContact}
            editable={!isSaving}
          />
        </View>
      </SchoolersBottomSheet>

      <SchoolersConfirmationDialog
        visible={discardOpen}
        title={
          isEdit ? 'Discard unsaved changes?' : 'Discard this new staff member?'
        }
        message={
          isEdit
            ? 'Your edits to this staff member have not been saved.'
            : 'The details you entered have not been saved.'
        }
        confirmLabel={isEdit ? 'Discard changes' : 'Discard'}
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          setDiscardOpen(false);
          onClose();
        }}
        onCancel={() => setDiscardOpen(false)}
        testID="admin-staff-discard-dialog"
      />
    </>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerButton: {
    flex: 1,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: 'top',
    paddingTop: 10,
  },
});
