import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Menu} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../theme';

export interface SchoolersAppHeaderProps {
  title: string;
  subtitle?: string | null;
  onMenuPress?: () => void;
  rightAction?: React.ReactNode;
  testID?: string;
}

/**
 * Dark navy portal header with the navigation menu trigger, title and an
 * optional trailing action.
 */
export function SchoolersAppHeader({
  title,
  subtitle,
  onMenuPress,
  rightAction,
  testID,
}: SchoolersAppHeaderProps): React.JSX.Element {
  const {colors, layout, spacing, typography} = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      testID={testID}
      style={{
        backgroundColor: colors.background,
        paddingTop: insets.top,
        borderBottomWidth: 1,
        borderBottomColor: colors.overlaySoft,
      }}>
      <View
        style={[
          styles.row,
          {
            height: layout.headerHeight,
            paddingHorizontal: spacing.space3,
          },
        ]}>
        {onMenuPress ? (
          <Pressable
            onPress={onMenuPress}
            accessibilityRole="button"
            accessibilityLabel="Open navigation menu"
            hitSlop={8}
            style={[
              styles.menuButton,
              {borderRadius: 10, backgroundColor: colors.ghostSurfaceOnDark},
            ]}>
            <Menu size={22} color={colors.textOnDark} />
          </Pressable>
        ) : (
          <View style={styles.menuPlaceholder} />
        )}
        <View style={styles.titleBlock}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={{
              color: colors.textOnDark,
              fontSize: typography.sizes.lg,
              fontWeight: typography.weights.bold,
            }}>
            {title}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              style={{
                color: colors.textMutedOnDark,
                fontSize: typography.sizes.meta,
                marginTop: 1,
              }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuPlaceholder: {
    width: 8,
  },
  titleBlock: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  rightAction: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
