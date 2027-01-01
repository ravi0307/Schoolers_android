import React from 'react';
import {StyleSheet, View} from 'react-native';
import {SchoolersButton, useTheme} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';

export interface MarksRetryNoticeProps {
  testID: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

/** Inline error with an explicit retry action for a failed marks request. */
export function MarksRetryNotice({
  testID,
  message,
  retryLabel = 'Retry',
  onRetry,
}: MarksRetryNoticeProps): React.JSX.Element {
  const {spacing} = useTheme();
  return (
    <View style={{gap: spacing.space2}}>
      <FormBanner testID={testID} tone="error" message={message} />
      {onRetry ? (
        <SchoolersButton
          testID={`${testID}-retry`}
          label={retryLabel}
          variant="outline"
          size="compact"
          onPress={onRetry}
          style={styles.button}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
  },
});
