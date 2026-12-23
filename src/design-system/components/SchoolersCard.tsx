import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {useTheme} from '../theme';

export interface SchoolersCardProps {
  children?: React.ReactNode;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Surface container with optional title row, ported from the web `.card`. */
export function SchoolersCard({
  children,
  title,
  subtitle,
  headerRight,
  onPress,
  style,
  contentStyle,
  testID,
}: SchoolersCardProps): React.JSX.Element {
  const {colors, radii, spacing, typography, shadows} = useTheme();

  const body = (
    <>
      {title ? (
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
              }}>
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  marginTop: 2,
                }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {headerRight}
        </View>
      ) : null}
      <View style={contentStyle}>{children}</View>
    </>
  );

  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    shadows.sm,
    {
      backgroundColor: colors.card,
      borderColor: colors.borderSoft,
      borderRadius: radii.lg,
      padding: spacing.space4,
    },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        style={({pressed}) => [cardStyle, {opacity: pressed ? 0.9 : 1}]}>
        {body}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={cardStyle}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerText: {
    flex: 1,
  },
});
