import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {ChevronLeft, ChevronRight} from 'lucide-react-native';
import {
  SchoolersCard,
  useTheme,
} from '@/design-system';
import {todayIso} from '@/shared/format';
import type {Holiday, LeaveRequest} from '../types';
import {
  buildLeaveCalendarMap,
  buildMonthCells,
  holidaySet,
} from '../utils';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface LeaveCalendarProps {
  leaves: LeaveRequest[];
  holidays: Holiday[];
}

export function LeaveCalendar({
  leaves,
  holidays,
}: LeaveCalendarProps): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const today = new Date();
  const [month, setMonth] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });
  const todayKey = todayIso();

  const leaveByDate = useMemo(() => buildLeaveCalendarMap(leaves), [leaves]);
  const holidaysOnMonth = useMemo(() => holidaySet(holidays), [holidays]);
  const cells = useMemo(
    () => buildMonthCells(month.year, month.month),
    [month],
  );
  const weeks = useMemo(() => {
    const rows: (number | null)[][] = [];
    for (let index = 0; index < cells.length; index += 7) {
      rows.push(cells.slice(index, index + 7));
    }
    return rows;
  }, [cells]);

  const shiftMonth = (delta: number) => {
    const next = new Date(month.year, month.month + delta, 1);
    setMonth({year: next.getFullYear(), month: next.getMonth()});
  };

  const statusColor = (status: string) => {
    if (status === 'Approved') return colors.successLight;
    if (status === 'Pending') return colors.warningSurface;
    if (status === 'Rejected') return colors.errorLight;
    return colors.neutral100;
  };
  const statusTextColor = (status: string) => {
    if (status === 'Approved') return colors.successDark;
    if (status === 'Pending') return colors.warningText;
    if (status === 'Rejected') return colors.errorDark;
    return colors.neutral700;
  };

  return (
    <SchoolersCard
      testID="leave-calendar"
      title="Leave Calendar"
      subtitle={`${MONTHS[month.month]} ${month.year}`}
      headerRight={
        <View style={[styles.nav, {gap: spacing.space1}]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={() => shiftMonth(-1)}
            style={[
              styles.navButton,
              {
                backgroundColor: colors.neutral100,
                borderRadius: radii.full,
              },
            ]}>
            <ChevronLeft size={16} color={colors.primary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => shiftMonth(1)}
            style={[
              styles.navButton,
              {
                backgroundColor: colors.neutral100,
                borderRadius: radii.full,
              },
            ]}>
            <ChevronRight size={16} color={colors.primary} />
          </Pressable>
        </View>
      }>
      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((day, index) => (
          <Text
            key={`${day}-${index}`}
            style={[
              styles.weekday,
              {color: colors.textMuted, fontSize: typography.sizes.xs},
            ]}>
            {day}
          </Text>
        ))}
      </View>
      <View style={{gap: spacing.space1}}>
        {weeks.map((week, weekIndex) => (
          <View key={`week-${weekIndex}`} style={styles.weekRow}>
            {week.map((day, dayIndex) => {
              if (day == null) {
                return (
                  <View
                    key={`blank-${weekIndex}-${dayIndex}`}
                    style={styles.dayCell}
                  />
                );
              }
              const iso = `${month.year}-${String(month.month + 1).padStart(
                2,
                '0',
              )}-${String(day).padStart(2, '0')}`;
              const leaveStatus = leaveByDate.get(iso);
              const isHoliday = holidaysOnMonth.has(iso);
              const isToday = iso === todayKey;
              return (
                <View key={iso} style={styles.dayCell}>
                  <View
                    accessibilityLabel={`${iso}${
                      leaveStatus ? `, ${leaveStatus} leave` : ''
                    }${isHoliday ? ', school holiday' : ''}`}
                    style={[
                      styles.dayBadge,
                      {
                        backgroundColor: leaveStatus
                          ? statusColor(leaveStatus)
                          : colors.card,
                        borderColor: isToday
                          ? colors.primary
                          : leaveStatus
                            ? 'transparent'
                            : colors.borderSoft,
                        borderRadius: radii.sm,
                      },
                    ]}>
                    <Text
                      style={{
                        color: leaveStatus
                          ? statusTextColor(leaveStatus)
                          : colors.text,
                        fontSize: typography.sizes.xs,
                        fontWeight: isToday
                          ? typography.weights.bold
                          : typography.weights.regular,
                      }}>
                      {day}
                    </Text>
                    {isHoliday ? (
                      <View
                        style={[
                          styles.holidayDot,
                          {backgroundColor: colors.warning},
                        ]}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View
        style={[
          styles.legend,
          {gap: spacing.space3, marginTop: spacing.space3},
        ]}>
        {[
          {label: 'Approved', color: colors.successLight},
          {label: 'Pending', color: colors.warningSurface},
          {label: 'Rejected', color: colors.errorLight},
          {label: 'Holiday', color: colors.warning},
        ].map(item => (
          <View key={item.label} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                {backgroundColor: item.color, borderRadius: radii.full},
              ]}
            />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.xs,
              }}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </SchoolersCard>
  );
}

const styles = StyleSheet.create({
  nav: {flexDirection: 'row', alignItems: 'center'},
  navButton: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {flexDirection: 'row', marginBottom: 4},
  weekday: {flex: 1, textAlign: 'center', fontWeight: '600'},
  weekRow: {flexDirection: 'row'},
  dayCell: {flex: 1, alignItems: 'center', paddingVertical: 2},
  dayBadge: {
    width: 32,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holidayDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  legend: {flexDirection: 'row', flexWrap: 'wrap'},
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 5},
  legendDot: {width: 10, height: 10},
});

export default LeaveCalendar;
