import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, ScrollView, StyleSheet, Alert} from 'react-native';
import {CalendarCheck2, Calendar, Download} from 'lucide-react-native';
import {useAuth} from '@/app/providers/AuthProvider';
import type {ParentAttendanceRecord, AttendanceSummary} from '../types';
import {
  SchoolersCard,
  SchoolersButton,
  SchoolersDropdown,
  SchoolersLoader,
  SchoolersErrorState,
  SchoolersBadge,
} from '@/design-system/components';
import {useTheme} from '@/design-system/theme';
import {ParentAttendanceCalendar} from '../components/ParentAttendanceCalendar';
import {ParentAttendanceHistory} from '../components/ParentAttendanceHistory';
import {
  formatDate,
  parseIsoDate,
  localDateKey,
  todayIso,
  isWeekend,
  formatPercent,
  formatSignedPercent,
} from '@/shared/format';
import {
  countStatuses,
  calculateAttendancePercentage,
  countWorkingDays,
  ATTENDANCE_STATUS_TONES,
} from '../utils';

export function ParentAttendanceScreen() {
  const {user} = useAuth();
  const {colors} = useTheme();

  const [yearId, setYearId] = useState<string>('');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<ParentAttendanceRecord | null>(null);

  const todayKey = todayIso();

  // Mock academic years - in real app would come from API
  const years = useMemo(() => [
    {year_id: 1, name: '2025-2026', start_date: '2025-06-01', end_date: '2026-05-31', is_active: true},
    {year_id: 2, name: '2024-2025', start_date: '2024-06-01', end_date: '2025-05-31', is_active: false},
  ], []);

  const currentYear = useMemo(() => {
    if (!years.length) return null;
    return years.find((year) => String(year.year_id) === String(yearId))
      || years.find((year) => year.is_active)
      || years[0];
  }, [years, yearId]);

  useEffect(() => {
    if (!years.length) return;
    const known = years.some((year) => String(year.year_id) === String(yearId));
    if (known) return;
    const preferred = years.find((year) => year.is_active) || years[0];
    setYearId(String(preferred.year_id));
  }, [years, yearId]);

  const studentId = user?.linkedPersonId || 1;
  const yearStart = currentYear?.start_date || null;
  const yearEnd = currentYear?.end_date || null;
  const attendanceScope = JSON.stringify([studentId, currentYear?.year_id, yearStart, yearEnd]);

  // Fetch attendance - mock data for now
  const {data: attendanceData, isLoading: attendanceLoading, isError: attendanceError, error: attendanceErrorObj, refetch: refetchAttendance} =
    React.useMemo(() => ({
      data: null as {scope: string; rows: ParentAttendanceRecord[]} | null,
      isLoading: false,
      isError: false,
      error: null as Error | null,
      refetch: () => {},
    }), []);

  const attendanceMatches = attendanceData?.scope === attendanceScope && Array.isArray(attendanceData.rows);
  const attendanceRows = useMemo(
    () => attendanceMatches ? attendanceData!.rows! : [],
    [attendanceMatches, attendanceData]
  );

  // Mock holidays and leaves - in real app would come from API
  const holidayMap = useMemo(() => new Map<string, unknown>(), []);
  const leaveMap = useMemo(() => new Map<string, unknown>(), []);
  const myLeaves = useMemo(() => [] as {status: string}[], []);
  const unresolvedLeaveMap = useMemo(() => new Map<string, unknown>(), []);

  // Attendance by date
  const attendanceByDate = useMemo(() => {
    const map = new Map<string, ParentAttendanceRecord>();
    for (const row of attendanceRows) {
      const key = localDateKey(parseIsoDate(row.date));
      if (!key || map.has(key)) continue;
      map.set(key, row);
    }
    return map;
  }, [attendanceRows]);

  const inYear = React.useCallback(
    (key: string) => {
      return (!yearStart || key >= localDateKey(parseIsoDate(yearStart))) &&
             (!yearEnd || key <= localDateKey(parseIsoDate(yearEnd)));
    },
    [yearStart, yearEnd]
  );

  const isWorkingDay = React.useCallback(
    (key: string) => !holidayMap.has(key) && !isWeekend(parseIsoDate(key)),
    [holidayMap]
  );

  // Build history rows
  const historyRows = useMemo(() => {
    const rows = [];
    const dates = new Set([...attendanceByDate.keys(), ...leaveMap.keys()]);
    for (const key of dates) {
      if (!inYear(key)) continue;
      const row = attendanceByDate.get(key);
      const leave = leaveMap.get(key);
      const working = isWorkingDay(key);
      const status = leave && working ? 'Leave' : row?.status;
      if (!status || (status === 'Absent' && (!working || key > todayKey))) continue;
      rows.push({
        id: status === 'Leave' && leave
          ? `leave-${leave}-${key}`
          : `attendance-${row?.attendance_id || 'row'}-${key}`,
        date: key,
        day: formatDate(localDateKey(parseIsoDate(key)), 'EEE'),
        status,
        checkIn: row?.check_in || row?.check_out || null,
        checkOut: row?.check_out || null,
        remarks: row?.remarks || (leave as any)?.reason || null,
        recordedBy: row?.recorded_by || row?.recorded_by_name || null,
      });
    }
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [attendanceByDate, leaveMap, inYear, isWorkingDay, todayKey]);

  const elapsedRows = useMemo(
    () => historyRows.filter((row) => row.date <= todayKey && isWorkingDay(row.date)),
    [historyRows, todayKey, isWorkingDay]
  );

  // Summary
  const summary = useMemo((): AttendanceSummary => {
    const {present, absent, halfDays, leaveDays} = countStatuses(elapsedRows, leaveMap);
    let workingDays = 0;
    if (yearStart) {
      const start = parseIsoDate(yearStart);
      const end = parseIsoDate(yearEnd || yearStart);
      const today = parseIsoDate(todayKey);
      workingDays = countWorkingDays(start, end < today ? end : today, holidayMap);
    }
    const accountedDays = present + absent + halfDays + leaveDays;
    return {
      present,
      absent,
      half_days: halfDays,
      leave_days: leaveDays,
      accounted_days: accountedDays,
      working_days: workingDays,
      remaining_days: Math.max(0, workingDays - accountedDays),
      percentage: calculateAttendancePercentage(present, halfDays, workingDays, leaveDays),
    };
  }, [elapsedRows, leaveMap, holidayMap, yearStart, yearEnd, todayKey]);

  // Monthly data
  const monthlyData = useMemo(() => {
    const rowsByMonth = new Map<string, typeof elapsedRows>();
    for (const row of elapsedRows) {
      const key = row.date.slice(0, 7);
      if (!rowsByMonth.has(key)) rowsByMonth.set(key, []);
      rowsByMonth.get(key)!.push(row);
    }

    const today = parseIsoDate(todayKey);
    const start = yearStart ? parseIsoDate(yearStart) : null;
    const end = yearEnd ? parseIsoDate(yearEnd) : null;

    return [...rowsByMonth.keys()].sort().map((key) => {
      const {present, absent, halfDays, leaveDays} = countStatuses(rowsByMonth.get(key)!, leaveMap);
      const [year, month] = key.split('-').map(Number);
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);
      const rangeStart = start && monthStart < start ? start : monthStart;
      let rangeEnd = monthEnd < today ? monthEnd : today;
      if (end && rangeEnd > end) rangeEnd = end;
      const workingDays = countWorkingDays(rangeStart, rangeEnd, holidayMap);

      return {
        key,
        label: formatDate(localDateKey(new Date(year, month - 1, 1)), 'MMM yyyy'),
        fullLabel: formatDate(localDateKey(new Date(year, month - 1, 1)), 'MMMM yyyy'),
        present,
        absent,
        halfDays,
        leaveDays,
        accounted: present + absent + halfDays + leaveDays,
        workingDays,
        percentage: calculateAttendancePercentage(present, halfDays, workingDays, leaveDays),
      };
    });
  }, [elapsedRows, leaveMap, holidayMap, yearStart, yearEnd, todayKey]);

  const chartMonths = useMemo(
    () => monthlyData.filter((month) => month.accounted > 0 && month.percentage !== null),
    [monthlyData]
  );

  const latestMonth = chartMonths.length ? chartMonths[chartMonths.length - 1] : null;
  const previousMonth = chartMonths.length > 1 ? chartMonths[chartMonths.length - 2] : null;
  const monthDelta = latestMonth && previousMonth
    ? latestMonth.percentage! - previousMonth.percentage!
    : null;

  const leaveCounts = useMemo(
    () => ({
      approved: myLeaves.filter((leave) => leave.status === 'Approved').length,
      pending: myLeaves.filter((leave) => leave.status === 'Pending').length,
      rejected: myLeaves.filter((leave) => leave.status === 'Rejected').length,
    }),
    [myLeaves]
  );

  const hasUnresolvedLeave = [...unresolvedLeaveMap.keys()].some(
    (key) => inYear(key) && isWorkingDay(key)
  );

  const canExport = Boolean(attendanceMatches && !attendanceLoading
    && !attendanceError && !hasUnresolvedLeave && historyRows.length);

  const handleExport = React.useCallback(async () => {
    Alert.alert('Export', 'PDF report generation will be available in a future update.');
  }, []);

  const percentage = summary.percentage;
  const ringProgress = percentage === null ? 0 : Math.max(0, Math.min(100, percentage));
  const absentPercent = summary.working_days > 0
    ? (summary.absent / summary.working_days) * 100
    : null;

  const loading = attendanceLoading;
  const failures = [
    ['attendance', attendanceErrorObj],
  ].filter(([, err]) => err);

  return (
    <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <CalendarCheck2 size={26} color={colors.primary} />
          <Text style={styles.headerTitle}>Attendance</Text>
        </View>
        <Text style={styles.headerSubtitle}>
          Monitor your child's daily attendance and attendance history.
        </Text>
        <View style={styles.headerControls}>
          <View style={styles.headerField}>
            <Text style={styles.headerLabel}>Academic Year</Text>
            <SchoolersDropdown
              value={yearId}
              options={years.map((year) => ({
                value: String(year.year_id),
                label: year.name || `${year.start_date?.slice(0, 4)} – ${year.end_date?.slice(0, 4)}`,
              }))}
              onChange={setYearId}
              placeholder="Select year"
              disabled={!years.length}
            />
          </View>
          <SchoolersButton
            label="Download Report"
            variant="outline"
            leftIcon={<Download size={16} />}
            onPress={handleExport}
            disabled={!canExport}
            style={styles.downloadButton}
          />
        </View>
      </View>

      {loading && <SchoolersLoader label="Loading attendance..." style={styles.spinner} />}

      {failures.map(([label, error]) => (
        <View key={`failure-${label}`} style={styles.errorContainer}>
          <SchoolersErrorState message={`Could not load ${label}: ${error instanceof Error ? error.message : String(error)}`} />
          <SchoolersButton
            label={`Retry ${label}`}
            variant="outline"
            onPress={() => {
              if (label === 'attendance') refetchAttendance();
            }}
          />
        </View>
      ))}

      {!loading && !failures.length && (
        <>
          {hasUnresolvedLeave && (
            <SchoolersErrorState
              message="Some approved leave requests could not be matched to this child. Attendance totals may be incomplete, so the PDF report is unavailable for this period."
              style={styles.warningBanner}
            />
          )}

          {/* Summary Cards */}
          <View style={styles.summaryGrid}>
            <SchoolersCard style={styles.summaryCard} title="Overall Attendance" subtitle="This academic year">
              <View style={styles.overallRing}>
                <View style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  borderWidth: 8,
                  borderColor: colors.primary,
                  borderTopColor: colors.success,
                  transform: [{rotate: `${-90 + (ringProgress / 100) * 360}deg`}],
                }} />
                <Text style={styles.ringText}>{formatPercent(percentage)}</Text>
              </View>
              <View style={styles.overallMeta}>
                <Text style={styles.statLabel}>Overall Attendance</Text>
                <View style={styles.overallBadges}>
                  <SchoolersBadge
                    label={percentage !== null ? (percentage >= 95 ? 'A+' : percentage >= 90 ? 'A' : percentage >= 85 ? 'A-' : percentage >= 80 ? 'B+' : percentage >= 75 ? 'B' : percentage >= 70 ? 'C' : 'D') : '—'}
                    tone="primary"
                    size="md"
                  />
                  {monthDelta !== null && (
                    <View style={[styles.deltaChip, monthDelta >= 0 ? styles.deltaUp : styles.deltaDown]}>
                      <Text style={styles.deltaText}>
                        {formatSignedPercent(monthDelta)} vs last month
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </SchoolersCard>

            <SchoolersCard style={styles.summaryCard} title="Present Days" subtitle={`of ${summary.working_days} working days`}>
              <View style={styles.statHeader}>
                <View style={styles.statIconPresent}>
                  <CalendarCheck2 size={20} color={colors.success} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.present}</Text>
            </SchoolersCard>

            <SchoolersCard style={styles.summaryCard} title="Absent Days" subtitle={formatPercent(absentPercent)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconAbsent}>
                  <Calendar size={20} color={colors.danger} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.absent}</Text>
            </SchoolersCard>

            <SchoolersCard style={styles.summaryCard} title="Leave Days" subtitle={`Approved: ${leaveCounts.approved} | Pending: ${leaveCounts.pending}`}>
              <View style={styles.statHeader}>
                <View style={styles.statIconLeave}>
                  <Calendar size={20} color={colors.warning} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.leave_days}</Text>
            </SchoolersCard>

            <SchoolersCard style={styles.summaryCard} title="Total Working Days" subtitle={`Marked: ${summary.accounted_days} | Remaining: ${summary.remaining_days}`}>
              <View style={styles.statHeader}>
                <View style={styles.statIconWorking}>
                  <CalendarCheck2 size={20} color={colors.primary} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.working_days}</Text>
            </SchoolersCard>
          </View>

          {/* Calendar & History */}
          <View style={styles.dashboard}>
            <View style={styles.dashboardMain}>
              <ParentAttendanceCalendar
                records={attendanceRows}
                leaveMap={leaveMap}
                holidayMap={holidayMap}
                yearStart={yearStart}
                yearEnd={yearEnd}
                selectedChildName={user?.displayName || 'Student'}
                onSelectDate={(dateKey, record) => {
                  setSelectedDateKey(dateKey);
                  setSelectedRecord(record);
                }}
                selectedDateKey={selectedDateKey}
              />

              <ParentAttendanceHistory
                records={attendanceRows}
                leaveMap={leaveMap}
                holidayMap={holidayMap}
                yearStart={yearStart}
                yearEnd={yearEnd}
                onSelectRecord={setSelectedRecord}
                selectedRecord={selectedRecord}
              />
            </View>

            <View style={styles.dashboardSide}>
              <SchoolersCard style={styles.panelCard} title="Attendance Distribution">
                {(() => {
                  const counts = {
                    Present: summary.present,
                    Absent: summary.absent,
                    Leave: summary.leave_days,
                    'Half day': summary.half_days,
                  };
                  const total = summary.working_days;
                  return Object.entries(counts)
                    .filter(([, value]) => value > 0)
                    .map(([name, value]) => ({name, value, percent: total > 0 ? ((value / total) * 100).toFixed(1) : '0.0'}));
                })().length ? (
                  <View style={styles.distributionBody}>
                    <View style={styles.distributionLegend}>
                      {(() => {
                        const counts = {
                          Present: summary.present,
                          Absent: summary.absent,
                          Leave: summary.leave_days,
                          'Half day': summary.half_days,
                        };
                        const total = summary.working_days;
                        return Object.entries(counts)
                          .filter(([, value]) => value > 0)
                          .map(([name, value]) => ({name, value, percent: total > 0 ? ((value / total) * 100).toFixed(1) : '0.0'}));
                      })().map((slice) => (
                        <View key={slice.name} style={styles.distributionItem}>
                          <SchoolersBadge
                            label={slice.name}
                            tone={ATTENDANCE_STATUS_TONES[slice.name as keyof typeof ATTENDANCE_STATUS_TONES] as any}
                            style={styles.legendIcon}
                          />
                          <Text style={styles.legendName}>{slice.name}</Text>
                          <Text style={styles.legendValue}>{slice.value}</Text>
                          <Text style={styles.legendPercent}>({slice.percent}%)</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : (
                  <Text style={styles.emptyText}>No attendance data to summarise yet.</Text>
                )}
              </SchoolersCard>

              <SchoolersCard style={styles.panelCard} title="Monthly Attendance Trend">
                {latestMonth && (
                  <SchoolersBadge label={formatPercent(latestMonth.percentage!)} tone="primary" size="md" />
                )}
                {chartMonths.length ? (
                  <View style={styles.chartBox}>
                    <View style={styles.chartPlaceholder}>
                      <Text style={styles.chartPlaceholderText}>Chart rendering (Recharts/SVG) will be implemented</Text>
                    </View>
                  </View>
                ) : (
                  <Text style={styles.emptyText}>No marked attendance to chart for this period.</Text>
                )}
              </SchoolersCard>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {flex: 1, backgroundColor: '#f5f5f5'},
  content: {padding: 16, paddingBottom: 32},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {fontSize: 24, fontWeight: '700'},
  headerSubtitle: {fontSize: 14, color: '#666', marginTop: 2},
  headerControls: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8},
  headerField: {minWidth: 180},
  headerLabel: {fontSize: 12, color: '#888', marginBottom: 4},
  downloadButton: {marginTop: 20},
  emptyCard: {marginTop: 20},
  spinner: {marginTop: 40},
  errorContainer: {marginBottom: 16},
  warningBanner: {marginBottom: 16},
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    minWidth: 150,
    padding: 16,
  },
  overall: {
    minWidth: '100%',
  },
  overallRing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 12,
  },
  ringText: {fontSize: 28, fontWeight: '700'},
  overallMeta: {gap: 8},
  statLabel: {fontSize: 13, color: '#666'},
  statValue: {fontSize: 24, fontWeight: '700'},
  statDetail: {fontSize: 12, color: '#888'},
  overallBadges: {flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap'},
  gradeBadge: {fontSize: 14, fontWeight: '600'},
  deltaChip: {flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12},
  deltaUp: {backgroundColor: '#d4edda'},
  deltaDown: {backgroundColor: '#f8d7da'},
  deltaText: {fontSize: 12, fontWeight: '600', color: '#fff'},
  statHeader: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8},
  statIconPresent: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#d4edda', justifyContent: 'center', alignItems: 'center'},
  statIconAbsent: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#f8d7da', justifyContent: 'center', alignItems: 'center'},
  statIconLeave: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff3cd', justifyContent: 'center', alignItems: 'center'},
  statIconWorking: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#cce5ff', justifyContent: 'center', alignItems: 'center'},
  dashboard: {flexDirection: 'row', gap: 16},
  dashboardMain: {flex: 1, minWidth: 0},
  dashboardSide: {width: 280},
  panelCard: {marginBottom: 16},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12},
  cardTitle: {fontSize: 16, fontWeight: '600', flexDirection: 'row', alignItems: 'center'},
  latestBadge: {fontSize: 14, fontWeight: '600'},
  distributionBody: {gap: 8},
  distributionLegend: {gap: 6},
  distributionItem: {flexDirection: 'row', alignItems: 'center', gap: 8},
  legendIcon: {minWidth: 80},
  legendName: {flex: 1, fontSize: 13},
  legendValue: {fontSize: 13, fontWeight: '600'},
  legendPercent: {fontSize: 12, color: '#888'},
  emptyText: {textAlign: 'center', color: '#888', padding: 20},
  chartBox: {height: 160},
  chartPlaceholder: {flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa', borderRadius: 8},
  chartPlaceholderText: {fontSize: 12, color: '#888', textAlign: 'center', padding: 16},
});

export default ParentAttendanceScreen;