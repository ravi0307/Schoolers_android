import React, {useEffect, useMemo, useState} from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BookOpen,
  Calculator,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  Check,
  Clock3,
  Coffee,
  Download,
  FlaskConical,
  Globe2,
  Info,
  Languages,
  Layers,
  Megaphone,
  Monitor,
  Palette,
  Play,
  Printer,
  RefreshCw,
  Users,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {
  useAcademicYears,
  useClassTimetableWeek,
  useMyChildren,
  usePeriods,
  useSubjects,
  useTeachers,
} from '../hooks';
import {WeekNavigator} from '../components/WeekNavigator';
import type {
  AcademicYear,
  ParentChild,
  Period,
  Subject,
  Teacher,
} from '../types';
import {
  TIMETABLE_DAYS,
  buildParentLessons,
  buildParentPeriodRows,
  buildParentScheduleUpdates,
  buildParentUpcoming,
  buildWeekColumns,
  compactClockRange,
  computeParentLessonBounds,
  displayTime,
  mergeWeekColumns,
  minutesFromTime,
  parentBreakPeriodIds,
  parentSlotTitle,
  parentTimelineState,
  periodClockRange,
  resolveEntryTimes,
  shortDate,
  startOfWeekIso,
  subjectToneIndex,
  toIsoDate,
  visibleParentColumns,
  weekdayIndex,
} from '../utils';

const EMPTY_CHILDREN: ParentChild[] = [];
const EMPTY_YEARS: AcademicYear[] = [];
const EMPTY_SUBJECTS: Subject[] = [];
const EMPTY_PERIODS: Period[] = [];
const EMPTY_TEACHERS: Teacher[] = [];
const CLOCK_TICK_MS = 30_000;

const SUBJECT_TONES = [
  {bg: '#e0f2fe', fg: '#0369a1'},
  {bg: '#dcfce7', fg: '#166534'},
  {bg: '#fef3c7', fg: '#92400e'},
  {bg: '#ede9fe', fg: '#5b21b6'},
  {bg: '#fce7f3', fg: '#9d174d'},
  {bg: '#ccfbf1', fg: '#115e59'},
  {bg: '#fee2e2', fg: '#991b1b'},
  {bg: '#e0e7ff', fg: '#3730a3'},
  {bg: '#fef9c3', fg: '#854d0e'},
  {bg: '#f1f5f9', fg: '#334155'},
];

function subjectTone(subjectId: number | string | null | undefined) {
  return SUBJECT_TONES[subjectToneIndex(subjectId) % SUBJECT_TONES.length];
}

function subjectIcon(
  subject: string | null | undefined,
  color: string,
  size = 15,
) {
  const text = String(subject || '');
  if (/math/i.test(text)) return <Calculator size={size} color={color} />;
  if (/english/i.test(text)) return <BookOpen size={size} color={color} />;
  if (/science/i.test(text)) {
    return <FlaskConical size={size} color={color} />;
  }
  if (/social/i.test(text)) return <Globe2 size={size} color={color} />;
  if (/hindi/i.test(text)) return <Languages size={size} color={color} />;
  if (/computer|ict|coding/i.test(text)) {
    return <Monitor size={size} color={color} />;
  }
  if (/art|drawing|craft/i.test(text)) {
    return <Palette size={size} color={color} />;
  }
  return <BookOpen size={size} color={color} />;
}

function formatTodayLabel(now: Date): string {
  const day = TIMETABLE_DAYS[weekdayIndex(now)];
  const dayNumber = String(now.getDate()).padStart(2, '0');
  const month = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ][now.getMonth()];
  return `${day}, ${dayNumber} ${month} ${now.getFullYear()}`;
}

function webOnlyNotice(kind: 'PDF' | 'Print') {
  Alert.alert(
    `${kind} is available on the web`,
    kind === 'PDF'
      ? 'Downloading the timetable as a PDF is only available in the web portal. The weekly grid stays available here.'
      : 'Printing the timetable is only available in the web portal.',
  );
}

interface PanelHeadProps {
  icon: React.ReactNode;
  title: string;
  meta?: string;
  action?: React.ReactNode;
}

