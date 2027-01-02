import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import type {ExamDetails} from '../types';
import {
  formatMarksDate,
  marksCount,
  marksDisplay,
  sameId,
  sessionAction,
  statusBadgeTone,
  statusLabel,
} from '../utils';
import {MarksBadge} from './MarksBadge';

type DetailSession = ExamDetails['sessions'][number];

export interface ExamDetailsSheetProps {
  visible: boolean;
  exam: ExamDetails | null;
  onClose: () => void;
  onAction: (session: DetailSession) => void;
  onOpenRoster?: (session: DetailSession) => void;
  onViewCorrections?: () => void;
}

export function ExamDetailsSheet({
  visible,
  exam,
  onClose,
  onAction,
  onOpenRoster,
  onViewCorrections,
}: ExamDetailsSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  const metaItems: Array<[string, string]> = exam
    ? [
        ['Academic Year', marksDisplay(exam.academic_year || exam.year_name)],
        ['Examination Type', marksDisplay(exam.exam_type || exam.type_name)],
        ['Result Format', marksDisplay(exam.result_format)],
        ['Pending Corrections', marksCount(exam.pending_corrections)],
      ]
    : [];

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title={marksDisplay(exam?.name || exam?.exam_name)}
      subtitle={marksDisplay(exam?.academic_period || exam?.period_name)}
      testID="exam-details-sheet"
      footer={
        <SchoolersButton
          testID="exam-details-close"
          label="Close"
          variant="outline"
          onPress={onClose}
          fullWidth
        />
      }>
      {exam ? (
        <View style={{gap: spacing.space4}}>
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

          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
              }}>
              Sessions
            </Text>
            {exam.sessions.length === 0 ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.sm,
                }}>
                No sessions available.
              </Text>
            ) : null}
            {exam.sessions.map(session => {
              const selected = sameId(
                session.session_id,
                exam.selectedSessionId,
              );
              const action = sessionAction(session);
              const pending = Number(session.pending_corrections) > 0;
              return (
                <View
                  key={session.session_id}
                  testID={`exam-details-session-${session.session_id}`}
                  style={[
                    styles.sessionCard,
                    {
                      backgroundColor: selected
                        ? colors.primaryLight
                        : colors.surfaceRaised,
                      borderColor: selected
                        ? colors.primary
                        : colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                      gap: spacing.space2,
                    },
                  ]}>
                  <View style={styles.sessionTop}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.bold,
                        flex: 1,
                      }}>
                      {marksDisplay(session.class_name)} /{' '}
                      {marksDisplay(session.subject_name)}
                    </Text>
                    <MarksBadge
                      label={statusLabel(session.workflow_status)}
                      tone={statusBadgeTone(session.workflow_status)}
                      size="sm"
                    />
                  </View>
                  <View style={[styles.metaGrid, {gap: spacing.space2}]}>
                    {[
                      [
                        'Date',
                        session.exam_date || session.date
                          ? formatMarksDate(
                              session.exam_date || session.date,
                            )
                          : '—',
                      ],
                      ['Max', marksDisplay(session.max_marks)],
                      [
                        'Entered / Missing',
                        `${marksDisplay(session.entered)} / ${marksDisplay(
                          session.missing,
                        )}`,
                      ],
                    ].map(([label, value]) => (
                      <View key={label} style={styles.smallMeta}>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                          }}>
                          {label}
                        </Text>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            fontWeight: typography.weights.semibold,
                          }}>
                          {value}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <View style={[styles.actions, {gap: spacing.space2}]}>
                    <SchoolersButton
                      testID={`exam-details-action-${session.session_id}`}
                      label={action}
                      variant="outline"
                      size="compact"
                      onPress={() => onAction(session)}
                    />
                    {action === 'View Results' && onOpenRoster ? (
                      <SchoolersButton
                        testID={`exam-details-roster-${session.session_id}`}
                        label="View Roster"
                        variant="ghost"
                        size="compact"
                        onPress={() => onOpenRoster(session)}
                      />
                    ) : null}
                    {pending && onViewCorrections ? (
                      <SchoolersButton
                        testID={`exam-details-corrections-${session.session_id}`}
                        label="View Corrections"
                        variant="ghost"
                        size="compact"
                        onPress={onViewCorrections}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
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
  sessionCard: {
    borderWidth: 1,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  smallMeta: {
    flexGrow: 1,
    flexBasis: 90,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
