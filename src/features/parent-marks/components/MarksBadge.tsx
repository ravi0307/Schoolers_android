import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTheme} from '@/design-system';
import {
  examStatusTone,
  workflowStatusTone,
  assessmentStatusTone,
  resultStatusTone,
  examStatusLabel,
  workflowStatusLabel,
  assessmentStatusLabel,
  resultStatusLabel,
} from '../utils';
import type {AssessmentStatus, ExaminationStatus, ResultStatus, WorkflowStatus} from '../types';

export interface MarksBadgeProps {
  /** The type of badge to render. */
  variant: 'exam-status' | 'workflow' | 'assessment' | 'result';
  /** The status value. */
  status: ExaminationStatus | WorkflowStatus | AssessmentStatus | ResultStatus;
  /** Optional custom label override. */
  label?: string;
  /** Additional testID suffix. */
  testID?: string;
  /** Badge size. */
  size?: 'sm' | 'md';
}

/**
 * Unified marks status badge using the web marks tone palette.
 */
export function MarksBadge({
  variant,
  status,
  label,
  testID,
  size = 'md',
}: MarksBadgeProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  let tone: ReturnType<typeof examStatusTone>;
  let displayLabel: string;

  switch (variant) {
    case 'exam-status':
      tone = examStatusTone(status as ExaminationStatus);
      displayLabel = label ?? examStatusLabel(status as ExaminationStatus);
      break;
    case 'workflow':
      tone = workflowStatusTone(status as WorkflowStatus);
      displayLabel = label ?? workflowStatusLabel(status as WorkflowStatus);
      break;
    case 'assessment':
      tone = assessmentStatusTone(status as AssessmentStatus);
      displayLabel = label ?? assessmentStatusLabel(status as AssessmentStatus);
      break;
    case 'result':
      tone = resultStatusTone(status as ResultStatus);
      displayLabel = label ?? resultStatusLabel(status as ResultStatus);
      break;
    default:
      tone = 'neutral';
      displayLabel = label ?? String(status);
  }

  const toneColors: Record<
    typeof tone,
    {bg: string; text: string; border: string}
  > = {
    success: {bg: colors.successLight, text: colors.successDark, border: colors.success},
    warning: {bg: colors.warningSurface, text: colors.warningText, border: colors.warningBorder},
    danger: {bg: colors.errorLight, text: colors.errorDark, border: colors.dangerBorder},
    info: {bg: colors.infoLight, text: colors.infoDark, border: colors.primary},
    neutral: {bg: colors.neutral100, text: colors.neutral700, border: colors.borderSoft},
  };

  const {bg, text, border} = toneColors[tone];
  const fontSize = size === 'sm' ? typography.sizes.xs : typography.sizes.sm;

  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: bg,
          borderColor: border,
          borderRadius: radii.full,
          paddingHorizontal: spacing.space2,
          paddingVertical: size === 'sm' ? 2 : spacing.space1,
        },
      ]}>
      <Text
        style={{
          color: text,
          fontSize,
          fontWeight: typography.weights.semibold,
        }}>
        {displayLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
  },
});