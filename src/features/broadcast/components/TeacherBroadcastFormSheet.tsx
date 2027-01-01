import React, {useMemo, useRef, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersConfirmationDialog,
  SchoolersDropdown,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {LookupErrorNotice} from './LookupErrorNotice';
import {useCreateBroadcast, useUpdateBroadcast} from '../hooks';
import type {
  BroadcastRead,
  BroadcastScope,
  TeacherBroadcastClass,
  TeacherBroadcastDraft,
  TeacherBroadcastDraftErrors,
  TeacherBroadcastFormAction,
} from '../types';
import {
  TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE,
  TEACHER_BROADCAST_ATTACHMENT_UPLOAD_NOTE,
  TEACHER_BROADCAST_CATEGORY_OPTIONS,
  TEACHER_BROADCAST_MAX_TITLE_LENGTH,
  TEACHER_BROADCAST_PERMISSION_NOTE,
  TEACHER_BROADCAST_PRIORITY_OPTIONS,
  TEACHER_BROADCAST_PUBLISH_NOTE,
  TEACHER_BROADCAST_RICH_TEXT_NOTE,
  buildTeacherBroadcastCreatePayload,
  buildTeacherBroadcastPublishPayload,
  buildTeacherBroadcastUpdatePayload,
  emptyTeacherBroadcastDraft,
  isTeacherBroadcastDraftDirty,
  teacherBroadcastDraftAudienceLabel,
  teacherBroadcastDraftScopeLabel,
  teacherBroadcastFileSize,
  teacherBroadcastMessageStats,
  teacherBroadcastToDraft,
  teacherClassLabel,
  validateTeacherBroadcastDraft,
} from '../teacherUtils';

export interface TeacherBroadcastFormSheetProps {
  mode: 'create' | 'edit';
  broadcast?: BroadcastRead | null;
  /** Classes the signed-in teacher is assigned to. */
  classes: ReadonlyArray<TeacherBroadcastClass>;
  canSchoolBroadcast: boolean;
  classesLoading?: boolean;
  responsibilitiesLoading?: boolean;
  classesError?: string | null;
  responsibilitiesError?: string | null;
  onRetryClasses?: () => void;
  onRetryResponsibilities?: () => void;
  onClose: () => void;
  onSaved: (action: TeacherBroadcastFormAction, message: string) => void;
}

export function TeacherBroadcastFormSheet({
  mode,
  broadcast,
  classes,
  canSchoolBroadcast,
  classesLoading = false,
  responsibilitiesLoading = false,
  classesError = null,
  responsibilitiesError = null,
  onRetryClasses,
  onRetryResponsibilities,
  onClose,
  onSaved,
}: TeacherBroadcastFormSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const createBroadcast = useCreateBroadcast();
  const updateBroadcast = useUpdateBroadcast();
  const savingRef = useRef(false);

  const isEdit = mode === 'edit' && Boolean(broadcast);
  const initialDraft = useMemo(
    () =>
      isEdit && broadcast
        ? teacherBroadcastToDraft(broadcast)
        : emptyTeacherBroadcastDraft(canSchoolBroadcast),
    [isEdit, broadcast, canSchoolBroadcast],
  );
  const [draft, setDraft] = useState<TeacherBroadcastDraft>(() => ({
    ...initialDraft,
  }));
  const [errors, setErrors] = useState<TeacherBroadcastDraftErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [savingAction, setSavingAction] =
    useState<TeacherBroadcastFormAction | null>(null);

  const isSaving =
    savingAction !== null ||
    createBroadcast.isPending ||
    updateBroadcast.isPending;
  const dirty = useMemo(
    () => isTeacherBroadcastDraftDirty(draft, initialDraft),
    [draft, initialDraft],
  );

  const stats = teacherBroadcastMessageStats(draft.message);
  const existingAttachments = broadcast?.attachments ?? [];

  const attemptClose = () => {
    if (savingRef.current || isSaving) {
      return;
    }
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  };

  const clearFeedback = () => {
    setErrors({});
    setFormError(null);
    setPublishError(null);
  };

  const updateField = (
    field: 'title' | 'message' | 'category' | 'priority' | 'classId',
    value: string,
  ) => {
    setDraft(prev => ({...prev, [field]: value}));
    clearFeedback();
  };

  const updateScope = (value: string) => {
    if (isEdit) {
      return;
    }
    setDraft(prev => ({
      ...prev,
      scope: value as BroadcastScope,
      classId: '',
    }));
    clearFeedback();
  };

  const validate = (): TeacherBroadcastDraftErrors => {
    const result = validateTeacherBroadcastDraft(draft, {
      classes,
      canSchoolBroadcast,
    });
    if (isEdit) {
      // Audience fields are read-only in edit mode and are not part of the
      // update payload, so only title/message validation applies.
      delete result.classId;
      delete result.scope;
    }
    return result;
  };

  const handleSaveDraft = async () => {
    if (savingRef.current || isSaving) {
      return;
    }
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    clearFeedback();
    savingRef.current = true;
    setSavingAction('draft');
    try {
      if (isEdit && broadcast) {
        updateBroadcast.reset();
        await updateBroadcast.mutateAsync({
          broadcastId: broadcast.broadcast_id,
          payload: buildTeacherBroadcastUpdatePayload(draft),
        });
      } else {
        createBroadcast.reset();
        await createBroadcast.mutateAsync(
          buildTeacherBroadcastCreatePayload(draft, 'draft'),
        );
      }
      onSaved('draft', 'Draft saved');
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSavingAction(null);
    }
  };

  const handlePublishPress = () => {
    if (savingRef.current || isSaving) {
      return;
    }
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setPublishOpen(false);
      return;
    }
    setErrors({});
    setFormError(null);
    setPublishError(null);
    setPublishOpen(true);
  };

  const handlePublish = async () => {
    if (savingRef.current || isSaving) {
      return;
    }
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setPublishOpen(false);
      return;
    }

    savingRef.current = true;
    setPublishError(null);
    setSavingAction('published');
    try {
      if (isEdit && broadcast) {
        updateBroadcast.reset();
        await updateBroadcast.mutateAsync({
          broadcastId: broadcast.broadcast_id,
          payload: buildTeacherBroadcastUpdatePayload(draft),
        });
        await updateBroadcast.mutateAsync({
          broadcastId: broadcast.broadcast_id,
          payload: buildTeacherBroadcastPublishPayload(),
        });
      } else {
        createBroadcast.reset();
        await createBroadcast.mutateAsync(
          buildTeacherBroadcastCreatePayload(draft, 'published'),
        );
      }
      setPublishOpen(false);
      onSaved('published', 'Broadcast published');
    } catch (error) {
      // Keep the publish dialog open so the failure is visible inline.
      setPublishError(apiErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSavingAction(null);
    }
  };

  const scopeOptions = [
    {value: 'class', label: 'Classes / Sections'},
    ...(canSchoolBroadcast || isEdit
      ? [{value: 'school', label: 'Whole School'}]
      : []),
  ];
  const classOptions = classes.map(item => ({
    value: String(item.class_id),
    label: item.name?.trim() || `Class #${item.class_id}`,
  }));
  const selectedClassSummary =
    draft.scope === 'class'
      ? draft.classId
        ? teacherClassLabel(draft.classId, classes)
        : 'Choose a class'
      : 'All school recipients';
  const audienceLabel = teacherBroadcastDraftAudienceLabel(draft, classes);
  const publishMessage = `This will publish “${draft.title.trim()}” to ${audienceLabel}. The sender identity is taken from your signed-in account.`;

  return (
    <>
      <SchoolersBottomSheet
        visible
        onClose={attemptClose}
        title={isEdit ? 'Continue Draft' : 'Create Broadcast'}
        subtitle="Send an announcement to your students, parents or staff."
        testID="teacher-broadcast-form-sheet"
        footer={
          <View style={[styles.footer, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="teacher-broadcast-form-save-draft"
              label={isSaving ? 'Saving…' : 'Save Draft'}
              variant="outline"
              onPress={() => void handleSaveDraft()}
              loading={savingAction === 'draft'}
              disabled={isSaving}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="teacher-broadcast-form-publish"
              label="Publish / Send"
              variant="primary"
              onPress={handlePublishPress}
              loading={savingAction === 'published'}
              disabled={isSaving}
              style={styles.footerButton}
            />
          </View>
        }>
        <View style={{gap: spacing.space4}}>
          {formError ? (
            <FormBanner
              testID="teacher-broadcast-form-error"
              tone="error"
              message={formError}
            />
          ) : null}

          {classesError || responsibilitiesError ? (
            <View
              testID="teacher-broadcast-form-lookup-errors"
              style={{gap: spacing.space2}}>
              {classesError ? (
                <LookupErrorNotice
                  testID="teacher-broadcast-form-classes-error"
                  message={classesError}
                  retryLabel="Retry classes"
                  onRetry={onRetryClasses}
                />
              ) : null}
              {responsibilitiesError ? (
                <LookupErrorNotice
                  testID="teacher-broadcast-form-responsibilities-error"
                  message={responsibilitiesError}
                  retryLabel="Retry responsibilities"
                  onRetry={onRetryResponsibilities}
                />
              ) : null}
            </View>
          ) : null}

          <View style={{gap: spacing.space3}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              Announcement Details
            </Text>
            <View>
              <SchoolersInput
                testID="teacher-broadcast-form-title"
                label="Announcement Title"
                required
                value={draft.title}
                onChangeText={value => updateField('title', value)}
                placeholder="e.g. Unit test schedule update"
                error={errors.title}
                editable={!isSaving}
                maxLength={TEACHER_BROADCAST_MAX_TITLE_LENGTH}
              />
              <Text
                testID="teacher-broadcast-form-title-count"
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  textAlign: 'right',
                  marginTop: spacing.space1,
                }}>
                {draft.title.length}/{TEACHER_BROADCAST_MAX_TITLE_LENGTH}{' '}
                characters
              </Text>
            </View>
            <SchoolersDropdown
              testID="teacher-broadcast-form-category"
              label="Category"
              required
              value={draft.category}
              options={TEACHER_BROADCAST_CATEGORY_OPTIONS}
              onChange={value => updateField('category', value)}
              placeholder="Select category"
              disabled={isSaving}
            />
            <SchoolersDropdown
              testID="teacher-broadcast-form-priority"
              label="Priority"
              value={draft.priority}
              options={TEACHER_BROADCAST_PRIORITY_OPTIONS}
              onChange={value => updateField('priority', value)}
              placeholder="Select priority"
              disabled={isSaving}
            />
            <View>
              <SchoolersInput
                testID="teacher-broadcast-form-message"
                label="Message"
                required
                value={draft.message}
                onChangeText={value => updateField('message', value)}
                placeholder="Write your announcement..."
                error={errors.message}
                editable={!isSaving}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
                inputStyle={styles.multilineInput}
              />
              <Text
                testID="teacher-broadcast-form-message-count"
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  textAlign: 'right',
                  marginTop: spacing.space1,
                }}>
                {stats.words} {stats.words === 1 ? 'word' : 'words'} |{' '}
                Characters: {stats.characters}
              </Text>
              <Text
                testID="teacher-broadcast-form-rich-text-note"
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  lineHeight:
                    typography.sizes.meta * typography.lineHeights.body,
                  marginTop: spacing.space1,
                }}>
                {TEACHER_BROADCAST_RICH_TEXT_NOTE}
              </Text>
            </View>
          </View>

          <View style={{gap: spacing.space3}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              Recipients
            </Text>
            <SchoolersDropdown
              testID="teacher-broadcast-form-audience"
              label="Recipient Type"
              required
              value={draft.scope}
              options={scopeOptions}
              onChange={updateScope}
              placeholder="Select recipient type"
              error={errors.scope}
              disabled={isSaving || isEdit}
            />
            {isEdit ? (
              <Text
                testID="teacher-broadcast-form-audience-locked-note"
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  lineHeight:
                    typography.sizes.meta * typography.lineHeights.body,
                }}>
                Audience cannot be changed after a draft is created.
              </Text>
            ) : null}
            {draft.scope === 'class' ? (
              <>
                <SchoolersDropdown
                  testID="teacher-broadcast-form-class"
                  label="Select Classes / Sections"
                  required
                  value={draft.classId}
                  options={classOptions}
                  onChange={value => updateField('classId', value)}
                  placeholder="Choose a class or section"
                  error={errors.classId}
                  disabled={isSaving || isEdit || classOptions.length === 0}
                />
                {!classesError &&
                !responsibilitiesError &&
                (classesLoading || responsibilitiesLoading) ? (
                  <Text
                    testID="teacher-broadcast-form-classes-loading"
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Loading assigned classes…
                  </Text>
                ) : null}
                {!classesError &&
                !responsibilitiesError &&
                !classesLoading &&
                !responsibilitiesLoading &&
                classOptions.length === 0 ? (
                  <FormBanner
                    testID="teacher-broadcast-form-no-classes"
                    tone="info"
                    message="No classes are assigned to your teacher account yet. Ask your school admin to assign classes before creating a class broadcast."
                  />
                ) : null}
              </>
            ) : null}
            <View
              testID="teacher-broadcast-form-audience-summary"
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surfaceRaised,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                  gap: spacing.space2,
                },
              ]}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                }}>
                Audience Summary
              </Text>
              <View style={styles.summaryRow}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Recipient Type
                </Text>
                <Text
                  testID="teacher-broadcast-form-summary-type"
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                  }}>
                  {teacherBroadcastDraftScopeLabel(draft.scope)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Selected Class
                </Text>
                <Text
                  testID="teacher-broadcast-form-summary-class"
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                  }}>
                  {selectedClassSummary}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Total Recipients
                </Text>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                    fontWeight: typography.weights.bold,
                  }}>
                  —
                </Text>
              </View>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  lineHeight:
                    typography.sizes.meta * typography.lineHeights.body,
                }}>
                {TEACHER_BROADCAST_PUBLISH_NOTE}
              </Text>
            </View>
            <Text
              testID="teacher-broadcast-form-permission-note"
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                lineHeight:
                  typography.sizes.meta * typography.lineHeights.body,
              }}>
              {TEACHER_BROADCAST_PERMISSION_NOTE}
            </Text>
          </View>

          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              Attachments (Optional)
            </Text>
            {existingAttachments.map(file => (
              <View
                key={file.attachment_id}
                testID={`teacher-broadcast-form-attachment-${file.attachment_id}`}
                style={[
                  styles.attachmentRow,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space2,
                    gap: spacing.space2,
                  },
                ]}>
                <View style={styles.attachmentCopy}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.semibold,
                    }}>
                    {file.original_name}
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    {teacherBroadcastFileSize(file.size_bytes)}
                  </Text>
                </View>
              </View>
            ))}
            {existingAttachments.length > 0 ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  lineHeight:
                    typography.sizes.meta * typography.lineHeights.body,
                }}>
                {TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE}
              </Text>
            ) : null}
            <Text
              testID="teacher-broadcast-form-attachments-note"
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                lineHeight:
                  typography.sizes.meta * typography.lineHeights.body,
              }}>
              {TEACHER_BROADCAST_ATTACHMENT_UPLOAD_NOTE}
            </Text>
          </View>
        </View>
      </SchoolersBottomSheet>

      <SchoolersConfirmationDialog
        visible={discardOpen}
        title="Discard unsaved changes?"
        message="Your changes to this broadcast will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="primary"
        onConfirm={() => {
          setDiscardOpen(false);
          onClose();
        }}
        onCancel={() => setDiscardOpen(false)}
        testID="teacher-broadcast-discard-dialog"
      />

      <SchoolersConfirmationDialog
        visible={publishOpen}
        title="Publish this broadcast?"
        message={publishMessage}
        confirmLabel={
          savingAction === 'published' ? 'Publishing…' : 'Publish broadcast'
        }
        cancelLabel="Cancel"
        tone="primary"
        loading={savingAction === 'published'}
        error={publishError}
        errorTestID="teacher-broadcast-publish-error"
        onConfirm={() => void handlePublish()}
        onCancel={() => {
          if (savingAction === 'published') {
            return;
          }
          setPublishOpen(false);
          setPublishError(null);
        }}
        testID="teacher-broadcast-publish-dialog"
      />
    </>
  );
}

const styles = StyleSheet.create({
  footer: {flexDirection: 'row', alignItems: 'center'},
  footerButton: {flex: 1},
  multilineInput: {minHeight: 120, paddingTop: 10},
  summaryCard: {borderWidth: 1},
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  attachmentRow: {flexDirection: 'row', alignItems: 'center', borderWidth: 1},
  attachmentCopy: {flex: 1},
});
