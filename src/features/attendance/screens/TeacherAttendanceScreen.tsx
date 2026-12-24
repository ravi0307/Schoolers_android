import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  History,
  Info,
  LockKeyhole,
  RefreshCw,
  TrendingUp,
  XCircle,
} from 'lucide-react-native';
import * as attendanceApi from '../api';
import type {
  AttendanceCorrectionRequest,
  AttendanceHistoryRecord,
  AttendanceRangeStudent,
  AttendanceSheetRow,
  ClassRecord,
  ClassStudent,
} from '../types';
import {useAuth} from '@/app/providers/AuthProvider';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersInput,
  SchoolersLoader,
  SchoolersPagination,
  SchoolersSearchBar,
  getInitials,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {formatDate, todayIso} from '@/shared/format';
import {
  useAttendanceCorrections,
  useAttendanceHistory,
  useClassAttendanceRange,
  useClassAttendanceSheet,
  useClassAttendanceTrend,
  useClassStudents,
  useClasses,
  useMyTeacherResponsibilities,
  useRequestAttendanceCorrection,
  useSaveAttendanceSession,
  useSubmitAttendanceSession,
} from '../hooks';
import {
  ATTENDANCE_STATUS_TONES,
  WORKFLOW_STATUS_LABELS,
  WORKFLOW_STATUS_TONES,
  isEditableWorkflow,
  monthBounds,
  previousMonths,
  teacherAttendancePercentage,
} from '../utils';

const DAY_STATUSES: DayStatus[] = ['Present', 'Absent', 'Unmarked'];
const CORRECTION_STATUSES: CorrectionStatus[] = ['Present', 'Absent'];
const PAGE_SIZE = 10;
const LOCKED_WORKFLOWS = new Set(['submitted', 'locked']);

type DayStatus = 'Present' | 'Absent' | 'Unmarked';
type CorrectionStatus = 'Present' | 'Absent';

interface Notice {
  tone: FormBannerTone;
  message: string;
}

interface ClassOption {
  class_id: number;
  owns: boolean;
}

const EMPTY_CLASSES: ClassRecord[] = [];
const EMPTY_CLASS_OPTIONS: ClassOption[] = [];
const EMPTY_RANGE_STUDENTS: AttendanceRangeStudent[] = [];
const EMPTY_SHEET_ROWS: AttendanceSheetRow[] = [];
const EMPTY_STUDENTS: ClassStudent[] = [];
const EMPTY_CORRECTIONS: AttendanceCorrectionRequest[] = [];
const EMPTY_HISTORY: AttendanceHistoryRecord[] = [];

function classLabel(classId: number | null, classes: ClassRecord[]): string {
  if (classId == null) return 'Select a class';
  const match = classes.find(row => row.class_id === classId);
  return match ? match.name : `Class #${classId}`;
}

