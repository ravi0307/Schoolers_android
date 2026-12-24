import React, {useEffect, useMemo, useState} from 'react';
import {StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {Calendar, ChevronLeft, ChevronRight} from 'lucide-react-native';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  useTheme,
} from '@/design-system';
import {formatDate, localDateKey, parseIsoDate, todayIso} from '@/shared/format';
import type {ParentAttendanceRecord} from '../types';
import {
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_TONES,
  buildMonthGrid,
  generateAcademicYearMonthOptions,
  getCalendarDayStatus,
  monthKeyOf,
  normalizeAttendanceStatus,
  parseMonthKey,
  type BadgeTone,
  type CalendarDayStatus,
} from '../utils';

interface ParentAttendanceCalendarProps {
  records: ParentAttendanceRecord[];
  leaveMap: Map<string, unknown>;
  unresolvedLeaveMap?: Map<string, unknown>;
  holidayMap: Map<string, unknown>;
  yearStart: string | null;
  yearEnd: string | null;
  selectedDateKey: string | null;
  onSelectDate: (dateKey: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function focusMonthOf(
  yearStart: string | null,
  yearEnd: string | null,
): {year: number; month: number} {
  const now = new Date();
  if (yearStart) {
    const start = parseIsoDate(yearStart);
    const end = yearEnd ? parseIsoDate(yearEnd) : start;
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())) {
      const focus = now >= start && now <= end ? now : start;
      return {year: focus.getFullYear(), month: focus.getMonth()};
    }
  }
  return {year: now.getFullYear(), month: now.getMonth()};
}

