import React, {forwardRef, useState} from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '../theme';

export interface SchoolersInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
  leftIcon?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  testID?: string;
}

/**
 * Text input with label, icon slot, focus ring, hint and error messaging.
 * Matches the web form field styling (tokens.css `.field` / `.field-input-wrap`).
 */
export const SchoolersInput = forwardRef<
  React.ComponentRef<typeof TextInput>,
  SchoolersInputProps
>(
  function SchoolersInputComponent(
    {
      label,
      error,
      hint,
      required = false,
      leftIcon,
      rightAccessory,
      containerStyle,
      inputStyle,
      testID,
      onFocus,
      onBlur,
      editable = true,
      accessibilityLabel,
      ...rest
    },
    ref,
  ): React.JSX.Element {
    const {colors, radii, spacing, typography} = useTheme();
    const [focused, setFocused] = useState(false);
    const hasError = Boolean(error);

    const borderColor = hasError
      ? colors.danger
      : focused
      ? colors.focus
      : colors.inputBorder;

    return (
      <View style={[styles.field, containerStyle]}>
        {label ? (
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.label,
              fontWeight: typography.weights.semibold,
              marginBottom: spacing.space1,
            }}>
            {label}
            {required ? <Text style={{color: colors.danger}}> *</Text> : null}
          </Text>
        ) : null}
        <View
          style={[
            styles.inputWrap,
            {
              backgroundColor: editable ? colors.inputBg : colors.neutral100,
              borderColor,
              borderRadius: radii.md,
              opacity: editable ? 1 : 0.7,
            },
          ]}>
          {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
          <TextInput
            ref={ref}
            testID={testID}
            accessibilityLabel={accessibilityLabel ?? label}
            editable={editable}
            placeholderTextColor={colors.textSubtle}
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            onFocus={event => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={event => {
              setFocused(false);
              onBlur?.(event);
            }}
            style={[
              styles.input,
              {
                color: colors.text,
                fontSize: typography.sizes.body,
                paddingVertical: spacing.space3,
              },
              inputStyle,
            ]}
            {...rest}
          />
          {rightAccessory ? (
            <View style={styles.rightAccessory}>{rightAccessory}</View>
          ) : null}
        </View>
        {error ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: colors.danger,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space1,
            }}>
            {error}
          </Text>
        ) : hint ? (
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space1,
            }}>
            {hint}
          </Text>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  field: {
    width: '100%',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    paddingHorizontal: 12,
  },
  leftIcon: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    padding: 0,
    minHeight: 24,
  },
  rightAccessory: {
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
