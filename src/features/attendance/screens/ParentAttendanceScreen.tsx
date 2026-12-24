import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Alert, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  Calendar,
  CalendarCheck2,
  Download,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {apiErrorMessage} from '@/core/api/client';
import {FormBanner} from '@/shared/components/FormBanner';
import {
  formatPercent,
  formatSignedPercent,
  isWeekend,
  parseIsoDate,
  todayIso,
} from '@/shared/format';
import {ParentAttendanceCalendar} from '../components/ParentAttendanceCalendar';
import {ParentAttendanceHistory} from '../components/ParentAttendanceHistory';
import {
  useAcademicYears,
  useHolidays,
  useMyChildren,
  useMyLeaves,
  useParentAttendance,
} from '../hooks';
import type {
  AcademicYear,
  AttendanceSummary,
  Holiday,
  LeaveRequest,
  ParentAttendanceFilters,
  ParentAttendanceRecord,
  ParentChild,
} from '../types';
import {
  attendanceBand,
  buildHolidayMap,
  buildLeaveMap,
  buildParentHistoryRows,
  calculateAttendancePercentage,
  countStatuses,
  countWorkingDays,
  type BadgeTone,
  type ParentHistoryRow,
} from '../utils';

const EMPTY_CHILDREN: ParentChild[] = [];
const EMPTY_YEARS: AcademicYear[] = [];
const EMPTY_HOLIDAYS: Holiday[] = [];
const EMPTY_LEAVES: LeaveRequest[] = [];
const EMPTY_RECORDS: ParentAttendanceRecord[] = [];

interface MonthlyAttendanceRow {
  key: string;
  label: string;
  fullLabel: string;
  present: number;
  absent: number;
  halfDays: number;
  leaveDays: number;
  accounted: number;
  workingDays: number;
  percentage: number | null;
}

const DISTRIBUTION: {name: string; tone: BadgeTone}[] = [
  {name: 'Present', tone: 'success'},
  {name: 'Absent', tone: 'danger'},
  {name: 'Leave', tone: 'warning'},
  {name: 'Half Day', tone: 'info'},
];