export function ParentAttendanceCalendar({
  records,
  leaveMap,
  unresolvedLeaveMap,
  holidayMap,
  yearStart,
  yearEnd,
  selectedDateKey,
  onSelectDate,
}: ParentAttendanceCalendarProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const todayKey = todayIso();
  const initial = focusMonthOf(yearStart, yearEnd);
  const [calYear, setCalYear] = useState(initial.year);
  const [calMonth, setCalMonth] = useState(initial.month);

  // Jump the calendar to the selected academic year when it changes.
  useEffect(() => {
    const focus = focusMonthOf(yearStart, yearEnd);
    setCalYear(focus.year);
    setCalMonth(focus.month);
  }, [yearStart, yearEnd]);

  const startKey = yearStart ? localDateKey(parseIsoDate(yearStart)) : '';

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, ParentAttendanceRecord>();
    for (const row of records) {
      const key = localDateKey(parseIsoDate(row.date));
      if (!key || map.has(key)) continue;
      map.set(key, row);
    }
    return map;
  }, [records]);

  const calendarDays = useMemo(
    () =>
      buildMonthGrid(calYear, calMonth).map(date => {
        const key = localDateKey(date);
        return {
          key,
          dayNumber: date.getDate(),
          inMonth: date.getMonth() === calMonth,
          disabled:
            date.getMonth() !== calMonth || (Boolean(startKey) && key < startKey),
          isToday: key === todayKey,
          status: getCalendarDayStatus(
            key,
            attendanceByDate,
            leaveMap,
            holidayMap,
            todayKey,
          ),
        };
      }),
    [
      calYear,
      calMonth,
      attendanceByDate,
      leaveMap,
      holidayMap,
      todayKey,
      startKey,
    ],
  );

  const monthKey = monthKeyOf(calYear, calMonth);
  const calendarMonthOptions = useMemo(() => {
    const options = generateAcademicYearMonthOptions(yearStart, yearEnd);
    if (options.length) {
      return options;
    }
    return [{key: monthKey, label: formatDate(`${monthKey}-01`, 'MMMM yyyy')}];
  }, [yearStart, yearEnd, monthKey]);

  const goToPreviousMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(y => y - 1);
    } else {
      setCalMonth(m => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(y => y + 1);
    } else {
      setCalMonth(m => m + 1);
    }
  };

  const handleMonthSelect = (key: string) => {
    const parsed = parseMonthKey(key);
    if (!parsed) return;
    setCalYear(parsed.year);
    setCalMonth(parsed.monthIndex);
  };

  const selectedStatus: CalendarDayStatus | null = selectedDateKey
    ? getCalendarDayStatus(
        selectedDateKey,
        attendanceByDate,
        leaveMap,
        holidayMap,
        todayKey,
      )
    : null;
  const selectedRecord = selectedDateKey
    ? attendanceByDate.get(selectedDateKey) ?? null
    : null;
  const selectedHoliday = selectedDateKey
    ? (holidayMap.get(selectedDateKey) as
        | {occasion?: string; name?: string}
        | undefined)
    : undefined;
  const selectedLeave = selectedDateKey
    ? (leaveMap.get(selectedDateKey) as {reason?: string} | undefined)
    : undefined;

  const toneColor = (tone: BadgeTone): string => {
    switch (tone) {
      case 'success':
        return colors.success;
      case 'danger':
        return colors.danger;
      case 'warning':
        return colors.warning;
      case 'info':
        return colors.infoDark;
      case 'primary':
        return colors.primary;
      default:
        return colors.neutral500;
    }
  };

  return (
    <SchoolersCard title="Attendance Calendar" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.calendarNav}>
          <SchoolersButton
            label="Prev"
            variant="outline"
            size="compact"
            leftIcon={<ChevronLeft size={16} color={colors.primary} />}
            onPress={goToPreviousMonth}
            accessibilityLabel="Previous month"
          />
          <SchoolersButton
            label="Next"
            variant="outline"
            size="compact"
            rightIcon={<ChevronRight size={16} color={colors.primary} />}
            onPress={goToNextMonth}
            accessibilityLabel="Next month"
          />
        </View>
        <View style={styles.monthSelect}>
          <SchoolersDropdown
            value={monthKey}
            options={calendarMonthOptions.map(option => ({
              value: option.key,
              label: option.label,
            }))}
            onChange={handleMonthSelect}
            placeholder="Select month"
          />
        </View>
      </View>

      <View style={[styles.calendarBody, {gap: spacing.space4}]}>
        <View style={styles.calendarMain}>
          <View style={styles.dayNames} accessibilityElementsHidden>
            {WEEKDAYS.map(day => (
              <Text
                key={day}
                style={[
                  styles.dayName,
                  {color: colors.textMuted, fontSize: typography.sizes.xs},
                ]}>
                {day}
              </Text>
            ))}
          </View>
          <View style={styles.calendarGrid}>
            {calendarDays.map(day => {
              const isSelected = selectedDateKey === day.key;
              const tone = ATTENDANCE_STATUS_TONES[day.status] ?? 'neutral';
              return (
                <TouchableOpacity
                  key={day.key}
                  style={[
                    styles.calendarDay,
                    !day.inMonth && styles.calendarDayOutside,
                    day.isToday && {
                      borderWidth: 2,
                      borderColor: colors.primary,
                    },
                    isSelected && {backgroundColor: colors.primary},
                    day.disabled && styles.calendarDayDisabled,
                  ]}
                  onPress={() => !day.disabled && onSelectDate(day.key)}
                  disabled={day.disabled}
                  accessibilityLabel={`${formatDate(
                    day.key,
                    'MMMM d, yyyy',
                  )}: ${day.status}`}
                  accessibilityState={{selected: isSelected}}>
                  <Text
                    style={[
                      styles.calendarDayNumber,
                      {
                        color: isSelected ? colors.white : colors.text,
                        fontSize: typography.sizes.meta,
                      },
                    ]}>
                    {day.dayNumber}
                  </Text>
                  {day.status !== 'Not Marked' &&
                  day.status !== 'Future' &&
                  day.status !== 'Weekend' ? (
                    <View
                      style={[
                        styles.dayDot,
                        {backgroundColor: toneColor(tone)},
                      ]}
                    />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.dayPanel,
            {borderLeftColor: colors.borderSoft, paddingLeft: spacing.space3},
          ]}>
          {selectedDateKey && selectedStatus ? (
            <>
              <View style={styles.dayPanelHeader}>
                <Calendar size={16} color={colors.text} />
                <Text
                  style={[
                    styles.dayPanelTitle,
                    {color: colors.text, fontSize: typography.sizes.sm},
                  ]}>
                  {formatDate(selectedDateKey, 'MMMM d, yyyy')} – Details
                </Text>
              </View>
              <View style={styles.dayPanelStatus}>
                <SchoolersBadge
                  label={
                    ATTENDANCE_STATUS_LABELS[selectedStatus] ?? selectedStatus
                  }
                  tone={ATTENDANCE_STATUS_TONES[selectedStatus] ?? 'neutral'}
                  size="sm"
                />
              </View>
              {selectedRecord ? (
                <View style={styles.dayMeta}>
                  <View style={styles.dayMetaRow}>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      Register status
                    </Text>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {normalizeAttendanceStatus(selectedRecord.status) ??
                        selectedRecord.status}
                    </Text>
                  </View>
                </View>
              ) : null}
              {selectedStatus === 'Holiday' ? (
                <Text
                  style={[
                    styles.dayMetaNote,
                    {
                      color: colors.textMuted,
                      fontSize: typography.sizes.xs,
                    },
                  ]}>
                  {selectedHoliday?.occasion ||
                    selectedHoliday?.name ||
                    'School holiday'}
                  . Holidays are excluded from attendance totals.
                </Text>
              ) : null}
              {selectedStatus === 'Leave' ? (
                <Text
                  style={[
                    styles.dayMetaNote,
                    {
                      color: colors.textMuted,
                      fontSize: typography.sizes.xs,
                    },
                  ]}>
                  {selectedLeave
                    ? `Approved leave${
                        selectedLeave.reason
                          ? `: ${selectedLeave.reason}`
                          : ''
                      }. This day is not counted as an absence.`
                    : unresolvedLeaveMap?.has(selectedDateKey)
                    ? 'An approved leave request could not be confirmed for this child. This day is not counted as an absence.'
                    : 'The attendance register marks this day as on leave. This day is not counted as an absence.'}
                </Text>
              ) : null}
              {selectedStatus === 'Future' ? (
                <Text
                  style={[
                    styles.dayMetaNote,
                    {
                      color: colors.textMuted,
                      fontSize: typography.sizes.xs,
                    },
                  ]}>
                  This date has not happened yet, so it is never counted as an
                  absence.
                </Text>
              ) : null}
              {selectedStatus === 'Weekend' ? (
                <Text
                  style={[
                    styles.dayMetaNote,
                    {
                      color: colors.textMuted,
                      fontSize: typography.sizes.xs,
                    },
                  ]}>
                  Weekends are not school days and are excluded from attendance
                  totals.
                </Text>
              ) : null}
              {selectedStatus === 'Not Marked' ? (
                <Text
                  style={[
                    styles.dayMetaNote,
                    {
                      color: colors.textMuted,
                      fontSize: typography.sizes.xs,
                    },
                  ]}>
                  The register has not been marked for this school day yet.
                </Text>
              ) : null}
            </>
          ) : (
            <Text
              style={[
                styles.dayPanelEmpty,
                {color: colors.textMuted, fontSize: typography.sizes.sm},
              ]}>
              Select a day to see details
            </Text>
          )}
        </View>
      </View>

      <View
        style={[
          styles.legend,
          {
            borderTopColor: colors.borderSoft,
            marginTop: spacing.space3,
            paddingTop: spacing.space3,
          },
        ]}>
        <Text
          style={[
            styles.legendTitle,
            {color: colors.text, fontSize: typography.sizes.sm},
          ]}>
          Legend
        </Text>
        <View style={styles.legendItems}>
          {(
            ['Present', 'Absent', 'Half Day', 'Leave', 'Holiday'] as const
          ).map(status => (
            <SchoolersBadge
              key={status}
              label={ATTENDANCE_STATUS_LABELS[status]}
              tone={ATTENDANCE_STATUS_TONES[status]}
              size="sm"
            />
          ))}
        </View>
      </View>
    </SchoolersCard>
  );
}

const styles = StyleSheet.create({
  card: {},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthSelect: {minWidth: 170, flexGrow: 1},
  calendarBody: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarMain: {flex: 1, minWidth: 260},
  dayNames: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  dayName: {
    width: 40,
    textAlign: 'center',
    fontWeight: '600',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDay: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 2,
  },
  calendarDayOutside: {opacity: 0.4},
  calendarDayDisabled: {opacity: 0.3},
  calendarDayNumber: {fontWeight: '500'},
  dayDot: {width: 5, height: 5, borderRadius: 3, marginTop: 1},
  dayPanel: {
    width: 220,
    borderLeftWidth: 1,
  },
  dayPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  dayPanelTitle: {fontWeight: '600', flexShrink: 1},
  dayPanelStatus: {marginBottom: 10, alignItems: 'flex-start'},
  dayMeta: {gap: 6},
  dayMetaRow: {flexDirection: 'row', justifyContent: 'space-between'},
  dayMetaNote: {marginTop: 10, lineHeight: 17},
  dayPanelEmpty: {textAlign: 'center', marginTop: 40},
  legend: {
    borderTopWidth: 1,
  },
  legendTitle: {fontWeight: '600', marginBottom: 8},
  legendItems: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
});

export default ParentAttendanceCalendar;
