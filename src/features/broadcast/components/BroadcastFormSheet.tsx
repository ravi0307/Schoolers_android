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
import type {SchoolClass} from '@/features/academics';
import {FormBanner} from '@/shared/components/FormBanner';
import {useCreateBroadcast, useUpdateBroadcast} from '../hooks';
import type {
  BroadcastDraft,
  BroadcastDraftErrors,
  BroadcastRead,
  BroadcastScope,
  TransportRoute,
} from '../types';
import {
  EMPTY_BROADCAST_DRAFT,
  broadcastAudienceOptions,
  broadcastToDraft,
  buildBroadcastCreatePayload,
  buildBroadcastUpdatePayload,
  isBroadcastDraftDirty,
  validateBroadcastDraft,
} from '../utils';

export interface BroadcastFormSheetProps {
  mode: 'add' | 'edit';
  broadcast?: BroadcastRead | null;
  actorRole?: string | null;
  classes: SchoolClass[];
  routes: TransportRoute[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function BroadcastFormSheet({
  mode,
  broadcast,
  actorRole,
  classes,
  routes,
  onClose,
  onSaved,
}: BroadcastFormSheetProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const createBroadcast = useCreateBroadcast();
  const updateBroadcast = useUpdateBroadcast();
  const savingRef = useRef(false);

  const isEdit = mode === 'edit' && Boolean(broadcast);
  const initialDraft = useMemo(
    () =>
      isEdit && broadcast
        ? broadcastToDraft(broadcast)
        : {...EMPTY_BROADCAST_DRAFT},
    [isEdit, broadcast],
  );
  const [draft, setDraft] = useState<BroadcastDraft>(() => ({
    ...initialDraft,
  }));
  const [errors, setErrors] = useState<BroadcastDraftErrors>({});
  const [discardOpen, setDiscardOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isSaving = createBroadcast.isPending || updateBroadcast.isPending;
  const dirty = useMemo(
    () => isBroadcastDraftDirty(draft, initialDraft),
    [draft, initialDraft],
  );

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

  const setField = (
    field: 'classId' | 'routeId' | 'message',
    value: string,
  ) => {
    setDraft(prev => ({...prev, [field]: value}));
    setErrors({});
    setFormError(null);
  };

  const setScope = (value: string) => {
    setDraft(prev => ({
      ...prev,
      scope: value as BroadcastScope,
      classId: '',
      routeId: '',
    }));
    setErrors({});
    setFormError(null);
  };

  const handleSave = async () => {
    if (savingRef.current || isSaving) {
      return;
    }
    const validationErrors = validateBroadcastDraft(draft, {
      editing: isEdit,
    });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setFormError(null);
    if (isEdit && !dirty) {
      return;
    }
    savingRef.current = true;
    try {
      if (isEdit && broadcast) {
        updateBroadcast.reset();
        await updateBroadcast.mutateAsync({
          broadcastId: broadcast.broadcast_id,
          payload: buildBroadcastUpdatePayload(draft),
        });
        onSaved('Broadcast updated');
      } else {
        createBroadcast.reset();
        await createBroadcast.mutateAsync(
          buildBroadcastCreatePayload(draft),
        );
        onSaved('Broadcast sent');
      }
      onClose();
    } catch (error) {
      setFormError(apiErrorMessage(error));
    } finally {
      savingRef.current = false;
    }
  };

  const scopeOptions = broadcastAudienceOptions(actorRole);
  const classOptions = classes.map(item => ({
    value: String(item.class_id),
    label: item.name,
  }));
  const routeOptions = routes.map(item => ({
    value: String(item.route_id),
    label: item.name,
  }));
  const saveLabel = isSaving
    ? 'Saving…'
    : isEdit
    ? 'Update Broadcast'
    : 'Send Broadcast';

  return (
    <>
      <SchoolersBottomSheet
        visible
        onClose={attemptClose}
        title={isEdit ? 'Edit Broadcast' : 'New Broadcast'}
        subtitle="Share an update with the right school community."
        testID="admin-broadcast-form-sheet"
        footer={
          <View style={[styles.footer, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-broadcast-form-cancel"
              label="Cancel"
              variant="outline"
              onPress={attemptClose}
              disabled={isSaving}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-broadcast-form-save"
              label={saveLabel}
              variant="primary"
              onPress={() => void handleSave()}
              loading={isSaving}
              style={styles.footerButton}
            />
          </View>
        }>
        <View style={{gap: spacing.space3}}>
          {formError ? (
            <FormBanner
              testID="admin-broadcast-form-error"
              tone="error"
              message={formError}
            />
          ) : null}

          {!isEdit ? (
            <View style={{gap: spacing.space2}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                }}>
                Audience Selection
              </Text>
              <SchoolersDropdown
                testID="admin-broadcast-form-audience"
                label="Audience"
                value={draft.scope}
                options={scopeOptions}
                onChange={setScope}
                placeholder="Select audience"
                disabled={isSaving}
              />
              {draft.scope === 'class' ? (
                <SchoolersDropdown
                  testID="admin-broadcast-form-class"
                  label="Class / Section"
                  required
                  value={draft.classId}
                  options={classOptions}
                  onChange={value => setField('classId', value)}
                  placeholder="Select class"
                  error={errors.classId}
                  disabled={isSaving || classOptions.length === 0}
                />
              ) : null}
              {draft.scope === 'route' ? (
                <SchoolersDropdown
                  testID="admin-broadcast-form-route"
                  label="Route"
                  required
                  value={draft.routeId}
                  options={routeOptions}
                  onChange={value => setField('routeId', value)}
                  placeholder="Select route"
                  error={errors.routeId}
                  disabled={isSaving || routeOptions.length === 0}
                />
              ) : null}
            </View>
          ) : null}

          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              Message Details
            </Text>
            <SchoolersInput
              testID="admin-broadcast-form-message"
              label="Message"
              required
              value={draft.message}
              onChangeText={value => setField('message', value)}
              placeholder="Write your announcement..."
              error={errors.message}
              editable={!isSaving}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
              inputStyle={styles.multilineInput}
            />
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
        testID="admin-broadcast-discard-dialog"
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
    minHeight: 120,
    paddingTop: 10,
  },
});
