import React from 'react';
import {View} from 'react-native';
import {SchoolersButton, useTheme} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';

export interface LookupErrorNoticeProps {
  testID: string;
  message: string;
  retryLabel: string;
  onRetry?: () => void;
}

/** Inline error with a retry action for a failed lookup query. */
export function LookupErrorNotice({
  testID,
  message,
  retryLabel,
  onRetry,
}: LookupErrorNoticeProps): React.JSX.Element {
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
        />
      ) : null}
    </View>
  );
}
