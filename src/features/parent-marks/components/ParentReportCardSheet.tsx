import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {ParentReportCard} from '../types';
import {
  formatMarksDate,
  formatPercentage,
  formatSubjectScore,
  PARENT_REPORT_CARD_DOWNLOAD_NOTICE,
} from '../utils';
import {MarksBadge} from './MarksBadge';

export interface ParentReportCardSheetProps {
  visible: boolean;
  studentName?: string | null;
  reportCard: ParentReportCard | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onRetry?: () => void;
  onDownload?: () => void;
}

export function ParentReportCardSheet({
  visible,
  studentName,
  reportCard,
  loading = false,
  error = null,
  onClose,
  onRetry,
  onDownload,
}: ParentReportCardSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  return (
    <SchoolersBottomSheet
      testID="parent-report-card-sheet"
      visible={visible}
      onClose={onClose}
      title={`Report Card${studentName ? ` — ${studentName}` : ''}`}
      subtitle={
        reportCard
          ? `${reportCard.class_name} · ${reportCard.academic_year}`
          : undefined
      }>
      <View style={{gap: spacing.space4}}>
        {loading ? (
          <Text style={{color: colors.textMuted, textAlign: 'center'}}>
            Loading report card...
          </Text>
        ) : error ? (
          <View style={{gap: spacing.space2}}>
            <FormBanner
              testID="parent-report-card-error"
              tone="error"
              message={error}
            />
            {onRetry && (
              <SchoolersButton
                testID="parent-report-card-retry"
                label="Retry"
                variant="outline"
                size="compact"
                onPress={onRetry}
              />
            )}
          </View>
        ) : reportCard ? (
          <>
            {/* Overall card */}
            <View
              style={[
                styles.overallCard,
                {
                  backgroundColor: colors.surfaceRaised,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space4,
                },
              ]}>
              <View style={styles.overallHeader}>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.xl,
                    fontWeight: typography.weights.bold,
                  }}>
                  {formatPercentage(reportCard.overall.average_percentage)}
                </Text>
                {reportCard.overall.final_result && (
                  <MarksBadge
                    variant="result"
                    status={reportCard.overall.final_result as any}
                  />
                )}
              </View>
              <View style={[styles.overallMeta, {marginTop: spacing.space2}]}>
                <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                  Exams: {reportCard.overall.total_examinations}
                </Text>
                {reportCard.overall.overall_grade && (
                  <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                    Grade: {reportCard.overall.overall_grade}
                  </Text>
                )}
                {reportCard.overall.rank != null && (
                  <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                    Rank: #{reportCard.overall.rank}
                  </Text>
                )}
              </View>
              {reportCard.attendance && (
                <View style={[styles.attendanceRow, {marginTop: spacing.space2}]}>
                  <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                    Attendance: {reportCard.attendance.present_days}/{reportCard.attendance.total_days} ({formatPercentage(reportCard.attendance.percentage)})
                  </Text>
                </View>
              )}
            </View>

            {/* Per-exam sections */}
            {reportCard.examinations.map(exam => (
              <View
                key={exam.exam_id}
                testID={`parent-report-card-exam-${exam.exam_id}`}
                style={[
                  styles.examCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                  },
                ]}>
                <View style={styles.examHeader}>
                  <View style={styles.examTitleWrap}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.body,
                        fontWeight: typography.weights.bold,
                      }}>
                      {exam.exam_name}
                    </Text>
                    <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                      {formatMarksDate(exam.exam_date)}
                    </Text>
                  </View>
                  <View style={styles.examStats}>
                    <Text style={{color: colors.text, fontSize: typography.sizes.body, fontWeight: typography.weights.semibold}}>
                      {formatPercentage(exam.overall_percentage)}
                    </Text>
                    {exam.rank != null && (
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                        Rank #{exam.rank}
                      </Text>
                    )}
                  </View>
                </View>
                <View style={{marginTop: spacing.space2, gap: spacing.space1}}>
                  {exam.subjects.map(subject => (
                    <View
                      key={subject.subject_id}
                      style={styles.subjectRow}>
                      <Text style={{color: colors.text, fontSize: typography.sizes.sm, flex: 1}}>
                        {subject.subject_name}
                      </Text>
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                        {formatSubjectScore(
                          subject.score,
                          subject.max_marks,
                          subject.grade,
                        )}
                      </Text>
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
                  ))}
                </View>
              </View>
            ))}

            {onDownload && (
              <SchoolersButton
                testID="parent-report-card-download"
                label="Download Report Card"
                variant="outline"
                onPress={onDownload}
              />
            )}
            <FormBanner
              testID="parent-report-card-download-notice"
              tone="info"
              message={PARENT_REPORT_CARD_DOWNLOAD_NOTICE}
            />
          </>
        ) : null}
      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  overallCard: {},
  overallHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overallMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  attendanceRow: {},
  examCard: {},
  examHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  examTitleWrap: {
    flex: 1,
  },
  examStats: {
    alignItems: 'flex-end',
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
});