import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '@/design-system/theme';

export interface InfoRowProps {
  label: string;
  value?: string | number | null;
  children?: React.ReactNode;
  emptyLabel?: string;
  testID?: string;
}

/** Label/value row with a hairline divider, used by profile and detail cards. */
export function InfoRow({
  label,
  value,
  children,
  emptyLabel = 'Not provided',
  testID,
}: InfoRowProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const text =
    value === null || value === undefined ? '' : String(value).trim();
  const hasChild = children !== null && children !== undefined;
  const isEmpty = !text && !hasChild;

  return (
    <View
      testID={testID}
      style={[styles.row, {borderBottomColor: colors.borderSoft, paddingVertical: spacing.space2}]}>
      <Text
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.meta,
          fontWeight: typography.weights.semibold,
          flex: 1,
          paddingRight: spacing.space3,
        }}>
        {label}
      </Text>
      {hasChild ? (
        <View style={styles.valueWrap}>{children}</View>
      ) : (
        <Text
          style={{
            color: isEmpty ? colors.textSubtle : colors.text,
            fontSize: typography.sizes.sm,
            flex: 1.4,
            textAlign: 'right',
          }}>
          {isEmpty ? emptyLabel : text}
        </Text>
      )}
    </View>
  );
}

export interface InfoListProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Vertical definition list built from `InfoRow` entries. */
export function InfoList({
  children,
  style,
  testID,
}: InfoListProps): React.JSX.Element {
  return (
    <View testID={testID} style={style}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  valueWrap: {
    flex: 1.4,
    alignItems: 'flex-end',
  },
});
