import React, {useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {
  ExamResultsHistory,
  ExamResultsStudentDetail,
  ExamResultsStudentRow,
} from '../types';
import {
  MARKS_REPORT_CARD_NOTE,
  marksDisplay,
  marksPercent,
} from '../utils';

export interface StudentResultSheetProps {
  visible: boolean;
  student: ExamResultsStudentRow | null;
  detail?: ExamResultsStudentDetail | null;
  history?: ExamResultsHistory | null;
  selectedExamName?: string | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onClose: () => void;
}

export function StudentResultSheet({
  visible,
  student,
  detail,
  history,
  selectedExamName,
  loading = false,
  error,
  onRetry,
  onClose,
}: StudentResultSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const [notice, setNotice] = useState<string | null>(null);

  const subjectRows = detail?.subjects ?? [];
  const historyRows = history?.history ?? [];

  const close = () => {
    setNotice(null);
    onClose();
  };

  const metaItems: Array<[string, string]> = [
    ['Class', marksDisplay(student?.class_name ?? detail?.class_name)],
    [
      'Examination',
      marksDisplay(detail?.exam_name || selectedExamName),
    ],
    [
      'Overall Percentage',
      marksPercent(detail?.overall?.percentage),
    ],
    ['Overall Grade', marksDisplay(detail?.overall?.grade)],
    ['Subjects Counted', marksDisplay(detail?.overall?.subjects_counted)],
    ['Remarks', marksDisplay(detail?.remarks)],
  ];

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={close}
      title={marksDisplay(student?.name || detail?.name)}
      subtitle={`Admission No. ${marksDisplay(
        student?.admission_no ?? detail?.admission_no,
      )}`}
      testID="student-result-sheet"
      footer={
        <SchoolersButton
          testID="student-result-download"
          label="Download report card"
          variant="outline"
          onPress={() => setNotice(MARKS_REPORT_CARD_NOTE)}
          fullWidth
        />
      }>
      <View style={{gap: spacing.space4}}>
        {error ? (
          <View style={{gap: spacing.space2}}>
            <FormBanner
              testID="student-result-error"
              tone="error"
              message={error}
            />
            {onRetry ? (
              <SchoolersButton
                testID="student-result-retry"
                label="Retry"
                variant="outline"
                size="compact"
                onPress={onRetry}
                style={styles.alignStart}
              />
            ) : null}
          </View>
        ) : null}

        {notice ? (
          <FormBanner
            testID="marks-result-notice"
            tone="info"
            message={notice}
          />
        ) : null}

        {loading ? (
          <SchoolersLoader label="Loading result details" testID="student-result-loading" />
        ) : null}

        <View style={[styles.metaGrid, {gap: spacing.space2}]}>
          {metaItems.map(([label, value]) => (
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
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                  marginTop: spacing.space1,
                }}>
                {value}
              </Text>
            </View>
          ))}
        </View>

        {subjectRows.length > 0 ? (
          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
              }}>
              Subject-wise marks
            </Text>
            {subjectRows.map(row => (
              <View
                key={row.subject_id}
                testID={`student-result-subject-${row.subject_id}`}
                style={[
                  styles.subjectCard,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                    gap: spacing.space1,
                  },
                ]}>
                <View style={styles.subjectTop}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                      flex: 1,
                    }}>
                    {marksDisplay(row.subject_name)}
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                    }}>
                    {marksDisplay(row.score)} / {marksDisplay(row.max_marks)}
                  </Text>
                </View>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                  }}>
                  Percentage: {marksPercent(row.percentage)} · Grade:{' '}
                  {marksDisplay(row.grade)} · Status:{' '}
                  {marksDisplay(row.assessment_status)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{gap: spacing.space2}}>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.md,
              fontWeight: typography.weights.bold,
            }}>
            History
          </Text>
          {historyRows.length === 0 ? (
            <Text
              testID="student-result-no-history"
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
              }}>
              No history available.
            </Text>
          ) : (
            historyRows.map(row => (
              <View
                key={row.exam_id}
                testID={`student-result-history-${row.exam_id}`}
                style={[
                  styles.subjectCard,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                    gap: spacing.space1,
                  },
                ]}>
                <View style={styles.subjectTop}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                      flex: 1,
                    }}>
                    {marksDisplay(row.exam_name)}
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                    }}>
                    {marksPercent(row.overall_percentage)}
                  </Text>
                </View>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                  }}>
                  {marksDisplay(row.academic_year)} · Grade{' '}
                  {marksDisplay(row.overall_grade)} ·{' '}
                  {marksDisplay(row.result_status)}
                  {row.period ? ` · ${row.period}` : ''}
                  {row.exam_status ? ` · ${marksDisplay(row.exam_status)}` : ''}
                </Text>
              </View>
            ))
          )}
        </View>

      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metaCard: {
    flexGrow: 1,
    flexBasis: 140,
    borderWidth: 1,
  },
  subjectCard: {
    borderWidth: 1,
  },
  subjectTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  alignStart: {
    alignSelf: 'flex-start',
  },
});
