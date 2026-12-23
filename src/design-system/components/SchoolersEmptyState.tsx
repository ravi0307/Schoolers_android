import React from 'react';
import {StyleProp, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {Inbox} from 'lucide-react-native';
import {useTheme} from '../theme';
import {SchoolersButton} from './SchoolersButton';

export interface SchoolersEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SchoolersEmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  style,
  testID,
}: SchoolersEmptyStateProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  return (
    <View testID={testID} style={[styles.container, {padding: spacing.space6}, style]}>
      <View
        style={[
          styles.iconWrap,
          {backgroundColor: colors.primaryLight, borderRadius: radii.full},
        ]}>
        {icon ?? <Inbox size={26} color={colors.primary} />}
      </View>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.cardTitle,
          fontWeight: typography.weights.bold,
          textAlign: 'center',
          marginTop: spacing.space3,
        }}>
        {title}
      </Text>
      {description ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            lineHeight: typography.sizes.sm * typography.lineHeights.body,
            textAlign: 'center',
            marginTop: spacing.space1,
          }}>
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <SchoolersButton
          label={actionLabel}
          onPress={onAction}
          variant="outline"
          size="compact"
          style={{marginTop: spacing.space4}}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
