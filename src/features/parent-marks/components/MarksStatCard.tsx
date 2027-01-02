import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '@/design-system';

export type MarksStatCardTone = 'info' | 'success' | 'warning' | 'danger' | 'purple';

export interface MarksStatCardProps {
  /** Card title. */
  title: string;
  /** Primary value (large). */
  value: string | number;
  /** Optional subtitle/description. */
  subtitle?: string;
  /** Tone for the accent color. */
  tone?: MarksStatCardTone;
  /** Optional icon name (lucide-react-native). */
  icon?: React.ReactNode;
  /** Optional trend indicator. */
  trend?: {value: number; label: string} | null;
  /** Test ID. */
  testID?: string;
  /** Additional style. */
  style?: StyleProp<ViewStyle>;
}

const TONE_COLORS: Record<MarksStatCardTone, string> = {
  info: '#3b82f6',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
  purple: '#8b5cf6',
};

export function MarksStatCard({
  title,
  value,
  subtitle,
  tone = 'info',
  icon,
  trend,
  testID,
  style,
}: MarksStatCardProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const accentColor = TONE_COLORS[tone];

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceRaised,
          borderColor: colors.borderSoft,
          borderRadius: radii.lg,
          padding: spacing.space4,
        },
        style,
      ]}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.label,
              fontWeight: typography.weights.medium,
            }}>
            {title}
          </Text>
        </View>
        {icon && (
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: radii.full,
              backgroundColor: `${accentColor}15`,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            {icon}
          </View>
        )}
      </View>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.xxl,
          fontWeight: typography.weights.bold,
          marginTop: spacing.space2,
        }}>
        {value}
      </Text>
      {subtitle && (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            marginTop: spacing.space1,
          }}>
          {subtitle}
        </Text>
      )}
      {trend && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: spacing.space3,
            paddingTop: spacing.space2,
            borderTopWidth: 1,
            borderTopColor: colors.borderSoft,
          }}>
          <Text
            style={{
              color:
                trend.value >= 0 ? colors.success : colors.danger,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.semibold,
            }}>
            {trend.value >= 0 ? '▲' : '▼'} {Math.abs(trend.value)}%
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              marginLeft: spacing.space1,
            }}>
            {trend.label}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleWrap: {
    flex: 1,
  },
});