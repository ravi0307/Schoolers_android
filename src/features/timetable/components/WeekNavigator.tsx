import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {ChevronLeft, ChevronRight} from 'lucide-react-native';
import {
  SchoolersButton,
  SchoolersDatePicker,
  useTheme,
} from '@/design-system';
import {
  formatWeekRange,
  formatWeekRangeLabel,
  shiftWeekIso,
  startOfWeekIso,
} from '../utils';

export interface WeekNavigatorProps {
  weekStart: string;
  onChange: (weekStartIso: string) => void;
  isCurrentWeek?: boolean;
  /** Number of visible school days in the range label (Mon–Sat = 6, Sun = 7). */
  dayCount?: number;
  busy?: boolean;
  testID?: string;
}

/**
 * Week toolbar shared by the parent, teacher and admin timetable screens:
 * previous / week range (with date jump) / this week / next.
 */
export function WeekNavigator({
  weekStart,
  onChange,
  isCurrentWeek = false,
  dayCount = 6,
  busy = false,
  testID = 'timetable-week-nav',
}: WeekNavigatorProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  const go = (delta: number) => {
    if (busy) return;
    const next = shiftWeekIso(weekStart, delta);
    if (next) onChange(next);
  };

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: colors.card,
          borderColor: colors.borderSoft,
          borderRadius: radii.lg,
          padding: spacing.space3,
          gap: spacing.space2,
        },
      ]}>
      <View style={styles.navRow}>
        <Pressable
          testID={`${testID}-prev`}
          accessibilityRole="button"
          accessibilityLabel="Previous week"
          disabled={busy}
          onPress={() => go(-1)}
          style={({pressed}) => [
            styles.arrowButton,
            {
              backgroundColor: pressed ? colors.neutral100 : colors.neutral50,
              borderColor: colors.borderSoft,
              borderRadius: radii.md,
              opacity: busy ? 0.5 : 1,
            },
          ]}>
          <ChevronLeft size={20} color={colors.primary} />
        </Pressable>

        <View style={styles.rangeBlock}>
          <Text
            testID={`${testID}-range`}
            numberOfLines={2}
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.semibold,
              textAlign: 'center',
            }}>
            {formatWeekRangeLabel(weekStart, dayCount)}
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              textAlign: 'center',
              marginTop: 2,
            }}>
            {formatWeekRange(weekStart)}
          </Text>
        </View>

        <Pressable
          testID={`${testID}-next`}
          accessibilityRole="button"
          accessibilityLabel="Next week"
          disabled={busy}
          onPress={() => go(1)}
          style={({pressed}) => [
            styles.arrowButton,
            {
              backgroundColor: pressed ? colors.neutral100 : colors.neutral50,
              borderColor: colors.borderSoft,
              borderRadius: radii.md,
              opacity: busy ? 0.5 : 1,
            },
          ]}>
          <ChevronRight size={20} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.actionsRow}>
        <SchoolersButton
          testID={`${testID}-today`}
          label={isCurrentWeek ? 'This Week' : 'Back to This Week'}
          variant={isCurrentWeek ? 'subtle' : 'outline'}
          size="compact"
          disabled={busy || isCurrentWeek}
          onPress={() => onChange(startOfWeekIso())}
          style={styles.todayButton}
        />
        <SchoolersDatePicker
          testID={`${testID}-picker`}
          value={weekStart}
          onChange={value => {
            if (!value || busy) return;
            const next = startOfWeekIso(value);
            if (next) onChange(next);
          }}
          placeholder="Jump to week"
          disabled={busy}
          containerStyle={styles.picker}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    width: '100%',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  arrowButton: {
    width: 42,
    height: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBlock: {
    flex: 1,
    paddingHorizontal: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  todayButton: {
    flexGrow: 1,
  },
  picker: {
    flexGrow: 1,
    minWidth: 150,
  },
});

export default WeekNavigator;
