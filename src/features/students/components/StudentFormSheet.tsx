import React, {useMemo, useRef, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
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
import type {SchoolClass} from '@/features/academics/types';
import {FormBanner} from '@/shared/components/FormBanner';
import {useCreateStudent, useUpdateStudent} from '../hooks';
import type {
  StudentDraft,
  StudentDraftErrors,
  StudentDraftField,
  StudentRead,
} from '../types';
import {
  EMPTY_STUDENT_DRAFT,
  STUDENT_FORM_GENDER_OPTIONS,
  buildStudentCreatePayload,
  buildStudentUpdatePayload,
  isNewStudentDraftDirty,
  studentToDraft,
  studentTodayIso,
  validateStudentDraft,
} from '../utils';

type EditableDraftField = Exclude<StudentDraftField, 'documents'>;

export interface StudentFormSheetProps {
  mode: 'add' | 'edit';
  student?: StudentRead | null;
  classes: SchoolClass[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function StudentFormSheet({
  mode,
  student,
  classes,
  onClose,
  onSaved,
}: StudentFormSheetProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const createStudent = useCreateStudent();
  const updateStudent = useUpdateStudent();
  const savingRef = useRef(false);

  const isEdit = mode === 'edit' && Boolean(student);
  const [draft, setDraft] = useState<StudentDraft>(() =>
    isEdit && student ? studentToDraft(student) : EMPTY_STUDENT_DRAFT,
  );
  const [errors, setErrors] = useState<StudentDraftErrors>({});
  const [discardOpen, setDiscardOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isSaving = createStudent.isPending || updateStudent.isPending;
  const dirty = useMemo(
    () =>
      isEdit && student
        ? Object.keys(buildStudentUpdatePayload(student, draft)).length > 0
        : false,
    [isEdit, student, draft],
  );
  const hasUnsavedAddDraft = !isEdit && isNewStudentDraftDirty(draft);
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

  const handleSave = async () => {
    if (savingRef.current || isSaving) return;
    const validationErrors = validateStudentDraft(
      draft,
      isEdit ? student : null,
    );
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setInfoMessage(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setInfoMessage(null);

    if (isEdit && student) {
      const payload = buildStudentUpdatePayload(student, draft);
      if (!Object.keys(payload).length) {
        setInfoMessage('No changes to save');
        return;
      }
      savingRef.current = true;
      updateStudent.reset();
      try {
        await updateStudent.mutateAsync({
          studentId: student.student_id,
          payload,
        });
        onSaved('Student updated successfully');
        onClose();
      } catch (error) {
        setFormError(apiErrorMessage(error));
      } finally {
        savingRef.current = false;
      }
      return;
    }

    const payload = buildStudentCreatePayload(draft);
    savingRef.current = true;
    createStudent.reset();
    try {
      const result = await createStudent.mutateAsync(payload);
      onSaved(
        `${payload.name} added — Roll No: ${result.roll_number || 'generated'}`,
      );
      onClose();
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      savingRef.current = false;
    }
  };

  const classOptions = [
    {value: '', label: 'Select a class'},
    ...classes.map(cls => ({value: String(cls.class_id), label: cls.name})),
  ];

  return (
    <>
      <SchoolersBottomSheet
        visible
        onClose={attemptClose}
        title={isEdit ? 'Edit Student' : 'Add Student'}
        subtitle={
          isEdit
            ? 'Update this student record and parent/guardian details.'
            : 'Add a new student record and optionally their parent/guardian.'
        }
        testID="admin-students-form-sheet"
        footer={
          <View style={[styles.footer, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-students-form-cancel"
              label="Cancel"
              variant="outline"
              onPress={cancel}
              disabled={isSaving}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-students-form-save"
              label={
                isSaving
                  ? isEdit
                    ? 'Saving…'
                    : 'Adding…'
                  : isEdit
                  ? 'Save Changes'
                  : 'Add Student'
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
              testID="admin-students-form-error"
              tone="error"
              message={formError}
            />
          ) : null}
          {infoMessage ? (
            <FormBanner
              testID="admin-students-form-notice"
              tone="info"
              message={infoMessage}
            />
          ) : null}

          <FormBanner
            testID="admin-students-form-upload-note"
            tone="info"
            message="Photo and document uploads are not available in the Android app yet. Existing uploads are preserved when editing."
          />

          <SchoolersInput
            testID="admin-students-name-input"
            label="Full name"
            required
            value={draft.name}
            onChangeText={value => setField('name', value)}
            placeholder="e.g. Aisha Verma"
            error={errors.name}
            editable={!isSaving}
          />

          <SchoolersDropdown
            testID="admin-students-class-input"
            label="Class"
            required
            value={draft.classId}
            options={classOptions}
            onChange={value => setField('classId', value)}
            placeholder="Select a class"
            error={errors.classId}
            disabled={isSaving || classes.length === 0}
          />

          <SchoolersDatePicker
            testID="admin-students-dob-input"
            label="Date of birth"
            value={draft.dateOfBirth || null}
            onChange={value => setField('dateOfBirth', value ?? '')}
            placeholder="Select date of birth"
            error={errors.dateOfBirth}
            maxDate={studentTodayIso()}
            disabled={isSaving}
          />

          <SchoolersDropdown
            testID="admin-students-gender-input"
            label="Gender"
            value={draft.gender}
            options={STUDENT_FORM_GENDER_OPTIONS}
            onChange={value => setField('gender', value)}
            placeholder="Select gender"
            disabled={isSaving}
          />

          <SchoolersInput
            testID="admin-students-aadhaar-input"
            label="Aadhaar card number"
            value={draft.aadhaarNumber}
            onChangeText={value => setField('aadhaarNumber', value)}
            maxLength={20}
            placeholder="1234 5678 9012 or 1234-5678-9012"
            error={errors.aadhaarNumber}
            editable={!isSaving}
          />

          <SchoolersInput
            testID="admin-students-birth-certificate-input"
            label="Birth certificate number"
            value={draft.birthCertificateNumber}
            onChangeText={value =>
              setField('birthCertificateNumber', value)
            }
            maxLength={40}
            placeholder="Birth certificate number"
            editable={!isSaving}
          />

          <View style={{marginTop: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
                marginBottom: spacing.space2,
              }}>
              Parent / Guardian Information
            </Text>
            <View style={{gap: spacing.space3}}>
              <SchoolersInput
                testID="admin-students-parent-name-input"
                label="Parent name"
                value={draft.parentName}
                onChangeText={value => setField('parentName', value)}
                placeholder="e.g. Anvi Swaminathan"
                editable={!isSaving}
              />
              <SchoolersInput
                testID="admin-students-parent-phone-input"
                label="Parent phone"
                value={draft.parentPhone}
                onChangeText={value => setField('parentPhone', value)}
                placeholder="e.g. 98xxxx0000"
                error={errors.parentPhone}
                keyboardType="phone-pad"
                editable={!isSaving}
              />
              <SchoolersInput
                testID="admin-students-parent-email-input"
                label="Parent email"
                value={draft.parentEmail}
                onChangeText={value => setField('parentEmail', value)}
                placeholder="parent@example.com"
                error={errors.parentEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isSaving}
              />
              <SchoolersInput
                testID="admin-students-parent-emergency-input"
                label="Emergency number"
                value={draft.parentEmergencyNumber}
                onChangeText={value =>
                  setField('parentEmergencyNumber', value)
                }
                placeholder="e.g. 98xxxx0000"
                error={errors.parentEmergencyNumber}
                keyboardType="phone-pad"
                editable={!isSaving}
              />
              <SchoolersInput
                testID="admin-students-parent-address-input"
                label="Address"
                value={draft.parentAddress}
                onChangeText={value => setField('parentAddress', value)}
                placeholder="Parent address"
                multiline
                numberOfLines={3}
                inputStyle={styles.multilineInput}
                editable={!isSaving}
              />
            </View>
          </View>
        </View>
      </SchoolersBottomSheet>

      <SchoolersConfirmationDialog
        visible={discardOpen}
        title={
          isEdit ? 'Discard unsaved changes?' : 'Discard this new student?'
        }
        message={
          isEdit
            ? 'Your edits to this student have not been saved.'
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
        testID="admin-students-discard-dialog"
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