function correctionStatusLabel(status: string): string {
  const value = String(status || '').trim();
  if (!value) return 'Pending';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function correctionStatusTone(status: string): 'success' | 'danger' | 'warning' {
  const value = String(status || '').toLowerCase();
  if (value === 'approved') return 'success';
  if (value === 'rejected') return 'danger';
  return 'warning';
}

function asDayStatus(value: string | null | undefined): DayStatus {
  return value === 'Present' || value === 'Absent' ? value : 'Unmarked';
}

export function TeacherAttendanceScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const {user} = useAuth();
  const todayKey = todayIso();

  const [month, setMonth] = useState(() => todayKey.slice(0, 7));
  const [selectedClass, setSelectedClass] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [dailyDate, setDailyDate] = useState(todayKey);
  const [dailyPage, setDailyPage] = useState(1);
  const [statuses, setStatuses] = useState<Record<number, DayStatus>>({});
  const [savedSessionId, setSavedSessionId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [correctionFor, setCorrectionFor] = useState<AttendanceSheetRow | null>(
    null,
  );
  const [correctionStatus, setCorrectionStatus] =
    useState<CorrectionStatus>('Present');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionBusy, setCorrectionBusy] = useState(false);
  const [historyStudent, setHistoryStudent] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const responsibilitiesQuery = useMyTeacherResponsibilities();
  const classesQuery = useClasses();
  const responsibilities = responsibilitiesQuery.data;
  const classes = classesQuery.data ?? EMPTY_CLASSES;
  const staffId = responsibilities?.staff_id ?? user?.linkedPersonId ?? null;

  const classOptions = useMemo<ClassOption[]>(() => {
    const ownedIds = new Set<number>();
    for (const row of responsibilities?.class_teacher_classes ?? []) {
      if (row?.class_id != null) ownedIds.add(Number(row.class_id));
    }
    if (staffId != null) {
      for (const row of classes) {
        const legacyTeacher = row.class_teacher_staff_id ?? row.class_teacher_id;
        if (legacyTeacher != null && String(legacyTeacher) === String(staffId)) {
          ownedIds.add(row.class_id);
        }
      }
    }

    const options: ClassOption[] = [];
    const seen = new Set<string>();
    const push = (rawClassId: number | null | undefined) => {
      if (rawClassId == null) return;
      const classId = Number(rawClassId);
      const key = String(classId);
      if (!Number.isFinite(classId) || seen.has(key)) return;
      seen.add(key);
      options.push({class_id: classId, owns: ownedIds.has(classId)});
    };

    for (const row of responsibilities?.class_teacher_classes ?? []) {
      push(row?.class_id);
    }
    for (const row of classes) {
      if (ownedIds.has(row.class_id)) push(row.class_id);
    }
    for (const row of responsibilities?.subject_assignments ?? []) {
      push(row?.class_id);
    }
    return options;
  }, [responsibilities, classes, staffId]);

  useEffect(() => {
    if (!classOptions.length) {
      if (selectedClass !== '') setSelectedClass('');
      return;
    }
    if (!classOptions.some(row => String(row.class_id) === selectedClass)) {
      setSelectedClass(String(classOptions[0].class_id));
    }
  }, [classOptions, selectedClass]);

  const activeClassOptions = classOptions.length
    ? classOptions
    : EMPTY_CLASS_OPTIONS;
  const selectedOption =
    activeClassOptions.find(row => String(row.class_id) === selectedClass) ??
    null;
  const classId = selectedOption?.class_id ?? null;
  const owns = Boolean(selectedOption?.owns);

  const bounds = useMemo(() => monthBounds(month), [month]);
  const monthOptions = useMemo(
    () => [...previousMonths(todayKey.slice(0, 7), 6)].reverse(),
    [todayKey],
  );
  const trendMonths = useMemo(
    () =>
      previousMonths(month, 6).map(entry => ({
        ...entry,
        ...monthBounds(entry.key),
      })),
    [month],
  );

  const rangeQuery = useClassAttendanceRange(
    classId,
    bounds.dateFrom,
    bounds.dateTo,
    classId != null && bounds.dateTo >= bounds.dateFrom,
  );
  const trendQueries = useClassAttendanceTrend(classId, trendMonths);
  const studentsQuery = useClassStudents(classId, owns);
  const sheetQuery = useClassAttendanceSheet(classId, dailyDate, owns);
  const correctionsQuery = useAttendanceCorrections();
  const historyQuery = useAttendanceHistory(
    historyStudent,
    classId ?? undefined,
    bounds.dateFrom,
    bounds.dateTo,
  );

  const saveMutation = useSaveAttendanceSession();
  const submitMutation = useSubmitAttendanceSession();
  const correctionMutation = useRequestAttendanceCorrection();

  const rangeData = rangeQuery.data ?? null;
  const rangeStudents = rangeData?.students ?? EMPTY_RANGE_STUDENTS;
  const rows = owns ? sheetQuery.data ?? EMPTY_SHEET_ROWS : EMPTY_SHEET_ROWS;
  const students = owns ? studentsQuery.data ?? EMPTY_STUDENTS : EMPTY_STUDENTS;

  useEffect(() => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
    setCorrectionFor(null);
    setCorrectionReason('');
    setHistoryStudent(null);
    setNotice(null);
  }, [classId, month]);

  useEffect(() => {
    setSavedSessionId(null);
    setDailyPage(1);
    setNotice(null);
  }, [classId, dailyDate]);

  const savedStatuses = useMemo(() => {
    const next: Record<number, DayStatus> = {};
    for (const row of rows) {
      next[row.student_id] = asDayStatus(row.status);
    }
    return next;
  }, [rows]);

  useEffect(() => {
    const next: Record<number, DayStatus> = {};
    for (const row of rows) {
      next[row.student_id] = asDayStatus(row.status);
    }
    setStatuses(next);
    setCorrectionFor(null);
  }, [classId, dailyDate, rows]);

  const ownerIds = useMemo(
    () =>
      [
        ...new Set(
          rows
            .map(row => row.marked_by)
            .filter((id): id is number => id != null),
        ),
      ],
    [rows],
  );
  const ownedByMe =
    ownerIds.length === 0 ||
    (staffId != null &&
      ownerIds.every(id => String(id) === String(staffId)));
  const workflow = rows[0]?.workflow_status || 'draft';
  const sheetSessionId =
    rows.find(row => row.session_id != null)?.session_id ?? null;
  const sessionId = sheetSessionId ?? savedSessionId;
  const sheetReady = owns && sheetQuery.isSuccess;
  const rosterReady = owns && studentsQuery.isSuccess;
  const futureDate = dailyDate > todayKey;
  const canEdit =
    owns &&
    ownedByMe &&
    isEditableWorkflow(workflow) &&
    sheetReady &&
    rosterReady &&
    !futureDate &&
    rows.length > 0;
  const hasUnsavedStatuses = students.some(
    student =>
      (statuses[student.student_id] || 'Unmarked') !==
      (savedStatuses[student.student_id] || 'Unmarked'),
  );

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rangeStudents.filter(row => {
      if (
        query &&
        !`${row.student_name || ''} ${row.admission_no || ''} ${
          row.roll_number || ''
        }`
          .toLowerCase()
          .includes(query)
      ) {
        return false;
      }
      if (statusFilter === 'Present') return Number(row.present) > 0;
      if (statusFilter === 'Absent') return Number(row.absent) > 0;
      return true;
    });
  }, [rangeStudents, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredStudents.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const pageStart = (currentPage - 1) * PAGE_SIZE;

  const dailyTotalPages = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const currentDailyPage = Math.min(dailyPage, dailyTotalPages);
  const dailyItems = students.slice(
    (currentDailyPage - 1) * PAGE_SIZE,
    currentDailyPage * PAGE_SIZE,
  );

  const summary = useMemo(() => {
    const present = Number(rangeData?.present) || 0;
    const absent = Number(rangeData?.absent) || 0;
    const marked = Number(rangeData?.marked_days) || 0;
    const unmarked = rangeStudents.reduce(
      (total, row) => total + (Number(row.unmarked_days) || 0),
      0,
    );
    return {
      students: rangeStudents.length,
      present,
      absent,
      marked,
      unmarked,
      percentage: teacherAttendancePercentage(rangeData),
    };
  }, [rangeData, rangeStudents]);

  const trendLoading = trendQueries.some(query => query.isLoading);
  const trendError =
    trendQueries.find(query => query.isError)?.error ?? null;
  const trendEntries = trendMonths.map((entry, index) => {
    const query = trendQueries[index];
    const percentage = query?.data ? teacherAttendancePercentage(query.data) : 0;
    return {...entry, percentage};
  });

  const historyStudentName =
    rangeStudents.find(row => row.student_id === historyStudent)
      ?.student_name ||
    (historyStudent != null ? `Student #${historyStudent}` : '');

  const scopeLoading =
    (responsibilitiesQuery.isLoading || classesQuery.isLoading) &&
    classOptions.length === 0;
  const hasScopeError =
    responsibilitiesQuery.isError || classesQuery.isError;

  const persistDraft = async () => {
    if (classId == null) {
      throw new Error('Select a class first');
    }
    return saveMutation.mutateAsync({
      class_id: classId,
      date: dailyDate,
      subject_id: null,
      entries: students.map(student => ({
        student_id: student.student_id,
        status: statuses[student.student_id] || 'Unmarked',
      })),
    });
  };

  const saveDraft = async () => {
    if (!canEdit) {
      setNotice({
        tone: 'error',
        message: 'Only the Class Teacher can edit a draft sheet',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const result = await persistDraft();
      setSavedSessionId(result.session_id);
      setNotice({tone: 'success', message: 'Draft saved'});
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    } finally {
      setSaving(false);
    }
  };

  const submitSheet = async () => {
    if (!canEdit) {
      setNotice({
        tone: 'error',
        message: 'Only the Class Teacher can submit a draft sheet',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      let targetSessionId = sessionId;
      if (hasUnsavedStatuses || targetSessionId == null) {
        const saved = await persistDraft();
        targetSessionId = saved.session_id;
        setSavedSessionId(saved.session_id);
      }
      if (targetSessionId == null) {
        throw new Error('Save a draft before submitting');
      }
      await submitMutation.mutateAsync(targetSessionId);
      setNotice({
        tone: 'success',
        message: 'Attendance submitted for approval',
      });
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    } finally {
      setSaving(false);
    }
  };

  const openCorrection = (row: AttendanceSheetRow) => {
    setCorrectionFor(row);
    setCorrectionStatus(row.status === 'Absent' ? 'Present' : 'Absent');
    setCorrectionReason('');
    setNotice(null);
  };

  const resolveCorrectionAttendanceId = async (
    row: AttendanceSheetRow,
  ): Promise<number | null> => {
    const records = await attendanceApi.getParentAttendance({
      student_id: row.student_id,
      date_from: dailyDate,
      date_to: dailyDate,
    });
    const match =
      records.find(record => record.date === dailyDate) ?? records[0];
    if (match?.attendance_id != null) return match.attendance_id;

    const history = await attendanceApi.getAttendanceHistory({
      student_id: row.student_id,
      ...(classId != null ? {class_id: classId} : {}),
      date_from: dailyDate,
      date_to: dailyDate,
    });
    const historyMatch = history.find(entry => entry.date === dailyDate);
    return historyMatch?.attendance_id ?? null;
  };

  const submitCorrection = async () => {
    if (!correctionFor) return;
    const reason = correctionReason.trim();
    if (reason.length < 3) {
      setNotice({
        tone: 'error',
        message: 'Give a reason for the correction',
      });
      return;
    }
    setCorrectionBusy(true);
    setNotice(null);
    try {
      const attendanceId = await resolveCorrectionAttendanceId(correctionFor);
      if (attendanceId == null) {
        setNotice({
          tone: 'error',
          message: 'Could not find this attendance record to correct.',
        });
        return;
      }
      await correctionMutation.mutateAsync({
        attendance_id: attendanceId,
        requested_status: correctionStatus,
        reason,
      });
      setCorrectionFor(null);
      setCorrectionReason('');
      setNotice({
        tone: 'success',
        message: 'Correction request sent for approval',
      });
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    } finally {
      setCorrectionBusy(false);
    }
  };

  const refresh = () => {
    void responsibilitiesQuery.refetch();
    void classesQuery.refetch();
    void correctionsQuery.refetch();
    if (classId != null) {
      void rangeQuery.refetch();
      trendQueries.forEach(query => {
        void query.refetch();
      });
    }
    if (owns) {
      void studentsQuery.refetch();
      void sheetQuery.refetch();
    }
    if (historyStudent != null) {
      void historyQuery.refetch();
    }
  };

  const classSelectOptions = classOptions.map(row => ({
    value: String(row.class_id),
    label: `${classLabel(row.class_id, classes)}${
      row.owns ? ' · Class Teacher' : ' · Subject Teacher'
    }`,
  }));

  return (
    <ScrollView
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <CalendarCheck2 size={26} color={colors.primary} />
            <Text
              style={[
                styles.headerTitle,
                {color: colors.text, fontSize: typography.sizes.pageTitle},
              ]}>
              Student Attendance
            </Text>
          </View>
          <SchoolersButton
            label="Refresh"
            variant="outline"
            size="compact"
            leftIcon={<RefreshCw size={15} color={colors.primary} />}
            onPress={refresh}
          />
        </View>
        <View style={styles.subtitleRow}>
          <Text
            style={[
              styles.headerSubtitle,
              {color: colors.textMuted, fontSize: typography.sizes.sm},
            ]}>
            Monthly attendance records for your assigned classes.
          </Text>
          {selectedOption ? (
            <SchoolersBadge
              label={
                owns
                  ? 'Class Teacher · can mark'
                  : 'Subject Teacher · read-only'
              }
              tone={owns ? 'primary' : 'neutral'}
              size="sm"
            />
          ) : null}
        </View>

        <View style={[styles.headerControls, {gap: spacing.space3}]}>
          <View style={styles.headerField}>
            <Text
              style={[
                styles.headerLabel,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Class
            </Text>
            <SchoolersDropdown
              value={selectedClass}
              options={classSelectOptions}
              onChange={setSelectedClass}
              placeholder="Select class"
              disabled={!classSelectOptions.length}
            />
          </View>
          <View style={styles.headerField}>
            <Text
              style={[
                styles.headerLabel,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Month
            </Text>
            <SchoolersDropdown
              value={month}
              options={monthOptions.map(entry => ({
                value: entry.key,
                label: entry.label,
              }))}
              onChange={setMonth}
              placeholder="Select month"
            />
          </View>
        </View>
      </View>

      {hasScopeError ? (
        <View style={{gap: spacing.space2, marginBottom: spacing.space3}}>
          {responsibilitiesQuery.isError ? (
            <SchoolersErrorState
              title="Could not load your responsibilities"
              message={apiErrorMessage(responsibilitiesQuery.error)}
              onRetry={() => {
                void responsibilitiesQuery.refetch();
              }}
              retryLabel="Retry responsibilities"
            />
          ) : null}
          {classesQuery.isError ? (
            <SchoolersErrorState
              title="Could not load classes"
              message={apiErrorMessage(classesQuery.error)}
              onRetry={() => {
                void classesQuery.refetch();
              }}
              retryLabel="Retry classes"
            />
          ) : null}
        </View>
      ) : null}

      {notice ? (
        <View style={{marginBottom: spacing.space3}}>
          <FormBanner
            testID="teacher-attendance-notice"
            tone={notice.tone}
            message={notice.message}
          />
        </View>
      ) : null}

      {scopeLoading ? (
        <SchoolersLoader
          label="Loading your assigned classes..."
          style={styles.spinner}
        />
      ) : !classOptions.length ? (
        !hasScopeError ? (
          <SchoolersEmptyState
            title="No attendance classes assigned"
            description="Classes you teach or coordinate will appear here once your assignments load."
          />
        ) : null
      ) : (
        <>
          {selectedOption ? (
            <View
              style={[
                styles.noticeRow,
                {
                  backgroundColor: colors.infoLight,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                  marginBottom: spacing.space4,
                },
              ]}>
              <Info size={16} color={colors.infoDark} />
              <Text
                style={[
                  styles.noticeText,
                  {color: colors.infoDark, fontSize: typography.sizes.sm},
                ]}>
                {owns
                  ? 'You coordinate this class. Use the daily sheet below to mark and submit attendance.'
                  : 'You can view attendance for this class. Only the Class Teacher can mark or edit attendance.'}
              </Text>
            </View>
          ) : null}

          <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
            <SchoolersCard
              style={styles.summaryCard}
              title="Total Students"
              subtitle="Active roster">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.primaryLight},
                ]}>
                <ClipboardList size={20} color={colors.primary} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.students}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Present days"
              subtitle="This month">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.successLight},
                ]}>
                <CheckCircle2 size={20} color={colors.success} />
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
              title="Absent days"
              subtitle="This month">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.errorLight},
                ]}>
                <XCircle size={20} color={colors.danger} />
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
              title="Attendance"
              subtitle="Present / marked">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.infoLight},
                ]}>
                <TrendingUp size={20} color={colors.infoDark} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.percentage}%
              </Text>
            </SchoolersCard>
          </View>

          <View style={styles.mainGrid}>
            <SchoolersCard
              style={styles.panel}
              title={`Student Attendance – ${classLabel(classId, classes)}`}
              subtitle={`${formatDate(`${month}-01`, 'MMMM yyyy')} · read-only roll-up`}
              headerRight={
                !owns ? (
                  <SchoolersBadge
                    label="Read-only"
                    tone="neutral"
                    size="sm"
                  />
                ) : undefined
              }>
              <View style={[styles.toolsRow, {gap: spacing.space2}]}>
                <View style={styles.searchWrap}>
                  <SchoolersSearchBar
                    value={search}
                    onChangeText={text => {
                      setSearch(text);
                      setPage(1);
                    }}
                    onSubmit={() => setPage(1)}
                    onClear={() => {
                      setSearch('');
                      setPage(1);
                    }}
                    placeholder="Search by student name or admission no..."
                  />
                </View>
                <View style={styles.statusFilter}>
                  <SchoolersDropdown
                    value={statusFilter}
                    options={[
                      {value: 'all', label: 'Status: All'},
                      {value: 'Present', label: 'Has present days'},
                      {value: 'Absent', label: 'Has absent days'},
                    ]}
                    onChange={value => {
                      setStatusFilter(value);
                      setPage(1);
                    }}
                    placeholder="Status"
                  />
                </View>
              </View>

              {rangeQuery.isError ? (
                <SchoolersErrorState
                  message={apiErrorMessage(rangeQuery.error)}
                  onRetry={() => {
                    void rangeQuery.refetch();
                  }}
                  retryLabel="Retry attendance"
                />
              ) : rangeQuery.isLoading ? (
                <SchoolersLoader
                  label="Loading attendance..."
                  style={styles.spinner}
                />
              ) : filteredStudents.length > 0 ? (
                <>
                  <View
                    style={[
                      styles.table,
                      {
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                      },
                    ]}>
                    <View
                      style={[
                        styles.tableHeader,
                        {
                          backgroundColor: colors.surfaceRaised,
                          borderBottomColor: colors.borderSoft,
                        },
                      ]}>
                      {[
                        '#',
                        'Student',
                        'Admission No.',
                        'Present',
                        'Absent',
                        'Unmarked',
                        'Attendance %',
                        'Status',
                        'History',
                      ].map((heading, index) => (
                        <Text
                          key={heading}
                          style={[
                            styles.tableCell,
                            tableColumnStyle(index),
                            styles.headerCell,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          {heading}
                        </Text>
                      ))}
                    </View>
                    {pageItems.map((row, index) => {
                      const onTrack = Number(row.percentage) >= 75;
                      return (
                        <View
                          key={row.student_id}
                          style={[
                            styles.tableRow,
                            {borderBottomColor: colors.borderSoft},
                          ]}>
                          <Text
                            style={[
                              styles.tableCell,
                              tableColumnStyle(0),
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {pageStart + index + 1}
                          </Text>
                          <View
                            style={[
                              styles.tableCell,
                              tableColumnStyle(1),
                              styles.studentCell,
                            ]}>
                            <View
                              style={[
                                styles.avatar,
                                {backgroundColor: colors.primaryLight},
                              ]}>
                              <Text
                                style={[
                                  styles.avatarText,
                                  {color: colors.primary},
                                ]}>
                                {getInitials(row.student_name || '?')}
                              </Text>
                            </View>
                            <View style={styles.studentInfo}>
                              <Text
                                style={[
                                  styles.studentName,
                                  {
                                    color: colors.text,
                                    fontSize: typography.sizes.meta,
                                  },
                                ]}>
                                {row.student_name}
                              </Text>
                              <Text
                                style={[
                                  styles.studentSub,
                                  {
                                    color: colors.textMuted,
                                    fontSize: typography.sizes.xs,
                                  },
                                ]}>
                                {row.roll_number
                                  ? `Roll ${row.roll_number}`
                                  : 'No roll number'}
                              </Text>
                            </View>
                          </View>
                          <Text
                            style={[
                              styles.tableCell,
                              tableColumnStyle(2),
                              {
                                color: colors.text,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {row.admission_no || '—'}
                          </Text>
                          <Text
                            style={[
                              styles.tableCell,
                              tableColumnStyle(3),
                              styles.numberCell,
                              {
                                color: colors.successDark,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {row.present}
                          </Text>
                          <Text
                            style={[
                              styles.tableCell,
                              tableColumnStyle(4),
                              styles.numberCell,
                              {
                                color: colors.danger,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {row.absent}
                          </Text>
                          <Text
                            style={[
                              styles.tableCell,
                              tableColumnStyle(5),
                              styles.numberCell,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {row.unmarked_days}
                          </Text>
                          <Text
                            style={[
                              styles.tableCell,
                              tableColumnStyle(6),
                              styles.numberCell,
                              {
                                color: colors.text,
                                fontSize: typography.sizes.meta,
                                fontWeight: typography.weights.semibold,
                              },
                            ]}>
                            {row.percentage}%
                          </Text>
                          <View
                            style={[
                              styles.tableCell,
                              tableColumnStyle(7),
                            ]}>
                            <SchoolersBadge
                              label={onTrack ? 'On track' : 'Needs attention'}
                              tone={onTrack ? 'success' : 'warning'}
                              size="sm"
                            />
                          </View>
                          <View
                            style={[
                              styles.tableCell,
                              tableColumnStyle(8),
                            ]}>
                            <SchoolersButton
                              label="History"
                              variant="outline"
                              size="compact"
                              leftIcon={
                                <History size={13} color={colors.primary} />
                              }
                              onPress={() => setHistoryStudent(row.student_id)}
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  <SchoolersPagination
                    page={currentPage}
                    totalPages={totalPages}
                    onChange={setPage}
                    style={styles.pagination}
                  />
                </>
              ) : (
                <SchoolersEmptyState
                  title="No attendance records yet"
                  description="No enrolled students or marked days match this class and month."
                />
              )}
            </SchoolersCard>

            <SchoolersCard
              style={styles.panel}
              title={
                historyStudent != null
                  ? historyStudentName
                  : `Monthly Attendance – ${formatDate(
                      `${month}-01`,
                      'MMMM yyyy',
                    )}`
              }
              headerRight={
                historyStudent != null ? (
                  <SchoolersButton
                    label="Back to trend"
                    variant="ghost"
                    size="compact"
                    onPress={() => setHistoryStudent(null)}
                  />
                ) : undefined
              }>
              {historyStudent != null ? (
                <>
                  {historyQuery.isError ? (
                    <SchoolersErrorState
                      message={apiErrorMessage(historyQuery.error)}
                      onRetry={() => {
                        void historyQuery.refetch();
                      }}
                      retryLabel="Retry history"
                    />
                  ) : historyQuery.isLoading ? (
                    <SchoolersLoader
                      label="Loading history..."
                      style={styles.spinner}
                    />
                  ) : (historyQuery.data ?? EMPTY_HISTORY).length > 0 ? (
                    <View style={{gap: spacing.space2}}>
                      {(historyQuery.data ?? EMPTY_HISTORY).map(entry => (
                        <View
                          key={entry.history_id}
                          style={[
                            styles.historyItem,
                            {
                              borderColor: colors.borderSoft,
                              borderRadius: radii.md,
                              padding: spacing.space2,
                            },
                          ]}>
                          <View style={styles.historyHeader}>
                            <Text
                              style={[
                                styles.historyDate,
                                {
                                  color: colors.text,
                                  fontSize: typography.sizes.meta,
                                  fontWeight: typography.weights.semibold,
                                },
                              ]}>
                              {formatDate(entry.date, 'MMM d, yyyy')}
                            </Text>
                            <SchoolersBadge
                              label={entry.new_status}
                              tone={
                                ATTENDANCE_STATUS_TONES[entry.new_status] ??
                                'neutral'
                              }
                              size="sm"
                            />
                          </View>
                          <Text
                            style={[
                              styles.historyDetail,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {entry.old_status || 'Unmarked'} →{' '}
                            {entry.new_status}
                            {entry.reason ? ` · ${entry.reason}` : ''}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <SchoolersEmptyState
                      description="No status changes for this student in the selected month."
                      title="No history yet"
                    />
                  )}
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.donutRow,
                      {
                        backgroundColor: colors.surfaceRaised,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                        marginBottom: spacing.space3,
                      },
                    ]}>
                    <View
                      style={[
                        styles.donut,
                        {
                          borderColor: colors.primary,
                          backgroundColor: colors.card,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.donutValue,
                          {color: colors.text, fontSize: typography.sizes.lg},
                        ]}>
                        {summary.percentage}%
                      </Text>
                      <Text
                        style={[
                          styles.donutLabel,
                          {
                            color: colors.textMuted,
                            fontSize: typography.sizes.xs,
                          },
                        ]}>
                        Attendance
                      </Text>
                    </View>
                    <View style={[styles.legend, {gap: spacing.space1}]}>
                      {[
                        {label: 'Present days', value: summary.present},
                        {label: 'Absent days', value: summary.absent},
                        {label: 'Unmarked days', value: summary.unmarked},
                        {label: 'Marked days', value: summary.marked},
                      ].map(item => (
                        <View key={item.label} style={styles.legendRow}>
                          <Text
                            style={[
                              styles.legendLabel,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {item.label}
                          </Text>
                          <Text
                            style={[
                              styles.legendValue,
                              {
                                color: colors.text,
                                fontSize: typography.sizes.meta,
                                fontWeight: typography.weights.semibold,
                              },
                            ]}>
                            {item.value}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.sectionLabel,
                      {
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        marginBottom: spacing.space2,
                      },
                    ]}>
                    Attendance Trend
                  </Text>
                  {trendError ? (
                    <SchoolersErrorState
                      message={apiErrorMessage(trendError)}
                      onRetry={() => {
                        trendQueries.forEach(query => {
                          if (query.isError) void query.refetch();
                        });
                      }}
                      retryLabel="Retry trend"
                    />
                  ) : trendLoading ? (
                    <SchoolersLoader
                      label="Loading trend..."
                      style={styles.spinner}
                    />
                  ) : (
                    <View style={{gap: spacing.space2}}>
                      {trendEntries.map(entry => {
                        const value = Math.max(
                          0,
                          Math.min(100, entry.percentage ?? 0),
                        );
                        return (
                          <View key={entry.key} style={styles.trendRow}>
                            <Text
                              style={[
                                styles.trendLabel,
                                {
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                },
                              ]}>
                              {entry.label}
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
                                {
                                  color: colors.text,
                                  fontSize: typography.sizes.meta,
                                },
                              ]}>
                              {entry.percentage}%
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </>
              )}
            </SchoolersCard>
          </View>

          {owns ? (
            <SchoolersCard
              style={styles.panel}
              title={`Mark daily attendance · ${classLabel(classId, classes)}`}
              subtitle="Draft edits are saved before the sheet is submitted."
              headerRight={
                workflow !== 'draft' ? (
                  <SchoolersBadge
                    label={WORKFLOW_STATUS_LABELS[workflow] ?? workflow}
                    tone={WORKFLOW_STATUS_TONES[workflow] ?? 'neutral'}
                    icon={
                      LOCKED_WORKFLOWS.has(workflow) ? (
                        <LockKeyhole size={12} color={colors.danger} />
                      ) : undefined
                    }
                    size="sm"
                  />
                ) : undefined
              }>
              <View
                style={[
                  styles.dailyControls,
                  {gap: spacing.space3},
                ]}>
                <View style={styles.dateField}>
                  <SchoolersDatePicker
                    label="Date"
                    value={dailyDate}
                    onChange={value => {
                      if (value) setDailyDate(value);
                    }}
                    maxDate={todayKey}
                  />
                </View>
                <View
                  style={[
                    styles.dailyActions,
                    {gap: spacing.space2, marginTop: spacing.space4},
                  ]}>
                  <SchoolersButton
                    label="Save draft"
                    variant="primary"
                    size="compact"
                    onPress={() => {
                      void saveDraft();
                    }}
                    disabled={!canEdit || saving}
                    loading={saving}
                  />
                  <SchoolersButton
                    label="Submit sheet"
                    variant="outline"
                    size="compact"
                    onPress={() => {
                      void submitSheet();
                    }}
                    disabled={!canEdit || saving}
                    loading={saving && sessionId != null && !hasUnsavedStatuses}
                  />
                </View>
                {futureDate ? (
                  <SchoolersBadge
                    label="Future dates cannot be marked"
                    tone="warning"
                    size="sm"
                    style={styles.futureBadge}
                  />
                ) : null}
              </View>

              {!ownedByMe ? (
                <View style={{marginBottom: spacing.space3}}>
                  <FormBanner
                    tone="info"
                    message="This sheet belongs to another staff member, so it is read-only for you."
                  />
                </View>
              ) : null}

              {studentsQuery.isError || sheetQuery.isError ? (
                <View style={{gap: spacing.space2}}>
                  {studentsQuery.isError ? (
                    <SchoolersErrorState
                      title="Could not load the class roster"
                      message={apiErrorMessage(studentsQuery.error)}
                      onRetry={() => {
                        void studentsQuery.refetch();
                      }}
                      retryLabel="Retry roster"
                    />
                  ) : null}
                  {sheetQuery.isError ? (
                    <SchoolersErrorState
                      title="Could not load the daily sheet"
                      message={apiErrorMessage(sheetQuery.error)}
                      onRetry={() => {
                        void sheetQuery.refetch();
                      }}
                      retryLabel="Retry sheet"
                    />
                  ) : null}
                </View>
              ) : studentsQuery.isLoading || sheetQuery.isLoading ? (
                <SchoolersLoader
                  label="Loading the daily sheet..."
                  style={styles.spinner}
                />
              ) : dailyItems.length > 0 ? (
                <>
                  <View style={{gap: spacing.space2}}>
                    {dailyItems.map(student => {
                      const row = rows.find(
                        item => item.student_id === student.student_id,
                      );
                      const status = statuses[student.student_id] || 'Unmarked';
                      const canRequestCorrection =
                        Boolean(row) &&
                        LOCKED_WORKFLOWS.has(workflow) &&
                        (row?.status === 'Present' ||
                          row?.status === 'Absent');
                      return (
                        <View
                          key={student.student_id}
                          style={[
                            styles.sheetRow,
                            {
                              borderBottomColor: colors.borderSoft,
                            },
                          ]}>
                          <View style={styles.studentCell}>
                            <View
                              style={[
                                styles.avatar,
                                {backgroundColor: colors.primaryLight},
                              ]}>
                              <Text
                                style={[
                                  styles.avatarText,
                                  {color: colors.primary},
                                ]}>
                                {getInitials(student.name || '?')}
                              </Text>
                            </View>
                            <View style={styles.studentInfo}>
                              <Text
                                style={[
                                  styles.studentName,
                                  {
                                    color: colors.text,
                                    fontSize: typography.sizes.sm,
                                  },
                                ]}>
                                {student.name}
                              </Text>
                              <Text
                                style={[
                                  styles.studentSub,
                                  {
                                    color: colors.textMuted,
                                    fontSize: typography.sizes.xs,
                                  },
                                ]}>
                                {student.roll_number ||
                                  student.admission_no ||
                                  'No roll number'}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.statusSelect}>
                            <SchoolersDropdown
                              value={status}
                              options={DAY_STATUSES.map(option => ({
                                value: option,
                                label: option,
                              }))}
                              onChange={value =>
                                setStatuses(prev => ({
                                  ...prev,
                                  [student.student_id]: asDayStatus(value),
                                }))
                              }
                              disabled={!canEdit || saving}
                            />
                          </View>
                          {canRequestCorrection ? (
                            <SchoolersButton
                              label="Request correction"
                              variant="outline"
                              size="compact"
                              onPress={() => {
                                if (row) openCorrection(row);
                              }}
                              disabled={saving || correctionBusy}
                            />
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                  <SchoolersPagination
                    page={currentDailyPage}
                    totalPages={dailyTotalPages}
                    onChange={setDailyPage}
                    style={styles.pagination}
                  />
                </>
              ) : (
                <SchoolersEmptyState
                  title="No students yet"
                  description="Students enrolled in this class will appear here."
                />
              )}
            </SchoolersCard>
          ) : null}

          {owns && correctionFor ? (
            <SchoolersCard
              style={styles.panel}
              title="Attendance correction request"
              subtitle={`Student #${correctionFor.student_id} · ${formatDate(
                dailyDate,
                'MMM d, yyyy',
              )}`}>
              <View style={[styles.correctionForm, {gap: spacing.space3}]}>
                <View style={styles.correctionField}>
                  <Text
                    style={[
                      styles.fieldLabel,
                      {
                        color: colors.text,
                        fontSize: typography.sizes.label,
                        marginBottom: spacing.space1,
                      },
                    ]}>
                    Correct status
                  </Text>
                  <SchoolersDropdown
                    value={correctionStatus}
                    options={CORRECTION_STATUSES.map(option => ({
                      value: option,
                      label: option,
                    }))}
                    onChange={value =>
                      setCorrectionStatus(
                        value === 'Present' ? 'Present' : 'Absent',
                      )
                    }
                    disabled={correctionBusy}
                  />
                </View>
                <View style={styles.correctionReasonField}>
                  <SchoolersInput
                    label="Reason"
                    value={correctionReason}
                    onChangeText={setCorrectionReason}
                    placeholder="Why should this row change?"
                    editable={!correctionBusy}
                  />
                </View>
                <View
                  style={[
                    styles.correctionActions,
                    {gap: spacing.space2, marginTop: spacing.space4},
                  ]}>
                  <SchoolersButton
                    label="Cancel"
                    variant="outline"
                    size="compact"
                    onPress={() => {
                      setCorrectionFor(null);
                      setCorrectionReason('');
                    }}
                    disabled={correctionBusy}
                  />
                  <SchoolersButton
                    label="Send for approval"
                    variant="primary"
                    size="compact"
                    onPress={() => {
                      void submitCorrection();
                    }}
                    loading={correctionBusy}
                    disabled={correctionBusy}
                  />
                </View>
              </View>
            </SchoolersCard>
          ) : null}

          {owns ? (
            <SchoolersCard
              style={styles.panel}
              title="My attendance corrections"
              subtitle="Requests you have raised for submitted sheets.">
              {correctionsQuery.isError ? (
                <SchoolersErrorState
                  message={apiErrorMessage(correctionsQuery.error)}
                  onRetry={() => {
                    void correctionsQuery.refetch();
                  }}
                  retryLabel="Retry corrections"
                />
              ) : correctionsQuery.isLoading ? (
                <SchoolersLoader
                  label="Loading corrections..."
                  style={styles.spinner}
                />
              ) : (correctionsQuery.data ?? EMPTY_CORRECTIONS).length > 0 ? (
                <View style={{gap: spacing.space2}}>
                  {(correctionsQuery.data ?? EMPTY_CORRECTIONS).map(request => (
                    <View
                      key={request.request_id}
                      style={[
                        styles.correctionItem,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                        },
                      ]}>
                      <View style={styles.correctionItemHeader}>
                        <Text
                          style={[
                            styles.correctionItemTitle,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.sm,
                              fontWeight: typography.weights.semibold,
                            },
                          ]}>
                          Request #{request.request_id} ·{' '}
                          {request.date
                            ? formatDate(request.date, 'MMM d, yyyy')
                            : 'Date unavailable'}
                        </Text>
                        <SchoolersBadge
                          label={correctionStatusLabel(request.status)}
                          tone={correctionStatusTone(request.status)}
                          size="sm"
                        />
                      </View>
                      <Text
                        style={[
                          styles.correctionItemDetail,
                          {
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                          },
                        ]}>
                        Requested {request.requested_status} · {request.reason}
                      </Text>
                      {request.decision_note ? (
                        <Text
                          style={[
                            styles.correctionItemDetail,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          Decision note: {request.decision_note}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : (
                <SchoolersEmptyState
                  title="No correction requests"
                  description="No attendance correction requests yet."
                />
              )}
            </SchoolersCard>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

function tableColumnStyle(index: number) {
  switch (index) {
    case 0:
      return styles.colIndex;
    case 1:
      return styles.colStudent;
    case 2:
      return styles.colAdmission;
    case 3:
      return styles.colNumber;
    case 4:
      return styles.colNumber;
    case 5:
      return styles.colUnmarked;
    case 6:
      return styles.colPercentage;
    case 7:
      return styles.colStatus;
    default:
      return styles.colHistory;
  }
}

const styles = StyleSheet.create({
  scrollView: {flex: 1},
  content: {padding: 16, paddingBottom: 32},
  header: {marginBottom: 16},
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1},
  headerTitle: {fontWeight: '700'},
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  headerSubtitle: {flexShrink: 1},
  headerControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    marginTop: 12,
  },
  headerField: {minWidth: 160, flexGrow: 1},
  headerLabel: {marginBottom: 4},
  spinner: {marginTop: 20},
  noticeRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  noticeText: {flex: 1, lineHeight: 20},
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  summaryCard: {flexGrow: 1, flexBasis: 150},
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {fontWeight: '700'},
  mainGrid: {gap: 16, marginBottom: 4},
  panel: {marginBottom: 16},
  toolsRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12},
  searchWrap: {flex: 1, minWidth: 180},
  statusFilter: {minWidth: 150, flexGrow: 1},
  table: {borderWidth: 1, overflow: 'hidden'},
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  tableCell: {paddingHorizontal: 6},
  headerCell: {fontWeight: '600', textTransform: 'uppercase'},
  colIndex: {width: 28},
  colStudent: {flex: 2, minWidth: 130, flexDirection: 'row', alignItems: 'center'},
  colAdmission: {flex: 1, minWidth: 82},
  colNumber: {width: 58, textAlign: 'center'},
  colUnmarked: {width: 64, textAlign: 'center'},
  colPercentage: {width: 72, textAlign: 'center'},
  colStatus: {width: 100},
  colHistory: {width: 92},
  studentCell: {flexDirection: 'row', alignItems: 'center', gap: 8},
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 11, fontWeight: '700'},
  studentInfo: {flex: 1},
  studentName: {fontWeight: '600'},
  studentSub: {marginTop: 1},
  numberCell: {textAlign: 'center'},
  pagination: {marginTop: 8},
  donutRow: {flexDirection: 'row', alignItems: 'center', gap: 14},
  donut: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutValue: {fontWeight: '700'},
  donutLabel: {marginTop: 2},
  legend: {flex: 1},
  legendRow: {flexDirection: 'row', justifyContent: 'space-between'},
  legendLabel: {},
  legendValue: {},
  sectionLabel: {fontWeight: '700'},
  historyItem: {borderWidth: 1},
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyDate: {},
  historyDetail: {marginTop: 4, lineHeight: 18},
  trendRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  trendLabel: {width: 58},
  trendTrack: {flex: 1, height: 10, borderRadius: 5, overflow: 'hidden'},
  trendFill: {height: 10, borderRadius: 5},
  trendValue: {width: 42, textAlign: 'right', fontWeight: '600'},
  dailyControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  dateField: {minWidth: 180, flexGrow: 1},
  dailyActions: {flexDirection: 'row', alignItems: 'center'},
  futureBadge: {marginLeft: 8},
  sheetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  statusSelect: {width: 126},
  correctionForm: {flexDirection: 'row', flexWrap: 'wrap'},
  correctionField: {width: 150},
  correctionReasonField: {flex: 1, minWidth: 200},
  correctionActions: {flexDirection: 'row', alignItems: 'center'},
  fieldLabel: {fontWeight: '600'},
  correctionItem: {borderWidth: 1},
  correctionItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  correctionItemTitle: {flex: 1},
  correctionItemDetail: {marginTop: 4, lineHeight: 18},
});

export default TeacherAttendanceScreen;
