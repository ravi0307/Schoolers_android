import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {
  ParentStudentMarksDetail,
} from '../types';
import {
  formatPercentage,
  formatScore,
} from '../utils';
import {MarksBadge} from './MarksBadge';

export interface ParentMarksDetailSheetProps {
  visible: boolean;
  examName?: string | null;
  detail: ParentStudentMarksDetail | null;
  loading?: boolean;
  error?: string | null;
  notice?: string | null;
  onClose: () => void;
  onRetry?: () => void;
  onDownloadReportCard?: () => void;
}

export function ParentMarksDetailSheet({
  visible,
  examName,
  detail,
  loading = false,
  error = null,
  notice = null,
  onClose,
  onRetry,
  onDownloadReportCard,
}: ParentMarksDetailSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  return (
    <SchoolersBottomSheet
      testID="parent-marks-detail-sheet"
      visible={visible}
      onClose={onClose}
      title={examName ?? detail?.exam_name ?? 'Marks Details'}
      subtitle={
        detail
          ? `${detail.student_name} (${detail.admission_no}) · ${detail.class_name}`
          : undefined
      }>
      <View style={{gap: spacing.space4}}>
        {notice ? (
          <FormBanner
            testID="parent-marks-detail-notice"
            tone="info"
            message={notice}
          />
        ) : null}

        {loading ? (
          <Text style={{color: colors.textMuted, textAlign: 'center'}}>
            Loading marks detail...
          </Text>
        ) : error ? (
          <View style={{gap: spacing.space2}}>
            <FormBanner
              testID="parent-marks-detail-error"
              tone="error"
              message={error}
            />
            {onRetry && (
              <SchoolersButton
                testID="parent-marks-detail-retry"
                label="Retry"
                variant="outline"
                size="compact"
                onPress={onRetry}
              />
            )}
          </View>
        ) : detail ? (
          <>
            {/* Overall summary card */}
            <View
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surfaceRaised,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space4,
                },
              ]}>
              <View style={styles.summaryHeader}>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.xl,
                    fontWeight: typography.weights.bold,
                  }}>
                  {formatPercentage(detail.overall.overall_percentage)}
                </Text>
                {detail.overall.overall_result && (
                  <MarksBadge
                    variant="result"
                    status={detail.overall.overall_result as any}
                    size="md"
                  />
                )}
              </View>
              <View style={[styles.summaryMeta, {marginTop: spacing.space2}]}>
                <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                  Total: {formatScore(detail.overall.total_score, detail.overall.total_max_marks)}
                </Text>
                {detail.overall.overall_grade && (
                  <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                    Grade: {detail.overall.overall_grade}
                  </Text>
                )}
                <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                  Subjects: {detail.overall.passed_subjects}/{detail.overall.total_subjects} passed
                </Text>
              </View>
            </View>

            {/* Subject breakdown */}
            <View style={{gap: spacing.space2}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.cardTitle,
                  fontWeight: typography.weights.semibold,
                }}>
                Subject Breakdown
              </Text>
              {detail.subjects.map(subject => (
                <View
                  key={subject.subject_id}
                  testID={`parent-marks-subject-${subject.subject_id}`}
                  style={[
                    styles.subjectCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                    },
                  ]}>
                  <View style={styles.subjectHeader}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.body,
                        fontWeight: typography.weights.bold,
                      }}>
                      {subject.subject_name}
                    </Text>
                    <View style={styles.subjectBadges}>
                      {subject.assessment_status ? (
                        <MarksBadge
                          variant="assessment"
                          status={subject.assessment_status as any}
                          size="sm"
                        />
                      ) : null}
                      {subject.result_status && (
                        <MarksBadge
                          variant="result"
                          status={subject.result_status as any}
                          size="sm"
                        />
                      )}
                    </View>
                  </View>
                  <View style={[styles.subjectMeta, {marginTop: spacing.space1}]}>
                    <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                      Score: {formatScore(subject.score, subject.max_marks)}
                    </Text>
                    {subject.percentage != null && (
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                        Pct: {formatPercentage(subject.percentage)}
                      </Text>
                    )}
                    {subject.grade && (
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                        Grade: {subject.grade}
                      </Text>
                    )}
                  </View>
                  {subject.remarks && (
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.xs,
                        marginTop: spacing.space1,
                        fontStyle: 'italic',
                      }}>
                      Remarks: {subject.remarks}
                    </Text>
                  )}
                </View>
              ))}
            </View>

            {/* Actions */}
            {onDownloadReportCard && (
              <SchoolersButton
                testID="parent-marks-download-report"
                label="Download Report Card"
                variant="outline"
                onPress={onDownloadReportCard}
              />
            )}
          </>
        ) : null}
      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  summaryCard: {},
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  subjectCard: {},
  subjectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  subjectBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  subjectMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
});