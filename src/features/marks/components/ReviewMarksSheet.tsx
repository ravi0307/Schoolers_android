import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {RosterCounters, RosterStudent} from '../types';
import {
  marksDisplay,
  missingRosterRows,
  resultLabel,
  resultTone,
  reviewMissingNotice,
} from '../utils';
import {MarksBadge} from './MarksBadge';

export interface ReviewMarksSheetProps {
  visible: boolean;
  examName?: string | null;
  counters: RosterCounters;
  students: readonly RosterStudent[];
  gradeMode: boolean;
  canEdit: boolean;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

const shownCount = (value: number | null | undefined): string =>
  value === null || value === undefined ? '—' : String(value);

export function ReviewMarksSheet({
  visible,
  examName,
  counters,
  students,
  gradeMode,
  canEdit,
  submitting = false,
  onClose,
  onSubmit,
}: ReviewMarksSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const missing = missingRosterRows(students as RosterStudent[]);

  const stats: Array<[string, number | null | undefined]> = [
    ['Total', counters.total],
    ['Entered', counters.entered],
    ['Pending', counters.missing],
    ['Passed', counters.passed],
    ['Failed', counters.failed],
  ];

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Review marks"
      subtitle={marksDisplay(examName)}
      testID="review-marks-sheet"
      footer={
        <View style={[styles.footer, {gap: spacing.space2}]}>
          <SchoolersButton
            testID="review-marks-close"
            label="Close"
            variant="outline"
            onPress={onClose}
            disabled={submitting}
            style={styles.footerButton}
          />
          <SchoolersButton
            testID="review-marks-submit"
            label={submitting ? 'Submitting…' : 'Submit Marks'}
            loading={submitting}
            disabled={!canEdit || submitting}
            onPress={onSubmit}
            style={styles.footerButton}
          />
        </View>
      }>
      <View style={{gap: spacing.space4}}>
        <View style={[styles.statGrid, {gap: spacing.space2}]}>
          {stats.map(([label, value]) => (
            <View
              key={label}
              style={[
                styles.statCard,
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
                testID={`review-marks-${label.toLowerCase()}`}
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.lg,
                  fontWeight: typography.weights.extrabold,
                  marginTop: spacing.space1,
                }}>
                {shownCount(value)}
              </Text>
            </View>
          ))}
        </View>

        <View style={{gap: spacing.space2}}>
          {students.map(row => {
            const label = resultLabel(row);
            return (
              <View
                key={row.student_id}
                testID={`review-marks-student-${row.student_id}`}
                style={[
                  styles.studentRow,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                  },
                ]}>
                <View style={styles.studentCopy}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                    }}>
                    {marksDisplay(row.name || `Student #${row.student_id}`)}
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      marginTop: 2,
                    }}>
                    Obtained: {marksDisplay(gradeMode ? row.grade : row.score)}{' '}
                    · Grade: {marksDisplay(row.grade)}
                  </Text>
                </View>
                <MarksBadge label={label} tone={resultTone(label)} size="sm" />
              </View>
            );
          })}
        </View>

        {missing.length > 0 ? (
          <FormBanner
            testID="review-marks-missing"
            tone="info"
            message={reviewMissingNotice(missing.length)}
          />
        ) : null}
      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statCard: {
    flexGrow: 1,
    flexBasis: 90,
    borderWidth: 1,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 8,
  },
  studentCopy: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  footerButton: {
    flex: 1,
    minWidth: 120,
  },
});
