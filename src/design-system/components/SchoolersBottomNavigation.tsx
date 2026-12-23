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

export interface BottomNavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
}

export interface SchoolersBottomNavigationProps {
  items: BottomNavItem[];
  activeKey: string;
  onChange: (key: string) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Bottom tab bar for portal-level navigation between primary sections. */
export function SchoolersBottomNavigation({
  items,
  activeKey,
  onChange,
  style,
  testID,
}: SchoolersBottomNavigationProps): React.JSX.Element {
  const {colors, layout, typography} = useTheme();

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.card,
          borderTopColor: colors.borderSoft,
          height: layout.bottomNavHeight,
        },
        style,
      ]}>
      {items.map(item => {
        const isActive = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{selected: isActive}}
            style={styles.tab}>
            <View>
              {item.icon}
              {item.badge ? (
                <View
                  style={[styles.badge, {backgroundColor: colors.danger}]}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text
              numberOfLines={1}
              style={{
                color: isActive ? colors.primary : colors.textMuted,
                fontSize: typography.sizes.meta,
                fontWeight: isActive
                  ? typography.weights.bold
                  : typography.weights.medium,
                marginTop: 2,
              }}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
});
