import React, {useEffect, useMemo, useState} from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarClock,
  CalendarX2,
  Check,
  Clock,
  ClipboardCopy,
  Coffee,
  FileText,
  FlaskConical,
  Globe2,
  GraduationCap,
  Languages,
  Layers,
  ListOrdered,
  Monitor,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from 'lucide-react-native';
import {useQueryClient} from '@tanstack/react-query';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersInput,
  SchoolersLoader,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {
  timetableKeys,
  useAcademicEvents,
  useAcademicYears,
  useClassTimetables,
  useClassTimetableWeek,
  useClasses,
  useClearClassSchedule,
  useCopyClassSchedule,
  useCreateWeekPeriod,
  useDeleteTimetableEntry,
  usePeriods,
  useSubjects,
  useTeachers,
  useUpdateTimetableEntry,
} from '../hooks';
import {WeekNavigator} from '../components/WeekNavigator';
import type {
  AcademicYear,
  AdminPeriodDraft,
  AdminPeriodRow,
  Period,
  SchoolClass,
  Subject,
  Teacher,
  TimetableEntry,
} from '../types';
import {
  DAY_FULL_NAMES,
  TIMETABLE_DAYS,
  adminDraftForNewPeriod,
  adminDraftForSlot,
  adminDraftFromEntry,
  adminSubjectOptions,
  breakLabel,
  buildAdminPeriodRows,
  buildAdminWeekOverview,
  buildCreatePeriodPayload,
  buildEventDateMap,
  buildTeacherBusy,
  buildUpdateEntryPayload,
  buildWeekColumns,
  cellRange,
  classScheduleSummary,
  displayPeriodNumbers,
  displayTime,
  filterClassesByName,
  findClassConflict,
  formatHolidayDate,
  formatPeriodRange,
  formatWeekRange,
  globalBreakPeriodIds,
  isTeacherBusy,
  legendSubjectsFor,
  mergeWeekColumns,
  ordinalPeriodLabel,
  resolveEntryTimes,
  shortClock,
  startOfWeekIso,
  subjectToneIndex,
  teacherBusyMessage,
  timeRangeError,
  toIsoDate,
  toTimeInput,
  visibleAdminColumns,
  type ClassTimetableRecord,
} from '../utils';

const EMPTY_CLASSES: SchoolClass[] = [];
const EMPTY_SUBJECTS: Subject[] = [];
const EMPTY_PERIODS: Period[] = [];
const EMPTY_TEACHERS: Teacher[] = [];
const EMPTY_YEARS: AcademicYear[] = [];