function PanelHead({
  icon,
  title,
  meta,
  action,
}: PanelHeadProps): React.JSX.Element {
  const {colors, typography, spacing} = useTheme();
  return (
    <View
      style={[
        styles.panelHead,
        {marginBottom: spacing.space3, gap: spacing.space2},
      ]}>
      <View style={styles.panelTitleRow}>
        {icon}
        <Text
          style={{
            color: colors.text,
            fontSize: typography.sizes.cardTitle,
            fontWeight: typography.weights.bold,
            marginLeft: 6,
          }}>
          {title}
        </Text>
        {meta ? (
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginLeft: 8,
              flexShrink: 1,
            }}>
            {meta}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function ParentTimetableScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();

  const [studentId, setStudentId] = useState<number | null>(null);
  const [yearId, setYearId] = useState('');
  const [weekStart, setWeekStart] = useState(() => startOfWeekIso());
  const [now, setNow] = useState(() => new Date());
  const [view, setView] = useState<'week' | 'day'>('week');
  const [activeDay, setActiveDay] = useState('');
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [showAllUpdates, setShowAllUpdates] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const childrenQuery = useMyChildren();
  const yearsQuery = useAcademicYears();
  const subjectsQuery = useSubjects();
  const periodsQuery = usePeriods();
  const teachersQuery = useTeachers();

  const children = childrenQuery.data ?? EMPTY_CHILDREN;
  const years = yearsQuery.data ?? EMPTY_YEARS;
  const subjects = subjectsQuery.data ?? EMPTY_SUBJECTS;
  const periods = periodsQuery.data ?? EMPTY_PERIODS;
  const teachers = teachersQuery.data ?? EMPTY_TEACHERS;

  useEffect(() => {
    if (!children.length) {
      return;
    }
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
  const classId = selectedChild?.class_id ?? null;

  useEffect(() => {
    if (!years.length) {
      return;
    }
    if (years.some(year => String(year.year_id) === String(yearId))) {
      return;
    }
    const preferred = years.find(year => year.is_active) || years[0];
    setYearId(String(preferred.year_id));
  }, [years, yearId]);

  const weekQuery = useClassTimetableWeek(classId, weekStart, classId != null);
  const week = weekQuery.data ?? null;

  const subjectNames = useMemo(
    () =>
      new Map(subjects.map(item => [String(item.subject_id), item.name])),
    [subjects],
  );
  const periodById = useMemo(
    () => new Map(periods.map(item => [String(item.period_id), item])),
    [periods],
  );
  const teacherNames = useMemo(
    () => new Map(teachers.map(item => [String(item.teacher_id), item.name])),
    [teachers],
  );

  const weekColumns = useMemo(
    () => mergeWeekColumns(buildWeekColumns(weekStart), week),
    [weekStart, week],
  );
  const visibleColumns = useMemo(
    () => visibleParentColumns(weekColumns),
    [weekColumns],
  );

  const weekLessons = useMemo(
    () =>
      buildParentLessons({
        columns: weekColumns,
        periodById,
        subjectNames,
        teacherNames,
      }),
    [weekColumns, periodById, subjectNames, teacherNames],
  );
  const breakPeriodIds = useMemo(
    () => parentBreakPeriodIds(weekLessons),
    [weekLessons],
  );
  const periodRows = useMemo(
    () =>
      buildParentPeriodRows({
        periods,
        lessons: weekLessons,
        breakPeriodIds,
      }),
    [periods, weekLessons, breakPeriodIds],
  );

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayIso = toIsoDate(now);
  const currentWeekStart = startOfWeekIso(now);
  const isCurrentWeek = weekStart === currentWeekStart;
  const todayIndex = weekdayIndex(now);

  const todayLessons = useMemo(
    () =>
      isCurrentWeek
        ? weekLessons.filter(lesson => lesson.dayIndex === todayIndex)
        : [],
    [isCurrentWeek, weekLessons, todayIndex],
  );
  const todayHoliday = isCurrentWeek ? weekColumns[todayIndex] : null;

  const kpi = useMemo(
    () =>
      computeParentLessonBounds({
        lessons: weekLessons,
        isCurrentWeek,
        todayIndex,
        todayIso,
        nowMinutes,
        breakPeriodIds,
      }),
    [weekLessons, isCurrentWeek, todayIndex, todayIso, nowMinutes, breakPeriodIds],
  );

  const scheduleUpdates = useMemo(
    () => buildParentScheduleUpdates(weekLessons, breakPeriodIds),
    [weekLessons, breakPeriodIds],
  );
  const upcomingAll = useMemo(
    () => buildParentUpcoming(weekLessons, todayIso, nowMinutes),
    [weekLessons, todayIso, nowMinutes],
  );
  const visibleUpcoming = showAllUpcoming
    ? upcomingAll
    : upcomingAll.slice(0, 3);
  const visibleUpdates = showAllUpdates
    ? scheduleUpdates
    : scheduleUpdates.slice(0, 2);

  useEffect(() => {
    setActiveDay(current => {
      if (visibleColumns.some(column => column.date === current)) {
        return current;
      }
      if (visibleColumns.some(column => column.date === todayIso)) {
        return todayIso;
      }
      return visibleColumns[0]?.date || '';
    });
  }, [weekStart, visibleColumns, todayIso]);

  const activeColumn =
    visibleColumns.find(column => column.date === activeDay) ||
    visibleColumns[0] ||
    null;
  const activeDayLessons = useMemo(
    () => weekLessons.filter(lesson => lesson.date === activeColumn?.date),
    [weekLessons, activeColumn?.date],
  );

  const handleYearChange = (nextId: string) => {
    setYearId(nextId);
    const year = years.find(item => String(item.year_id) === String(nextId));
    if (!year?.start_date) {
      return;
    }
    const today = toIsoDate(new Date());
    const insideYear =
      today >= year.start_date && today <= year.end_date;
    setWeekStart(
      startOfWeekIso(insideYear ? today : year.start_date),
    );
  };

  const refreshSupporting = () => {
    void subjectsQuery.refetch();
    void periodsQuery.refetch();
    void teachersQuery.refetch();
    void weekQuery.refetch();
  };

  const refresh = () => {
    void childrenQuery.refetch();
    void yearsQuery.refetch();
    refreshSupporting();
  };

  const header = (
    <View style={[styles.header, {gap: spacing.space3}]}>
      <View style={styles.headerTop}>
        <View style={styles.headerLeft}>
          <CalendarDays size={26} color={colors.primary} />
          <Text
            style={[
              styles.headerTitle,
              {color: colors.text, fontSize: typography.sizes.pageTitle},
            ]}>
            Timetable
          </Text>
        </View>
        <SchoolersButton
          testID="parent-timetable-refresh"
          label="Refresh"
          variant="outline"
          size="compact"
          leftIcon={<RefreshCw size={15} color={colors.primary} />}
          onPress={refresh}
        />
      </View>
      <Text
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.sm,
        }}>
        {selectedChild
          ? `View ${selectedChild.name}'s weekly class schedule and upcoming lessons.`
          : 'Weekly class schedule and upcoming lessons.'}
      </Text>

      <View style={styles.headerControls}>
        <View style={styles.headerField}>
          <SchoolersDropdown
            testID="parent-timetable-child"
            label="Child"
            value={studentId != null ? String(studentId) : ''}
            options={children.map(child => ({
              value: String(child.student_id),
              label: `${child.name}${
                child.class_name ? ` · ${child.class_name}` : ''
              }`,
            }))}
            onChange={value => setStudentId(Number(value))}
            placeholder="Select child"
            disabled={!children.length}
          />
        </View>
        {years.length > 0 ? (
          <View style={styles.headerField}>
            <SchoolersDropdown
              testID="parent-timetable-year"
              label="Academic Year"
              value={yearId}
              options={years.map(year => ({
                value: String(year.year_id),
                label:
                  year.name ||
                  `${year.start_date?.slice(0, 4)} – ${year.end_date?.slice(
                    0,
                    4,
                  )}`,
              }))}
              onChange={handleYearChange}
              placeholder="Select year"
            />
          </View>
        ) : null}
      </View>

      <View style={styles.actionRow}>
        <SchoolersButton
          testID="parent-timetable-export"
          label="Download (PDF)"
          variant="outline"
          size="compact"
          leftIcon={<Download size={15} color={colors.primary} />}
          onPress={() => webOnlyNotice('PDF')}
          disabled={!visibleColumns.length || !periodRows.length}
          style={styles.actionButton}
        />
        <SchoolersButton
          testID="parent-timetable-print"
          label="Print"
          variant="outline"
          size="compact"
          leftIcon={<Printer size={15} color={colors.primary} />}
          onPress={() => webOnlyNotice('Print')}
          style={styles.actionButton}
        />
      </View>
    </View>
  );

  if (childrenQuery.isLoading) {
    return (
      <ScrollView
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}>
        {header}
        <SchoolersLoader
          testID="parent-timetable-loading"
          label="Loading your children..."
          style={styles.spinner}
        />
      </ScrollView>
    );
  }

  if (childrenQuery.isError) {
    return (
      <ScrollView
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}>
        {header}
        <SchoolersErrorState
          testID="parent-timetable-error"
          title="Could not load your children"
          message={apiErrorMessage(childrenQuery.error)}
          onRetry={() => {
            void childrenQuery.refetch();
          }}
        />
      </ScrollView>
    );
  }

  if (!children.length) {
    return (
      <ScrollView
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}>
        {header}
        <SchoolersEmptyState
          testID="parent-timetable-empty"
          icon={<Users size={26} color={colors.primary} />}
          title="No linked children"
          description="Your account is not linked to any student records yet."
        />
      </ScrollView>
    );
  }

  const supportingLoading =
    periodsQuery.isLoading ||
    subjectsQuery.isLoading ||
    teachersQuery.isLoading;
  const supportingError =
    periodsQuery.error || subjectsQuery.error || teachersQuery.error || null;

  if (supportingLoading) {
    return (
      <ScrollView
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}>
        {header}
        <SchoolersLoader
          testID="parent-timetable-loading"
          label="Loading timetable details..."
          style={styles.spinner}
        />
      </ScrollView>
    );
  }

  if (supportingError) {
    const supportingTitle = periodsQuery.isError
      ? 'Could not load period times'
      : subjectsQuery.isError
      ? 'Could not load subjects'
      : 'Could not load teachers';
    return (
      <ScrollView
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}>
        {header}
        <SchoolersErrorState
          testID="parent-timetable-supporting-error"
          title={supportingTitle}
          message={apiErrorMessage(supportingError)}
          onRetry={refreshSupporting}
        />
      </ScrollView>
    );
  }

  const nextLesson = kpi.next;
  const breakSummary = kpi.breaks.length
    ? `Breaks: ${kpi.breaks
        .slice(0, 2)
        .map(item => compactClockRange(item.start, item.end))
        .join(', ')}`
    : 'No breaks scheduled';
  const weekLoading = weekQuery.isLoading;
  const weekError = weekQuery.isError;
  const hasWeekContent = weekColumns.some(
    column => column.entries.length > 0 || column.isHoliday,
  );

  const renderTimeline = () => (
    <View testID="parent-timetable-timeline" style={{gap: spacing.space2}}>
      {todayLessons.map(lesson => {
        const state = parentTimelineState(
          lesson,
          nowMinutes,
          breakPeriodIds,
        );
        const tone =
          state.state === 'live'
            ? colors.primary
            : state.state === 'done'
            ? colors.success
            : state.state === 'break'
            ? colors.warning
            : state.state === 'unassigned'
            ? colors.infoDark
            : colors.textMuted;
        return (
          <View
            key={lesson.key}
            testID={`parent-timetable-timeline-${lesson.key}`}
            style={[
              styles.timelineItem,
              {
                backgroundColor: colors.card,
                borderColor: colors.borderSoft,
                borderRadius: radii.md,
                padding: spacing.space3,
              },
            ]}>
            <View
              style={[
                styles.timelineMarker,
                {backgroundColor: colors.neutral100, borderColor: tone},
              ]}>
              {state.state === 'done' ? (
                <Check size={13} color={tone} />
              ) : state.state === 'live' ? (
                <Play size={12} color={tone} />
              ) : state.state === 'break' ? (
                <Coffee size={14} color={tone} />
              ) : state.state === 'unassigned' ? (
                <Info size={14} color={tone} />
              ) : (
                <View
                  style={[styles.markerDot, {backgroundColor: colors.textMuted}]}
                />
              )}
            </View>
            <View style={styles.timelineBody}>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                {displayTime(lesson.start)} – {displayTime(lesson.end)}
              </Text>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.body,
                  fontWeight: typography.weights.semibold,
                }}>
                {state.label}
              </Text>
              {lesson.teacher && state.state !== 'break' ? (
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                  }}>
                  {lesson.teacher}
                </Text>
              ) : null}
            </View>
            <Text
              style={{
                color: tone,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              {state.state === 'live'
                ? 'Now'
                : state.state === 'done'
                ? 'Done'
                : state.state === 'break'
                ? 'Break'
                : state.state === 'unassigned'
                ? 'Unassigned'
                : 'Upcoming'}
            </Text>
          </View>
        );
      })}
    </View>
  );

  const renderTodaySection = () => {
    if (!classId) {
      return (
        <SchoolersEmptyState
          title="Choose a child"
          description="Choose a child from the top bar to see their timetable."
        />
      );
    }
    if (weekLoading) {
      return <SchoolersLoader label="Loading today's schedule" />;
    }
    if (weekError) {
      return (
        <SchoolersErrorState
          testID="parent-timetable-error"
          title="Could not load the timetable"
          message={apiErrorMessage(weekQuery.error)}
          onRetry={() => {
            void weekQuery.refetch();
          }}
        />
      );
    }
    if (!isCurrentWeek) {
      return (
        <View style={{gap: spacing.space2}}>
          <SchoolersEmptyState
            title="Viewing another week"
            description="Today's schedule is only shown for the current week."
          />
          <SchoolersButton
            label="Back to this week"
            variant="outline"
            size="compact"
            onPress={() => setWeekStart(startOfWeekIso())}
            style={{alignSelf: 'center'}}
          />
        </View>
      );
    }
    if (!todayLessons.length) {
      return (
        <SchoolersEmptyState
          title={todayHoliday?.isHoliday ? 'School closed' : 'No classes today'}
          description={
            todayHoliday?.isHoliday
              ? todayHoliday.holidayName || 'The school is closed today.'
              : 'No classes are scheduled for today.'
          }
        />
      );
    }
    return renderTimeline();
  };

  const renderWeeklyGrid = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      style={styles.gridScroll}>
      <View testID="parent-timetable-grid">
        <View style={styles.gridRow}>
          <View
            style={[
              styles.periodHeaderCell,
              {backgroundColor: colors.neutral50, borderColor: colors.borderSoft},
            ]}>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              Period
            </Text>
          </View>
          {visibleColumns.map(column => {
            const isToday = isCurrentWeek && column.date === todayIso;
            return (
              <View
                key={column.day}
                testID={`parent-timetable-day-${column.day}`}
                style={[
                  styles.dayHeaderCell,
                  {
                    backgroundColor: isToday
                      ? colors.primaryLight
                      : colors.neutral50,
                    borderColor: colors.borderSoft,
                  },
                ]}>
                <Text
                  style={{
                    color: isToday ? colors.primary : colors.text,
                    fontSize: typography.sizes.sm,
                    fontWeight: typography.weights.bold,
                  }}>
                  {column.day}
                </Text>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                  }}>
                  {shortDate(column.date)}
                </Text>
              </View>
            );
          })}
        </View>

        {periodRows.map(row => (
          <View key={row.id} style={styles.gridRow}>
            <View
              style={[
                styles.periodCell,
                {
                  backgroundColor: row.isBreak
                    ? colors.warningSurface
                    : colors.card,
                  borderColor: colors.borderSoft,
                },
              ]}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.bold,
                }}>
                {row.isBreak ? 'Break' : `P${row.no}`}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                {periodClockRange(row.start, row.end)}
              </Text>
            </View>

            {visibleColumns.map(column => {
              const isToday = isCurrentWeek && column.date === todayIso;
              const entry = column.entries.find(
                item => String(item.period_id) === row.id,
              );
              const cellBg = isToday
                ? colors.primaryLight
                : column.isHoliday
                ? colors.warningSurface
                : colors.card;

              if (column.isHoliday && !entry?.is_holiday_override) {
                return (
                  <View
                    key={column.day}
                    testID={`parent-timetable-cell-${column.day}-${row.id}`}
                    style={[
                      styles.gridCell,
                      {
                        backgroundColor: cellBg,
                        borderColor: colors.borderSoft,
                      },
                    ]}>
                    <Text
                      style={{
                        color: colors.warningText,
                        fontSize: typography.sizes.meta,
                      }}>
                      {column.holidayName || 'Holiday'}
                    </Text>
                  </View>
                );
              }

              if (!entry) {
                return (
                  <View
                    key={column.day}
                    testID={`parent-timetable-cell-${column.day}-${row.id}`}
                    style={[
                      styles.gridCell,
                      {
                        backgroundColor: cellBg,
                        borderColor: colors.borderSoft,
                      },
                    ]}>
                    <Text style={{color: colors.textSubtle}}>–</Text>
                  </View>
                );
              }

              const [entryStart, entryEnd] = resolveEntryTimes(
                entry,
                periodById,
              );
              const entryStartMinutes = minutesFromTime(entryStart);
              const entryEndMinutes = minutesFromTime(entryEnd);
              const isLive = Boolean(
                isToday &&
                  entry.subject_id &&
                  entryStartMinutes != null &&
                  entryStartMinutes <= nowMinutes &&
                  nowMinutes < (entryEndMinutes ?? entryStartMinutes),
              );

              if (!entry.subject_id) {
                const isBreakSlot = breakPeriodIds.has(row.id);
                const slotColor = isBreakSlot
                  ? colors.warningText
                  : colors.infoDark;
                return (
                  <View
                    key={column.day}
                    testID={`parent-timetable-cell-${column.day}-${row.id}`}
                    style={[
                      styles.gridCell,
                      {
                        backgroundColor: cellBg,
                        borderColor: colors.borderSoft,
                      },
                    ]}>
                    <View style={styles.chipRow}>
                      {isBreakSlot ? (
                        <Coffee size={13} color={slotColor} />
                      ) : (
                        <Info size={13} color={slotColor} />
                      )}
                      <Text
                        style={{
                          color: slotColor,
                          fontSize: typography.sizes.meta,
                          marginLeft: 4,
                          flexShrink: 1,
                        }}>
                        {parentSlotTitle(
                          {
                            key: `${column.day}-${entry.entry_id}`,
                            entry,
                            day: column.day,
                            dayIndex: 0,
                            date: column.date,
                            periodId: row.id,
                            start: entryStart,
                            end: entryEnd,
                            startMinutes: entryStartMinutes ?? 0,
                            endMinutes: entryEndMinutes ?? 0,
                            baseStart: row.start || null,
                            baseEnd: row.end || null,
                            isHolidayOverride: Boolean(
                              column.isHoliday &&
                                entry.is_holiday_override,
                            ),
                            subject: 'Unassigned',
                            subjectId: null,
                            teacher: '',
                          },
                          breakPeriodIds,
                        )}
                      </Text>
                    </View>
                  </View>
                );
              }

              const subject =
                subjectNames.get(String(entry.subject_id)) ||
                `Subject #${entry.subject_id}`;
              const tone = subjectTone(entry.subject_id);
              return (
                <View
                  key={column.day}
                  testID={`parent-timetable-cell-${column.day}-${row.id}`}
                  style={[
                    styles.gridCell,
                    {
                      backgroundColor: cellBg,
                      borderColor: colors.borderSoft,
                    },
                  ]}>
                  <View
                    style={[
                      styles.subjectChip,
                      {
                        backgroundColor: tone.bg,
                        borderColor: isLive ? tone.fg : 'transparent',
                      },
                    ]}>
                    {subjectIcon(subject, tone.fg, 13)}
                    <Text
                      numberOfLines={2}
                      style={{
                        color: tone.fg,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                        marginLeft: 4,
                        flexShrink: 1,
                      }}>
                      {subject}
                    </Text>
                    {entry.is_holiday_override ? (
                      <Text
                        style={{
                          color: tone.fg,
                          fontSize: 9,
                          marginLeft: 4,
                          fontWeight: typography.weights.bold,
                        }}>
                        Extra
                      </Text>
                    ) : null}
                  </View>
                  {entryStart &&
                  entryEnd &&
                  (entryStart !== row.start || entryEnd !== row.end) ? (
                    <Text
                      testID={`parent-timetable-cell-${column.day}-${row.id}-time`}
                      style={{
                        color: colors.textMuted,
                        fontSize: 10,
                        marginTop: 2,
                      }}>
                      {compactClockRange(entryStart, entryEnd)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderDailyView = () => {
    if (!activeColumn) {
      return (
        <SchoolersEmptyState
          testID="parent-timetable-empty"
          title="No timetable published"
          description="No timetable published for this week."
        />
      );
    }

    return (
      <View style={{gap: spacing.space3}}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.dayChipsRow}>
            {visibleColumns.map(column => {
              const isToday = isCurrentWeek && column.date === todayIso;
              const isActive = column.date === activeColumn.date;
              return (
                <Pressable
                  key={column.day}
                  testID={`parent-timetable-day-${column.day}`}
                  accessibilityRole="button"
                  accessibilityState={{selected: isActive}}
                  onPress={() => setActiveDay(column.date)}
                  style={[
                    styles.dayChip,
                    {
                      backgroundColor: isActive
                        ? colors.primary
                        : isToday
                        ? colors.primaryLight
                        : colors.neutral50,
                      borderColor: isActive
                        ? colors.primary
                        : colors.borderSoft,
                      borderRadius: radii.md,
                    },
                  ]}>
                  <Text
                    style={{
                      color: isActive ? colors.white : colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                    }}>
                    {column.day}
                  </Text>
                  <Text
                    style={{
                      color: isActive ? colors.white : colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    {shortDate(column.date)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {activeDayLessons.length === 0 && !activeColumn.isHoliday ? (
          <SchoolersEmptyState
            title="No timetable published"
            description="No timetable has been published for this class yet."
          />
        ) : activeDayLessons.length === 0 ? (
          <SchoolersEmptyState
            title="School closed"
            description={
              activeColumn.holidayName || 'The school is closed on this day.'
            }
          />
        ) : (
          <View style={{gap: spacing.space2}}>
            {activeColumn.isHoliday ? (
              <Text
                style={{
                  color: colors.warningText,
                  fontSize: typography.sizes.meta,
                }}>
                {activeColumn.holidayName || 'Holiday'} · showing scheduled extra
                classes only.
              </Text>
            ) : null}
            {activeDayLessons.map(lesson => {
              const hasSubject = Boolean(lesson.entry.subject_id);
              const isDone =
                hasSubject &&
                (lesson.date < todayIso ||
                  (lesson.date === todayIso &&
                    lesson.endMinutes <= nowMinutes));
              const isLive =
                hasSubject &&
                lesson.date === todayIso &&
                lesson.startMinutes <= nowMinutes &&
                nowMinutes < lesson.endMinutes;
              const isBreakSlot =
                !hasSubject && breakPeriodIds.has(lesson.periodId);
              const isUnassignedSlot = !hasSubject && !isBreakSlot;
              const state = isBreakSlot
                ? 'break'
                : isUnassignedSlot
                ? 'unassigned'
                : isLive
                ? 'live'
                : isDone
                ? 'done'
                : 'upcoming';
              const tone = hasSubject
                ? subjectTone(lesson.subjectId)
                : isBreakSlot
                ? {bg: colors.warningSurface, fg: colors.warningText}
                : {bg: colors.infoLight, fg: colors.infoDark};
              return (
                <View
                  key={lesson.key}
                  testID={`parent-timetable-daily-${lesson.key}`}
                  style={[
                    styles.dailyRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                    },
                  ]}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                      width: 98,
                    }}>
                    {compactClockRange(lesson.start, lesson.end)}
                  </Text>
                  <View
                    style={[
                      styles.subjectChip,
                      {
                        backgroundColor: tone.bg,
                        flex: 1,
                      },
                    ]}>
                    {hasSubject ? (
                      subjectIcon(lesson.subject, tone.fg, 13)
                    ) : isBreakSlot ? (
                      <Coffee size={13} color={tone.fg} />
                    ) : (
                      <Info size={13} color={tone.fg} />
                    )}
                    <Text
                      numberOfLines={1}
                      style={{
                        color: tone.fg,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                        marginLeft: 4,
                        flexShrink: 1,
                      }}>
                      {hasSubject
                        ? lesson.subject
                        : parentSlotTitle(lesson, breakPeriodIds)}
                    </Text>
                    {lesson.isHolidayOverride ? (
                      <Text
                        style={{
                          color: tone.fg,
                          fontSize: 9,
                          marginLeft: 4,
                          fontWeight: typography.weights.bold,
                        }}>
                        Extra
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      width: 86,
                      textAlign: 'right',
                    }}>
                    {lesson.teacher || '—'}
                  </Text>
                  <Text
                    style={{
                      color:
                        state === 'live'
                          ? colors.primary
                          : state === 'done'
                          ? colors.success
                          : state === 'break'
                          ? colors.warningText
                          : state === 'unassigned'
                          ? colors.infoDark
                          : colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.bold,
                      width: 68,
                      textAlign: 'right',
                    }}>
                    {state === 'break'
                      ? 'Break'
                      : state === 'unassigned'
                      ? 'Unassigned'
                      : state === 'live'
                      ? 'Now'
                      : state === 'done'
                      ? 'Done'
                      : 'Upcoming'}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}>
      {header}

      <WeekNavigator
        testID="parent-timetable-week"
        weekStart={weekStart}
        onChange={setWeekStart}
        isCurrentWeek={isCurrentWeek}
        dayCount={visibleColumns.length || 6}
        busy={weekLoading}
      />

      <View style={[styles.kpiGrid, {gap: spacing.space3}]}>
        <SchoolersCard style={styles.kpiCard} testID="parent-timetable-kpi-total">
          <View
            style={[
              styles.statIcon,
              {backgroundColor: colors.primaryLight},
            ]}>
            <Layers size={20} color={colors.primary} />
          </View>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space2,
            }}>
            Total Classes
          </Text>
          <Text
            testID="parent-timetable-kpi-total-value"
            style={{
              color: colors.text,
              fontSize: typography.sizes.xxl,
              fontWeight: typography.weights.bold,
            }}>
            {kpi.total}
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            {kpi.scope}
          </Text>
        </SchoolersCard>

        <SchoolersCard
          style={styles.kpiCard}
          testID="parent-timetable-kpi-completed">
          <View
            style={[
              styles.statIcon,
              {backgroundColor: colors.successLight},
            ]}>
            <Check size={20} color={colors.success} />
          </View>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space2,
            }}>
            Completed
          </Text>
          <Text
            testID="parent-timetable-kpi-completed-value"
            style={{
              color: colors.text,
              fontSize: typography.sizes.xxl,
              fontWeight: typography.weights.bold,
            }}>
            {kpi.completed}
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            ({kpi.completionPercent}%)
          </Text>
        </SchoolersCard>

        <SchoolersCard style={styles.kpiCard} testID="parent-timetable-kpi-next">
          <View
            style={[
              styles.statIcon,
              {backgroundColor: colors.infoLight},
            ]}>
            <Play size={18} color={colors.infoDark} />
          </View>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space2,
            }}>
            Next Class
          </Text>
          <Text
            testID="parent-timetable-kpi-next-value"
            numberOfLines={1}
            style={{
              color: colors.text,
              fontSize: typography.sizes.cardTitle,
              fontWeight: typography.weights.bold,
            }}>
            {nextLesson ? nextLesson.subject : '—'}
          </Text>
          <Text
            numberOfLines={2}
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            {nextLesson
              ? `${nextLesson.date === todayIso ? '' : `${nextLesson.day} `}${compactClockRange(
                  nextLesson.start,
                  nextLesson.end,
                )}`
              : 'No upcoming classes'}
          </Text>
        </SchoolersCard>

        <SchoolersCard style={styles.kpiCard} testID="parent-timetable-kpi-hours">
          <View
            style={[
              styles.statIcon,
              {backgroundColor: colors.warningSurface},
            ]}>
            <Clock3 size={20} color={colors.warning} />
          </View>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space2,
            }}>
            School Hours
          </Text>
          <Text
            testID="parent-timetable-kpi-hours-value"
            numberOfLines={2}
            style={{
              color: colors.text,
              fontSize: typography.sizes.cardTitle,
              fontWeight: typography.weights.bold,
            }}>
            {kpi.schoolStart && kpi.schoolEnd
              ? `${displayTime(kpi.schoolStart)} – ${displayTime(kpi.schoolEnd)}`
              : '—'}
          </Text>
          <Text
            numberOfLines={2}
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            {breakSummary}
          </Text>
        </SchoolersCard>
      </View>

      <SchoolersCard testID="parent-timetable-today">
        <PanelHead
          icon={<CalendarDays size={18} color={colors.primary} />}
          title="Today's Schedule"
          meta={formatTodayLabel(now)}
          action={
            <Text
              style={{
                color: colors.primary,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              {isCurrentWeek ? 'Today' : 'This week'}
            </Text>
          }
        />
        {renderTodaySection()}
      </SchoolersCard>

      <SchoolersCard>
        <View style={[styles.weeklyHead, {gap: spacing.space2}]}>
          <View style={styles.toggleRow}>
            <Pressable
              testID="parent-timetable-view-week"
              accessibilityRole="button"
              accessibilityState={{selected: view === 'week'}}
              onPress={() => setView('week')}
              style={[
                styles.toggleButton,
                {
                  backgroundColor:
                    view === 'week' ? colors.primary : colors.neutral50,
                  borderColor:
                    view === 'week' ? colors.primary : colors.borderSoft,
                  borderRadius: radii.md,
                },
              ]}>
              <Text
                style={{
                  color: view === 'week' ? colors.white : colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.semibold,
                }}>
                Weekly View
              </Text>
            </Pressable>
            <Pressable
              testID="parent-timetable-view-day"
              accessibilityRole="button"
              accessibilityState={{selected: view === 'day'}}
              onPress={() => setView('day')}
              style={[
                styles.toggleButton,
                {
                  backgroundColor:
                    view === 'day' ? colors.primary : colors.neutral50,
                  borderColor:
                    view === 'day' ? colors.primary : colors.borderSoft,
                  borderRadius: radii.md,
                },
              ]}>
              <Text
                style={{
                  color: view === 'day' ? colors.white : colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.semibold,
                }}>
                Daily View
              </Text>
            </Pressable>
          </View>
          <View style={styles.panelTitleRow}>
            <CalendarRange size={18} color={colors.primary} />
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
                marginLeft: 6,
              }}>
              {view === 'week' ? 'Weekly Timetable' : 'Daily Timetable'}
            </Text>
          </View>
        </View>

        {weekLoading ? (
          <SchoolersLoader label="Loading weekly timetable" />
        ) : weekError ? (
          <SchoolersErrorState
            testID="parent-timetable-error"
            title="Could not load the timetable"
            message={apiErrorMessage(weekQuery.error)}
            onRetry={() => {
              void weekQuery.refetch();
            }}
          />
        ) : !hasWeekContent ? (
          <SchoolersEmptyState
            testID="parent-timetable-empty"
            title="No timetable published"
            description="No timetable has been published for this class yet."
          />
        ) : view === 'week' ? (
          renderWeeklyGrid()
        ) : (
          renderDailyView()
        )}
      </SchoolersCard>

      <SchoolersCard testID="parent-timetable-upcoming">
        <PanelHead
          icon={<Clock3 size={18} color={colors.primary} />}
          title="Upcoming Classes"
          action={
            upcomingAll.length > 3 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAllUpcoming(value => !value)}>
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  {showAllUpcoming ? 'Show less' : 'View All'}
                </Text>
              </Pressable>
            ) : null
          }
        />
        {upcomingAll.length === 0 ? (
          <SchoolersEmptyState
            title="No upcoming classes"
            description="No upcoming classes scheduled."
          />
        ) : (
          <View style={{gap: spacing.space2}}>
            {visibleUpcoming.map(item => {
              const tone = subjectTone(item.subjectId);
              return (
                <View
                  key={item.key}
                  testID={`parent-timetable-upcoming-${item.key}`}
                  style={[styles.listItem, {gap: spacing.space2}]}>
                  <View
                    style={[
                      styles.listIcon,
                      {backgroundColor: tone.bg, borderRadius: radii.md},
                    ]}>
                    {subjectIcon(item.subject, tone.fg, 17)}
                  </View>
                  <View style={styles.listCopy}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {item.subject}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      {item.day}, {item.time}
                      {item.teacher ? ` · ${item.teacher}` : ''}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </SchoolersCard>

      <SchoolersCard testID="parent-timetable-updates">
        <PanelHead
          icon={<Megaphone size={18} color={colors.primary} />}
          title="Schedule Updates"
          action={
            scheduleUpdates.length > 2 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowAllUpdates(value => !value)}>
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  {showAllUpdates ? 'Show less' : 'View All'}
                </Text>
              </Pressable>
            ) : null
          }
        />
        {scheduleUpdates.length === 0 ? (
          <SchoolersEmptyState
            title="No schedule changes"
            description="No schedule changes for this week."
          />
        ) : (
          <View style={{gap: spacing.space2}}>
            {visibleUpdates.map(update => {
              const moved = update.type === 'moved';
              return (
                <View
                  key={update.key}
                  testID={`parent-timetable-update-${update.key}`}
                  style={[styles.listItem, {gap: spacing.space2}]}>
                  <View
                    style={[
                      styles.listIcon,
                      {
                        backgroundColor: moved
                          ? colors.successLight
                          : colors.infoLight,
                        borderRadius: radii.md,
                      },
                    ]}>
                    {moved ? (
                      <CalendarCheck2 size={17} color={colors.success} />
                    ) : (
                      <Info size={17} color={colors.infoDark} />
                    )}
                  </View>
                  <View style={styles.listCopy}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {update.title}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      {update.detail}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    {shortDate(update.date)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </SchoolersCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  header: {
    width: '100%',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  headerTitle: {
    fontWeight: '700',
  },
  headerControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerField: {
    flexGrow: 1,
    minWidth: 160,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionButton: {
    flexGrow: 1,
  },
  spinner: {
    marginTop: 24,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  kpiCard: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 140,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  panelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 12,
  },
  timelineMarker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  timelineBody: {
    flex: 1,
  },
  gridScroll: {
    marginHorizontal: -4,
  },
  gridRow: {
    flexDirection: 'row',
  },
  periodHeaderCell: {
    width: 82,
    padding: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  dayHeaderCell: {
    width: 112,
    padding: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  periodCell: {
    width: 82,
    padding: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  gridCell: {
    width: 112,
    minHeight: 54,
    padding: 5,
    borderWidth: 1,
    justifyContent: 'center',
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 4,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dayChip: {
    minWidth: 66,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  dailyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 8,
    flexWrap: 'wrap',
  },
  weeklyHead: {
    marginBottom: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCopy: {
    flex: 1,
  },
});

export default ParentTimetableScreen;
