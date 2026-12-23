import React from 'react';
import {StyleProp, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {AlertCircle} from 'lucide-react-native';
import {useTheme} from '../theme';
import {SchoolersButton} from './SchoolersButton';

export interface SchoolersErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SchoolersErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try Again',
  style,
  testID,
}: SchoolersErrorStateProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[styles.container, {padding: spacing.space5}, style]}>
      <View
        style={[
          styles.iconWrap,
          {backgroundColor: colors.errorLight, borderRadius: radii.full},
        ]}>
        <AlertCircle size={24} color={colors.danger} />
      </View>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.md,
          fontWeight: typography.weights.bold,
          textAlign: 'center',
          marginTop: spacing.space3,
        }}>
        {title}
      </Text>
      {message ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            lineHeight: typography.sizes.sm * typography.lineHeights.body,
            textAlign: 'center',
            marginTop: spacing.space1,
          }}>
          {message}
        </Text>
      ) : null}
      {onRetry ? (
        <SchoolersButton
          label={retryLabel}
          onPress={onRetry}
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
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