const EVENT_LABELS: Record<string, string> = {
  exam_period: 'Exam period',
  revision: 'Revision',
  result_date: 'Results',
  other: 'Event',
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

function subjectTone(subjectId: number | string | null | undefined) {
  return SUBJECT_TONES[subjectToneIndex(subjectId) % SUBJECT_TONES.length];
}

function subjectIcon(name: string, color: string, size = 14) {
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

interface Notice {
  tone: FormBannerTone;
  message: string;
}

interface ClassTarget {
  classId: number;
  name: string;
}

interface DeleteTarget {
  entry: TimetableEntry;
  target: ClassTarget;
}

export function AdminTimetableScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const queryClient = useQueryClient();

  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [classSearch, setClassSearch] = useState('');
  const [classTab, setClassTab] = useState<'classes' | 'overview'>('classes');
  const [weekStart, setWeekStart] = useState(() => startOfWeekIso());
  const [academicYearId, setAcademicYearId] = useState('');
  const [drawer, setDrawer] = useState<AdminPeriodDraft | null>(null);
  const [drawerTarget, setDrawerTarget] = useState<ClassTarget | null>(null);
  const [formError, setFormError] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearTarget, setClearTarget] = useState<ClassTarget | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyTarget, setCopyTarget] = useState<ClassTarget | null>(null);
  const [copySourceId, setCopySourceId] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);

  const today = toIsoDate(new Date());
  const currentWeekStart = startOfWeekIso();

  const classesQuery = useClasses();
  const subjectsQuery = useSubjects();
  const periodsQuery = usePeriods();
  const teachersQuery = useTeachers();
  const yearsQuery = useAcademicYears();

  const classes = classesQuery.data ?? EMPTY_CLASSES;
  const subjects = subjectsQuery.data ?? EMPTY_SUBJECTS;
  const periods = periodsQuery.data ?? EMPTY_PERIODS;
  const teachers = teachersQuery.data ?? EMPTY_TEACHERS;
  const years = yearsQuery.data ?? EMPTY_YEARS;

  const createMutation = useCreateWeekPeriod();
  const updateMutation = useUpdateTimetableEntry();
  const deleteMutation = useDeleteTimetableEntry();
  const clearMutation = useClearClassSchedule();
  const copyMutation = useCopyClassSchedule();

  useEffect(() => {
    if (!years.length) return;
    if (years.some(year => String(year.year_id) === String(academicYearId))) {
      return;
    }
    const active = years.find(year => year.is_active) || years[0];
    setAcademicYearId(String(active.year_id));
  }, [years, academicYearId]);

  useEffect(() => {
    if (!classes.length) return;
    if (
      selectedClassId != null &&
      classes.some(item => item.class_id === selectedClassId)
    ) {
      return;
    }
    setSelectedClassId(classes[0].class_id);
  }, [classes, selectedClassId]);

  // Pending dialogs and drafts are bound to the class selected when they were
  // opened. If a class-list refresh removes that class, discard the action
  // instead of silently retargeting it to the replacement selection.
  useEffect(() => {
    if (!drawer && !drawerTarget) return;
    if (
      drawerTarget &&
      classes.some(item => item.class_id === drawerTarget.classId)
    ) {
      return;
    }
    setDrawer(null);
    setDrawerTarget(null);
    setFormError('');
    setSubmitAttempted(false);
  }, [classes, drawer, drawerTarget]);

  useEffect(() => {
    if (!clearTarget) return;
    if (classes.some(item => item.class_id === clearTarget.classId)) return;
    setClearOpen(false);
    setClearTarget(null);
  }, [classes, clearTarget]);

  useEffect(() => {
    if (!copyTarget) return;
    if (classes.some(item => item.class_id === copyTarget.classId)) {
      if (
        copySourceId &&
        !classes.some(
          item =>
            String(item.class_id) === copySourceId &&
            item.class_id !== copyTarget.classId,
        )
      ) {
        setCopyOpen(false);
        setCopySourceId('');
        setCopyTarget(null);
      }
      return;
    }
    setCopyOpen(false);
    setCopySourceId('');
    setCopyTarget(null);
  }, [classes, copyTarget, copySourceId]);

  useEffect(() => {
    if (!deleteTarget) return;
    if (
      classes.some(item => item.class_id === deleteTarget.target.classId)
    ) {
      return;
    }
    setDeleteTarget(null);
  }, [classes, deleteTarget]);

  const eventsQuery = useAcademicEvents(academicYearId, academicYearId !== '');

  const weekQuery = useClassTimetableWeek(
    selectedClassId,
    weekStart,
    selectedClassId != null,
  );
  const week = weekQuery.data ?? null;

  const classIds = useMemo(
    () => classes.map(item => item.class_id),
    [classes],
  );
  const classTimetablesQueries = useClassTimetables(
    classIds,
    classIds.length > 0,
  );
  const classTimetablesLoading =
    classIds.length > 0 &&
    classTimetablesQueries.some(query => query.isLoading);
  const classTimetablesError =
    classTimetablesQueries.find(query => query.isError)?.error ?? null;
  const templatesReady =
    classIds.length > 0 &&
    !classTimetablesLoading &&
    !classTimetablesQueries.some(query => query.isFetching) &&
    !classTimetablesError &&
    classIds.every((_, index) => classTimetablesQueries[index]?.isSuccess);
  const classesReady = !classesQuery.isLoading && !classesQuery.isError;
  const periodsReady = !periodsQuery.isLoading && !periodsQuery.isError;
  const subjectsReady = !subjectsQuery.isLoading && !subjectsQuery.isError;
  const teachersReady = !teachersQuery.isLoading && !teachersQuery.isError;
  const weekReady = selectedClassId != null && weekQuery.isSuccess;
  const canMutate = Boolean(
    classesReady &&
      periodsReady &&
      subjectsReady &&
      teachersReady &&
      templatesReady &&
      weekReady,
  );

  const classTimetables = useMemo<ClassTimetableRecord[]>(
    () =>
      classIds.map((classId, index) => ({
        classId,
        entries: classTimetablesQueries[index]?.data ?? [],
      })),
    [classIds, classTimetablesQueries],
  );

  const classTimetableById = useMemo(
    () =>
      new Map<string, TimetableEntry[]>(
        classTimetables.map(record => [
          String(record.classId),
          record.entries || [],
        ]),
      ),
    [classTimetables],
  );

  const schoolWidePeriodRows = useMemo(
    () =>
      buildAdminPeriodRows(
        periods,
        classTimetables.flatMap(record => record.entries || []),
      ),
    [periods, classTimetables],
  );
  const schoolWidePeriodCount = schoolWidePeriodRows.length;

  const selectedClass =
    classes.find(item => item.class_id === selectedClassId) ?? null;
  const className = selectedClass?.name || 'Class';

  const periodById = useMemo(
    () => new Map(periods.map(item => [String(item.period_id), item])),
    [periods],
  );
  const teacherById = useMemo(
    () => new Map(teachers.map(item => [String(item.teacher_id), item.name])),
    [teachers],
  );
  const teacherByStaffId = useMemo(
    () =>
      new Map(
        teachers
          .filter(item => item.staff_id != null)
          .map(item => [String(item.staff_id), item.name]),
      ),
    [teachers],
  );
  const subjectById = useMemo(
    () => new Map(subjects.map(item => [String(item.subject_id), item])),
    [subjects],
  );

  const subjectName = (id: number | null | undefined) => {
    if (id == null) return 'Unassigned';
    return subjectById.get(String(id))?.name || `Subject #${id}`;
  };
  const teacherName = (id: number | null | undefined) => {
    if (id == null) return 'Unassigned';
    return teacherById.get(String(id)) || `Teacher #${id}`;
  };

  const entries = useMemo(
    () => (week?.days || []).flatMap(day => day.entries || []),
    [week],
  );

  const weekColumns = useMemo(
    () => mergeWeekColumns(buildWeekColumns(weekStart), week),
    [weekStart, week],
  );
  const visibleColumns = useMemo(
    () => visibleAdminColumns(weekColumns),
    [weekColumns],
  );

  const periodRows = useMemo(
    () => buildAdminPeriodRows(periods, entries),
    [periods, entries],
  );

  const entryByCell = useMemo(() => {
    const map = new Map<string, TimetableEntry>();
    entries.forEach(entry => {
      map.set(`${entry.day_of_week}|${entry.period_id}`, entry);
    });
    return map;
  }, [entries]);

  const globalBreakPeriods = useMemo(
    () =>
      templatesReady ? globalBreakPeriodIds(classTimetables) : new Set<string>(),
    [classTimetables, templatesReady],
  );
  const displayPeriodNumber = useMemo(
    () => displayPeriodNumbers(periodRows, globalBreakPeriods),
    [periodRows, globalBreakPeriods],
  );
  const eventByDate = useMemo(
    () => buildEventDateMap(eventsQuery.data ?? []),
    [eventsQuery.data],
  );

  const subjectOptions = useMemo(
    () => adminSubjectOptions(subjects, entries),
    [subjects, entries],
  );
  const legendSubjects = useMemo(
    () => legendSubjectsFor(subjects, classTimetables),
    [subjects, classTimetables],
  );

  const weekOverview = useMemo(
    () =>
      buildAdminWeekOverview({
        classes,
        entriesByClassId: classTimetableById,
        periodCount: schoolWidePeriodCount,
        teacherNames: teacherByStaffId,
      }),
    [classes, classTimetableById, schoolWidePeriodCount, teacherByStaffId],
  );

  const teacherBusy = useMemo(
    () => buildTeacherBusy(classTimetables, periodById),
    [classTimetables, periodById],
  );

  const filteredClasses = useMemo(
    () => filterClassesByName(classes, classSearch),
    [classes, classSearch],
  );

  const selectedClassEntries =
    selectedClassId != null
      ? classTimetableById.get(String(selectedClassId)) || entries
      : entries;

  const saving = createMutation.isPending || updateMutation.isPending;
  const removing = deleteMutation.isPending;
  const clearing = clearMutation.isPending;
  const copying = copyMutation.isPending;

  const formLoadingError =
    classesQuery.error ||
    subjectsQuery.error ||
    periodsQuery.error ||
    teachersQuery.error ||
    yearsQuery.error ||
    eventsQuery.error ||
    classTimetablesError ||
    weekQuery.error ||
    null;

  const refreshAll = () => {
    void queryClient.invalidateQueries({queryKey: timetableKeys.all()});
    setNotice(null);
  };

  const resetPendingActions = () => {
    setDrawer(null);
    setDrawerTarget(null);
    setFormError('');
    setSubmitAttempted(false);
    setClearOpen(false);
    setClearTarget(null);
    setCopyOpen(false);
    setCopyTarget(null);
    setCopySourceId('');
    setDeleteTarget(null);
  };

  const selectClass = (classId: number) => {
    setSelectedClassId(classId);
    resetPendingActions();
  };

  const changeWeek = (nextWeek: string) => {
    setWeekStart(nextWeek);
    resetPendingActions();
  };

  const openCell = (
    column: {day: TimetableEntry['day_of_week']},
    row: AdminPeriodRow,
  ) => {
    if (selectedClassId == null) return;
    const entry = entryByCell.get(`${column.day}|${row.period_id}`);
    setFormError('');
    setSubmitAttempted(false);
    setDrawerTarget({classId: selectedClassId, name: className});
    if (entry) {
      setDrawer(adminDraftFromEntry(entry, periodById));
      return;
    }
    setDrawer(
      adminDraftForSlot(
        column.day as Parameters<typeof adminDraftForSlot>[0],
        row,
      ),
    );
  };

  const openNewPeriod = () => {
    if (selectedClassId == null || !periodsReady) return;
    const fallbackDay =
      visibleColumns.find(column => column.date === today)?.day ||
      visibleColumns[0]?.day ||
      'Mon';
    setFormError('');
    setSubmitAttempted(false);
    setDrawerTarget({classId: selectedClassId, name: className});
    setDrawer(adminDraftForNewPeriod(periodRows, fallbackDay));
  };

  const closeDrawer = () => {
    if (saving) return;
    setDrawer(null);
    setDrawerTarget(null);
    setFormError('');
    setSubmitAttempted(false);
  };

  const updateDrawer = (patch: Partial<AdminPeriodDraft>) => {
    setDrawer(current => (current ? {...current, ...patch} : current));
  };

  const drawerEntry =
    drawer?.entryId != null
      ? entries.find(entry => entry.entry_id === drawer.entryId) ?? null
      : null;
  const drawerPeriod = periodRows.find(
    row => String(row.period_id) === String(drawer?.periodId ?? ''),
  );
  const drawerColumn = drawer
    ? visibleColumns.find(column => column.day === drawer.day) || null
    : null;

  const drawerClassName = drawerTarget?.name || 'Class';

  const teacherChoices = teachers.map(teacher => ({
    ...teacher,
    busy:
      drawer && templatesReady
        ? isTeacherBusy(
            teacherBusy,
            teacher.teacher_id,
            drawer.day,
            drawer.start,
            drawer.end,
            drawer.entryId,
          )
        : false,
  }));

  const timeProblem = drawer
    ? timeRangeError(drawer.start, drawer.end)
    : '';
  const dayProblem = drawer && !drawer.day ? 'Choose a day' : '';
  const showTimeProblem =
    Boolean(drawer) && (submitAttempted || drawer?.start || drawer?.end) && Boolean(timeProblem);
  const showDayProblem = submitAttempted && Boolean(dayProblem);

  const drawerIsBreak = Boolean(
    drawer &&
      !drawer.subjectId &&
      drawer.periodId &&
      globalBreakPeriods.has(String(drawer.periodId)),
  );
  const drawerSlotType = !drawer
    ? ''
    : drawer.subjectId
    ? 'Lesson'
    : drawerIsBreak
    ? 'Break'
    : 'Non-teaching';
  const teacherProblem =
    drawer && drawer.subjectId && !drawer.teacherId
      ? 'Choose a teacher for this lesson'
      : '';
  const showTeacherProblem = Boolean(submitAttempted && teacherProblem);
  const convertingLesson = Boolean(
    drawer?.mode === 'edit' &&
      drawerEntry?.subject_id != null &&
      !drawer.subjectId,
  );
  const selectedTeacherBusy = Boolean(
    drawer?.teacherId &&
      teacherChoices.find(
        teacher => String(teacher.teacher_id) === String(drawer.teacherId),
      )?.busy,
  );
  const drawerPeriodLabel =
    drawer?.mode === 'new'
      ? 'New period'
      : ordinalPeriodLabel(drawerPeriod?.period_no) || '—';
  const drawerDayLabel =
    (drawer && DAY_FULL_NAMES[drawer.day as keyof typeof DAY_FULL_NAMES]) ||
    drawer?.day ||
    '';

  const saveDrawer = async () => {
    if (!drawer || saving || !drawerTarget || !canMutate) return;
    setSubmitAttempted(true);
    setFormError('');
    if (dayProblem || timeProblem || teacherProblem) return;

    const start = toTimeInput(drawer.start) || drawer.start;
    const end = toTimeInput(drawer.end) || drawer.end;
    const classEntries =
      classTimetableById.get(String(drawerTarget.classId)) ||
      selectedClassEntries;
    const conflict = findClassConflict(
      classEntries,
      drawer.day,
      start,
      end,
      drawer.entryId,
      periodById,
    );
    if (conflict) {
      const [conflictStart, conflictEnd] = resolveEntryTimes(
        conflict,
        periodById,
      );
      setFormError(
        `This class already has ${
          conflict.subject_id ? subjectName(conflict.subject_id) : 'a period'
        } on ${drawer.day} from ${displayTime(
          conflictStart,
        )} to ${displayTime(conflictEnd)}. Choose a different time.`,
      );
      return;
    }
    if (
      drawer.teacherId &&
      isTeacherBusy(
        teacherBusy,
        drawer.teacherId,
        drawer.day,
        start,
        end,
        drawer.entryId,
      )
    ) {
      setFormError(
        teacherBusyMessage(teacherName(Number(drawer.teacherId)), drawer.day),
      );
      return;
    }

    try {
      if (drawer.mode === 'edit' && drawer.entryId != null) {
        await updateMutation.mutateAsync({
          entryId: drawer.entryId,
          payload: buildUpdateEntryPayload({
            start,
            end,
            subjectId: drawer.subjectId,
            teacherId: drawer.teacherId,
            isHolidayOverride: drawer.isHolidayOverride,
          }),
        });
        setNotice({tone: 'success', message: 'Timetable period updated'});
      } else {
        await createMutation.mutateAsync({
          classId: drawerTarget.classId,
          payload: buildCreatePeriodPayload({
            start,
            end,
            subjectId: drawer.subjectId,
            teacherId: drawer.teacherId,
            day: drawer.day,
            periodId: drawer.mode === 'create' ? drawer.periodId : null,
          }),
        });
        setNotice({
          tone: 'success',
          message:
            drawer.mode === 'new' ? 'New period added' : 'Period scheduled',
        });
      }
      setDrawer(null);
      setDrawerTarget(null);
      setSubmitAttempted(false);
      if (drawer.mode === 'new') {
        void periodsQuery.refetch();
      }
    } catch (err) {
      setFormError(apiErrorMessage(err));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || removing || !canMutate) return;
    const {entry} = deleteTarget;
    try {
      await deleteMutation.mutateAsync(entry.entry_id);
      setNotice({tone: 'success', message: 'Period removed'});
      setDeleteTarget(null);
      setDrawer(null);
      setDrawerTarget(null);
    } catch (err) {
      const message = apiErrorMessage(err);
      setFormError(message);
      setNotice({tone: 'error', message});
      setDeleteTarget(null);
    }
  };

  const confirmClear = async () => {
    if (clearing || !clearTarget || !canMutate) return;
    const target = clearTarget;
    try {
      const result = await clearMutation.mutateAsync(target.classId);
      setNotice({
        tone: 'success',
        message: `${result.deleted} ${
          result.deleted === 1 ? 'period' : 'periods'
        } cleared from ${target.name}`,
      });
      setClearOpen(false);
      setClearTarget(null);
      setDrawer(null);
      setDrawerTarget(null);
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
      setClearOpen(false);
      setClearTarget(null);
    }
  };

  const confirmCopy = async () => {
    if (!copySourceId || copying || !copyTarget || !canMutate) return;
    const target = copyTarget;
    const sourceClass = classes.find(
      item =>
        String(item.class_id) === copySourceId &&
        item.class_id !== target.classId,
    );
    if (!sourceClass) {
      setCopyOpen(false);
      setCopySourceId('');
      setCopyTarget(null);
      return;
    }
    try {
      const result = await copyMutation.mutateAsync({
        classId: target.classId,
        sourceClassId: Number(copySourceId),
      });
      const parts = [
        `${result.copied} ${
          result.copied === 1 ? 'period' : 'periods'
        } copied from ${sourceClass.name}`,
      ];
      if (result.skipped_existing) {
        parts.push(`${result.skipped_existing} already filled`);
      }
      if (result.skipped_conflicts) {
        parts.push(`${result.skipped_conflicts} skipped for a time clash`);
      }
      if (result.teacher_cleared) {
        parts.push(`${result.teacher_cleared} teacher slots left open`);
      }
      setNotice({tone: 'success', message: parts.join(' · ')});
      setCopyOpen(false);
      setCopySourceId('');
      setCopyTarget(null);
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
      setCopyOpen(false);
      setCopySourceId('');
      setCopyTarget(null);
    }
  };

  const kpiCards = [
    {
      key: 'classes',
      label: 'Total Classes',
      value: weekOverview.classes,
      icon: <Users size={20} color={colors.primary} />,
      tone: colors.primaryLight,
    },
    {
      key: 'periods',
      label: 'Total Periods (Per Week)',
      value: weekOverview.totalPeriods,
      icon: <Layers size={20} color={colors.success} />,
      tone: colors.successLight,
    },
    {
      key: 'scheduled',
      label: 'Scheduled Periods',
      value: weekOverview.scheduled,
      icon: <BookOpen size={20} color={colors.infoDark} />,
      tone: colors.infoLight,
    },
    {
      key: 'unassigned',
      label: 'Unassigned Periods',
      value: weekOverview.unassigned,
      icon: <Clock size={20} color={colors.danger} />,
      tone: colors.errorLight,
    },
  ];

  const copySourceOptions = useMemo(
    () =>
      classes
        .filter(item => String(item.class_id) !== String(copyTarget?.classId))
        .map(item => ({value: String(item.class_id), label: item.name})),
    [classes, copyTarget?.classId],
  );

  const canCopy = classes.some(
    item => String(item.class_id) !== String(selectedClassId),
  );

  const renderClassSection = () => {
    const loading = classesQuery.isLoading || classTimetablesLoading;

    return (
      <SchoolersCard testID="admin-timetable-class-section">
        <View style={[styles.classToolbar, {gap: spacing.space2}]}>
          <View style={styles.tabsRow}>
            <Pressable
              testID="admin-timetable-class-tab-classes"
              accessibilityRole="button"
              accessibilityState={{selected: classTab === 'classes'}}
              onPress={() => setClassTab('classes')}
              style={[
                styles.tabButton,
                {
                  backgroundColor:
                    classTab === 'classes' ? colors.primary : colors.neutral50,
                  borderColor:
                    classTab === 'classes' ? colors.primary : colors.borderSoft,
                  borderRadius: radii.md,
                },
              ]}>
              <Users
                size={15}
                color={classTab === 'classes' ? colors.white : colors.textMuted}
              />
              <Text
                style={{
                  color: classTab === 'classes' ? colors.white : colors.text,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                  marginLeft: 5,
                }}>
                Classes
              </Text>
            </Pressable>
            <Pressable
              testID="admin-timetable-class-tab-overview"
              accessibilityRole="button"
              accessibilityState={{selected: classTab === 'overview'}}
              onPress={() => setClassTab('overview')}
              style={[
                styles.tabButton,
                {
                  backgroundColor:
                    classTab === 'overview'
                      ? colors.primary
                      : colors.neutral50,
                  borderColor:
                    classTab === 'overview'
                      ? colors.primary
                      : colors.borderSoft,
                  borderRadius: radii.md,
                },
              ]}>
              <BarChart3
                size={15}
                color={classTab === 'overview' ? colors.white : colors.textMuted}
              />
              <Text
                style={{
                  color: classTab === 'overview' ? colors.white : colors.text,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                  marginLeft: 5,
                }}>
                Overview
              </Text>
            </Pressable>
          </View>

          {classTab === 'classes' ? (
            <SchoolersSearchBar
              testID="admin-timetable-class-search"
              value={classSearch}
              onChangeText={setClassSearch}
              placeholder="Search class by name…"
              containerStyle={styles.classSearch}
            />
          ) : null}

          <View style={[styles.classActions, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-timetable-copy-open"
              label="Copy From Class"
              variant="outline"
              size="compact"
              leftIcon={<ClipboardCopy size={15} color={colors.primary} />}
              onPress={() => {
                if (selectedClassId == null || !canMutate) return;
                setCopySourceId('');
                setCopyTarget({classId: selectedClassId, name: className});
                setCopyOpen(true);
              }}
              disabled={!canCopy || !canMutate}
            />
            <SchoolersButton
              testID="admin-timetable-export"
              label="Export PDF"
              variant="outline"
              size="compact"
              leftIcon={<FileText size={15} color={colors.primary} />}
              onPress={() =>
                Alert.alert(
                  'PDF export is available on the web',
                  'Exporting the timetable as a PDF is only available in the web portal.',
                )
              }
            />
            <SchoolersButton
              testID="admin-timetable-print"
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
          </View>
        </View>

        {classTab === 'overview' ? (
          <View style={{marginTop: spacing.space3, gap: spacing.space3}}>
            <View style={[styles.kpiGrid, {gap: spacing.space2}]}>
              {[
                {
                  key: 'classes',
                  label: 'Classes',
                  value: weekOverview.classes,
                  icon: (
                    <GraduationCap size={18} color={colors.infoDark} />
                  ),
                  tone: colors.infoLight,
                },
                {
                  key: 'periods',
                  label: 'Periods / day',
                  value: weekOverview.periodsPerDay,
                  icon: <CalendarClock size={18} color={colors.primary} />,
                  tone: colors.primaryLight,
                },
                {
                  key: 'scheduled',
                  label: 'Scheduled periods',
                  value: weekOverview.scheduled,
                  icon: <BookOpen size={18} color={colors.success} />,
                  tone: colors.successLight,
                },
                {
                  key: 'unassigned',
                  label: 'Unassigned periods',
                  value: weekOverview.unassigned,
                  icon: <CalendarX2 size={18} color={colors.danger} />,
                  tone: colors.errorLight,
                },
              ].map(item => (
                <View
                  key={item.key}
                  testID={`admin-timetable-overview-kpi-${item.key}`}
                  style={[
                    styles.overviewStat,
                    {
                      backgroundColor: colors.neutral50,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                    },
                  ]}>
                  <View
                    style={[
                      styles.overviewStatIcon,
                      {backgroundColor: item.tone, borderRadius: radii.md},
                    ]}>
                    {item.icon}
                  </View>
                  <View style={{flex: 1}}>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      {item.label}
                    </Text>
                    <Text
                      testID={`admin-timetable-overview-kpi-${item.key}-value`}
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.cardTitle,
                        fontWeight: typography.weights.bold,
                      }}>
                      {item.value}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={{gap: 4}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.sectionTitle,
                  fontWeight: typography.weights.bold,
                }}>
                Coverage by class
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                Assigned periods in the weekly template. Pick a row to open that
                class.
              </Text>
            </View>

            {weekOverview.rows.length ? (
              <View style={{gap: spacing.space2}}>
                {weekOverview.rows.map(row => {
                  const total = row.scheduled + row.empty;
                  const percent = total
                    ? Math.round((row.scheduled / total) * 100)
                    : 0;
                  return (
                    <Pressable
                      key={row.classId}
                      testID={`admin-timetable-overview-row-${row.classId}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${row.name}, ${row.scheduled} of ${total} periods assigned, open class`}
                      onPress={() => {
                        selectClass(row.classId);
                        setClassTab('classes');
                      }}
                      style={[
                        styles.overviewRow,
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                          gap: spacing.space2,
                        },
                      ]}>
                      <View style={{flex: 1}}>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            fontWeight: typography.weights.semibold,
                          }}>
                          {row.name}
                        </Text>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                          }}>
                          {row.teacher || 'No class teacher'}
                        </Text>
                      </View>
                      <View style={styles.coverageBarWrap}>
                        <View
                          style={[
                            styles.coverageTrack,
                            {backgroundColor: colors.neutral100},
                          ]}>
                          <View
                            style={{
                              width: `${percent}%`,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: colors.primary,
                            }}
                          />
                        </View>
                      </View>
                      <Text
                        style={{
                          color: colors.text,
                          fontSize: typography.sizes.meta,
                          fontWeight: typography.weights.semibold,
                          width: 62,
                          textAlign: 'right',
                        }}>
                        {row.scheduled} / {total}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <SchoolersEmptyState
                title="No classes yet"
                description="Create a class first to see timetable coverage."
              />
            )}
          </View>
        ) : loading ? (
          <SchoolersLoader
            testID="admin-timetable-loading"
            label="Loading classes…"
            style={styles.classLoader}
          />
        ) : !classes.length ? (
          <SchoolersEmptyState
            testID="admin-timetable-empty"
            icon={<GraduationCap size={26} color={colors.primary} />}
            title="No classes available"
            description="Create a class first."
          />
        ) : !filteredClasses.length ? (
          <SchoolersEmptyState
            testID="admin-timetable-classes-empty"
            icon={<Search size={26} color={colors.primary} />}
            title="No classes match"
            description={`No classes match “${classSearch}”.`}
          />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            style={{marginTop: spacing.space3}}>
            <View style={[styles.classRail, {gap: spacing.space2}]}>
              {filteredClasses.map(item => {
                const classEntries =
                  classTimetableById.get(String(item.class_id)) || [];
                const counts = classScheduleSummary(
                  schoolWidePeriodCount,
                  classEntries,
                );
                const total = counts.scheduled + counts.empty;
                const selected = selectedClassId === item.class_id;
                const teacher = teacherByStaffId.get(
                  String(item.class_teacher_staff_id),
                );
                return (
                  <Pressable
                    key={item.class_id}
                    testID={`admin-timetable-class-card-${item.class_id}`}
                    accessibilityRole="button"
                    accessibilityState={{selected}}
                    accessibilityLabel={`${item.name}, ${counts.scheduled} periods scheduled, ${counts.empty} empty`}
                    onPress={() => selectClass(item.class_id)}
                    style={[
                      styles.classCard,
                      {
                        backgroundColor: selected
                          ? colors.primaryLight
                          : colors.card,
                        borderColor: selected
                          ? colors.primary
                          : colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <View
                      style={[
                        styles.classIcon,
                        {
                          backgroundColor: selected
                            ? colors.primary
                            : colors.neutral100,
                          borderRadius: radii.md,
                        },
                      ]}>
                      <GraduationCap
                        size={18}
                        color={selected ? colors.white : colors.primary}
                      />
                    </View>
                    <View style={{flex: 1}}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: colors.text,
                          fontSize: typography.sizes.sm,
                          fontWeight: typography.weights.bold,
                        }}>
                        {item.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        {teacher
                          ? `Teacher: ${teacher}`
                          : 'No class teacher assigned'}
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        <Text
                          style={{
                            color: colors.text,
                            fontWeight: typography.weights.bold,
                          }}>
                          {counts.scheduled}
                        </Text>{' '}
                        / {total} periods
                      </Text>
                    </View>
                    {selected ? (
                      <Check size={14} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
      </SchoolersCard>
    );
  };

  const renderGrid = () => {
    const holidayColumns = visibleColumns.filter(column => column.isHoliday);
    return (
      <View style={{gap: spacing.space3}}>
        {holidayColumns.length ? (
          <View
            testID="admin-timetable-holiday-notice"
            style={[
              styles.holidayNotice,
              {
                backgroundColor: colors.warningSurface,
                borderColor: colors.warning,
                borderRadius: radii.md,
                padding: spacing.space3,
              },
            ]}>
            <AlertTriangle size={16} color={colors.warningText} />
            <Text
              style={{
                color: colors.warningText,
                fontSize: typography.sizes.meta,
                flex: 1,
                marginLeft: 8,
              }}>
              School closed{' '}
              {holidayColumns
                .map(
                  column =>
                    `${column.day} ${formatHolidayDate(column.date)} (${
                      column.holidayName || 'Holiday'
                    })`,
                )
                .join(' · ')}
              . Regular periods are paused for those dates; the weekly template
              stays intact.
            </Text>
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View testID="admin-timetable-grid">
            <View style={styles.gridRow}>
              <View
                style={[
                  styles.periodHeadCell,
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
                const event = eventByDate.get(column.date);
                const isToday = column.date === today;
                return (
                  <View
                    key={column.day}
                    testID={`admin-timetable-day-${column.day}`}
                    style={[
                      styles.dayHeadCell,
                      {
                        backgroundColor: column.isHoliday
                          ? colors.warningSurface
                          : isToday
                          ? colors.primaryLight
                          : colors.neutral50,
                        borderColor: colors.borderSoft,
                      },
                    ]}>
                    <Text
                      style={{
                        color: isToday ? colors.primary : colors.text,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.bold,
                      }}>
                      {DAY_FULL_NAMES[column.day] || column.day}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: 10,
                      }}>
                      {formatHolidayDate(column.date)}
                    </Text>
                    {column.isHoliday ? (
                      <Text
                        numberOfLines={1}
                        style={{
                          color: colors.warningText,
                          fontSize: 10,
                          fontWeight: typography.weights.semibold,
                          marginTop: 2,
                        }}>
                        {column.holidayName || 'Holiday'}
                      </Text>
                    ) : null}
                    {event && !column.isHoliday ? (
                      <Text
                        numberOfLines={1}
                        style={{
                          color: colors.infoDark,
                          fontSize: 10,
                          marginTop: 2,
                        }}>
                        {EVENT_LABELS[event.event_type] || 'Event'}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {periodRows.map(row => {
              const isBreak = globalBreakPeriods.has(String(row.period_id));
              if (isBreak) {
                return (
                  <View
                    key={row.period_id}
                    testID={`admin-timetable-period-${row.period_id}`}
                    style={styles.gridRow}>
                    <View
                      style={[
                        styles.periodCell,
                        {
                          backgroundColor: colors.warningSurface,
                          borderColor: colors.borderSoft,
                        },
                      ]}>
                      <Text
                        style={{
                          color: colors.warningText,
                          fontSize: typography.sizes.meta,
                          fontWeight: typography.weights.bold,
                        }}>
                        Break
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: 10,
                        }}>
                        {formatPeriodRange(row.period_time)}
                      </Text>
                    </View>
                    <View
                      testID={`admin-timetable-break-${row.period_id}`}
                      style={[
                        styles.breakBand,
                        {
                          width: visibleColumns.length * 118,
                          backgroundColor: colors.warningSurface,
                          borderColor: colors.borderSoft,
                          flexDirection: 'column',
                          justifyContent: 'flex-start',
                        },
                      ]}>
                      <View style={styles.breakBandLabel}>
                        <Coffee size={15} color={colors.warningText} />
                        <Text
                          style={{
                            color: colors.warningText,
                            fontSize: typography.sizes.meta,
                            fontWeight: typography.weights.semibold,
                            marginLeft: 6,
                          }}>
                          {breakLabel(row.period_time)}
                        </Text>
                      </View>
                      <View style={styles.breakBandCells}>
                        {visibleColumns.map(column => {
                          const entry = entryByCell.get(
                            `${column.day}|${row.period_id}`,
                          );
                          const [entryStart, entryEnd] = entry
                            ? resolveEntryTimes(entry, periodById)
                            : ['', ''];
                          const label = entry?.subject_id
                            ? subjectName(entry.subject_id)
                            : 'Unassigned';
                          const accessibilityLabel = entry
                            ? `Edit ${
                                entry.subject_id
                                  ? label
                                  : 'unassigned period'
                              } on ${column.day} at ${row.period_time}`
                            : `Add a period on ${column.day} at ${row.period_time}`;
                          return (
                            <Pressable
                              key={column.day}
                              testID={`admin-timetable-cell-${column.day}-${row.period_id}`}
                              accessibilityRole="button"
                              accessibilityLabel={accessibilityLabel}
                              onPress={() => openCell(column, row)}
                              style={[
                                styles.gridCell,
                                {
                                  backgroundColor: colors.warningSurface,
                                  borderColor: colors.borderSoft,
                                },
                              ]}>
                              {entry ? (
                                <>
                                  <View style={styles.lessonRow}>
                                    {entry.subject_id ? (
                                      subjectIcon(
                                        label,
                                        subjectTone(entry.subject_id).ink,
                                        13,
                                      )
                                    ) : (
                                      <Coffee
                                        size={13}
                                        color={colors.warningText}
                                      />
                                    )}
                                    <Text
                                      numberOfLines={2}
                                      style={{
                                        color: colors.warningText,
                                        fontSize: typography.sizes.meta,
                                        fontWeight:
                                          typography.weights.semibold,
                                        marginLeft: 4,
                                        flexShrink: 1,
                                      }}>
                                      {label}
                                    </Text>
                                  </View>
                                  {entry.teacher_id ? (
                                    <Text
                                      numberOfLines={1}
                                      style={{
                                        color: colors.warningText,
                                        fontSize: 10,
                                        opacity: 0.85,
                                      }}>
                                      {teacherName(entry.teacher_id)}
                                    </Text>
                                  ) : null}
                                  <Text
                                    style={{
                                      color: colors.warningText,
                                      fontSize: 10,
                                      marginTop: 2,
                                    }}>
                                    {cellRange(
                                      toTimeInput(entryStart),
                                      toTimeInput(entryEnd),
                                    ) || shortClock(entryStart)}
                                  </Text>
                                </>
                              ) : column.isHoliday ? (
                                <Text
                                  style={{
                                    color: colors.warningText,
                                    fontSize: typography.sizes.meta,
                                  }}>
                                  School closed
                                </Text>
                              ) : (
                                <View style={styles.emptySlotRow}>
                                  <Plus
                                    size={13}
                                    color={colors.textMuted}
                                  />
                                  <Text
                                    style={{
                                      color: colors.textMuted,
                                      fontSize: typography.sizes.meta,
                                      marginLeft: 3,
                                    }}>
                                    Empty
                                  </Text>
                                </View>
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>
                );
              }

              const periodLabel =
                displayPeriodNumber.get(String(row.period_id)) ??
                row.period_no;
              return (
                <View
                  key={row.period_id}
                  testID={`admin-timetable-period-${row.period_id}`}
                  style={styles.gridRow}>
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
                      {periodLabel != null ? `P${periodLabel}` : 'P–'}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: 10,
                      }}>
                      {formatPeriodRange(row.period_time) || '—'}
                    </Text>
                  </View>

                  {visibleColumns.map(column => {
                    const entry = entryByCell.get(
                      `${column.day}|${row.period_id}`,
                    );
                    const isToday = column.date === today;
                    const cellBase = [
                      styles.gridCell,
                      {
                        backgroundColor: column.isHoliday
                          ? colors.warningSurface
                          : isToday
                          ? colors.primaryLight
                          : colors.card,
                        borderColor: colors.borderSoft,
                      },
                    ];

                    if (!entry) {
                      return (
                        <Pressable
                          key={column.day}
                          testID={`admin-timetable-cell-${column.day}-${row.period_id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Add a period on ${column.day} at ${row.period_time}`}
                          onPress={() => openCell(column, row)}
                          style={cellBase}>
                          {column.isHoliday ? (
                            <Text
                              style={{
                                color: colors.warningText,
                                fontSize: typography.sizes.meta,
                              }}>
                              School closed
                            </Text>
                          ) : (
                            <View style={styles.emptySlotRow}>
                              <Plus size={13} color={colors.textMuted} />
                              <Text
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  marginLeft: 3,
                                }}>
                                Empty
                              </Text>
                            </View>
                          )}
                        </Pressable>
                      );
                    }

                    const [entryStart, entryEnd] = resolveEntryTimes(
                      entry,
                      periodById,
                    );
                    const paused = Boolean(
                      column.isHoliday && !entry.is_holiday_override,
                    );
                    const label = entry.subject_id
                      ? subjectName(entry.subject_id)
                      : 'Unassigned';
                    const tone = subjectTone(entry.subject_id);

                    return (
                      <Pressable
                        key={column.day}
                        testID={`admin-timetable-cell-${column.day}-${row.period_id}`}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${
                          entry.subject_id ? label : 'unassigned period'
                        } on ${column.day} at ${row.period_time}`}
                        onPress={() => openCell(column, row)}
                        style={cellBase}>
                        <View
                          style={[
                            styles.lessonCard,
                            {
                              backgroundColor: entry.subject_id
                                ? tone.surface
                                : colors.neutral100,
                              borderColor: colors.borderSoft,
                              opacity: paused ? 0.55 : 1,
                            },
                          ]}>
                          <View style={styles.lessonRow}>
                            {entry.subject_id ? (
                              subjectIcon(label, tone.ink, 13)
                            ) : (
                              <Coffee size={13} color={tone.ink} />
                            )}
                            <Text
                              numberOfLines={2}
                              style={{
                                color: tone.ink,
                                fontSize: typography.sizes.meta,
                                fontWeight: typography.weights.semibold,
                                marginLeft: 4,
                                flexShrink: 1,
                              }}>
                              {label}
                            </Text>
                          </View>
                          {entry.teacher_id ? (
                            <Text
                              numberOfLines={1}
                              style={{
                                color: tone.ink,
                                fontSize: 10,
                                opacity: 0.85,
                              }}>
                              {teacherName(entry.teacher_id)}
                            </Text>
                          ) : null}
                          <Text
                            style={{
                              color: paused ? colors.warningText : tone.ink,
                              fontSize: 10,
                              marginTop: 2,
                              fontWeight: paused
                                ? typography.weights.bold
                                : typography.weights.regular,
                            }}>
                            {paused
                              ? 'Paused'
                              : cellRange(
                                  toTimeInput(entryStart),
                                  toTimeInput(entryEnd),
                                ) || shortClock(entryStart)}
                          </Text>
                          {entry.is_holiday_override && column.isHoliday ? (
                            <Text
                              style={{
                                color: tone.ink,
                                fontSize: 9,
                                fontWeight: typography.weights.bold,
                              }}>
                              Extra class
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
        </ScrollView>

        <View
          testID="admin-timetable-legend"
          style={[styles.legendRow, {gap: spacing.space2}]}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.meta,
              fontWeight: typography.weights.semibold,
            }}>
            Subject Colours:
          </Text>
          {legendSubjects.map(subject => {
            const tone = subjectTone(subject.subject_id);
            return (
              <View
                key={subject.subject_id}
                style={[
                  styles.legendChip,
                  {
                    backgroundColor: tone.surface,
                    borderRadius: radii.full,
                  },
                ]}>
                <View
                  style={[styles.legendDot, {backgroundColor: tone.strong}]}
                />
                <Text
                  style={{
                    color: tone.ink,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  {subject.name}
                </Text>
              </View>
            );
          })}
          <View
            style={[
              styles.legendChip,
              {backgroundColor: colors.neutral100, borderRadius: radii.full},
            ]}>
            <View
              style={[
                styles.legendDot,
                {backgroundColor: colors.textSubtle},
              ]}
            />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              Empty
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderTimetableSection = () => {
    if (selectedClassId == null) {
      return (
        <SchoolersCard testID="admin-timetable-select-class">
          <SchoolersEmptyState
            icon={<GraduationCap size={26} color={colors.primary} />}
            title="Select a class"
            description="Select a class to manage its timetable."
          />
        </SchoolersCard>
      );
    }

    const weekLoading = weekQuery.isLoading;

    return (
      <SchoolersCard testID="admin-timetable-timetable-card">
        <View
          style={[
            styles.timetableHead,
            {gap: spacing.space3, marginBottom: spacing.space3},
          ]}>
          <View style={styles.timetableTitleRow}>
            <View
              style={[
                styles.timetableIcon,
                {backgroundColor: colors.primaryLight, borderRadius: radii.md},
              ]}>
              <GraduationCap size={20} color={colors.primary} />
            </View>
            <View style={{flex: 1}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.cardTitle,
                  fontWeight: typography.weights.bold,
                }}>
                Timetable – {className}
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                Week: {formatWeekRange(weekStart)}
              </Text>
            </View>
          </View>
          <View style={[styles.classActions, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-timetable-add-period"
              label="Add Period"
              variant="primary"
              size="compact"
              leftIcon={<Plus size={16} color={colors.white} />}
              onPress={openNewPeriod}
              disabled={!periodsReady}
              style={styles.flexButton}
            />
            <SchoolersButton
              testID="admin-timetable-clear-open"
              label="Clear Schedule"
              variant="outline"
              size="compact"
              leftIcon={<Trash2 size={15} color={colors.primary} />}
              onPress={() => {
                if (selectedClassId == null || !canMutate) return;
                setClearTarget({classId: selectedClassId, name: className});
                setClearOpen(true);
              }}
              disabled={!entries.length || !canMutate}
              style={styles.flexButton}
            />
          </View>
        </View>

        {weekLoading && !week ? (
          <SchoolersLoader
            testID="admin-timetable-loading"
            label="Loading timetable…"
          />
        ) : !periodRows.length ? (
          <SchoolersEmptyState
            testID="admin-timetable-empty"
            icon={<CalendarClock size={26} color={colors.primary} />}
            title="No periods defined yet"
            description="Use Add Period to create the first one."
          />
        ) : (
          renderGrid()
        )}
      </SchoolersCard>
    );
  };

  const clearMessage = clearTarget
    ? `This removes all ${
        (classTimetableById.get(String(clearTarget.classId)) || entries).length
      } scheduled periods from ${clearTarget.name}. Shared period rows and other classes are not affected.`
    : '';
  const deleteMessage = deleteTarget
    ? `This removes ${
        deleteTarget.entry.subject_id
          ? subjectName(deleteTarget.entry.subject_id)
          : 'the unassigned period'
      } on ${deleteTarget.entry.day_of_week} from ${
        deleteTarget.target.name
      }. Other periods are not affected.`
    : '';

  return (
    <ScrollView
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}>
      <View style={[styles.header, {gap: spacing.space3}]}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <CalendarClock size={26} color={colors.primary} />
            <View style={{flex: 1}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.pageTitle,
                  fontWeight: typography.weights.bold,
                }}>
                Manage Timetable
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.sm,
                }}>
                Manage weekly class schedules, subjects and periods.
              </Text>
            </View>
          </View>
          <SchoolersButton
            testID="admin-timetable-refresh"
            label="Refresh"
            variant="outline"
            size="compact"
            leftIcon={<RefreshCw size={15} color={colors.primary} />}
            onPress={refreshAll}
          />
        </View>

        <SchoolersDropdown
          testID="admin-timetable-year"
          label="Academic Year"
          value={academicYearId}
          options={years.map(year => ({
            value: String(year.year_id),
            label: year.name,
          }))}
          onChange={setAcademicYearId}
          placeholder={years.length ? 'Select year' : 'No academic years'}
          disabled={!years.length}
        />
      </View>

      {notice ? (
        <FormBanner
          testID="admin-timetable-notice"
          tone={notice.tone}
          message={notice.message}
        />
      ) : null}

      {formLoadingError ? (
        <View style={{gap: spacing.space2}}>
          <FormBanner
            testID="admin-timetable-error"
            tone="error"
            message={apiErrorMessage(formLoadingError)}
          />
          <SchoolersButton
            testID="admin-timetable-retry"
            label="Retry"
            variant="outline"
            size="compact"
            leftIcon={<RefreshCw size={15} color={colors.primary} />}
            onPress={refreshAll}
            style={{alignSelf: 'flex-start'}}
          />
        </View>
      ) : null}

      <WeekNavigator
        testID="admin-timetable-week"
        weekStart={weekStart}
        onChange={changeWeek}
        isCurrentWeek={weekStart === currentWeekStart}
        dayCount={visibleColumns.length || 6}
        busy={weekQuery.isLoading}
      />

      <View style={[styles.kpiGrid, {gap: spacing.space3}]}>
        {kpiCards.map(card => (
          <SchoolersCard
            key={card.key}
            testID={`admin-timetable-kpi-${card.key}`}
            style={styles.kpiCard}
            contentStyle={styles.kpiCardBody}>
            <View
              style={[
                styles.kpiIcon,
                {backgroundColor: card.tone, borderRadius: radii.md},
              ]}>
              {card.icon}
            </View>
            <View style={{flex: 1}}>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                {card.label}
              </Text>
              <Text
                testID={`admin-timetable-kpi-${card.key}-value`}
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.xxl,
                  fontWeight: typography.weights.bold,
                }}>
                {card.value}
              </Text>
            </View>
          </SchoolersCard>
        ))}
      </View>

      {renderClassSection()}

      {renderTimetableSection()}

      <SchoolersBottomSheet
        testID="admin-timetable-sheet"
        visible={drawer != null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Period' : 'Add Period'}
        subtitle={
          drawer
            ? `${drawerClassName} · ${drawerDayLabel} · ${drawerPeriodLabel}${
                drawer.mode === 'edit' ? ' · weekly template' : ''
              }`
            : undefined
        }
        footer={
          drawer ? (
            <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
              {drawer.mode === 'edit' ? (
                <SchoolersButton
                  testID="admin-timetable-delete"
                  label="Delete"
                  variant="danger"
                  size="compact"
                  leftIcon={<Trash2 size={15} color={colors.white} />}
                  onPress={() => {
                    if (drawerEntry && drawerTarget) {
                      setFormError('');
                      setDeleteTarget({entry: drawerEntry, target: drawerTarget});
                    }
                  }}
                  disabled={saving || removing || !canMutate}
                />
              ) : null}
              <View style={styles.sheetFooterRight}>
                <SchoolersButton
                  testID="admin-timetable-cancel"
                  label="Cancel"
                  variant="outline"
                  size="compact"
                  onPress={closeDrawer}
                  disabled={saving}
                  style={styles.footerButton}
                />
                <SchoolersButton
                  testID="admin-timetable-save"
                  label={
                    saving
                      ? 'Saving…'
                      : drawer.mode === 'edit'
                      ? 'Save Changes'
                      : 'Add Period'
                  }
                  variant="primary"
                  size="compact"
                  leftIcon={<Check size={16} color={colors.white} />}
                  onPress={() => {
                    void saveDrawer();
                  }}
                  disabled={saving || !canMutate}
                  style={styles.footerButton}
                />
              </View>
            </View>
          ) : null
        }>
        {drawer ? (
          <View style={{gap: spacing.space3}}>
            <View style={styles.slotRow}>
              <SchoolersBadge
                testID="admin-timetable-slot-type"
                label={drawerSlotType}
                tone={
                  drawer.subjectId
                    ? 'primary'
                    : drawerIsBreak
                    ? 'warning'
                    : 'neutral'
                }
              />
            </View>

            <View
              style={[
                styles.readOnlyField,
                {
                  backgroundColor: colors.neutral50,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                },
              ]}>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                Class
              </Text>
              <View style={styles.readOnlyRow}>
                <GraduationCap size={16} color={colors.textMuted} />
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.body,
                    fontWeight: typography.weights.semibold,
                    marginLeft: 6,
                  }}>
                  {drawerClassName}
                </Text>
              </View>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  marginTop: 2,
                }}>
                Bound to the class selected when this sheet was opened.
              </Text>
            </View>

            <SchoolersDropdown
              testID="admin-timetable-form-day"
              label="Day"
              required
              value={drawer.day}
              options={TIMETABLE_DAYS.map(day => ({
                value: day,
                label: DAY_FULL_NAMES[day] || day,
              }))}
              onChange={value =>
                updateDrawer({
                  day: value as AdminPeriodDraft['day'],
                })
              }
              placeholder="Choose a day"
              disabled={drawer.mode !== 'new'}
              error={showDayProblem ? dayProblem : undefined}
              hint={
                drawer.mode === 'new'
                  ? 'The new period is added to this day.'
                  : 'The day is fixed for an existing period.'
              }
            />

            <View
              style={[
                styles.readOnlyField,
                {
                  backgroundColor: colors.neutral50,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                },
              ]}>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                Period Number
              </Text>
              <View style={styles.readOnlyRow}>
                <ListOrdered size={16} color={colors.textMuted} />
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.body,
                    fontWeight: typography.weights.semibold,
                    marginLeft: 6,
                  }}>
                  {drawerPeriodLabel}
                </Text>
              </View>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  marginTop: 2,
                }}>
                {drawerPeriod?.period_time
                  ? `Shared period time: ${drawerPeriod.period_time}`
                  : 'A new period row gets the next free period number.'}
              </Text>
            </View>

            <SchoolersDropdown
              testID="admin-timetable-form-subject"
              label="Subject"
              required
              value={drawer.subjectId}
              options={[
                {value: '', label: 'No subject — non-teaching slot'},
                ...subjectOptions.map(subject => ({
                  value: String(subject.subject_id),
                  label: `${subject.name}${
                    subject.is_active === false ? ' (inactive)' : ''
                  }`,
                })),
              ]}
              onChange={value =>
                updateDrawer({
                  subjectId: value,
                  teacherId: value ? drawer.teacherId : '',
                })
              }
              placeholder="Select subject"
              hint={
                drawer.subjectId
                  ? 'A lesson needs both a subject and a teacher.'
                  : 'Leave empty for a break or non-teaching slot; no teacher is required.'
              }
            />

            {convertingLesson ? (
              <FormBanner
                testID="admin-timetable-converting-warning"
                tone="info"
                message="Saving removes this lesson and turns the slot into a non-teaching slot."
              />
            ) : null}

            <SchoolersDropdown
              testID="admin-timetable-form-teacher"
              label="Teacher"
              required={Boolean(drawer.subjectId)}
              value={drawer.teacherId}
              options={[
                {
                  value: '',
                  label: drawer.subjectId ? 'Choose a teacher' : 'Not required',
                },
                ...teacherChoices.map(teacher => ({
                  value: String(teacher.teacher_id),
                  label: `${teacher.name}${
                    teacher.busy ? ' (busy at this time)' : ''
                  }`,
                })),
              ]}
              onChange={value => updateDrawer({teacherId: value})}
              placeholder={
                drawer.subjectId ? 'Choose a teacher' : 'Not required'
              }
              disabled={!drawer.subjectId}
              error={showTeacherProblem ? teacherProblem : undefined}
              hint={
                !drawer.subjectId
                  ? 'Teacher is only required when the slot is a lesson.'
                  : undefined
              }
            />

            {selectedTeacherBusy ? (
              <Text
                testID="admin-timetable-teacher-busy"
                style={{
                  color: colors.danger,
                  fontSize: typography.sizes.meta,
                }}>
                This teacher already has a class at this time.
              </Text>
            ) : null}

            <View style={[styles.timeRow, {gap: spacing.space2}]}>
              <View style={styles.timeField}>
                <SchoolersInput
                  testID="admin-timetable-form-start"
                  label="Start Time"
                  required={drawer.mode !== 'create'}
                  value={drawer.start}
                  onChangeText={value => updateDrawer({start: value})}
                  placeholder="HH:MM"
                  editable={drawer.mode !== 'create'}
                  leftIcon={<Clock size={16} color={colors.textMuted} />}
                />
              </View>
              <View style={styles.timeField}>
                <SchoolersInput
                  testID="admin-timetable-form-end"
                  label="End Time"
                  required={drawer.mode !== 'create'}
                  value={drawer.end}
                  onChangeText={value => updateDrawer({end: value})}
                  placeholder="HH:MM"
                  editable={drawer.mode !== 'create'}
                  leftIcon={<Clock size={16} color={colors.textMuted} />}
                />
              </View>
            </View>

            {showTimeProblem ? (
              <Text
                testID="admin-timetable-form-time-error"
                style={{
                  color: colors.danger,
                  fontSize: typography.sizes.meta,
                }}>
                {timeProblem}
              </Text>
            ) : null}

            {drawer.mode === 'edit' ? (
              <Pressable
                testID="admin-timetable-form-override"
                accessibilityRole="switch"
                accessibilityState={{checked: drawer.isHolidayOverride}}
                onPress={() =>
                  updateDrawer({
                    isHolidayOverride: !drawer.isHolidayOverride,
                  })
                }
                style={[
                  styles.overrideRow,
                  {
                    backgroundColor: colors.neutral50,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                  },
                ]}>
                <View style={{flex: 1}}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.semibold,
                    }}>
                    Holiday override
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Keep this period as an extra class when the day is a school
                    holiday.
                  </Text>
                </View>
                <Switch
                  value={drawer.isHolidayOverride}
                  onValueChange={value =>
                    updateDrawer({isHolidayOverride: value})
                  }
                  trackColor={{
                    false: colors.neutral300,
                    true: colors.primary,
                  }}
                  thumbColor={colors.white}
                />
              </Pressable>
            ) : null}

            {drawer.mode === 'create' ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                This cell uses the shared period row. Its time is fixed so every
                class stays aligned; edit the period to adjust it.
              </Text>
            ) : null}
            {drawer.mode === 'new' ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                }}>
                A new period row is created and added to {drawerDayLabel}. Other
                days stay empty until you schedule them.
              </Text>
            ) : null}

            {drawerColumn?.isHoliday ? (
              <View
                testID="admin-timetable-form-holiday-note"
                style={[
                  styles.holidayNote,
                  {
                    backgroundColor: colors.warningSurface,
                    borderColor: colors.warning,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                  },
                ]}>
                <AlertTriangle size={16} color={colors.warningText} />
                <Text
                  style={{
                    color: colors.warningText,
                    fontSize: typography.sizes.meta,
                    flex: 1,
                    marginLeft: 8,
                  }}>
                  {drawerDayLabel} {formatHolidayDate(drawerColumn.date)} is a
                  school holiday ({drawerColumn.holidayName || 'Holiday'}).
                  Saving updates the recurring weekly template; no periods are
                  deleted.
                </Text>
              </View>
            ) : null}

            {formError ? (
              <FormBanner
                testID="admin-timetable-form-error"
                tone="error"
                message={formError}
              />
            ) : null}
          </View>
        ) : null}
      </SchoolersBottomSheet>

      <SchoolersBottomSheet
        testID="admin-timetable-delete-dialog"
        visible={Boolean(deleteTarget)}
        onClose={() => {
          if (!removing) setDeleteTarget(null);
        }}
        title="Delete this period?"
        subtitle={deleteTarget?.target.name}
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-timetable-delete-cancel"
              label="Cancel"
              variant="outline"
              onPress={() => setDeleteTarget(null)}
              disabled={removing}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-timetable-delete-confirm"
              label={removing ? 'Deleting…' : 'Delete period'}
              variant="danger"
              onPress={() => {
                void confirmDelete();
              }}
              disabled={removing}
              loading={removing}
              style={styles.footerButton}
            />
          </View>
        }>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            lineHeight: typography.sizes.sm * typography.lineHeights.body,
          }}>
          {deleteMessage}
        </Text>
      </SchoolersBottomSheet>

      <SchoolersBottomSheet
        testID="admin-timetable-clear-dialog"
        visible={clearOpen && Boolean(clearTarget)}
        onClose={() => {
          if (!clearing) {
            setClearOpen(false);
            setClearTarget(null);
          }
        }}
        title="Clear the weekly schedule?"
        subtitle={clearTarget?.name}
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-timetable-clear-cancel"
              label="Cancel"
              variant="outline"
              onPress={() => {
                setClearOpen(false);
                setClearTarget(null);
              }}
              disabled={clearing}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-timetable-clear-confirm"
              label={clearing ? 'Clearing…' : 'Clear Schedule'}
              variant="danger"
              onPress={() => {
                void confirmClear();
              }}
              disabled={clearing}
              loading={clearing}
              style={styles.footerButton}
            />
          </View>
        }>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            lineHeight: typography.sizes.sm * typography.lineHeights.body,
          }}>
          {clearMessage}
        </Text>
      </SchoolersBottomSheet>

      <SchoolersBottomSheet
        testID="admin-timetable-copy-sheet"
        visible={copyOpen && Boolean(copyTarget)}
        onClose={() => {
          if (!copying) {
            setCopyOpen(false);
            setCopyTarget(null);
            setCopySourceId('');
          }
        }}
        title="Copy timetable from another class"
        subtitle={copyTarget?.name}
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-timetable-copy-cancel"
              label="Cancel"
              variant="outline"
              onPress={() => {
                setCopyOpen(false);
                setCopyTarget(null);
                setCopySourceId('');
              }}
              disabled={copying}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-timetable-copy-confirm"
              label={copying ? 'Copying…' : 'Copy timetable'}
              variant="primary"
              onPress={() => {
                void confirmCopy();
              }}
              disabled={copying || !copySourceId}
              loading={copying}
              style={styles.footerButton}
            />
          </View>
        }>
        <View style={{gap: spacing.space3}}>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              lineHeight: typography.sizes.sm * typography.lineHeights.body,
            }}>
            Copies the source class's subjects and times into empty slots in{' '}
            <Text
              style={{
                color: colors.text,
                fontWeight: typography.weights.bold,
              }}>
              {copyTarget?.name || 'Class'}
            </Text>
            . Filled slots stay as they are. A teacher who is already booked at
            that time is left unassigned so the copy never creates a clash.
          </Text>
          <SchoolersDropdown
            testID="admin-timetable-copy-source"
            label="Copy from"
            value={copySourceId}
            options={copySourceOptions}
            onChange={setCopySourceId}
            placeholder="Select a class"
            disabled={!copySourceOptions.length}
          />
        </View>
      </SchoolersBottomSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 44,
    gap: 16,
  },
  header: {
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
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  kpiCard: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 140,
    padding: 12,
  },
  kpiCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kpiIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classToolbar: {
    width: '100%',
  },
  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  classSearch: {
    width: '100%',
  },
  classActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  classLoader: {
    marginTop: 20,
  },
  classRail: {
    flexDirection: 'row',
  },
  classCard: {
    width: 190,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  classIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewStat: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 140,
    gap: 10,
  },
  overviewStatIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    borderWidth: 1,
  },
  coverageBarWrap: {
    width: 90,
  },
  coverageTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  timetableHead: {
    width: '100%',
  },
  timetableTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timetableIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexButton: {
    flexGrow: 1,
  },
  holidayNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
  },
  gridRow: {
    flexDirection: 'row',
  },
  periodHeadCell: {
    width: 88,
    padding: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
  dayHeadCell: {
    width: 118,
    padding: 7,
    borderWidth: 1,
    alignItems: 'center',
  },
  periodCell: {
    width: 88,
    padding: 7,
    borderWidth: 1,
    justifyContent: 'center',
  },
  breakBand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 44,
  },
  breakBandLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  breakBandCells: {
    flexDirection: 'row',
  },
  gridCell: {
    width: 118,
    minHeight: 66,
    padding: 5,
    borderWidth: 1,
    justifyContent: 'center',
  },
  emptySlotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonCard: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 5,
    gap: 1,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sheetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  sheetFooterRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  footerButton: {
    flexGrow: 1,
  },
  slotRow: {
    flexDirection: 'row',
  },
  readOnlyField: {
    borderWidth: 1,
    gap: 2,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  timeField: {
    flexGrow: 1,
    minWidth: 130,
  },
  overrideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 12,
  },
  holidayNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
  },
});

export default AdminTimetableScreen;
