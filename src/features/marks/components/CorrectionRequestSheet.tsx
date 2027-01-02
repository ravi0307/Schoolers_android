import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersAvatar,
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import type {MarkCorrectionRequest} from '../types';
import {
  MARKS_CORRECTION_READ_ONLY_NOTE,
  correctionAuditTrail,
  correctionExaminationName,
  correctionStatusTone,
  correctionStudentName,
  formatMarksDate,
  formatMarksDateTime,
  markChange,
  marksDisplay,
  statusLabel,
} from '../utils';
import {MarksBadge} from './MarksBadge';

export interface CorrectionRequestSheetProps {
  visible: boolean;
  request: MarkCorrectionRequest | null;
  refreshing?: boolean;
  refreshError?: string | null;
  onClose: () => void;
  onViewFullHistory?: () => void;
}

export function CorrectionRequestSheet({
  visible,
  request,
  refreshing = false,
  refreshError = null,
  onClose,
  onViewFullHistory,
}: CorrectionRequestSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const audit = correctionAuditTrail(request);

  const metaCard = (label: string, value: string, testID?: string) => (
    <View
      testID={testID}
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
  );

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Correction Request Details"
      subtitle={
        request ? `Request #${request.request_id}` : undefined
      }
      testID="correction-request-sheet"
      footer={
        <SchoolersButton
          testID="correction-request-close"
          label="Close"
          variant="outline"
          onPress={onClose}
          fullWidth
        />
      }>
      {request ? (
        <View style={{gap: spacing.space4}}>
          <View style={[styles.studentRow, {gap: spacing.space3}]}>
            <SchoolersAvatar
              name={request.student_name || '?'}
              size={46}
            />
            <View style={styles.studentCopy}>
              <Text
                testID="correction-request-student"
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.cardTitle,
                  fontWeight: typography.weights.bold,
                }}>
                {correctionStudentName(request)}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  marginTop: 2,
                }}>
                Admission No.: {marksDisplay(request.admission_no)}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  marginTop: 2,
                }}>
                Class: {marksDisplay(request.class_name)}
                {request.section ? ` | Section: ${request.section}` : ''}
              </Text>
            </View>
            <MarksBadge
              testID="correction-request-status"
              label={statusLabel(request.status)}
              tone={correctionStatusTone(request.status)}
            />
          </View>

          <View style={[styles.metaGrid, {gap: spacing.space2}]}>
            {metaCard(
              'Examination',
              correctionExaminationName(request),
              'correction-request-exam',
            )}
            {metaCard(
              'Subject',
              marksDisplay(request.subject_name),
              'correction-request-subject',
            )}
            {metaCard(
              'Exam Date',
              request.exam_date ? formatMarksDate(request.exam_date) : '—',
              'correction-request-date',
            )}
          </View>

          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
              }}>
              Marks Information
            </Text>
            <View style={[styles.marksRow, {gap: spacing.space2}]}>
              <View
                style={[
                  styles.marksBox,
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
                  Previous Marks
                </Text>
                <Text
                  testID="correction-request-previous"
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.lg,
                    fontWeight: typography.weights.extrabold,
                    marginTop: 2,
                  }}>
                  {marksDisplay(request.previous_score ?? request.old_score)}
                </Text>
              </View>
              <View
                style={[
                  styles.marksBox,
                  {
                    backgroundColor: colors.primaryLight,
                    borderColor: colors.primary,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                  },
                ]}>
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Requested Marks
                </Text>
                <Text
                  testID="correction-request-requested"
                  style={{
                    color: colors.primary,
                    fontSize: typography.sizes.lg,
                    fontWeight: typography.weights.extrabold,
                    marginTop: 2,
                  }}>
                  {marksDisplay(
                    request.requested_score ?? request.requested_grade_label,
                  )}
                </Text>
              </View>
              <View
                style={[
                  styles.marksBox,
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
                  Change
                </Text>
                <Text
                  testID="correction-request-change"
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.lg,
                    fontWeight: typography.weights.extrabold,
                    marginTop: 2,
                  }}>
                  {markChange(request)}
                </Text>
              </View>
            </View>
          </View>

          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
              }}>
              Request Information
            </Text>
            <View
              style={[
                styles.infoBox,
                {
                  backgroundColor: colors.surfaceRaised,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                  gap: spacing.space2,
                },
              ]}>
              <View style={styles.infoRow}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Reason
                </Text>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                  }}>
                  {marksDisplay(request.reason)}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Request Date
                </Text>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                  }}>
                  {request.created_at
                    ? formatMarksDateTime(request.created_at)
                    : '—'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Requested By
                </Text>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                  }}>
                  {marksDisplay(
                    request.requested_by_name || request.actor_name || '—',
                  )}
                </Text>
              </View>
            </View>
          </View>

          {audit.length > 0 ? (
            <View style={{gap: spacing.space2}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.md,
                  fontWeight: typography.weights.bold,
                }}>
                Audit trail
              </Text>
              <View style={{gap: spacing.space2}}>
                {audit.map((entry, index) => {
                  const meta = [
                    entry.actor_name ?? entry.actor,
                    entry.created_at
                      ? formatMarksDateTime(entry.created_at)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <View
                      key={entry.audit_id ?? index}
                      testID={`correction-audit-${index}`}
                      style={[
                        styles.auditItem,
                        {
                          backgroundColor: colors.surfaceRaised,
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                        },
                      ]}>
                      <Text
                        style={{
                          color: colors.text,
                          fontSize: typography.sizes.sm,
                          fontWeight: typography.weights.bold,
                        }}>
                        {marksDisplay(
                          entry.action ??
                            entry.status ??
                            `Event ${index + 1}`,
                        )}
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                          marginTop: 2,
                        }}>
                        {meta || '—'}
                      </Text>
                      {entry.note ? (
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            marginTop: spacing.space1,
                          }}>
                          {entry.note}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          <FormBanner
            testID="correction-request-readonly"
            tone="info"
            message={MARKS_CORRECTION_READ_ONLY_NOTE}
          />

          {refreshError ? (
            <FormBanner
              testID="correction-request-refresh-error"
              tone="error"
              message={refreshError}
            />
          ) : null}

          <SchoolersButton
            testID="correction-request-refresh"
            label="View full history"
            variant="outline"
            loading={refreshing}
            onPress={onViewFullHistory}
          />
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  studentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  studentCopy: {
    flex: 1,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metaCard: {
    flexGrow: 1,
    flexBasis: 140,
    borderWidth: 1,
  },
  marksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  marksBox: {
    flexGrow: 1,
    flexBasis: 90,
    borderWidth: 1,
  },
  infoBox: {
    borderWidth: 1,
  },
  infoRow: {
    gap: 2,
  },
  auditItem: {
    borderWidth: 1,
  },
});
