import React from 'react';
import {StyleProp, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {useTheme} from '../theme';

export type SchoolersBadgeTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export interface SchoolersBadgeProps {
  label: string;
  tone?: SchoolersBadgeTone;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SchoolersBadge({
  label,
  tone = 'neutral',
  icon,
  size = 'md',
  style,
  testID,
}: SchoolersBadgeProps): React.JSX.Element {
  const {colors, radii, typography} = useTheme();

  const palette: Record<SchoolersBadgeTone, {background: string; text: string}> = {
    neutral: {background: colors.neutral100, text: colors.neutral700},
    primary: {background: colors.primaryLight, text: colors.primary},
    success: {background: colors.successLight, text: colors.successDark},
    warning: {background: colors.warningSurface, text: colors.warningText},
    danger: {background: colors.errorLight, text: colors.errorDark},
    info: {background: colors.infoLight, text: colors.infoDark},
  };
  const colorsForTone = palette[tone];

  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: colorsForTone.background,
          borderRadius: radii.full,
          paddingHorizontal: size === 'sm' ? 8 : 10,
          paddingVertical: size === 'sm' ? 2 : 4,
        },
        style,
      ]}>
      {icon}
      <Text
        numberOfLines={1}
        style={{
          color: colorsForTone.text,
          fontSize: size === 'sm' ? 11 : typography.sizes.meta,
          fontWeight: typography.weights.semibold,
          marginLeft: icon ? 4 : 0,
        }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
});
