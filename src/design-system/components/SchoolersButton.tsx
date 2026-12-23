import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '../theme';

export type SchoolersButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'onDark'
  | 'danger'
  | 'subtle';

export type SchoolersButtonSize = 'compact' | 'default' | 'large';

export interface SchoolersButtonProps {
  label: string;
  onPress?: () => void;
  variant?: SchoolersButtonVariant;
  size?: SchoolersButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

export function SchoolersButton({
  label,
  onPress,
  variant = 'primary',
  size = 'default',
  disabled = false,
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  testID,
  accessibilityLabel,
}: SchoolersButtonProps): React.JSX.Element {
  const {colors, radii, controls, typography} = useTheme();
  const isDisabled = disabled || loading;

  const palette: Record<
    SchoolersButtonVariant,
    {background: string; border: string; text: string; ripple: string}
  > = {
    primary: {
      background: colors.primary,
      border: colors.primary,
      text: colors.white,
      ripple: colors.primaryDark,
    },
    secondary: {
      background: colors.secondary,
      border: colors.secondary,
      text: colors.white,
      ripple: colors.primaryDark,
    },
    outline: {
      background: 'transparent',
      border: colors.primary,
      text: colors.primary,
      ripple: colors.primaryLight,
    },
    ghost: {
      background: 'transparent',
      border: 'transparent',
      text: colors.primary,
      ripple: colors.primaryLight,
    },
    onDark: {
      background: colors.ghostSurfaceOnDark,
      border: colors.ghostBorderOnDark,
      text: colors.textOnDark,
      ripple: colors.ghostHoverOnDark,
    },
    danger: {
      background: colors.danger,
      border: colors.danger,
      text: colors.white,
      ripple: colors.dangerStrong,
    },
    subtle: {
      background: colors.primaryLight,
      border: 'transparent',
      text: colors.primary,
      ripple: colors.neutral200,
    },
  };

  const tone = palette[variant];
  const height = controls[size];
  const fontSize = size === 'compact' ? typography.sizes.meta : typography.sizes.button;
  const horizontalPadding = size === 'compact' ? 12 : 18;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{disabled: isDisabled, busy: loading}}
      android_ripple={{color: tone.ripple}}
      style={({pressed}) => [
        styles.base,
        {
          minHeight: height,
          paddingHorizontal: horizontalPadding,
          borderRadius: radii.md,
          backgroundColor: tone.background,
          borderColor: tone.border,
          opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1,
        },
        fullWidth ? styles.fullWidth : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={tone.text} />
      ) : leftIcon ? (
        leftIcon
      ) : null}
      <Text
        numberOfLines={1}
        style={{
          color: tone.text,
          fontSize,
          fontWeight: typography.weights.semibold,
          marginLeft: loading || leftIcon ? 8 : 0,
        }}>
        {label}
      </Text>
      {rightIcon && !loading ? (
        <View style={styles.rightIcon}>{rightIcon}</View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  rightIcon: {
    marginLeft: 8,
  },
});
