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
  ArrowRight,
  BookMarked,
  BookOpen,
  Calculator,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coffee,
  Download,
  FlaskConical,
  Globe2,
  GraduationCap,
  Languages,
  Layers3,
  Monitor,
  Palette,
  Printer,
  RefreshCw,
  Timer,
  UsersRound,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersLoader,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import {formatHolidayDate} from '../utils';
import {
  useAcademicYears,
  useClassTimetableWeek,
  useClasses,
  useMyTeacherResponsibilities,
  usePeriods,
  useSubjects,
  useTeacherDay,
  useTeacherWeek,
  useTeachers,
} from '../hooks';
import {WeekNavigator} from '../components/WeekNavigator';
import type {
  AcademicYear,
  Period,
  SchoolClass,
  Subject,
  Teacher,
  TeacherPeriodRow,
  TeacherResponsibilities,
  TeacherTimetableEntry,
  TimetableAcademicEvent,
  TimetableEntry,
  TimetableStatus,
  WeekColumn,
} from '../types';
import {
  DAY_FULL_NAMES,
  addDaysIso,
  buildTeacherClassBreakdown,
  buildTeacherClassOptions,
  buildTeacherPeriodRows,
  buildTeacherSubjectBreakdown,
  buildTeacherTimeline,
  buildWeekColumns,
  computeTeacherWorkload,
  displayTime,
  entryDurationMinutes,
  formatDuration,
  inTeachingWeek,
  matchesTeacherFilters,
  mergeWeekColumns,
  minutesFromTime,
  percentShares,
  periodClock,
  periodDurationLabel,
  periodRowDuration,
  resolveEntryTimes,
  resolveTeacherEntryTimes,
  shortDate,
  startOfWeekIso,
  subjectToneIndex,
  teacherDailyCounts,
  teacherEntryClock,
  teacherEntryEffectiveDuration,
  teacherEntryStatus,
  teacherOwnedClassIds,
  toIsoDate,
  toTimeInput,
  visibleTeacherColumns,
  workingDaysLabel,
} from '../utils';

const EMPTY_SUBJECTS: Subject[] = [];
const EMPTY_PERIODS: Period[] = [];
const EMPTY_TEACHERS: Teacher[] = [];
const EMPTY_CLASSES: SchoolClass[] = [];
const EMPTY_YEARS: AcademicYear[] = [];
const CLOCK_TICK_MS = 30_000;

type TeacherTab = 'mine' | 'daily' | 'class' | 'workload';

const TABS: {id: TeacherTab; label: string}[] = [
  {id: 'mine', label: 'My Timetable'},
  {id: 'daily', label: 'Daily Schedule'},
  {id: 'class', label: 'Class Timetable'},
  {id: 'workload', label: 'Workload'},
];

const TAB_COPY: Record<TeacherTab, {title: string; subtitle: string}> = {
  mine: {
    title: 'My Timetable',
    subtitle: 'My weekly teaching schedule, classes and periods.',
  },
  daily: {
    title: 'Daily Schedule',
    subtitle: 'Your classes and activities for the selected day.',
  },
  class: {
    title: 'Class Timetable',
    subtitle: 'View the weekly timetable for one of your classes.',
  },
  workload: {
    title: 'Workload Overview',
    subtitle:
      'Your teaching load, hours and distribution across classes and subjects.',
  },
};

const SUBJECT_TONES = [
  {surface: '#e6f3fb', strong: '#3d9dc9', ink: '#14556f'},
  {surface: '#e5f6ed', strong: '#4caf7d', ink: '#1d6a43'},
  {surface: '#ebe7fb', strong: '#7b68d9', ink: '#46359b'},
  {surface: '#fdf1da', strong: '#d99a2b', ink: '#7a5300'},
  {surface: '#fde8ee', strong: '#db5f80', ink: '#8d2941'},
  {surface: '#e2f5f5', strong: '#39b0b7', ink: '#0d5a5f'},
  {surface: '#eaf6e3', strong: '#6aa84f', ink: '#3b6128'},
  {surface: '#eceffb', strong: '#5a6fd6', ink: '#2c3c91'},
  {surface: '#fdefe4', strong: '#d9823f', ink: '#7d4315'},
  {surface: '#eef2f5', strong: '#8497a4', ink: '#445866'},
];

function subjectTone(subjectId: number | null | undefined) {
  return SUBJECT_TONES[subjectToneIndex(subjectId) % SUBJECT_TONES.length];
}

function subjectIcon(
  name: string | null | undefined,
  color: string,
  size = 14,
) {
  const value = String(name || '').toLowerCase();
  if (value.includes('math')) return <Calculator size={size} color={color} />;
  if (
    value.includes('science') ||
    value.includes('physics') ||
    value.includes('chemistry') ||
    value.includes('biology')
  ) {
    return <FlaskConical size={size} color={color} />;
  }
  if (value.includes('english')) return <BookOpen size={size} color={color} />;
  if (value.includes('social')) return <Globe2 size={size} color={color} />;
  if (value.includes('hindi')) return <Languages size={size} color={color} />;
  if (value.includes('computer') || value.includes('ict')) {
    return <Monitor size={size} color={color} />;
  }
  if (value.includes('art')) return <Palette size={size} color={color} />;
  return <BookOpen size={size} color={color} />;
}

function statusTone(
  status: TimetableStatus | string,
  colors: ReturnType<typeof useTheme>['colors'],
) {
  switch (status) {
    case 'Current':
      return {bg: colors.primary, fg: colors.white};
    case 'Upcoming':
      return {bg: colors.infoLight, fg: colors.infoDark};
    case 'Earlier':
      return {bg: colors.successLight, fg: colors.successDark};
    case 'Holiday':
      return {bg: colors.warningSurface, fg: colors.warningText};
    case 'Scheduled':
      return {bg: colors.primaryLight, fg: colors.primary};
    default:
      return {bg: colors.neutral100, fg: colors.neutral700};
  }
}

function dayNameOf(code: string | null | undefined): string {
  if (!code) return '';
  return (
    DAY_FULL_NAMES[code as keyof typeof DAY_FULL_NAMES] || String(code)
  );
}

function isActiveLessonEntry(
  entry: TeacherTimetableEntry | null | undefined,
): entry is TeacherTimetableEntry {
  return Boolean(
    entry && entry.subject_id != null && entry.is_active_on_date !== false,
  );
}

