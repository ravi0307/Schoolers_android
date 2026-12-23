import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '../theme';

export interface SchoolersLoaderProps {
  label?: string;
  size?: 'small' | 'large';
  color?: string;
  labelColor?: string;
  fullScreen?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SchoolersLoader({
  label,
  size = 'large',
  color,
  labelColor,
  fullScreen = false,
  style,
  testID,
}: SchoolersLoaderProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
      style={[
        styles.base,
        fullScreen ? [styles.fullScreen, {backgroundColor: colors.background}] : null,
        style,
      ]}>
      <ActivityIndicator size={size} color={color ?? colors.primary} />
      {label ? (
        <Text
          style={{
            color: labelColor ?? colors.textMuted,
            fontSize: typography.sizes.sm,
            marginTop: spacing.space3,
            textAlign: 'center',
          }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  fullScreen: {
    flex: 1,
  },
});
