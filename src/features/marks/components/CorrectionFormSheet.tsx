import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersDropdown,
  SchoolersInput,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {EntryValidation, RosterStudent} from '../types';
import {
  MARKS_CORRECTION_REQUEST_NOTE,
  assessmentLabel,
  marksDisplay,
  validateCorrectionReason,
  validateEntry,
} from '../utils';

export interface CorrectionFormSheetProps {
  visible: boolean;
  row: RosterStudent | null;
  subjectName?: string | null;
  maxMarks?: number | null;
  gradeMode: boolean;
  gradeOptions?: readonly string[];
  assessmentStatuses: readonly string[];
  saving?: boolean;
  error?: string | null;
  onClose: () => void;
  onFieldChange?: () => void;
  onSubmit: (validated: EntryValidation, reason: string) => void;
}

export function CorrectionFormSheet({
  visible,
  row,
  subjectName,
  maxMarks,
  gradeMode,
  gradeOptions = [],
  assessmentStatuses,
  saving = false,
  error,
  onClose,
  onFieldChange,
  onSubmit,
}: CorrectionFormSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const [status, setStatus] = useState('present');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !row) {
      return;
    }
    setStatus(row.assessment_status || 'present');
    setValue(
      gradeMode
        ? row.grade ?? row.grade_label ?? ''
        : row.score != null
        ? String(row.score)
        : '',
    );
    setReason('');
    setLocalError(null);
  }, [visible, row, gradeMode]);

  const close = () => {
    if (saving) {
      return;
    }
    setLocalError(null);
    onClose();
  };

  const handleSubmit = () => {
    if (!row?.mark_id || saving) {
      return;
    }
    const reasonError = validateCorrectionReason(reason);
    if (reasonError) {
      setLocalError(reasonError);
      return;
    }
    const validated = validateEntry(
      row,
      {status, value},
      gradeMode,
      maxMarks,
    );
    if (validated.error) {
      setLocalError(validated.error);
      return;
    }
    setLocalError(null);
    onSubmit(validated, reason.trim());
  };

  const present = String(status).toLowerCase() === 'present';
  const canCorrect = Boolean(row?.mark_id);
  const displayError = localError ?? error ?? null;

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={close}
      title="Request a mark correction"
      subtitle={
        row
          ? `${marksDisplay(row.name)} · ${marksDisplay(
              row.subject_name || subjectName,
            )}`
          : undefined
      }
      testID="correction-form-sheet"
      footer={
        <View style={[styles.footer, {gap: spacing.space2}]}>
          <SchoolersButton
            testID="correction-cancel"
            label="Cancel"
            variant="outline"
            onPress={close}
            disabled={saving}
            style={styles.footerButton}
          />
          <SchoolersButton
            testID="correction-submit"
            label={saving ? 'Sending…' : 'Send request'}
            loading={saving}
            onPress={handleSubmit}
            disabled={!canCorrect || saving}
            style={styles.footerButton}
          />
        </View>
      }>
      {row ? (
        <View style={{gap: spacing.space4}}>
          <FormBanner
            testID="correction-form-notice"
            tone="info"
            message={MARKS_CORRECTION_REQUEST_NOTE}
          />

          {displayError ? (
            <FormBanner
              testID="correction-form-error"
              tone="error"
              message={displayError}
            />
          ) : null}

          <View style={[styles.metaGrid, {gap: spacing.space2}]}>
            {[
              [
                'Current',
                marksDisplay(gradeMode ? row.grade : row.score),
              ],
              [
                'Maximum',
                marksDisplay(row.max_marks ?? maxMarks),
              ],
            ].map(([label, text]) => (
              <View
                key={label}
                style={[
                  styles.metaCard,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                  },
                ]}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  {label}
                </Text>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.md,
                    fontWeight: typography.weights.extrabold,
                    marginTop: spacing.space1,
                  }}>
                  {text}
                </Text>
              </View>
            ))}
          </View>

          <SchoolersDropdown
            testID="correction-status"
            label="Assessment status"
            value={status}
            options={assessmentStatuses.map(option => ({
              value: option,
              label: assessmentLabel(option),
            }))}
            onChange={next => {
              setStatus(next);
              setLocalError(null);
              onFieldChange?.();
            }}
            disabled={saving}
          />

          {present ? (
            <SchoolersInput
              testID="correction-value"
              label={gradeMode ? 'Corrected grade' : 'Corrected score'}
              value={value}
              onChangeText={next => {
                setValue(next);
                setLocalError(null);
                onFieldChange?.();
              }}
              editable={!saving}
              keyboardType={gradeMode ? 'default' : 'number-pad'}
              hint={
                gradeMode && gradeOptions.length > 0
                  ? `Grades: ${gradeOptions.join(', ')}`
                  : undefined
              }
            />
          ) : null}

          <View>
            <SchoolersInput
              testID="correction-reason"
              label="Reason"
              value={reason}
              onChangeText={next => {
                setReason(next);
                setLocalError(null);
                onFieldChange?.();
              }}
              editable={!saving}
              multiline
              numberOfLines={4}
              inputStyle={styles.reasonInput}
              hint="At least 3 characters."
            />
          </View>
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  footerButton: {
    flex: 1,
    minWidth: 120,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metaCard: {
    flexGrow: 1,
    flexBasis: 120,
    borderWidth: 1,
  },
  reasonInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
});
