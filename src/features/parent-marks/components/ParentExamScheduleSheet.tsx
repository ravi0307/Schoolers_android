import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {ParentExamSchedule} from '../types';
import {
  formatMarksDate,
  PARENT_EXAM_SCHEDULE_EXPORT_NOTICE,
} from '../utils';

export interface ParentExamScheduleSheetProps {
  visible: boolean;
  studentName?: string | null;
  schedule: ParentExamSchedule | null;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onRetry?: () => void;
  onExport?: () => void;
}

export function ParentExamScheduleSheet({
  visible,
  studentName,
  schedule,
  loading = false,
  error = null,
  onClose,
  onRetry,
  onExport,
}: ParentExamScheduleSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  return (
    <SchoolersBottomSheet
      testID="parent-exam-schedule-sheet"
      visible={visible}
      onClose={onClose}
      title={`Exam Schedule${studentName ? ` — ${studentName}` : ''}`}
      subtitle={
        schedule
          ? `${schedule.class_name} · ${schedule.academic_year}`
          : undefined
      }>
      <View style={{gap: spacing.space4}}>
        {loading ? (
          <Text style={{color: colors.textMuted, textAlign: 'center'}}>
            Loading exam schedule...
          </Text>
        ) : error ? (
          <View style={{gap: spacing.space2}}>
            <FormBanner
              testID="parent-exam-schedule-error"
              tone="error"
              message={error}
            />
            {onRetry && (
              <SchoolersButton
                testID="parent-exam-schedule-retry"
                label="Retry"
                variant="outline"
                size="compact"
                onPress={onRetry}
              />
            )}
          </View>
        ) : schedule ? (
          <>
            {schedule.schedules.length === 0 ? (
              <Text style={{color: colors.textMuted, textAlign: 'center'}}>
                No exam schedule available.
              </Text>
            ) : (
              <View style={{gap: spacing.space2}}>
                {schedule.schedules.map(item => (
                  <View
                    key={`${item.exam_id}-${item.subject_id}`}
                    testID={`parent-exam-schedule-item-${item.exam_id}-${item.subject_id}`}
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <View style={styles.itemHeader}>
                      <View style={styles.itemTitleWrap}>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.body,
                            fontWeight: typography.weights.bold,
                          }}>
                          {item.subject_name}
                        </Text>
                        <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                          {item.exam_name}
                        </Text>
                      </View>
                      <View style={styles.itemDate}>
                        <Text style={{color: colors.text, fontSize: typography.sizes.sm, fontWeight: typography.weights.semibold}}>
                          {formatMarksDate(item.exam_date)}
                        </Text>
                        <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                          {item.start_time} – {item.end_time}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.itemMeta, {marginTop: spacing.space1}]}>
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                        Max: {item.max_marks}
                      </Text>
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                        Passing: {item.passing_marks}
                      </Text>
                      {item.room && (
                        <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                          Room: {item.room}
                        </Text>
                      )}
                      {item.seat_no && (
                        <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                          Seat: {item.seat_no}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            )}

            {onExport && (
              <SchoolersButton
                testID="parent-exam-schedule-export"
                label="Export Schedule"
                variant="outline"
                onPress={onExport}
              />
            )}
            <FormBanner
              testID="parent-exam-schedule-export-notice"
              tone="info"
              message={PARENT_EXAM_SCHEDULE_EXPORT_NOTICE}
            />
          </>
        ) : null}
      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  itemCard: {},
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  itemTitleWrap: {
    flex: 1,
  },
  itemDate: {
    alignItems: 'flex-end',
  },
  itemMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
});