import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {ChevronLeft, ChevronRight} from 'lucide-react-native';
import {useTheme} from '../theme';

export interface SchoolersPaginationProps {
  /** Current page, 1-based. */
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SchoolersPagination({
  page,
  totalPages,
  onChange,
  style,
  testID,
}: SchoolersPaginationProps): React.JSX.Element | null {
  const {colors, radii, typography} = useTheme();
  const safeTotal = Math.max(1, totalPages);

  if (safeTotal <= 1) {
    return null;
  }

  const canPrev = page > 1;
  const canNext = page < safeTotal;

  const buttonStyle = (enabled: boolean) => [
    styles.button,
    {
      borderColor: colors.inputBorder,
      borderRadius: radii.md,
      backgroundColor: colors.inputBg,
      opacity: enabled ? 1 : 0.4,
    },
  ];

  return (
    <View testID={testID} style={[styles.row, style]}>
      <Pressable
        onPress={() => canPrev && onChange(page - 1)}
        disabled={!canPrev}
        accessibilityRole="button"
        accessibilityLabel="Previous page"
        accessibilityState={{disabled: !canPrev}}
        style={buttonStyle(canPrev)}>
        <ChevronLeft size={18} color={colors.primary} />
      </Pressable>
      <Text
        accessibilityLabel={`Page ${page} of ${safeTotal}`}
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.sm,
          marginHorizontal: 12,
        }}>
        Page {page} of {safeTotal}
      </Text>
      <Pressable
        onPress={() => canNext && onChange(page + 1)}
        disabled={!canNext}
        accessibilityRole="button"
        accessibilityLabel="Next page"
        accessibilityState={{disabled: !canNext}}
        style={buttonStyle(canNext)}>
        <ChevronRight size={18} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  button: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