export function ParentAttendanceScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();

  const [studentId, setStudentId] = useState<number | null>(null);
  const [yearId, setYearId] = useState('');
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(
    todayIso(),
  );
  const todayKey = todayIso();

  const childrenQuery = useMyChildren();
  const children = childrenQuery.data ?? EMPTY_CHILDREN;

  useEffect(() => {
    if (!children.length) return;
    if (
      studentId != null &&
      children.some(child => child.student_id === studentId)
    ) {
      return;
    }
    setStudentId(children[0].student_id);
  }, [children, studentId]);

  const selectedChild =
    children.find(child => child.student_id === studentId) ?? null;

  const yearsQuery = useAcademicYears();
  const years = yearsQuery.data ?? EMPTY_YEARS;

  const currentYear = useMemo(() => {
    if (!years.length) return null;
    return (
      years.find(year => String(year.year_id) === String(yearId)) ||
      years.find(year => year.is_active) ||
      years[0]
    );
  }, [years, yearId]);

  useEffect(() => {
    if (!years.length) return;
    const known = years.some(year => String(year.year_id) === String(yearId));
    if (known) return;
    const preferred = years.find(year => year.is_active) || years[0];
    setYearId(String(preferred.year_id));
  }, [years, yearId]);

  const yearStart = currentYear?.start_date ?? null;
  const yearEnd = currentYear?.end_date ?? null;

  useEffect(() => {
    if (!yearStart) return;
    const today = todayIso();
    const inYear = today >= yearStart && (!yearEnd || today <= yearEnd);
    setSelectedDateKey(inYear ? today : yearStart);
  }, [yearStart, yearEnd]);

  const attendanceFilters = useMemo<ParentAttendanceFilters>(
    () => ({
      student_id: studentId ?? 0,
      ...(yearStart ? {date_from: yearStart} : {}),
      ...(yearEnd ? {date_to: yearEnd} : {}),
    }),
    [studentId, yearStart, yearEnd],
  );

  const yearsReady = !yearsQuery.isLoading && !yearsQuery.isError;
  const attendanceQuery = useParentAttendance(
    attendanceFilters,
    studentId != null && yearsReady,
  );
  const attendanceRows = attendanceQuery.data ?? EMPTY_RECORDS;

  const holidaysQuery = useHolidays();
  const holidays = holidaysQuery.data ?? EMPTY_HOLIDAYS;
  const holidayMap = useMemo(() => buildHolidayMap(holidays), [holidays]);

  const leaveQuery = useMyLeaves();
  const leaves = leaveQuery.data ?? EMPTY_LEAVES;

  const {myLeaves, leaveMap, unresolvedLeaveMap} = useMemo(() => {
    const name = selectedChild?.name;
    const duplicateName =
      Boolean(name) &&
      children.some(
        kid =>
          String(kid.student_id) !== String(studentId) && kid.name === name,
      );
    const matched: LeaveRequest[] = [];
    const unresolved: LeaveRequest[] = [];
    for (const leave of leaves) {
      if (leave.student_id != null) {
        if (
          studentId != null &&
          String(leave.student_id) === String(studentId)
        ) {
          matched.push(leave);
        }
      } else if (name && leave.requester_name === name) {
        if (!duplicateName) {
          matched.push(leave);
        } else if (leave.status === 'Approved') {
          unresolved.push(leave);
        }
      }
    }
    return {
      myLeaves: matched,
      leaveMap: buildLeaveMap(
        matched.filter(leave => leave.status === 'Approved'),
      ),
      unresolvedLeaveMap: buildLeaveMap(unresolved),
    };
  }, [leaves, children, studentId, selectedChild?.name]);

  const inYear = useCallback(
    (key: string) =>
      (!yearStart || key >= yearStart) && (!yearEnd || key <= yearEnd),
    [yearStart, yearEnd],
  );

  const isWorkingDay = useCallback(
    (key: string) => !holidayMap.has(key) && !isWeekend(parseIsoDate(key)),
    [holidayMap],
  );

  const historyRows = useMemo(
    () =>
      buildParentHistoryRows({
        records: attendanceRows,
        leaveMap,
        holidayMap,
        yearStart,
        yearEnd,
        todayKey,
      }),
    [
      attendanceRows,
      leaveMap,
      holidayMap,
      yearStart,
      yearEnd,
      todayKey,
    ],
  );

  const elapsedRows = useMemo(
    () =>
      historyRows.filter(
        row => row.date <= todayKey && isWorkingDay(row.date),
      ),
    [historyRows, todayKey, isWorkingDay],
  );

  const summary = useMemo<AttendanceSummary>(() => {
    const {present, absent, halfDays, leaveDays} = countStatuses(
      elapsedRows,
      leaveMap,
    );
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
      percentage: calculateAttendancePercentage(
        present,
        halfDays,
        workingDays,
        leaveDays,
      ),
    };
  }, [elapsedRows, leaveMap, holidayMap, yearStart, yearEnd, todayKey]);

  const monthlyData = useMemo<MonthlyAttendanceRow[]>(() => {
    const rowsByMonth = new Map<string, ParentHistoryRow[]>();
    for (const row of elapsedRows) {
      const key = row.date.slice(0, 7);
      const bucket = rowsByMonth.get(key);
      if (bucket) bucket.push(row);
      else rowsByMonth.set(key, [row]);
    }

    const today = parseIsoDate(todayKey);
    const start = yearStart ? parseIsoDate(yearStart) : null;
    const end = yearEnd ? parseIsoDate(yearEnd) : null;

    return [...rowsByMonth.keys()].sort().map(key => {
      const {present, absent, halfDays, leaveDays} = countStatuses(
        rowsByMonth.get(key) ?? [],
        leaveMap,
      );
      const [year, month] = key.split('-').map(Number);
      const monthStart = new Date(year, month - 1, 1);
      const monthEnd = new Date(year, month, 0);
      const rangeStart = start && monthStart < start ? start : monthStart;
      let rangeEnd = monthEnd < today ? monthEnd : today;
      if (end && rangeEnd > end) rangeEnd = end;
      const workingDays = countWorkingDays(rangeStart, rangeEnd, holidayMap);
      return {
        key,
        label: new Date(year, month - 1, 1).toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        }),
        fullLabel: new Date(year, month - 1, 1).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        }),
        present,
        absent,
        halfDays,
        leaveDays,
        accounted: present + absent + halfDays + leaveDays,
        workingDays,
        percentage: calculateAttendancePercentage(
          present,
          halfDays,
          workingDays,
          leaveDays,
        ),
      };
    });
  }, [elapsedRows, leaveMap, holidayMap, yearStart, yearEnd, todayKey]);

  const chartMonths = useMemo(
    () =>
      monthlyData.filter(
        month => month.accounted > 0 && month.percentage !== null,
      ),
    [monthlyData],
  );

  const latestMonth = chartMonths.length
    ? chartMonths[chartMonths.length - 1]
    : null;
  const previousMonth =
    chartMonths.length > 1 ? chartMonths[chartMonths.length - 2] : null;
  const monthDelta =
    latestMonth && previousMonth && latestMonth.percentage !== null && previousMonth.percentage !== null
      ? latestMonth.percentage - previousMonth.percentage
      : null;

  const leaveCounts = useMemo(() => {
    const count = (status: string) =>
      myLeaves.filter(
        leave => String(leave.status).toLowerCase() === status,
      ).length;
    return {
      approved: count('approved'),
      pending: count('pending'),
      rejected: count('rejected'),
    };
  }, [myLeaves]);

  const hasUnresolvedLeave = [...unresolvedLeaveMap.keys()].some(
    key => inYear(key) && isWorkingDay(key),
  );

  const failures: {label: string; message: string; retry: () => void}[] = [];
  if (childrenQuery.isError) {
    failures.push({
      label: 'children',
      message: apiErrorMessage(childrenQuery.error),
      retry: () => {
        void childrenQuery.refetch();
      },
    });
  }
  if (yearsQuery.isError) {
    failures.push({
      label: 'academic years',
      message: apiErrorMessage(yearsQuery.error),
      retry: () => {
        void yearsQuery.refetch();
      },
    });
  }
  if (attendanceQuery.isError) {
    failures.push({
      label: 'attendance',
      message: apiErrorMessage(attendanceQuery.error),
      retry: () => {
        void attendanceQuery.refetch();
      },
    });
  }
  if (holidaysQuery.isError) {
    failures.push({
      label: 'holidays',
      message: apiErrorMessage(holidaysQuery.error),
      retry: () => {
        void holidaysQuery.refetch();
      },
    });
  }
  if (leaveQuery.isError) {
    failures.push({
      label: 'leave requests',
      message: apiErrorMessage(leaveQuery.error),
      retry: () => {
        void leaveQuery.refetch();
      },
    });
  }

  const loading =
    childrenQuery.isLoading ||
    yearsQuery.isLoading ||
    holidaysQuery.isLoading ||
    leaveQuery.isLoading ||
    (studentId != null && yearsReady && attendanceQuery.isLoading);

  const canExport = Boolean(
    selectedChild &&
      !loading &&
      !failures.length &&
      !hasUnresolvedLeave &&
      historyRows.length,
  );

  const handleExport = useCallback(() => {
    Alert.alert(
      'Export attendance report',
      'PDF report export is available on the Schoolers web portal. Native export is not enabled yet.',
    );
  }, []);

  const percentage = summary.percentage;
  const absentPercent =
    summary.working_days > 0
      ? (summary.absent / summary.working_days) * 100
      : null;

  const distribution = DISTRIBUTION.map(item => {
    const counts: Record<string, number> = {
      Present: summary.present,
      Absent: summary.absent,
      Leave: summary.leave_days,
      'Half Day': summary.half_days,
    };
    const value = counts[item.name] ?? 0;
    return {
      ...item,
      value,
      percent:
        summary.working_days > 0
          ? ((value / summary.working_days) * 100).toFixed(1)
          : '0.0',
    };
  }).filter(item => item.value > 0);

  const yearOptions = useMemo(
    () =>
      years.map(year => ({
        value: String(year.year_id),
        label:
          year.name ||
          `${year.start_date?.slice(0, 4)} – ${year.end_date?.slice(0, 4)}`,
      })),
    [years],
  );

  const childOptions = useMemo(
    () =>
      children.map(child => ({
        value: String(child.student_id),
        label: child.class_name
          ? `${child.name} · ${child.class_name}`
          : child.name,
      })),
    [children],
  );

  return (
    <ScrollView
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <CalendarCheck2 size={26} color={colors.primary} />
          <Text
            style={[
              styles.headerTitle,
              {color: colors.text, fontSize: typography.sizes.pageTitle},
            ]}>
            Attendance
          </Text>
        </View>
        <Text
          style={[
            styles.headerSubtitle,
            {color: colors.textMuted, fontSize: typography.sizes.sm},
          ]}>
          {selectedChild
            ? `Monitor ${selectedChild.name}'s daily attendance and attendance history.`
            : 'Select a child to view their attendance record.'}
        </Text>
        <View style={[styles.headerControls, {gap: spacing.space3}]}>
          <View style={styles.headerField}>
            <Text
              style={[
                styles.headerLabel,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Child
            </Text>
            <SchoolersDropdown
              value={studentId != null ? String(studentId) : ''}
              options={childOptions}
              onChange={value => setStudentId(Number(value))}
              placeholder="Select child"
              disabled={!children.length}
            />
          </View>
          <View style={styles.headerField}>
            <Text
              style={[
                styles.headerLabel,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Academic Year
            </Text>
            <SchoolersDropdown
              value={yearId}
              options={yearOptions}
              onChange={setYearId}
              placeholder="Select year"
              disabled={!years.length}
            />
          </View>
          <SchoolersButton
            label="Download Report"
            variant="outline"
            leftIcon={<Download size={16} color={colors.primary} />}
            onPress={handleExport}
            disabled={!canExport}
            style={styles.downloadButton}
          />
        </View>
      </View>

      {loading && (
        <SchoolersLoader label="Loading attendance..." style={styles.spinner} />
      )}

      {failures.map(failure => (
        <SchoolersErrorState
          key={`failure-${failure.label}`}
          message={`Could not load ${failure.label}: ${failure.message}`}
          onRetry={failure.retry}
          retryLabel={`Retry ${failure.label}`}
          style={styles.errorState}
        />
      ))}

      {!loading && !failures.length && !selectedChild && (
        <SchoolersEmptyState
          title="No linked children"
          description="Ask your school to link your parent account to your children."
        />
      )}

      {!loading && !failures.length && selectedChild && (
        <>
          {hasUnresolvedLeave && (
            <FormBanner
              tone="info"
              message="Some approved leave requests could not be matched to this child. Attendance totals may be incomplete for this period."
              testID="unresolved-leave-banner"
            />
          )}

          <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
            <SchoolersCard
              style={styles.summaryCard}
              title="Overall Attendance"
              subtitle="This academic year">
              <View style={styles.overallRingRow}>
                <View
                  style={[
                    styles.overallRing,
                    {borderColor: colors.primary},
                  ]}>
                  <Text
                    style={[
                      styles.ringText,
                      {color: colors.text, fontSize: typography.sizes.xl},
                    ]}>
                    {formatPercent(percentage)}
                  </Text>
                </View>
                <View style={styles.overallMeta}>
                  <Text
                    style={[
                      styles.statLabel,
                      {color: colors.textMuted, fontSize: typography.sizes.meta},
                    ]}>
                    Overall Attendance
                  </Text>
                  <View style={styles.overallBadges}>
                    <SchoolersBadge
                      label={attendanceBand(percentage)}
                      tone="primary"
                      size="md"
                    />
                    {monthDelta !== null && (
                      <View
                        style={[
                          styles.deltaChip,
                          {
                            backgroundColor:
                              monthDelta >= 0
                                ? colors.successLight
                                : colors.errorLight,
                          },
                        ]}>
                        {monthDelta >= 0 ? (
                          <TrendingUp size={14} color={colors.successDark} />
                        ) : (
                          <TrendingDown size={14} color={colors.errorDark} />
                        )}
                        <Text
                          style={[
                            styles.deltaText,
                            {
                              color:
                                monthDelta >= 0
                                  ? colors.successDark
                                  : colors.errorDark,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {formatSignedPercent(monthDelta)} vs last month
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </SchoolersCard>

            <SchoolersCard
              style={styles.summaryCard}
              title="Present Days"
              subtitle={`of ${summary.working_days} working days`}>
              <View style={styles.statHeader}>
                <View
                  style={[
                    styles.statIcon,
                    {backgroundColor: colors.successLight},
                  ]}>
                  <CalendarCheck2 size={20} color={colors.success} />
                </View>
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.present}
              </Text>
            </SchoolersCard>

            <SchoolersCard
              style={styles.summaryCard}
              title="Absent Days"
              subtitle={formatPercent(absentPercent)}>
              <View style={styles.statHeader}>
                <View
                  style={[
                    styles.statIcon,
                    {backgroundColor: colors.errorLight},
                  ]}>
                  <Calendar size={20} color={colors.danger} />
                </View>
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.absent}
              </Text>
            </SchoolersCard>

            <SchoolersCard
              style={styles.summaryCard}
              title="Leave Days"
              subtitle={`Approved: ${leaveCounts.approved} | Pending: ${leaveCounts.pending}`}>
              <View style={styles.statHeader}>
                <View
                  style={[
                    styles.statIcon,
                    {backgroundColor: colors.warningSurface},
                  ]}>
                  <Calendar size={20} color={colors.warning} />
                </View>
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.leave_days}
              </Text>
            </SchoolersCard>

            <SchoolersCard
              style={styles.summaryCard}
              title="Total Working Days"
              subtitle={`Marked: ${summary.accounted_days} | Remaining: ${summary.remaining_days}`}>
              <View style={styles.statHeader}>
                <View
                  style={[
                    styles.statIcon,
                    {backgroundColor: colors.primaryLight},
                  ]}>
                  <CalendarCheck2 size={20} color={colors.primary} />
                </View>
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.working_days}
              </Text>
            </SchoolersCard>
          </View>

          <View style={[styles.dashboard, {gap: spacing.space4}]}>
            <ParentAttendanceCalendar
              records={attendanceRows}
              leaveMap={leaveMap}
              unresolvedLeaveMap={unresolvedLeaveMap}
              holidayMap={holidayMap}
              yearStart={yearStart}
              yearEnd={yearEnd}
              selectedDateKey={selectedDateKey}
              onSelectDate={setSelectedDateKey}
            />

            <ParentAttendanceHistory
              records={attendanceRows}
              leaveMap={leaveMap}
              holidayMap={holidayMap}
              yearStart={yearStart}
              yearEnd={yearEnd}
              selectedDateKey={selectedDateKey}
              onSelectDate={setSelectedDateKey}
            />

            <SchoolersCard
              style={styles.panelCard}
              title="Attendance Distribution">
              {distribution.length ? (
                <View style={[styles.distributionLegend, {gap: spacing.space2}]}>
                  {distribution.map(slice => (
                    <View key={slice.name} style={styles.distributionItem}>
                      <SchoolersBadge
                        label={slice.name}
                        tone={slice.tone}
                        size="sm"
                        style={styles.legendBadge}
                      />
                      <Text
                        style={[
                          styles.legendValue,
                          {color: colors.text, fontSize: typography.sizes.sm},
                        ]}>
                        {slice.value}
                      </Text>
                      <Text
                        style={[
                          styles.legendPercent,
                          {
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                          },
                        ]}>
                        ({slice.percent}%)
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text
                  style={[
                    styles.emptyText,
                    {color: colors.textMuted, fontSize: typography.sizes.sm},
                  ]}>
                  No attendance data to summarise yet.
                </Text>
              )}
            </SchoolersCard>

            <SchoolersCard
              style={styles.panelCard}
              title="Monthly Attendance Trend"
              headerRight={
                latestMonth ? (
                  <SchoolersBadge
                    label={formatPercent(latestMonth.percentage)}
                    tone="primary"
                    size="md"
                  />
                ) : undefined
              }>
              {chartMonths.length ? (
                <View style={[styles.trendList, {gap: spacing.space2}]}>
                  {chartMonths.map(month => {
                    const value = Math.max(
                      0,
                      Math.min(100, month.percentage ?? 0),
                    );
                    return (
                      <View key={month.key} style={styles.trendRow}>
                        <Text
                          style={[
                            styles.trendLabel,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {month.label}
                        </Text>
                        <View
                          style={[
                            styles.trendTrack,
                            {backgroundColor: colors.neutral100},
                          ]}>
                          <View
                            style={[
                              styles.trendFill,
                              {
                                backgroundColor: colors.primary,
                                width: `${value}%`,
                              },
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.trendValue,
                            {color: colors.text, fontSize: typography.sizes.meta},
                          ]}>
                          {formatPercent(month.percentage)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text
                  style={[
                    styles.emptyText,
                    {color: colors.textMuted, fontSize: typography.sizes.sm},
                  ]}>
                  No marked attendance to chart for this period.
                </Text>
              )}
            </SchoolersCard>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {flex: 1},
  content: {padding: 16, paddingBottom: 32},
  header: {marginBottom: 20},
  headerLeft: {flexDirection: 'row', alignItems: 'center', gap: 10},
  headerTitle: {fontWeight: '700'},
  headerSubtitle: {marginTop: 4},
  headerControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    marginTop: 10,
  },
  headerField: {minWidth: 160, flexGrow: 1},
  headerLabel: {marginBottom: 4},
  downloadButton: {marginTop: 2},
  spinner: {marginTop: 40},
  errorState: {marginBottom: 12},
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  summaryCard: {flexGrow: 1, flexBasis: 160},
  overallRingRow: {flexDirection: 'row', alignItems: 'center', gap: 14},
  overallRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {fontWeight: '700'},
  overallMeta: {flex: 1, gap: 8},
  statLabel: {},
  overallBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  deltaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  deltaText: {fontWeight: '600'},
  statHeader: {flexDirection: 'row', alignItems: 'center', marginBottom: 8},
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: {fontWeight: '700'},
  dashboard: {flexDirection: 'column'},
  panelCard: {marginBottom: 4},
  distributionLegend: {},
  distributionItem: {flexDirection: 'row', alignItems: 'center', gap: 8},
  legendBadge: {minWidth: 84},
  legendValue: {fontWeight: '600'},
  legendPercent: {},
  emptyText: {textAlign: 'center', padding: 16},
  trendList: {},
  trendRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  trendLabel: {width: 68},
  trendTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  trendFill: {height: 10, borderRadius: 5},
  trendValue: {width: 52, textAlign: 'right', fontWeight: '600'},
});

export default ParentAttendanceScreen;