export function TeacherTimetableScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();

  const [tab, setTab] = useState<TeacherTab>('mine');
  const [weekStart, setWeekStart] = useState(() => startOfWeekIso());
  const [day, setDay] = useState(() => toIsoDate(new Date()));
  const [now, setNow] = useState(() => new Date());
  const [subjectFilter, setSubjectFilter] = useState('');
  const [classSubjectFilter, setClassSubjectFilter] = useState('');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<{
    entry: TeacherTimetableEntry;
    events: TimetableAcademicEvent[];
  } | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const today = toIsoDate(now);
  const currentWeekStart = startOfWeekIso(now);
  const isCurrentWeek = weekStart === currentWeekStart;

  const weekQuery = useTeacherWeek(weekStart);
  const dayQuery = useTeacherDay(day, tab === 'daily');
  const responsibilitiesQuery = useMyTeacherResponsibilities();
  const subjectsQuery = useSubjects();
  const periodsQuery = usePeriods();
  const teachersQuery = useTeachers();
  const classesQuery = useClasses();
  const yearsQuery = useAcademicYears();

  const week = weekQuery.data ?? null;
  const dayData = dayQuery.data ?? null;
  const subjects = subjectsQuery.data ?? EMPTY_SUBJECTS;
  const periods = periodsQuery.data ?? EMPTY_PERIODS;
  const teachers = teachersQuery.data ?? EMPTY_TEACHERS;
  const classes = classesQuery.data ?? EMPTY_CLASSES;
  const years = yearsQuery.data ?? EMPTY_YEARS;
  const responsibilities: TeacherResponsibilities | undefined =
    responsibilitiesQuery.data;

  const subjectById = useMemo(
    () => new Map(subjects.map(item => [String(item.subject_id), item])),
    [subjects],
  );
  const teacherById = useMemo(
    () => new Map(teachers.map(item => [String(item.teacher_id), item.name])),
    [teachers],
  );
  const classNameById = useMemo(
    () => new Map(classes.map(item => [String(item.class_id), item.name])),
    [classes],
  );
  const periodById = useMemo(
    () => new Map(periods.map(item => [String(item.period_id), item])),
    [periods],
  );

  const subjectNameById = (id: number | null | undefined) => {
    if (id == null) return 'Unassigned';
    return subjectById.get(String(id))?.name || `Subject #${id}`;
  };
  const teacherNameById = (id: number | null | undefined) => {
    if (id == null) return 'Unassigned';
    return teacherById.get(String(id)) || `Teacher #${id}`;
  };
  const entrySubject = (entry: TeacherTimetableEntry | null | undefined) =>
    entry?.subject_name || subjectNameById(entry?.subject_id);
  const entryTeacher = (entry: TeacherTimetableEntry | null | undefined) =>
    entry?.teacher_name || teacherNameById(entry?.teacher_id);
  const classNameFor = (entry: {
    class_id?: number | null;
    class_name?: string | null;
  }) => {
    if (entry?.class_name) return entry.class_name;
    if (entry?.class_id == null) return 'Unassigned';
    return (
      classNameById.get(String(entry.class_id)) ||
      `Class #${entry.class_id}`
    );
  };
  const periodNumberFor = (entry: {
    period_id?: number | null;
    period_no?: number | null;
  }) =>
    entry?.period_no ??
    (entry?.period_id != null
      ? periodById.get(String(entry.period_id))?.period_no ?? null
      : null);

  const ownedIds = useMemo(
    () => teacherOwnedClassIds(responsibilities),
    [responsibilities],
  );
  const authorizedClassOptions = useMemo(
    () =>
      buildTeacherClassOptions(classes, ownedIds)
        .filter(option => option.owns)
        .map(option => ({
          class_id: option.class_id,
          name:
            classNameById.get(String(option.class_id)) ||
            `Class #${option.class_id}`,
        })),
    [classes, ownedIds, classNameById],
  );
  const authorizedClassIds = useMemo(
    () => authorizedClassOptions.map(option => option.class_id),
    [authorizedClassOptions],
  );

  useEffect(() => {
    if (!authorizedClassIds.length) {
      if (selectedClassId != null) setSelectedClassId(null);
      return;
    }
    if (selectedClassId != null && authorizedClassIds.includes(selectedClassId)) {
      return;
    }
    setSelectedClassId(authorizedClassIds[0]);
  }, [authorizedClassIds, selectedClassId]);

  const classWeekQuery = useClassTimetableWeek(
    selectedClassId,
    weekStart,
    tab === 'class' && selectedClassId != null,
  );
  const classWeek = classWeekQuery.data ?? null;

  const academicYearLabel = useMemo(() => {
    const inSession = (item: AcademicYear) =>
      !item.start_date || !item.end_date
        ? Boolean(item.is_active)
        : item.start_date <= today && today <= item.end_date;
    const active =
      years.find(item => item.is_active && inSession(item)) ||
      years.find(inSession);
    return active?.name || '';
  }, [years, today]);

  // ---- Week (mine + workload) ---------------------------------------------
  const weekEntries = useMemo(
    () => (week?.days || []).flatMap(item => item.entries || []),
    [week],
  );
  const weekColumns = useMemo(
    () =>
      mergeWeekColumns<TeacherTimetableEntry>(
        buildWeekColumns<TeacherTimetableEntry>(weekStart),
        week,
      ),
    [weekStart, week],
  );
  const visibleColumns = useMemo(
    () => visibleTeacherColumns(weekColumns),
    [weekColumns],
  );
  const eventsByDate = useMemo(() => {
    const map = new Map<string, TimetableAcademicEvent[]>();
    (week?.days || []).forEach(weekDay => {
      if (!weekDay?.date) return;
      map.set(weekDay.date, weekDay.academic_events || []);
    });
    return map;
  }, [week]);
  const periodRows = useMemo(
    () => buildTeacherPeriodRows(periods, weekEntries),
    [periods, weekEntries],
  );

  const allTeacherEntryByCell = useMemo(() => {
    const map = new Map<string, TeacherTimetableEntry>();
    weekEntries.forEach(entry => {
      map.set(`${entry.day_of_week}|${entry.period_id}`, entry);
    });
    return map;
  }, [weekEntries]);

  const subjectOptions = useMemo(() => {
    const byId = new Map<string, string>();
    weekEntries.forEach(entry => {
      if (entry.subject_id == null) return;
      byId.set(String(entry.subject_id), entrySubject(entry));
    });
    return [...byId.entries()]
      .map(([id, name]) => ({id, name}))
      .sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekEntries, subjectById]);

  const filteredEntryByCell = useMemo(() => {
    const map = new Map<string, TeacherTimetableEntry>();
    weekEntries.forEach(entry => {
      if (
        matchesTeacherFilters(entry, {
          subjectId: subjectFilter,
          query,
          subjectName: entrySubject(entry),
          teacherName: entryTeacher(entry),
        })
      ) {
        map.set(`${entry.day_of_week}|${entry.period_id}`, entry);
      }
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekEntries, subjectFilter, query, subjectById, teacherById]);

  const filteredWeek = useMemo(
    () =>
      week
        ? {...week, days: (week.days || []).filter(inTeachingWeek)}
        : week,
    [week],
  );
  const workload = useMemo(
    () => computeTeacherWorkload(filteredWeek, periods),
    [filteredWeek, periods],
  );
  const subjectBreakdown = useMemo(
    () =>
      buildTeacherSubjectBreakdown(weekEntries, id => subjectNameById(id)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weekEntries, subjectById],
  );
  const classBreakdown = useMemo(
    () =>
      buildTeacherClassBreakdown(weekEntries, entry => classNameFor(entry)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weekEntries, classNameById],
  );

  // ---- Daily --------------------------------------------------------------
  const dayRows = useMemo(
    () => buildTeacherPeriodRows(periods, dayData?.entries || []),
    [periods, dayData],
  );
  const dayTimeline = useMemo(
    () => buildTeacherTimeline(dayData, dayRows, now),
    [dayData, dayRows, now],
  );
  const dailyCounts = useMemo(
    () => teacherDailyCounts(dayTimeline),
    [dayTimeline],
  );
  const dailyActiveItems = useMemo(
    () =>
      dayTimeline.filter(
        item =>
          item.entry != null &&
          item.entry.subject_id != null &&
          item.entry.is_active_on_date !== false,
      ),
    [dayTimeline],
  );
  const dailyAssigned = useMemo(
    () =>
      dailyActiveItems
        .map(item => item.entry)
        .filter((entry): entry is TeacherTimetableEntry => Boolean(entry)),
    [dailyActiveItems],
  );
  const dailyTotalMinutes = useMemo(
    () =>
      dailyActiveItems.reduce(
        (total, item) =>
          total + teacherEntryEffectiveDuration(item.entry, item.row),
        0,
      ),
    [dailyActiveItems],
  );
  const nextDailyItem = useMemo(() => {
    const current = dayTimeline.find(item => item.status === 'Current');
    if (current) return current;
    const upcoming = dayTimeline.filter(
      item => item.status === 'Upcoming' && item.entry,
    );
    if (!upcoming.length) return null;
    return [...upcoming].sort((a, b) => {
      const [aStart] = resolveTeacherEntryTimes(a.entry, a.row);
      const [bStart] = resolveTeacherEntryTimes(b.entry, b.row);
      const aMinutes = minutesFromTime(aStart) ?? Number.MAX_SAFE_INTEGER;
      const bMinutes = minutesFromTime(bStart) ?? Number.MAX_SAFE_INTEGER;
      return aMinutes - bMinutes;
    })[0];
  }, [dayTimeline]);
  const dailyClassGroups = useMemo(() => {
    const map = new Map<
      string,
      {id: string; name: string; count: number}
    >();
    dayTimeline.forEach(item => {
      if (!isActiveLessonEntry(item.entry)) return;
      const key =
        item.entry.class_id != null
          ? String(item.entry.class_id)
          : 'unassigned';
      const existing = map.get(key) || {
        id: key,
        name: classNameFor(item.entry),
        count: 0,
      };
      existing.count += 1;
      map.set(key, existing);
    });
    return [...map.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayTimeline, classNameById]);

  // ---- Class --------------------------------------------------------------
  const classEntries = useMemo(
    () => (classWeek?.days || []).flatMap(item => item.entries || []),
    [classWeek],
  );
  const classColumns = useMemo(
    () =>
      visibleTeacherColumns(
        mergeWeekColumns(buildWeekColumns(weekStart), classWeek),
      ),
    [weekStart, classWeek],
  );
  // The visible range follows the active timetable. Span to the last visible
  // date rather than counting columns so a Mon–Fri + Sunday week reports 7.
  const activeWeekSpan = useMemo(() => {
    const columns = tab === 'class' ? classColumns : visibleColumns;
    const dates = columns
      .map(column => column.date)
      .filter(Boolean)
      .sort();
    if (!dates.length) return 6;
    const [startYear, startMonth, startDay] = String(weekStart)
      .split('-')
      .map(Number);
    const [endYear, endMonth, endDay] = String(dates[dates.length - 1])
      .split('-')
      .map(Number);
    if (
      !startYear ||
      !startMonth ||
      !startDay ||
      !endYear ||
      !endMonth ||
      !endDay
    ) {
      return 6;
    }
    const startMs = Date.UTC(startYear, startMonth - 1, startDay);
    const endMs = Date.UTC(endYear, endMonth - 1, endDay);
    const span = Math.round((endMs - startMs) / 86_400_000) + 1;
    return span >= 1 ? Math.min(span, 7) : 6;
  }, [tab, classColumns, visibleColumns, weekStart]);
  const classSubjectOptions = useMemo(() => {
    const byId = new Map<string, string>();
    classEntries.forEach(entry => {
      if (entry.subject_id == null) return;
      byId.set(String(entry.subject_id), subjectNameById(entry.subject_id));
    });
    return [...byId.entries()]
      .map(([id, name]) => ({id, name}))
      .sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classEntries, subjectById]);

  const selectedClass =
    classes.find(item => item.class_id === selectedClassId) ?? null;

  const classEntryAsTeacherEntry = (
    entry: TimetableEntry,
    column?: WeekColumn<TimetableEntry>,
  ): TeacherTimetableEntry => {
    const [resolvedStart, resolvedEnd] = resolveEntryTimes(entry, periodById);
    return {
      entry_id: entry.entry_id,
      school_id: entry.school_id,
      class_id: entry.class_id,
      class_name:
        selectedClass?.name ||
        classNameById.get(String(entry.class_id)) ||
        null,
      subject_id: entry.subject_id,
      subject_name: entry.subject_id
        ? subjectNameById(entry.subject_id)
        : null,
      teacher_id: entry.teacher_id,
      teacher_name: entry.teacher_id
        ? teacherNameById(entry.teacher_id)
        : null,
      period_id: entry.period_id,
      period_no: periodNumberFor(entry),
      period_start_time: resolvedStart || entry.period_start_time,
      period_end_time: resolvedEnd || entry.period_end_time,
      day_of_week: entry.day_of_week,
      date: column?.date || today,
      is_holiday_override: entry.is_holiday_override,
      is_active_on_date: !(column?.isHoliday && !entry.is_holiday_override),
    };
  };

  // ---- Stats --------------------------------------------------------------
  const myStats = [
    {
      key: 'periods',
      label: 'Total periods',
      value: workload.teachingPeriods,
      icon: <Layers3 size={18} color={colors.primary} />,
      tone: colors.primaryLight,
    },
    {
      key: 'hours',
      label: 'Teaching hours',
      value: workload.hoursLabel,
      icon: <Timer size={18} color={colors.success} />,
      tone: colors.successLight,
    },
    {
      key: 'classes',
      label: 'Classes',
      value: workload.classes,
      icon: <UsersRound size={18} color={colors.infoDark} />,
      tone: colors.infoLight,
    },
    {
      key: 'subjects',
      label: 'Subjects',
      value: workload.subjects,
      icon: <BookMarked size={18} color={colors.warning} />,
      tone: colors.warningSurface,
    },
    {
      key: 'days',
      label: 'Working days',
      value: workingDaysLabel(week?.days),
      icon: <CalendarRange size={18} color={colors.primary} />,
      tone: colors.neutral100,
    },
  ];

  const dayStats = dayData
    ? [
        {
          key: 'total',
          label: 'Total periods',
          value: dailyAssigned.length,
          icon: <Layers3 size={18} color={colors.primary} />,
          tone: colors.primaryLight,
        },
        {
          key: 'current',
          label: 'Current',
          value: dailyCounts.current,
          icon: <Clock3 size={18} color={colors.primary} />,
          tone: colors.infoLight,
        },
        {
          key: 'upcoming',
          label: 'Upcoming',
          value: dailyCounts.upcoming,
          icon: <ArrowRight size={18} color={colors.infoDark} />,
          tone: colors.infoLight,
        },
        {
          key: 'earlier',
          label: 'Earlier',
          value: dailyCounts.earlier,
          icon: <CalendarCheck2 size={18} color={colors.success} />,
          tone: colors.successLight,
        },
        {
          key: 'free',
          label: 'Free periods',
          value: dailyCounts.free,
          icon: <Coffee size={18} color={colors.warning} />,
          tone: colors.warningSurface,
        },
      ]
    : null;

  const classStats = classWeek
    ? [
        {
          key: 'periods',
          label: 'Scheduled periods',
          value: classEntries.filter(entry => entry.subject_id != null).length,
          icon: <Layers3 size={18} color={colors.primary} />,
          tone: colors.primaryLight,
        },
        {
          key: 'subjects',
          label: 'Subjects',
          value: classSubjectOptions.length,
          icon: <BookMarked size={18} color={colors.warning} />,
          tone: colors.warningSurface,
        },
        {
          key: 'teachers',
          label: 'Teachers',
          value: new Set(
            classEntries
              .filter(entry => entry.teacher_id != null)
              .map(entry => String(entry.teacher_id)),
          ).size,
          icon: <GraduationCap size={18} color={colors.infoDark} />,
          tone: colors.infoLight,
        },
        {
          key: 'duration',
          label: 'Period duration',
          value: periodDurationLabel(periods),
          icon: <Timer size={18} color={colors.success} />,
          tone: colors.successLight,
        },
        {
          key: 'days',
          label: 'Working days',
          value: workingDaysLabel(classWeek?.days),
          icon: <CalendarRange size={18} color={colors.primary} />,
          tone: colors.neutral100,
        },
      ]
    : null;

  const workloadStats = [
    {
      key: 'periods',
      label: 'Weekly teaching periods',
      value: workload.teachingPeriods,
      icon: <CalendarCheck2 size={18} color={colors.primary} />,
      tone: colors.primaryLight,
    },
    {
      key: 'hours',
      label: 'Scheduled teaching hours',
      value: workload.hoursLabel,
      icon: <Timer size={18} color={colors.success} />,
      tone: colors.successLight,
    },
    {
      key: 'classes',
      label: 'Assigned classes',
      value: workload.classes,
      icon: <UsersRound size={18} color={colors.infoDark} />,
      tone: colors.infoLight,
    },
    {
      key: 'subjects',
      label: 'Assigned subjects',
      value: workload.subjects,
      icon: <BookMarked size={18} color={colors.warning} />,
      tone: colors.warningSurface,
    },
    {
      key: 'free',
      label: 'Free periods',
      value: workload.freePeriods,
      icon: <Coffee size={18} color={colors.warning} />,
      tone: colors.warningSurface,
    },
  ];

  const summaryStats =
    tab === 'mine'
      ? week
        ? myStats
        : null
      : tab === 'daily'
      ? dayStats
      : tab === 'class'
      ? classStats
      : week
      ? workloadStats
      : null;

  const heroCopy = TAB_COPY[tab];

  const openEntry = (
    entry: TeacherTimetableEntry,
    events: TimetableAcademicEvent[] = [],
    row?: TeacherPeriodRow | null,
  ) => {
    let effective = entry;
    if (row) {
      const [start, end] = resolveTeacherEntryTimes(entry, row);
      effective = {
        ...entry,
        period_start_time: start || entry.period_start_time,
        period_end_time: end || entry.period_end_time,
      };
    }
    setDetail({entry: effective, events});
  };

  const refresh = () => {
    void weekQuery.refetch();
    if (tab === 'daily') void dayQuery.refetch();
    if (tab === 'class') void classWeekQuery.refetch();
    void responsibilitiesQuery.refetch();
    void subjectsQuery.refetch();
    void periodsQuery.refetch();
    void teachersQuery.refetch();
    void classesQuery.refetch();
    void yearsQuery.refetch();
  };

  const renderGridCell = (
    column: WeekColumn<TeacherTimetableEntry>,
    row: TeacherPeriodRow,
  ) => {
    const entry = filteredEntryByCell.get(
      `${column.day}|${row.period_id}`,
    );
    const assignedEntry = allTeacherEntryByCell.get(
      `${column.day}|${row.period_id}`,
    );
    const isToday = column.date === today;

    if (!entry) {
      return (
        <View
          key={column.day}
          testID={`teacher-timetable-cell-${column.day}-${row.period_id}`}
          style={[
            styles.gridCell,
            {
              backgroundColor: isToday
                ? colors.primaryLight
                : colors.card,
              borderColor: colors.borderSoft,
            },
          ]}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            {assignedEntry
              ? assignedEntry.is_active_on_date === false
                ? 'Holiday'
                : 'Filtered out'
              : 'Free'}
          </Text>
          {column.isHoliday ? (
            <Text
              style={{
                color: colors.warningText,
                fontSize: 10,
                marginTop: 2,
              }}>
              {column.holidayName || 'Holiday'}
            </Text>
          ) : null}
        </View>
      );
    }

    const subject = entrySubject(entry);
    const tone = subjectTone(entry.subject_id);
    const status = teacherEntryStatus(entry, now);
    const paused = entry.is_active_on_date === false;
    const effectiveClock = teacherEntryClock(entry, row);
    const rowClock = periodClock(row);
    const showsChangedTime =
      Boolean(effectiveClock) && effectiveClock !== rowClock;
    return (
      <View
        key={column.day}
        testID={`teacher-timetable-cell-${column.day}-${row.period_id}`}
        style={[
          styles.gridCell,
          {
            backgroundColor: isToday ? colors.primaryLight : colors.card,
            borderColor: colors.borderSoft,
            opacity: paused ? 0.55 : 1,
          },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${subject}, ${classNameFor(entry)}, ${status}`}
          onPress={() =>
            openEntry(entry, eventsByDate.get(column.date) || [], row)
          }>
          <View
            style={[
              styles.entryCard,
              {
                backgroundColor: tone.surface,
                borderColor: status === 'Current' ? tone.strong : 'transparent',
              },
            ]}>
            <View style={styles.entryRow}>
              {subjectIcon(subject, tone.ink, 13)}
              <Text
                numberOfLines={2}
                style={{
                  color: tone.ink,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                  marginLeft: 4,
                  flexShrink: 1,
                }}>
                {subject}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={{
                color: tone.ink,
                fontSize: 10,
                opacity: 0.85,
                marginTop: 2,
              }}>
              {classNameFor(entry)}
            </Text>
            {showsChangedTime ? (
              <Text
                testID={`teacher-timetable-cell-${column.day}-${row.period_id}-time`}
                style={{
                  color: tone.ink,
                  fontSize: 9,
                  opacity: 0.85,
                  marginTop: 2,
                }}>
                {effectiveClock}
              </Text>
            ) : null}
            {status === 'Current' ? (
              <Text
                style={{
                  color: colors.primary,
                  fontSize: 9,
                  fontWeight: typography.weights.bold,
                  marginTop: 2,
                }}>
                Current
              </Text>
            ) : null}
          </View>
        </Pressable>
        {column.isHoliday ? (
          <Text
            style={{
              color: colors.warningText,
              fontSize: 10,
              marginTop: 2,
            }}>
            {column.holidayName || 'Holiday'}
          </Text>
        ) : null}
      </View>
    );
  };

  const renderMinePanel = () => {
    if (weekQuery.isError) {
      return (
        <SchoolersErrorState
          testID="teacher-timetable-error"
          title="Could not load your timetable"
          message={apiErrorMessage(weekQuery.error)}
          onRetry={() => {
            void weekQuery.refetch();
          }}
        />
      );
    }
    if (weekQuery.isLoading || !week) {
      return (
        <SchoolersLoader
          testID="teacher-timetable-loading"
          label="Loading your timetable..."
        />
      );
    }
    if (!periodRows.length || !weekEntries.length) {
      return (
        <SchoolersEmptyState
          testID="teacher-timetable-empty"
          icon={<CalendarDays size={26} color={colors.primary} />}
          title="No timetable entries yet"
          description="No timetable entries yet."
        />
      );
    }

    return (
      <View style={{gap: spacing.space3}}>
        <View style={styles.filterRow}>
          <SchoolersSearchBar
            testID="teacher-timetable-search"
            value={query}
            onChangeText={setQuery}
            placeholder="Search subject, class or teacher"
            containerStyle={styles.searchInput}
          />
          <SchoolersDropdown
            testID="teacher-timetable-subject-filter"
            value={subjectFilter}
            options={[
              {value: '', label: 'All subjects'},
              ...subjectOptions.map(option => ({
                value: option.id,
                label: option.name,
              })),
            ]}
            onChange={setSubjectFilter}
            placeholder="All subjects"
            containerStyle={styles.filterField}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View testID="teacher-timetable-grid">
            <View style={styles.gridRow}>
              <View
                style={[
                  styles.periodHeaderCell,
                  {
                    backgroundColor: colors.neutral50,
                    borderColor: colors.borderSoft,
                  },
                ]}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Period / Time
                </Text>
              </View>
              {visibleColumns.map(column => {
                const isToday = column.date === today;
                return (
                  <View
                    key={column.day}
                    testID={`teacher-timetable-day-${column.day}`}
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
              <View key={row.period_id} style={styles.gridRow}>
                <View
                  style={[
                    styles.periodCell,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderSoft,
                    },
                  ]}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.bold,
                    }}>
                    {row.period_no != null ? `P${row.period_no}` : 'P–'}
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    {periodClock(row)}
                  </Text>
                </View>
                {visibleColumns.map(column =>
                  renderGridCell(column, row),
                )}
              </View>
            ))}
          </View>
        </ScrollView>

        {subjectOptions.length ? (
          <View
            testID="teacher-timetable-legend"
            style={styles.legendRow}>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              Subject legend
            </Text>
            {subjectOptions.map(option => {
              const tone = subjectTone(Number(option.id));
              return (
                <View key={option.id} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      {backgroundColor: tone.strong},
                    ]}
                  />
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.meta,
                    }}>
                    {option.name}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    );
  };

  const renderDailyPanel = () => {
    if (dayQuery.isError) {
      return (
        <SchoolersErrorState
          testID="teacher-timetable-error"
          title="Could not load your day"
          message={apiErrorMessage(dayQuery.error)}
          onRetry={() => {
            void dayQuery.refetch();
          }}
        />
      );
    }
    if (dayQuery.isLoading || !dayData) {
      return (
        <SchoolersLoader
          testID="teacher-timetable-loading"
          label="Loading your day..."
        />
      );
    }

    const dayLabel =
      dayNameOf(dayData.day_of_week) || dayData.day_of_week || 'Selected day';
    const nextTone = nextDailyItem?.entry
      ? subjectTone(nextDailyItem.entry.subject_id)
      : null;

    return (
      <View style={{gap: spacing.space3}}>
        <View style={styles.dayHeading}>
          <View style={{flex: 1}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
              }}>
              {dayLabel}
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              {formatHolidayDate(dayData.date || today)}
            </Text>
          </View>
          {dayData.is_holiday ? (
            <SchoolersBadge
              label={dayData.holiday_name || 'Holiday'}
              tone="warning"
            />
          ) : null}
        </View>

        {dayData.academic_events?.length ? (
          <View style={styles.eventRow}>
            {dayData.academic_events.map(event => (
              <SchoolersBadge
                key={event.event_id}
                label={event.title}
                tone="info"
              />
            ))}
          </View>
        ) : null}

        {!dayRows.length ? (
          <SchoolersEmptyState
            testID="teacher-timetable-empty"
            title="No periods configured"
            description="No periods are configured for this day."
          />
        ) : (
          <View style={{gap: spacing.space2}}>
            {dayTimeline.map(({row, entry, status}) => {
              const tone = statusTone(status, colors);
              const subject = entry ? entrySubject(entry) : '';
              const subjTone = entry ? subjectTone(entry.subject_id) : null;
              const clock = entry
                ? teacherEntryClock(entry, row) || periodClock(row)
                : periodClock(row);
              const duration = entry
                ? teacherEntryEffectiveDuration(entry, row) ||
                  periodRowDuration(row)
                : periodRowDuration(row);
              return (
                <View
                  key={row.period_id}
                  testID={`teacher-timetable-day-row-${row.period_id}`}
                  style={[
                    styles.timelineRow,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                    },
                  ]}>
                  <View style={styles.timelineTime}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {clock}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: 10,
                      }}>
                      {duration
                        ? formatDuration(duration)
                        : 'Time not configured'}
                    </Text>
                  </View>
                  <View style={{flex: 1}}>
                    {entry && subjTone ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          openEntry(
                            entry,
                            dayData.academic_events || [],
                            row,
                          )
                        }
                        style={[
                          styles.dailyEntryCard,
                          {
                            backgroundColor: subjTone.surface,
                            borderColor: 'transparent',
                          },
                        ]}>
                        <View style={styles.entryRow}>
                          {subjectIcon(subject, subjTone.ink, 14)}
                          <Text
                            style={{
                              color: subjTone.ink,
                              fontSize: typography.sizes.sm,
                              fontWeight: typography.weights.semibold,
                              marginLeft: 5,
                              flexShrink: 1,
                            }}>
                            {subject}
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: subjTone.ink,
                            fontSize: typography.sizes.meta,
                            opacity: 0.85,
                          }}>
                          {classNameFor(entry)}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.sm,
                        }}>
                        {dayData.is_holiday ? 'Holiday' : 'Free Period'}
                      </Text>
                    )}
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      {backgroundColor: tone.bg, borderRadius: radii.full},
                    ]}>
                    <Text
                      style={{
                        color: tone.fg,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.bold,
                      }}>
                      {status}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <SchoolersCard title="Today's summary">
          {nextDailyItem?.entry && nextTone ? (
            <View
              style={{
                marginBottom: spacing.space3,
                gap: 2,
              }}>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                }}>
                {nextDailyItem.status === 'Current'
                  ? 'Current period'
                  : 'Next period'}
              </Text>
              <Text
                style={{
                  color: nextTone.ink,
                  fontSize: typography.sizes.body,
                  fontWeight: typography.weights.bold,
                }}>
                {entrySubject(nextDailyItem.entry)}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                {classNameFor(nextDailyItem.entry)} ·{' '}
                {teacherEntryClock(
                  nextDailyItem.entry,
                  nextDailyItem.row,
                ) || periodClock(nextDailyItem.row)}
              </Text>
            </View>
          ) : (
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                marginBottom: spacing.space2,
              }}>
              No upcoming period today.
            </Text>
          )}
          <InfoList>
            <InfoRow label="Teaching periods" value={dailyAssigned.length} />
            <InfoRow label="Free periods" value={dailyCounts.free} />
            <InfoRow
              label="Total teaching time"
              value={formatDuration(dailyTotalMinutes)}
            />
          </InfoList>
          <View style={{marginTop: spacing.space3, gap: 6}}>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              Today's classes
            </Text>
            {dailyClassGroups.length ? (
              dailyClassGroups.map(group => (
                <View
                  key={group.id}
                  style={styles.classGroupRow}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      flex: 1,
                    }}>
                    {group.name}
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                    }}>
                    {group.count}
                  </Text>
                </View>
              ))
            ) : (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                No classes scheduled.
              </Text>
            )}
          </View>
        </SchoolersCard>
      </View>
    );
  };

  const renderClassPanel = () => {
    const header = (
      <View style={styles.filterRow}>
        <SchoolersDropdown
          testID="teacher-timetable-class-select"
          label="Class"
          value={selectedClassId != null ? String(selectedClassId) : ''}
          options={authorizedClassOptions.map(option => ({
            value: String(option.class_id),
            label: option.name,
          }))}
          onChange={value => {
            setSelectedClassId(Number(value));
            setClassSubjectFilter('');
          }}
          placeholder={
            authorizedClassOptions.length
              ? 'Select class'
              : 'No classes available'
          }
          disabled={!authorizedClassOptions.length}
          containerStyle={styles.filterField}
        />
        {classSubjectOptions.length ? (
          <SchoolersDropdown
            testID="teacher-timetable-class-subject-filter"
            label="Subject"
            value={classSubjectFilter}
            options={[
              {value: '', label: 'All subjects'},
              ...classSubjectOptions.map(option => ({
                value: option.id,
                label: option.name,
              })),
            ]}
            onChange={setClassSubjectFilter}
            placeholder="All subjects"
            containerStyle={styles.filterField}
          />
        ) : null}
      </View>
    );

    const classScopeError =
      responsibilitiesQuery.error || classesQuery.error || null;
    if (classScopeError) {
      return (
        <View style={{gap: spacing.space3}}>
          {header}
          <SchoolersErrorState
            testID="teacher-timetable-error"
            title="Could not load your classes"
            message={apiErrorMessage(classScopeError)}
            onRetry={() => {
              void responsibilitiesQuery.refetch();
              void classesQuery.refetch();
            }}
          />
        </View>
      );
    }
    if (
      responsibilitiesQuery.isLoading ||
      classesQuery.isLoading ||
      !responsibilitiesQuery.isSuccess ||
      !classesQuery.isSuccess
    ) {
      return (
        <View style={{gap: spacing.space3}}>
          {header}
          <SchoolersLoader
            testID="teacher-timetable-loading"
            label="Loading your classes..."
          />
        </View>
      );
    }

    if (!authorizedClassIds.length) {
      return (
        <View style={{gap: spacing.space3}}>
          {header}
          <SchoolersEmptyState
            testID="teacher-timetable-empty"
            title="No class selected"
            description="Select one of your classes to view its timetable."
          />
        </View>
      );
    }

    if (classWeekQuery.isError) {
      return (
        <View style={{gap: spacing.space3}}>
          {header}
          <SchoolersErrorState
            testID="teacher-timetable-error"
            title="Could not load the class timetable"
            message={apiErrorMessage(classWeekQuery.error)}
            onRetry={() => {
              void classWeekQuery.refetch();
            }}
          />
        </View>
      );
    }
    if (classWeekQuery.isLoading || !classWeek) {
      return (
        <View style={{gap: spacing.space3}}>
          {header}
          <SchoolersLoader
            testID="teacher-timetable-loading"
            label="Loading class timetable..."
          />
        </View>
      );
    }
    if (!classEntries.length) {
      return (
        <View style={{gap: spacing.space3}}>
          {header}
          <SchoolersEmptyState
            testID="teacher-timetable-empty"
            title="No timetable entries"
            description="No timetable entries for this class yet."
          />
        </View>
      );
    }

    return (
      <View style={{gap: spacing.space3}}>
        {header}
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View testID="teacher-timetable-class-grid" style={styles.classDayRow}>
            {classColumns.map(column => {
              const visibleEntries = column.entries.filter(entry =>
                matchesTeacherFilters(
                  classEntryAsTeacherEntry(entry, column),
                  {
                    subjectId: classSubjectFilter,
                    subjectName: entry.subject_id
                      ? subjectNameById(entry.subject_id)
                      : '',
                  },
                ),
              );
              const isToday = column.date === today;
              return (
                <View
                  key={column.day}
                  testID={`teacher-timetable-class-day-${column.day}`}
                  style={[
                    styles.classDayColumn,
                    {
                      backgroundColor: colors.neutral50,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                    },
                  ]}>
                  <View
                    style={[
                      styles.classDayHead,
                      {
                        backgroundColor: isToday
                          ? colors.primaryLight
                          : colors.neutral100,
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
                  {column.isHoliday ? (
                    <Text
                      style={{
                        color: colors.warningText,
                        fontSize: typography.sizes.meta,
                        padding: 6,
                      }}>
                      {column.holidayName || 'Holiday'}
                    </Text>
                  ) : null}
                  {!column.entries.length ? (
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        padding: 8,
                      }}>
                      Free
                    </Text>
                  ) : null}
                  {column.entries.map(entry => {
                    const detailEntry = classEntryAsTeacherEntry(
                      entry,
                      column,
                    );
                    const subject = entry.subject_id
                      ? subjectNameById(entry.subject_id)
                      : 'Free';
                    if (entry.subject_id == null) {
                      return (
                        <Text
                          key={entry.entry_id}
                          testID={`teacher-timetable-cell-${column.day}-${entry.period_id}`}
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                            padding: 8,
                          }}>
                          Free
                        </Text>
                      );
                    }
                    const isFilteredOut = !visibleEntries.includes(entry);
                    const tone = subjectTone(entry.subject_id);
                    return (
                      <Pressable
                        key={entry.entry_id}
                        testID={`teacher-timetable-cell-${column.day}-${entry.period_id}`}
                        accessibilityRole="button"
                        onPress={() => openEntry(detailEntry)}
                        style={[
                          styles.classEntryCard,
                          {
                            backgroundColor: tone.surface,
                            opacity: isFilteredOut ? 0.35 : 1,
                          },
                        ]}>
                        <View style={styles.entryRow}>
                          {subjectIcon(subject, tone.ink, 13)}
                          <Text
                            numberOfLines={2}
                            style={{
                              color: tone.ink,
                              fontSize: typography.sizes.meta,
                              fontWeight: typography.weights.semibold,
                              marginLeft: 4,
                              flexShrink: 1,
                            }}>
                            {subject}
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: tone.ink,
                            fontSize: 10,
                            marginTop: 2,
                          }}>
                          {periodNumberFor(entry) != null
                            ? `P${periodNumberFor(entry)} · `
                            : ''}
                          {detailEntry.period_start_time &&
                          detailEntry.period_end_time
                            ? `${toTimeInput(
                                detailEntry.period_start_time,
                              )} – ${toTimeInput(detailEntry.period_end_time)}`
                            : ''}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            color: tone.ink,
                            fontSize: 10,
                            opacity: 0.85,
                          }}>
                          {entry.teacher_id
                            ? teacherNameById(entry.teacher_id)
                            : 'Unassigned'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </ScrollView>

        {classSubjectOptions.length ? (
          <View style={styles.legendRow}>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              Subject colours
            </Text>
            {classSubjectOptions.map(option => {
              const tone = subjectTone(Number(option.id));
              return (
                <View key={option.id} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      {backgroundColor: tone.strong},
                    ]}
                  />
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.meta,
                    }}>
                    {option.name}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    );
  };

  const renderWorkloadPanel = () => {
    if (weekQuery.isError) {
      return (
        <SchoolersErrorState
          testID="teacher-timetable-error"
          title="Could not load workload"
          message={apiErrorMessage(weekQuery.error)}
          onRetry={() => {
            void weekQuery.refetch();
          }}
        />
      );
    }
    if (weekQuery.isLoading || !week) {
      return (
        <SchoolersLoader
          testID="teacher-timetable-loading"
          label="Loading workload..."
        />
      );
    }

    const maxPeriods = Math.max(
      1,
      ...workload.daily.map(item => item.periods),
    );
    const totalSubjects = subjectBreakdown.reduce(
      (total, item) => total + item.periods,
      0,
    );
    const totalClasses = classBreakdown.reduce(
      (total, item) => total + item.periods,
      0,
    );
    const subjectShares = percentShares(subjectBreakdown, totalSubjects);
    const classShares = percentShares(classBreakdown, totalClasses);

    return (
      <View testID="teacher-timetable-workload" style={{gap: spacing.space3}}>
        <SchoolersCard
          title="Teaching periods by weekday"
          subtitle="Periods scheduled from the same week response.">
          {workload.daily.length ? (
            <View style={styles.barChart}>
              {workload.daily.map(item => {
                const height = item.periods
                  ? Math.max(8, (item.periods / maxPeriods) * 110)
                  : 2;
                return (
                  <View
                    key={`${item.day}-${item.date}`}
                    style={styles.barColumn}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {item.periods}
                    </Text>
                    <View
                      style={{
                        height,
                        width: 26,
                        borderRadius: 6,
                        backgroundColor: item.isHoliday
                          ? colors.neutral300
                          : colors.primary,
                      }}
                    />
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      {item.day}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <SchoolersEmptyState
              title="No teaching periods"
              description="No teaching periods in this week."
            />
          )}
        </SchoolersCard>

        <SchoolersCard
          title="Subject-wise workload"
          subtitle="How your teaching periods are distributed by subject.">
          {subjectBreakdown.length ? (
            <View style={{gap: spacing.space2}}>
              {subjectBreakdown.map((item, index) => {
                const tone = subjectTone(Number(item.id));
                const share = subjectShares[index] ?? 0;
                return (
                  <View
                    key={item.id}
                    testID={`teacher-timetable-subject-breakdown-${item.id}`}
                    style={{gap: 4}}>
                    <View style={styles.breakdownHead}>
                      <View style={styles.legendItem}>
                        <View
                          style={[
                            styles.legendDot,
                            {backgroundColor: tone.strong},
                          ]}
                        />
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            fontWeight: typography.weights.semibold,
                          }}>
                          {item.name}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        {item.periods} ({share}%)
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.progressTrack,
                        {backgroundColor: colors.neutral100},
                      ]}>
                      <View
                        style={{
                          width: `${share}%`,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: tone.strong,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <SchoolersEmptyState
              title="No subjects"
              description="No subjects in this week."
            />
          )}
        </SchoolersCard>

        <SchoolersCard
          title="Class-wise workload"
          subtitle="Teaching periods and hours across your classes.">
          {classBreakdown.length ? (
            <View style={{gap: spacing.space2}}>
              {classBreakdown.map((item, index) => {
                const share = classShares[index] ?? 0;
                return (
                  <View
                    key={item.id}
                    testID={`teacher-timetable-class-breakdown-${item.id}`}
                    style={{gap: 4}}>
                    <View style={styles.breakdownHead}>
                      <Text
                        style={{
                          color: colors.text,
                          fontSize: typography.sizes.sm,
                          fontWeight: typography.weights.semibold,
                        }}>
                        {item.name}
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        {item.periods} periods · {formatDuration(item.minutes)}{' '}
                        · {share}%
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.progressTrack,
                        {backgroundColor: colors.neutral100},
                      ]}>
                      <View
                        style={{
                          width: `${share}%`,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: colors.primary,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <SchoolersEmptyState
              title="No classes"
              description="No classes in this week."
            />
          )}
        </SchoolersCard>

        <SchoolersCard
          title="Weekly summary"
          subtitle="A quick read of your teaching week.">
          <InfoList>
            <InfoRow label="Teaching days" value={workload.teachingDays} />
            <InfoRow
              label="Teaching periods"
              value={workload.teachingPeriods}
            />
            <InfoRow label="Free periods" value={workload.freePeriods} />
            <InfoRow
              label="Total working hours"
              value={workload.hoursLabel}
            />
          </InfoList>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space2,
            }}>
            Breaks not configured
          </Text>
        </SchoolersCard>
      </View>
    );
  };

  return (
    <ScrollView
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}>
      <View style={[styles.hero, {gap: spacing.space3}]}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <CalendarDays size={26} color={colors.primary} />
            <View style={{flex: 1}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.pageTitle,
                  fontWeight: typography.weights.bold,
                }}>
                {heroCopy.title}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.sm,
                }}>
                {heroCopy.subtitle}
              </Text>
            </View>
          </View>
          <SchoolersButton
            testID="teacher-timetable-refresh"
            label="Refresh"
            variant="outline"
            size="compact"
            leftIcon={<RefreshCw size={15} color={colors.primary} />}
            onPress={refresh}
          />
        </View>

        <View style={styles.actionRow}>
          {academicYearLabel ? (
            <SchoolersBadge
              label={academicYearLabel}
              tone="primary"
              icon={<CalendarRange size={13} color={colors.primary} />}
            />
          ) : null}
          <SchoolersButton
            testID="teacher-timetable-print"
            label="Print"
            variant="outline"
            size="compact"
            leftIcon={<Printer size={15} color={colors.primary} />}
            onPress={() =>
              Alert.alert(
                'Print is available on the web',
                'Printing the timetable is only available in the web portal.',
              )
            }
          />
          <SchoolersButton
            testID="teacher-timetable-export"
            label="Export PDF"
            variant="outline"
            size="compact"
            leftIcon={<Download size={15} color={colors.primary} />}
            onPress={() =>
              Alert.alert(
                'PDF export is available on the web',
                'Exporting the timetable as a PDF is only available in the web portal.',
              )
            }
            disabled={weekQuery.isLoading || weekQuery.isError}
          />
        </View>
      </View>

      {summaryStats ? (
        <View style={[styles.statStrip, {gap: spacing.space2}]}>
          {summaryStats.map(stat => (
            <View
              key={stat.key}
              testID={`teacher-timetable-stat-${stat.key}`}
              style={[
                styles.statCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                },
              ]}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: stat.tone, borderRadius: radii.md},
                ]}>
                {stat.icon}
              </View>
              <View style={styles.statCopy}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                  }}>
                  {stat.label}
                </Text>
                <Text
                  testID={`teacher-timetable-stat-${stat.key}-value`}
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.cardTitle,
                    fontWeight: typography.weights.bold,
                  }}>
                  {stat.value}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={[styles.tabsRow, {gap: spacing.space2}]}>
        {TABS.map(item => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              testID={`teacher-timetable-tab-${item.id}`}
              accessibilityRole="button"
              accessibilityState={{selected: active}}
              onPress={() => setTab(item.id)}
              style={[
                styles.tabButton,
                {
                  backgroundColor: active ? colors.primary : colors.card,
                  borderColor: active ? colors.primary : colors.borderSoft,
                  borderRadius: radii.full,
                  paddingHorizontal: spacing.space3,
                  paddingVertical: spacing.space2,
                },
              ]}>
              <Text
                style={{
                  color: active ? colors.white : colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.semibold,
                }}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'daily' ? (
        <View
          style={[
            styles.dayNav,
            {
              backgroundColor: colors.card,
              borderColor: colors.borderSoft,
              borderRadius: radii.lg,
              padding: spacing.space3,
              gap: spacing.space2,
            },
          ]}>
          <View style={styles.dayNavRow}>
            <Pressable
              testID="teacher-timetable-day-prev"
              accessibilityRole="button"
              accessibilityLabel="Previous day"
              onPress={() => setDay(addDaysIso(day, -1))}
              style={[
                styles.dayArrow,
                {
                  backgroundColor: colors.neutral50,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                },
              ]}>
              <ChevronLeft size={20} color={colors.primary} />
            </Pressable>
            <View style={styles.dayPicker}>
              <SchoolersDatePicker
                testID="teacher-timetable-day"
                value={day}
                onChange={value => {
                  if (value) setDay(value);
                }}
                placeholder="Jump to day"
              />
            </View>
            <Pressable
              testID="teacher-timetable-day-next"
              accessibilityRole="button"
              accessibilityLabel="Next day"
              onPress={() => setDay(addDaysIso(day, 1))}
              style={[
                styles.dayArrow,
                {
                  backgroundColor: colors.neutral50,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                },
              ]}>
              <ChevronRight size={20} color={colors.primary} />
            </Pressable>
          </View>
          <SchoolersButton
            testID="teacher-timetable-day-today"
            label={day === today ? 'Today' : 'Back to Today'}
            variant="outline"
            size="compact"
            onPress={() => setDay(today)}
            disabled={day === today}
          />
        </View>
      ) : (
        <WeekNavigator
          testID="teacher-timetable-week"
          weekStart={weekStart}
          onChange={setWeekStart}
          isCurrentWeek={isCurrentWeek}
          dayCount={activeWeekSpan}
          busy={weekQuery.isLoading || classWeekQuery.isLoading}
        />
      )}

      {tab === 'mine' ? (
        <View testID="teacher-timetable-panel-mine">
          <View style={{marginBottom: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
              }}>
              Weekly schedule
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              {`${shortDate(
                addDaysIso(weekStart, 0),
              )} – ${shortDate(
                addDaysIso(weekStart, activeWeekSpan - 1),
              )}${isCurrentWeek ? ' · Current week' : ''}`}
            </Text>
          </View>
          {renderMinePanel()}
        </View>
      ) : null}

      {tab === 'daily' ? (
        <View testID="teacher-timetable-panel-daily">{renderDailyPanel()}</View>
      ) : null}

      {tab === 'class' ? (
        <View testID="teacher-timetable-panel-class">
          <View style={{marginBottom: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
              }}>
              Class timetable
            </Text>
          </View>
          {renderClassPanel()}
        </View>
      ) : null}

      {tab === 'workload' ? (
        <View testID="teacher-timetable-panel-workload">
          <View style={{marginBottom: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
              }}>
              Teaching workload
            </Text>
          </View>
          {renderWorkloadPanel()}
        </View>
      ) : null}

      <SchoolersBottomSheet
        testID="teacher-timetable-entry-sheet"
        visible={detail != null}
        onClose={() => setDetail(null)}
        title="Timetable detail"
        subtitle={
          detail
            ? `${dayNameOf(detail.entry.day_of_week) || 'Selected day'} · ${entrySubject(
                detail.entry,
              )}`
            : undefined
        }
        footer={
          <SchoolersButton
            label="Close"
            variant="outline"
            fullWidth
            onPress={() => setDetail(null)}
          />
        }>
        {detail ? (
          <EntryDetailBody
            entry={detail.entry}
            events={detail.events}
            now={now}
            academicYear={academicYearLabel}
            subject={entrySubject(detail.entry)}
            className={classNameFor(detail.entry)}
            teacher={entryTeacher(detail.entry)}
            periodNo={periodNumberFor(detail.entry)}
          />
        ) : null}
      </SchoolersBottomSheet>
    </ScrollView>
  );
}

interface EntryDetailBodyProps {
  entry: TeacherTimetableEntry;
  events: TimetableAcademicEvent[];
  now: Date;
  academicYear: string;
  subject: string;
  className: string;
  teacher: string;
  periodNo: number | null;
}

function EntryDetailBody({
  entry,
  events,
  now,
  academicYear,
  subject,
  className,
  teacher,
  periodNo,
}: EntryDetailBodyProps): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const status = teacherEntryStatus(entry, now);
  const interval = resolveEntryTimes(entry, undefined);
  const duration = entryDurationMinutes(entry);
  const tone = subjectTone(entry.subject_id);
  const toneStyle = statusTone(status, colors);
  const dayLabel =
    dayNameOf(entry.day_of_week) || entry.day_of_week || 'Selected day';

  return (
    <View style={{gap: spacing.space3}}>
      <View
        style={[
          styles.drawerSubject,
          {
            backgroundColor: tone.surface,
            borderRadius: radii.md,
            padding: spacing.space3,
          },
        ]}>
        <View
          style={[
            styles.drawerSubjectIcon,
            {backgroundColor: colors.white, borderRadius: radii.full},
          ]}>
          {subjectIcon(subject, tone.ink, 22)}
        </View>
        <View style={{flex: 1}}>
          <Text
            style={{
              color: tone.ink,
              fontSize: typography.sizes.cardTitle,
              fontWeight: typography.weights.bold,
            }}>
            {subject}
          </Text>
          <Text
            style={{
              color: tone.ink,
              fontSize: typography.sizes.meta,
              opacity: 0.85,
            }}>
            {className}
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            {backgroundColor: toneStyle.bg, borderRadius: radii.full},
          ]}>
          <Text
            style={{
              color: toneStyle.fg,
              fontSize: typography.sizes.meta,
              fontWeight: typography.weights.bold,
            }}>
            {status}
          </Text>
        </View>
      </View>

      <View style={styles.infoGrid}>
        <View
          style={[
            styles.infoCard,
            {
              backgroundColor: colors.neutral50,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            Day & date
          </Text>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.semibold,
            }}>
            {dayLabel}
            {entry.date ? `, ${formatHolidayDate(entry.date)}` : ''}
          </Text>
        </View>
        <View
          style={[
            styles.infoCard,
            {
              backgroundColor: colors.neutral50,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            Period
          </Text>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.semibold,
            }}>
            {periodNo != null ? `P${periodNo}` : '—'}
          </Text>
        </View>
        <View
          style={[
            styles.infoCard,
            {
              backgroundColor: colors.neutral50,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
            }}>
            Time
          </Text>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.semibold,
            }}>
            {interval
              ? `${displayTime(toTimeInput(interval[0]))} – ${displayTime(
                  toTimeInput(interval[1]),
                )}`
              : 'Not configured'}
          </Text>
        </View>
      </View>

      <InfoList>
        <InfoRow
          label="Duration"
          value={duration ? formatDuration(duration) : 'Not configured'}
        />
        <InfoRow label="Class" value={className} />
        <InfoRow label="Assigned teacher" value={teacher} />
        <InfoRow label="Academic year" value={academicYear || 'Not provided'} />
        <InfoRow
          label="School"
          value={
            entry.school_id != null
              ? `School #${entry.school_id}`
              : 'Not provided'
          }
        />
      </InfoList>

      {events.length ? (
        <View style={{gap: 4}}>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              fontWeight: typography.weights.bold,
            }}>
            Academic context
          </Text>
          {events.map(event => (
            <Text
              key={event.event_id}
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              {event.title} · {formatHolidayDate(event.start_date)} –{' '}
              {formatHolidayDate(event.end_date)}
            </Text>
          ))}
        </View>
      ) : null}

      {entry.is_holiday_override ? (
        <FormBanner
          tone="info"
          message="Holiday override: scheduled on a school holiday."
        />
      ) : null}
      {entry.is_active_on_date === false ? (
        <FormBanner tone="info" message="Not active on this date." />
      ) : null}
    </View>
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
  hero: {
    width: '100%',
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 140,
    gap: 10,
  },
  statIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCopy: {
    flex: 1,
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tabButton: {
    borderWidth: 1,
  },
  dayNav: {
    borderWidth: 1,
  },
  dayNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dayArrow: {
    width: 42,
    height: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPicker: {
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'flex-end',
  },
  searchInput: {
    flexGrow: 1,
    minWidth: 180,
  },
  filterField: {
    flexGrow: 1,
    minWidth: 140,
  },
  gridRow: {
    flexDirection: 'row',
  },
  periodHeaderCell: {
    width: 90,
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
    width: 90,
    padding: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  gridCell: {
    width: 112,
    minHeight: 62,
    padding: 5,
    borderWidth: 1,
    justifyContent: 'center',
  },
  entryCard: {
    borderRadius: 8,
    borderWidth: 1.5,
    padding: 5,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  entryCardCompact: {
    padding: 5,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  dayHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  eventRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 10,
  },
  timelineTime: {
    width: 96,
  },
  dailyEntryCard: {
    borderRadius: 8,
    padding: 6,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  classGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  classDayRow: {
    flexDirection: 'row',
    gap: 8,
  },
  classDayColumn: {
    width: 136,
    borderWidth: 1,
    padding: 6,
    gap: 6,
  },
  classDayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
  },
  classEntryCard: {
    borderRadius: 8,
    padding: 6,
  },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 170,
    paddingTop: 8,
  },
  barColumn: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    flex: 1,
  },
  breakdownHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  drawerSubject: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  drawerSubjectIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoCard: {
    flexGrow: 1,
    flexBasis: 100,
    gap: 2,
  },
});

export default TeacherTimetableScreen;
