import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import {Calendar, ChevronLeft, ChevronRight} from 'lucide-react-native';
import {
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersBadge,
} from '@/design-system/components';
import {useTheme} from '@/design-system/theme';
import type {ParentAttendanceRecord} from '../types';
import {
  formatDate,
  localDateKey,
  todayIso,
  parseIsoDate,
  formatClock,
} from '@/shared/format';
import {
  CalendarDayStatus,
  getCalendarDayStatus,
  buildMonthGrid,
  generateAcademicYearMonthOptions,
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_TONES,
} from '../utils';

interface ParentAttendanceCalendarProps {
  records: ParentAttendanceRecord[];
  leaveMap: Map<string, unknown>;
  holidayMap: Map<string, unknown>;
  yearStart: string | null;
  yearEnd: string | null;
  selectedChildName: string;
  onSelectDate: (dateKey: string, record: ParentAttendanceRecord | null) => void;
  selectedDateKey: string | null;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getStatusConfig(status: CalendarDayStatus) {
  const configs: Record<CalendarDayStatus, {label: string; tone: 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'info'; icon: React.ReactNode}> = {
    Present: {label: 'Present', tone: 'success', icon: <Text>✓</Text>},
    Absent: {label: 'Absent', tone: 'danger', icon: <Text>✗</Text>},
    Leave: {label: 'Leave', tone: 'warning', icon: <Text>🏖</Text>},
    'Half Day': {label: 'Half Day', tone: 'info', icon: <Text>½</Text>},
    Holiday: {label: 'Holiday', tone: 'neutral', icon: <Text>🎉</Text>},
    Future: {label: 'Future', tone: 'neutral', icon: <Text>→</Text>},
    Weekend: {label: 'Weekend', tone: 'neutral', icon: <Text>🏠</Text>},
    'Not Marked': {label: 'Not Marked', tone: 'neutral', icon: <Text>?</Text>},
  };
  return configs[status] || configs['Not Marked'];
}

export function ParentAttendanceCalendar({
  records,
  leaveMap,
  holidayMap,
  yearStart,
  yearEnd,
  onSelectDate,
  selectedDateKey,
}: ParentAttendanceCalendarProps) {
  const {colors} = useTheme();
  const [calYear, setCalYear] = React.useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = React.useState(new Date().getMonth());
  const todayKey = todayIso();

  const startKey = yearStart ? localDateKey(parseIsoDate(yearStart)) : '';

  const attendanceByDate = React.useMemo(() => {
    const map = new Map<string, {status: string; check_in?: string; check_out?: string; remarks?: string; recorded_by_name?: string}>();
    for (const row of records) {
      const key = localDateKey(parseIsoDate(row.date));
      if (!key || map.has(key)) continue;
      map.set(key, {status: row.status, check_in: row.check_in || undefined, check_out: row.check_out || undefined, remarks: row.remarks || undefined, recorded_by_name: row.recorded_by_name || undefined});
    }
    return map;
  }, [records]);

  const calendarDays = React.useMemo(() =>
    buildMonthGrid(calYear, calMonth).map((date) => {
      const key = localDateKey(date);
      return {
        key,
        dayNumber: date.getDate(),
        inMonth: date.getMonth() === calMonth,
        disabled: date.getMonth() !== calMonth || (startKey && key < startKey),
        isToday: key === todayKey,
        status: getCalendarDayStatus(key, attendanceByDate, leaveMap, holidayMap, todayKey),
      };
    }), [calYear, calMonth, attendanceByDate, leaveMap, holidayMap, todayKey, startKey]
  );

  const monthKey = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
  const monthLabel = `${MONTHS_FULL[calMonth]} ${calYear}`;

  const calendarMonthOptions = React.useMemo(() => {
    const options: {key: string; label: string}[] = [];
    if (yearStart && yearEnd) {
      const academicOptions = generateAcademicYearMonthOptions(yearStart, yearEnd);
      options.push(...academicOptions);
    }
    if (!options.some((o) => o.key === monthKey)) {
      options.push({key: monthKey, label: monthLabel});
    }
    return options.sort((a, b) => a.key.localeCompare(b.key));
  }, [yearStart, yearEnd, monthKey, monthLabel]);

  React.useEffect(() => {
    const days = calendarDays.filter((day) => !day.disabled);
    if (days.some((day) => day.key === selectedDateKey)) return;
    const recorded = days.filter((day) => attendanceByDate.has(day.key)).pop();
    if (recorded) {
      setCalYear(parseIsoDate(recorded.key).getFullYear());
      setCalMonth(parseIsoDate(recorded.key).getMonth());
    }
  }, [calendarDays, attendanceByDate, selectedDateKey]);

  const handleMonthSelect = (key: string) => {
    const [year, month] = key.split('-').map(Number);
    if (!year || !month) return;
    setCalYear(year);
    setCalMonth(month - 1);
  };

  const goToPreviousMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const goToNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const selectedRecord = selectedDateKey ? attendanceByDate.get(selectedDateKey) || null : null;
  const selectedStatus = selectedDateKey
    ? getCalendarDayStatus(selectedDateKey, attendanceByDate, leaveMap, holidayMap, todayKey)
    : null;

  return (
    <SchoolersCard title="Attendance Calendar" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.calendarNav}>
          <SchoolersButton
            label=""
            variant="subtle"
            size="compact"
            leftIcon={<ChevronLeft size={18} color={colors.text} />}
            onPress={goToPreviousMonth}
            accessibilityLabel="Previous month"
          />
          <SchoolersButton
            label=""
            variant="subtle"
            size="compact"
            leftIcon={<ChevronRight size={18} color={colors.text} />}
            onPress={goToNextMonth}
            accessibilityLabel="Next month"
          />
          <SchoolersDropdown
            value={monthKey}
            options={calendarMonthOptions.map((o) => ({value: o.key, label: o.label}))}
            onChange={handleMonthSelect}
            placeholder="Select month"
          />
        </View>
      </View>

      <View style={styles.calendarBody}>
        <View style={styles.calendarMain}>
          <View style={styles.dayNames} accessibility-hidden={true}>
            {WEEKDAYS.map((day) => (
              <Text key={day} style={styles.dayName}>{day}</Text>
            ))}
          </View>
          <View style={styles.calendarGrid}>
            {calendarDays.map((day) => {
              const config = getStatusConfig(day.status);
              const isSelected = selectedDateKey === day.key;
              return (
                <TouchableOpacity
                  key={day.key}
                  style={[
                    styles.calendarDay,
                    !day.inMonth && styles.calendarDayOutside,
                    day.isToday && styles.calendarDayToday,
                    isSelected && styles.calendarDaySelected,
                    day.disabled && styles.calendarDayDisabled,
                  ]}
                  onPress={() => !day.disabled && onSelectDate(day.key, attendanceByDate.has(day.key) ? records.find(r => localDateKey(parseIsoDate(r.date)) === day.key) || null : null)}
                  disabled={!!day.disabled}
                  accessibility-label={`${formatDate(localDateKey(parseIsoDate(day.key)), 'MMMM d, yyyy')}: ${day.status}`}
                  accessibility-selected={isSelected}
                >
                  <Text style={styles.calendarDayNumber}>{day.dayNumber}</Text>
                  {config.icon}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.dayPanel}>
          {selectedRecord ? (
            <>
              <View style={styles.dayPanelHeader}>
                <Text style={styles.dayPanelTitle}>
                  <Calendar size={16} color={colors.text} style={{marginRight: 6}} />
                  {formatDate(localDateKey(parseIsoDate(selectedDateKey!)), 'MMMM d, yyyy')} – Details
                </Text>
              </View>
              <View style={styles.dayPanelStatus}>
                <SchoolersBadge
                  label={selectedStatus!}
                  tone={getStatusConfig(selectedStatus!).tone}
                />
              </View>
              <View style={styles.dayMeta}>
                <View style={styles.dayMetaRow}>
                  <Text style={styles.dayMetaLabel}>Status</Text>
                  <Text style={styles.dayMetaValue}>{selectedRecord.status}</Text>
                </View>
                <View style={styles.dayMetaRow}>
                  <Text style={styles.dayMetaLabel}>Check-in</Text>
                  <Text style={styles.dayMetaValue}>{formatClock(selectedRecord.check_in)}</Text>
                </View>
                <View style={styles.dayMetaRow}>
                  <Text style={styles.dayMetaLabel}>Check-out</Text>
                  <Text style={styles.dayMetaValue}>{formatClock(selectedRecord.check_out)}</Text>
                </View>
                <View style={styles.dayMetaRow}>
                  <Text style={styles.dayMetaLabel}>Remarks</Text>
                  <Text style={styles.dayMetaValue}>{selectedRecord.remarks || '—'}</Text>
                </View>
                <View style={styles.dayMetaRow}>
                  <Text style={styles.dayMetaLabel}>Recorded by</Text>
                  <Text style={styles.dayMetaValue}>{selectedRecord.recorded_by_name || '—'}</Text>
                </View>
              </View>
              {selectedStatus === 'Holiday' && (
                <Text style={styles.dayMetaNote}>
                  School holiday. Holidays are excluded from attendance totals.
                </Text>
              )}
              {selectedStatus === 'Leave' && (
                <Text style={styles.dayMetaNote}>
                  Approved leave is shown separately. This day is not counted as an absence.
                </Text>
              )}
              {selectedStatus === 'Future' && (
                <Text style={styles.dayMetaNote}>
                  This date has not happened yet, so it is never counted as an absence.
                </Text>
              )}
              {selectedStatus === 'Weekend' && (
                <Text style={styles.dayMetaNote}>
                  Weekends are not school days and are excluded from attendance totals.
                </Text>
              )}
              {selectedStatus === 'Not Marked' && (
                <Text style={styles.dayMetaNote}>
                  The register has not been marked for this school day yet.
                </Text>
              )}
            </>
          ) : (
            <Text style={styles.dayPanelEmpty}>Select a day to see details</Text>
          )}
        </View>
      </View>

      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Legend</Text>
        <View style={styles.legendItems}>
          {(Object.keys(ATTENDANCE_STATUS_LABELS) as Array<keyof typeof ATTENDANCE_STATUS_LABELS>).map((status) => (
            <View key={status} style={styles.legendItem}>
              <SchoolersBadge
                label={status}
                tone={ATTENDANCE_STATUS_TONES[status] as any}
                size="sm"
              />
            </View>
          ))}
          <View style={styles.legendItem}>
            <SchoolersBadge label="Holiday" tone="neutral" size="sm" />
          </View>
          <View style={styles.legendItem}>
            <SchoolersBadge label="Weekend" tone="neutral" size="sm" />
          </View>
          <View style={styles.legendItem}>
            <SchoolersBadge label="Not Marked" tone="neutral" size="sm" />
          </View>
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
    marginBottom: 16,
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  calendarBody: {
    flexDirection: 'row',
    gap: 16,
  },
  calendarMain: {
    flex: 1,
  },
  dayNames: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  dayName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#888',
    width: 36,
    textAlign: 'center',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  calendarDay: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 2,
  },
  calendarDayOutside: {
    opacity: 0.4,
  },
  calendarDayToday: {
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  calendarDaySelected: {
    backgroundColor: '#007AFF',
  },
  calendarDayDisabled: {
    opacity: 0.3,
  },
  calendarDayNumber: {
    fontSize: 13,
    fontWeight: '500',
  },
  dayPanel: {
    width: 200,
    padding: 12,
    borderLeftWidth: 1,
    borderLeftColor: '#eee',
  },
  dayPanelHeader: {
    marginBottom: 12,
  },
  dayPanelTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  dayPanelStatus: {
    marginBottom: 12,
  },
  dayMeta: {
    gap: 8,
  },
  dayMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayMetaLabel: {
    fontSize: 13,
    color: '#666',
  },
  dayMetaValue: {
    fontSize: 13,
    fontWeight: '500',
  },
  dayMetaNote: {
    marginTop: 12,
    fontSize: 12,
    color: '#888',
    lineHeight: 18,
  },
  dayPanelEmpty: {
    textAlign: 'center',
    color: '#888',
    marginTop: 40,
  },
  legend: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  legendTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  legendItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendBadge: {
    fontSize: 11,
  },
});

export default ParentAttendanceCalendar;