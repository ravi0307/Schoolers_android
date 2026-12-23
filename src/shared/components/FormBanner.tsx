import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {AlertCircle, CheckCircle2, Info} from 'lucide-react-native';
import {useTheme} from '@/design-system/theme';

export type FormBannerTone = 'error' | 'success' | 'info';

export interface FormBannerProps {
  message: string;
  tone?: FormBannerTone;
  testID?: string;
}

/** Inline banner used for API, validation and success messages. */
export function FormBanner({
  message,
  tone = 'error',
  testID,
}: FormBannerProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  const palette: Record<
    FormBannerTone,
    {background: string; border: string; text: string; Icon: typeof AlertCircle}
  > = {
    error: {
      background: colors.errorLight,
      border: colors.dangerBorder,
      text: colors.errorDark,
      Icon: AlertCircle,
    },
    success: {
      background: colors.successLight,
      border: colors.success,
      text: colors.successDark,
      Icon: CheckCircle2,
    },
    info: {
      background: colors.infoLight,
      border: colors.primaryLight,
      text: colors.infoDark,
      Icon: Info,
    },
  };
  const {background, border, text, Icon} = palette[tone];

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          backgroundColor: background,
          borderColor: border,
          borderRadius: radii.md,
          padding: spacing.space3,
        },
      ]}>
      <Icon size={18} color={text} style={styles.icon} />
      <Text
        style={{
          flex: 1,
          color: text,
          fontSize: typography.sizes.sm,
          lineHeight: typography.sizes.sm * typography.lineHeights.control,
        }}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    width: '100%',
  },
  icon: {
    marginRight: 8,
    marginTop: 1,
  },
});
