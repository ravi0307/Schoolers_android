/**
 * Teacher Marks & Examinations dashboard — native mirror of the web
 * `pages/teacher/TeacherMarksDashboard.jsx`.
 *
 * Lists the signed-in teacher's examination sessions, correction requests and
 * published results with filters, details sheets and mark-entry navigation.
 */

import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  BarChart3,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {useAuthStore} from '@/core/auth/authStore';
import {
  SchoolersAvatar,
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersInput,
  SchoolersLoader,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {
  useAcademicPeriods,
  useAcademicYears,
  useClasses,
  useExaminationTypes,
  useSubjects,
} from '@/features/academics';
import {useMyTeacherResponsibilities} from '@/features/attendance';
import {FormBanner} from '@/shared/components/FormBanner';
import type {
  ExaminationSessionRow,
  ExamResultsStudentRow,
  ExamResultsListingParams,
  MarkCorrectionRequest,
  MarksExamFilterValues,
  TeacherMarksEntryParams,
  TeacherExaminationFilters,
} from '../types';
import {useMarksLocalPagination, useMarksServerPagination} from '../pagination';
import {
  useExamResultsHistory,
  useExamResultsListing,
  useExamResultsOverview,
  useExamResultsStudentDetail,
  useMarkCorrectionRequests,
  useTeacherExaminations,
} from '../hooks';
import {
  EMPTY_MARKS_FILTERS,
  MARKS_EXPORT_RESULTS_NOTE,
  MARKS_PAGE_SIZE,
  accessibleExaminations,
  activePeriodYearId,
  buildTeacherExaminationFilters,
  classCatalogOptions,
  correctionCounts,
  correctionExaminationName,
  correctionStatusTone,
  correctionStudentName,
  examDetailsForSession,
  examinationRows,
  examTypeCatalogOptions,
  filterCorrectionRequests,
  filterExaminationRows,
  formatMarksDate,
  marksCount,
  marksDisplay,
  marksPercent,
  periodCatalogOptions,
  preferredResultsExamId,
  resultsClassOptions,
  resultsDistribution,
  resultsSubjectOptions,
  sameId,
  sessionAction,
  statusBadgeTone,
  statusLabel,
  subjectCatalogOptions,
  yearCatalogOptions,
} from '../utils';
import {MarksBadge} from '../components/MarksBadge';
import {MarksPager} from '../components/MarksPager';
import {MarksRetryNotice} from '../components/MarksRetryNotice';
import {
  MarksStatCard,
  marksStatForeground,
  type MarksStatTone,
} from '../components/MarksStatCard';
import {ExamDetailsSheet} from '../components/ExamDetailsSheet';
import {CorrectionRequestSheet} from '../components/CorrectionRequestSheet';
import {StudentResultSheet} from '../components/StudentResultSheet';

export type TeacherMarksTab =
  | 'overview'
  | 'examinations'
  | 'corrections'
  | 'results';

export type TeacherMarksTarget = 'TeacherMarks' | 'TeacherMarksEntry';

export interface TeacherMarksDashboardNavigation {
  navigate: (
    screen: TeacherMarksTarget,
    params?: TeacherMarksEntryParams,
  ) => void;
  setParams?: (params: Record<string, unknown>) => void;
}

export interface TeacherMarksDashboardScreenProps {
  navigation?: TeacherMarksDashboardNavigation;
}

const TABS: Array<{
  id: TeacherMarksTab;
  label: string;
  Icon: typeof ClipboardList;
}> = [
  {id: 'overview', label: 'Overview', Icon: ClipboardList},
  {id: 'examinations', label: 'Examinations', Icon: FileText},
  {id: 'corrections', label: 'Corrections', Icon: RefreshCw},
  {id: 'results', label: 'Results & Analytics', Icon: BarChart3},
];

type SummaryKey =
  | 'upcoming'
  | 'pending_marks'
  | 'drafts'
  | 'submitted'
  | 'published'
  | 'pending_corrections';

const SUMMARY_CARDS: Array<{
  key: SummaryKey;
  label: string;
  tone: MarksStatTone;
  Icon: typeof CalendarDays;
}> = [
  {key: 'upcoming', label: 'Upcoming Exams', tone: 'blue', Icon: CalendarDays},
  {key: 'pending_marks', label: 'Pending Marks', tone: 'amber', Icon: Pencil},
  {key: 'drafts', label: 'Draft', tone: 'purple', Icon: FileText},
  {key: 'submitted', label: 'Submitted', tone: 'green', Icon: Send},
  {key: 'published', label: 'Published', tone: 'teal', Icon: ShieldCheck},
  {
    key: 'pending_corrections',
    label: 'Correction Requests',
    tone: 'red',
    Icon: RotateCcw,
  },
];

const EXAM_STATUS_OPTIONS = [
  {value: '', label: 'All Statuses'},
  {value: 'draft', label: 'Draft'},
  {value: 'scheduled', label: 'Scheduled'},
  {value: 'in_progress', label: 'In Progress'},
  {value: 'published', label: 'Published'},
  {value: 'cancelled', label: 'Cancelled'},
];

const CORRECTION_STATUS_OPTIONS = [
  {value: '', label: 'All statuses'},
  {value: 'pending', label: 'pending'},
  {value: 'approved', label: 'approved'},
  {value: 'rejected', label: 'rejected'},
];

export function TeacherMarksDashboardScreen({
  navigation,
}: TeacherMarksDashboardScreenProps = {}): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const user = useAuthStore(state => state.user);
  const schoolId = user?.schoolId ?? null;

  const [activeTab, setActiveTab] = useState<TeacherMarksTab>('overview');
  const [filters, setFilters] = useState<MarksExamFilterValues>({
    ...EMPTY_MARKS_FILTERS,
  });
  const [search, setSearch] = useState('');
  const [detailExam, setDetailExam] = useState<ReturnType<
    typeof examDetailsForSession
  > | null>(null);
  const [correctionStatus, setCorrectionStatus] = useState('');
  const [detailRequest, setDetailRequest] =
    useState<MarkCorrectionRequest | null>(null);
  const [refreshingRequest, setRefreshingRequest] = useState(false);
  const [correctionRefreshError, setCorrectionRefreshError] = useState<
    string | null
  >(null);
  const [resultsExamId, setResultsExamId] = useState('');
  const [resultClass, setResultClass] = useState('');
  const [resultSubject, setResultSubject] = useState('');
  const [resultSearchInput, setResultSearchInput] = useState('');
  const [resultSearch, setResultSearch] = useState('');
  const [resultPage, setResultPage] = useState(1);
  const [student, setStudent] = useState<ExamResultsStudentRow | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const responsibilitiesQuery = useMyTeacherResponsibilities();
  const responsibilitiesLoading = responsibilitiesQuery.isLoading;
  const responsibilitiesUnavailable =
    responsibilitiesQuery.isError && responsibilitiesQuery.data === undefined;

  const apiFilters = useMemo<TeacherExaminationFilters>(
    () => buildTeacherExaminationFilters(filters),
    [filters],
  );

  const examsQuery = useTeacherExaminations(apiFilters);
  const allExamsQuery = useTeacherExaminations();

  const yearsQuery = useAcademicYears();
  const periodYearId = useMemo(
    () => activePeriodYearId(filters.year, yearsQuery.data),
    [filters.year, yearsQuery.data],
  );
  const periodsQuery = useAcademicPeriods(periodYearId);
  const examTypesQuery = useExaminationTypes();
  const classesQuery = useClasses();
  const subjectsQuery = useSubjects();

  const sessionRows = useMemo(
    () => examinationRows(examsQuery.data),
    [examsQuery.data],
  );
  const visibleRows = useMemo(
    () => filterExaminationRows(sessionRows, apiFilters, search),
    [sessionRows, apiFilters, search],
  );
  const pager = useMarksLocalPagination(visibleRows, MARKS_PAGE_SIZE);
  const summary = examsQuery.data?.summary ?? null;

  const examsLoading = examsQuery.isLoading && examsQuery.data === undefined;
  const examsUnavailable =
    examsQuery.isError && examsQuery.data === undefined;
  const examsError = examsUnavailable
    ? `Could not load examinations: ${apiErrorMessage(examsQuery.error)}`
    : null;

  const yearOptions = useMemo(
    () => [{value: '', label: 'All Years'}, ...yearCatalogOptions(yearsQuery.data)],
    [yearsQuery.data],
  );
  const periodOptions = useMemo(
    () => [
      {value: '', label: 'All Periods'},
      ...periodCatalogOptions(periodsQuery.data),
    ],
    [periodsQuery.data],
  );
  const typeOptions = useMemo(
    () => [
      {value: '', label: 'All Types'},
      ...examTypeCatalogOptions(examTypesQuery.data),
    ],
    [examTypesQuery.data],
  );
  const classOptions = useMemo(
    () => [
      {value: '', label: 'All Classes'},
      ...classCatalogOptions(classesQuery.data),
    ],
    [classesQuery.data],
  );
  const subjectOptions = useMemo(
    () => [
      {value: '', label: 'All Subjects'},
      ...subjectCatalogOptions(subjectsQuery.data),
    ],
    [subjectsQuery.data],
  );

  const correctionsQuery = useMarkCorrectionRequests();
  const correctionCountsValue = useMemo(
    () => correctionCounts(correctionsQuery.data),
    [correctionsQuery.data],
  );
  const visibleCorrections = useMemo(
    () => filterCorrectionRequests(correctionsQuery.data, correctionStatus),
    [correctionsQuery.data, correctionStatus],
  );
  const correctionPager = useMarksLocalPagination(
    visibleCorrections,
    MARKS_PAGE_SIZE,
  );
  const correctionsLoading =
    correctionsQuery.isLoading && correctionsQuery.data === undefined;
  const correctionsUnavailable =
    correctionsQuery.isError && correctionsQuery.data === undefined;
  const correctionsError = correctionsUnavailable
    ? `Could not load correction requests: ${apiErrorMessage(
        correctionsQuery.error,
      )}`
    : null;

  const accessibleExams = useMemo(
    () => accessibleExaminations(allExamsQuery.data),
    [allExamsQuery.data],
  );
  const resultClassOptions = useMemo(
    () => resultsClassOptions(allExamsQuery.data?.examinations),
    [allExamsQuery.data],
  );
  const resultSubjectOptions = useMemo(
    () => resultsSubjectOptions(allExamsQuery.data?.examinations),
    [allExamsQuery.data],
  );
  const allExamsLoading =
    allExamsQuery.isLoading && allExamsQuery.data === undefined;
  const allExamsUnavailable =
    allExamsQuery.isError && allExamsQuery.data === undefined;
  const allExamsError = allExamsUnavailable
    ? `Could not load examinations: ${apiErrorMessage(allExamsQuery.error)}`
    : null;

  useEffect(() => {
    if (allExamsQuery.data === undefined) {
      return;
    }
    if (!accessibleExams.length) {
      setResultsExamId('');
      return;
    }
    const next = preferredResultsExamId(accessibleExams, resultsExamId);
    if (next !== resultsExamId) {
      setResultsExamId(next);
    }
  }, [allExamsQuery.data, accessibleExams, resultsExamId]);

  useEffect(() => {
    setStudent(null);
    setResultPage(1);
  }, [resultsExamId, resultClass, resultSubject, resultSearch]);

  const selectedResultsExam =
    accessibleExams.find(exam => sameId(exam.exam_id, resultsExamId)) ?? null;
  const resultsExamNumericId = resultsExamId
    ? Number(resultsExamId)
    : null;

  const overviewQuery = useExamResultsOverview(
    resultsExamNumericId,
    schoolId,
    resultsExamNumericId != null && Number.isFinite(resultsExamNumericId),
  );
  const listingParams = useMemo<ExamResultsListingParams>(
    () => ({
      page: resultPage,
      page_size: MARKS_PAGE_SIZE,
      class_id: resultClass ? Number(resultClass) : undefined,
      subject_id: resultSubject ? Number(resultSubject) : undefined,
      search: resultSearch || undefined,
      result_status: 'published',
    }),
    [resultPage, resultClass, resultSubject, resultSearch],
  );
  const listingQuery = useExamResultsListing(
    resultsExamNumericId,
    listingParams,
    resultsExamNumericId != null && Number.isFinite(resultsExamNumericId),
  );
  const resultsPager = useMarksServerPagination({
    page: resultPage,
    setPage: setResultPage,
    items: listingQuery.data?.items,
    total: listingQuery.data?.total ?? 0,
    resetKey: `${resultsExamId}:${resultClass}:${resultSubject}:${resultSearch}`,
  });
  const listingLoading =
    listingQuery.isLoading && listingQuery.data === undefined;
  const overviewUnavailable =
    overviewQuery.isError && overviewQuery.data === undefined;
  const listingUnavailable =
    listingQuery.isError && listingQuery.data === undefined;
  const resultsError = listingUnavailable
    ? `Could not load examination results: ${apiErrorMessage(
        listingQuery.error,
      )}`
    : overviewUnavailable
    ? `Could not load result summary: ${apiErrorMessage(overviewQuery.error)}`
    : null;

  const studentDetailQuery = useExamResultsStudentDetail(
    resultsExamNumericId,
    student?.student_id ?? null,
    schoolId,
    student != null,
  );
  const studentHistoryQuery = useExamResultsHistory(
    student?.student_id ?? null,
    schoolId,
    student != null,
  );
  const studentDetailUnavailable =
    studentDetailQuery.isError && studentDetailQuery.data === undefined;
  const studentHistoryUnavailable =
    studentHistoryQuery.isError && studentHistoryQuery.data === undefined;
  const studentSheetError = studentDetailUnavailable
    ? `Could not load student result: ${apiErrorMessage(
        studentDetailQuery.error,
      )}`
    : studentHistoryUnavailable
    ? `Could not load student history: ${apiErrorMessage(
        studentHistoryQuery.error,
      )}`
    : null;
  const studentSheetLoading =
    (studentDetailQuery.isLoading && studentDetailQuery.data === undefined) ||
    (studentHistoryQuery.isLoading && studentHistoryQuery.data === undefined);

  const distribution = useMemo(
    () => resultsDistribution(listingQuery.data),
    [listingQuery.data],
  );

  const openSession = (row: {
    session_id: number;
    exam_id?: number | null;
    workflow_status?: string | null;
    can_enter?: boolean | null;
    entered?: number | null;
  }) => {
    const action = sessionAction(row);
    if (action === 'View Results') {
      setResultsExamId(String(row.exam_id));
      setDetailExam(null);
      setActiveTab('results');
      return;
    }
    navigation?.navigate('TeacherMarksEntry', {sessionId: row.session_id});
  };

  const openRoster = (row: {session_id: number}) => {
    setDetailExam(null);
    navigation?.navigate('TeacherMarksEntry', {sessionId: row.session_id});
  };

  const openExamDetails = (row: ExaminationSessionRow) => {
    setDetailExam(examDetailsForSession(examsQuery.data, row));
  };

  const refreshCorrectionHistory = async () => {
    const requestedId = detailRequest?.request_id;
    setRefreshingRequest(true);
    setCorrectionRefreshError(null);
    try {
      const result = await correctionsQuery.refetch();
      if (result.error) {
        setCorrectionRefreshError(
          `Could not refresh correction request: ${apiErrorMessage(
            result.error,
          )}`,
        );
        return;
      }
      const rows = Array.isArray(result.data) ? result.data : [];
      const updated = rows.find(item =>
        sameId(item?.request_id, requestedId),
      );
      if (!updated) {
        return;
      }
      setDetailRequest(current =>
        current != null && sameId(current.request_id, requestedId)
          ? updated
          : current,
      );
    } catch (error) {
      setCorrectionRefreshError(
        `Could not refresh correction request: ${apiErrorMessage(error)}`,
      );
    } finally {
      setRefreshingRequest(false);
    }
  };

  const startEntry = () => {
    const target = visibleRows.find(row => {
      const action = sessionAction(row);
      return action === 'Enter Marks' || action === 'Continue Draft';
    });
    if (target) {
      openSession(target);
      return;
    }
    setActiveTab('examinations');
  };

  const selectTab = (tab: TeacherMarksTab) => {
    setActiveTab(tab);
    setExportNotice(null);
  };

  const setFilter = (key: keyof MarksExamFilterValues, value: string) => {
    setFilters(current => ({
      ...current,
      [key]: value,
      ...(key === 'year' ? {period: ''} : {}),
    }));
  };

  const resetFilters = () => {
    setFilters({...EMPTY_MARKS_FILTERS});
    setSearch('');
  };

  const renderFilters = () => (
    <SchoolersCard
      testID="marks-filters"
      title="Examination filters"
      style={{marginBottom: spacing.space3}}
      contentStyle={{gap: spacing.space3}}>
      <View style={[styles.filterRow, {gap: spacing.space2}]}>
        <View style={styles.filterField}>
          <SchoolersDropdown
            testID="marks-year-filter"
            label="Academic Year"
            value={filters.year}
            options={yearOptions}
            onChange={value => setFilter('year', value)}
          />
        </View>
        <View style={styles.filterField}>
          <SchoolersDropdown
            testID="marks-period-filter"
            label="Academic Period"
            value={filters.period}
            options={periodOptions}
            onChange={value => setFilter('period', value)}
          />
        </View>
      </View>
      <View style={[styles.filterRow, {gap: spacing.space2}]}>
        <View style={styles.filterField}>
          <SchoolersDropdown
            testID="marks-type-filter"
            label="Examination Type"
            value={filters.type}
            options={typeOptions}
            onChange={value => setFilter('type', value)}
          />
        </View>
        <View style={styles.filterField}>
          <SchoolersDropdown
            testID="marks-class-filter"
            label="Class"
            value={filters.class}
            options={classOptions}
            onChange={value => setFilter('class', value)}
          />
        </View>
      </View>
      <View style={[styles.filterRow, {gap: spacing.space2}]}>
        <View style={styles.filterField}>
          <SchoolersDropdown
            testID="marks-subject-filter"
            label="Subject"
            value={filters.subject}
            options={subjectOptions}
            onChange={value => setFilter('subject', value)}
          />
        </View>
        <View style={styles.filterField}>
          <SchoolersDropdown
            testID="marks-status-filter"
            label="Status"
            value={filters.status}
            options={EXAM_STATUS_OPTIONS}
            onChange={value => setFilter('status', value)}
          />
        </View>
      </View>
      <SchoolersSearchBar
        testID="marks-search"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by examination, class or subject..."
      />
      <SchoolersButton
        testID="marks-reset-filters"
        label="Reset"
        variant="subtle"
        size="compact"
        leftIcon={<RotateCcw size={14} color={colors.primary} />}
        onPress={resetFilters}
        style={styles.alignStart}
      />
    </SchoolersCard>
  );

  const renderRows = (compact: boolean) => {
    if (examsLoading) {
      return (
        <SchoolersLoader
          testID="marks-exams-loading"
          label="Loading examinations"
        />
      );
    }
    if (examsError) {
      return (
        <MarksRetryNotice
          testID="marks-exams-error"
          message={examsError}
          onRetry={() => void examsQuery.refetch()}
        />
      );
    }
    if (!visibleRows.length) {
      return (
        <SchoolersEmptyState
          testID="marks-exams-empty"
          title="No examinations found"
          description="No sessions match the selected filters."
        />
      );
    }
    return (
      <>
        <View style={{gap: spacing.space2}}>
          {pager.pageItems.map((row, index) => {
            const action = sessionAction(row);
            const pending = Number(row.pending_corrections) > 0;
            return (
              <View
                key={row.session_id}
                testID={`marks-session-row-${row.session_id}`}
                style={[
                  styles.rowCard,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space3,
                    gap: spacing.space2,
                  },
                ]}>
                <View style={styles.rowTop}>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                    }}>
                    #{pager.start + index + 1}
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                      flex: 1,
                    }}>
                    {marksDisplay(row.examination_name)}
                  </Text>
                  <MarksBadge
                    testID={`marks-session-status-${row.session_id}`}
                    label={statusLabel(row.workflow_status)}
                    tone={statusBadgeTone(row.workflow_status)}
                    size="sm"
                  />
                </View>
                <View style={[styles.metaWrap, {gap: spacing.space2}]}>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Period: {marksDisplay(row.academic_period)}
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Class: {marksDisplay(row.class_name)}
                  </Text>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Subject: {marksDisplay(row.subject_name)}
                  </Text>
                  <View style={styles.dateRow}>
                    <Calendar size={13} color={colors.textMuted} />
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      {row.exam_date ? formatMarksDate(row.exam_date) : '—'}
                    </Text>
                  </View>
                </View>
                <View style={[styles.actionsRow, {gap: spacing.space2}]}>
                  <SchoolersButton
                    testID={`marks-session-action-${row.session_id}`}
                    label={action}
                    variant="outline"
                    size="compact"
                    onPress={() => {
                      if (compact) {
                        setDetailExam(null);
                      }
                      openSession(row);
                    }}
                  />
                  {action === 'View Results' ? (
                    <SchoolersButton
                      testID={`marks-session-roster-${row.session_id}`}
                      label="View Roster"
                      variant="ghost"
                      size="compact"
                      onPress={() => {
                        if (compact) {
                          setDetailExam(null);
                        }
                        openRoster(row);
                      }}
                    />
                  ) : null}
                  {!compact ? (
                    <SchoolersButton
                      testID={`marks-session-more-${row.session_id}`}
                      label="⋮"
                      accessibilityLabel="More actions"
                      variant="ghost"
                      size="compact"
                      onPress={() => openExamDetails(row)}
                    />
                  ) : null}
                  {pending ? (
                    <SchoolersButton
                      testID={`marks-session-corrections-${row.session_id}`}
                      label="View Corrections"
                      variant="ghost"
                      size="compact"
                      onPress={() => {
                        setDetailExam(null);
                        setActiveTab('corrections');
                      }}
                    />
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
        <MarksPager
          testID="marks-sessions-pager"
          page={pager.page}
          pageCount={pager.pageCount}
          pageSize={pager.pageSize}
          total={pager.total}
          start={pager.start}
          end={pager.end}
          onChange={pager.setPage}
          label="examinations"
        />
      </>
    );
  };

  const renderOverview = () => (
    <View style={{gap: spacing.space3}}>
      <View
        testID="marks-summary-cards"
        style={[styles.statGrid, {gap: spacing.space2}]}>
        {SUMMARY_CARDS.map(({key, label, tone, Icon}) => (
          <MarksStatCard
            key={key}
            testID={`marks-summary-${key}`}
            valueTestID={`marks-summary-${key}-value`}
            label={label}
            value={marksCount(summary?.[key])}
            tone={tone}
            icon={
              <Icon size={18} color={marksStatForeground(tone)} strokeWidth={2.2} />
            }
          />
        ))}
      </View>
      {renderFilters()}
      <SchoolersCard
        testID="marks-overview-panel"
        title="Examination sessions"
        contentStyle={{gap: spacing.space3}}>
        {renderRows(false)}
      </SchoolersCard>
    </View>
  );

  const renderExaminations = () => (
    <View style={{gap: spacing.space3}}>
      {renderFilters()}
      <SchoolersCard
        testID="marks-examinations-panel"
        title="Examination sessions"
        subtitle="Actions follow the teacher scope and workflow returned by the server."
        contentStyle={{gap: spacing.space3}}>
        {renderRows(false)}
      </SchoolersCard>
    </View>
  );

  const renderCorrections = () => {
    const cards: Array<{
      key: 'total' | 'approved' | 'rejected' | 'pending';
      label: string;
      tone: MarksStatTone;
      Icon: typeof ClipboardList;
    }> = [
      {key: 'total', label: 'Total Requests', tone: 'blue', Icon: ClipboardList},
      {key: 'approved', label: 'Approved', tone: 'green', Icon: CheckCircle2},
      {key: 'rejected', label: 'Rejected', tone: 'red', Icon: XCircle},
      {key: 'pending', label: 'Pending', tone: 'amber', Icon: RefreshCw},
    ];
    return (
      <View style={{gap: spacing.space3}}>
        <View
          testID="marks-correction-cards"
          style={[styles.statGrid, {gap: spacing.space2}]}>
          {cards.map(({key, label, tone, Icon}) => (
            <MarksStatCard
              key={key}
              testID={`marks-correction-${key}`}
              valueTestID={`marks-correction-${key}-value`}
              label={label}
              value={marksCount(correctionCountsValue[key])}
              tone={tone}
              icon={
                <Icon
                  size={18}
                  color={marksStatForeground(tone)}
                  strokeWidth={2.2}
                />
              }
            />
          ))}
        </View>
        <SchoolersCard
          testID="marks-corrections-panel"
          title="Correction Requests"
          subtitle="Teachers propose changes; an authorized admin decides them."
          contentStyle={{gap: spacing.space3}}>
          <View style={styles.lookupField}>
            <SchoolersDropdown
              testID="marks-correction-status-filter"
              label="Status"
              value={correctionStatus}
              options={CORRECTION_STATUS_OPTIONS}
              onChange={setCorrectionStatus}
            />
          </View>
          {correctionsError ? (
            <MarksRetryNotice
              testID="marks-corrections-error"
              message={correctionsError}
              onRetry={() => void correctionsQuery.refetch()}
            />
          ) : null}
          {correctionsLoading ? (
            <SchoolersLoader
              testID="marks-corrections-loading"
              label="Loading correction requests"
            />
          ) : null}
          {!correctionsLoading &&
          !correctionsUnavailable &&
          visibleCorrections.length === 0 ? (
            <SchoolersEmptyState
              testID="marks-corrections-empty"
              title="No correction requests"
              description="You have not requested any mark corrections."
            />
          ) : null}
          {visibleCorrections.length > 0 ? (
            <>
              <View style={{gap: spacing.space2}}>
                {correctionPager.pageItems.map((request, index) => (
                  <View
                    key={request.request_id}
                    testID={`marks-correction-row-${request.request_id}`}
                    style={[
                      styles.rowCard,
                      {
                        backgroundColor: colors.surfaceRaised,
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                        gap: spacing.space2,
                      },
                    ]}>
                    <View style={styles.rowTop}>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        #{correctionPager.start + index + 1}
                      </Text>
                      <SchoolersAvatar
                        name={request.student_name || '?'}
                        size={34}
                      />
                      <View style={styles.rowCopy}>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            fontWeight: typography.weights.bold,
                          }}>
                          {correctionStudentName(request)}
                        </Text>
                        {request.admission_no ? (
                          <Text
                            style={{
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                            }}>
                            {request.admission_no}
                          </Text>
                        ) : null}
                      </View>
                      <MarksBadge
                        testID={`marks-correction-status-${request.request_id}`}
                        label={statusLabel(request.status)}
                        tone={correctionStatusTone(request.status)}
                        size="sm"
                      />
                    </View>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {correctionExaminationName(request)}
                    </Text>
                    <View style={[styles.metaWrap, {gap: spacing.space2}]}>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        Subject: {marksDisplay(request.subject_name)}
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        Previous: {marksDisplay(
                          request.previous_score ?? request.old_score,
                        )}
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        Requested: {marksDisplay(
                          request.requested_score ??
                            request.requested_grade_label,
                        )}
                      </Text>
                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        Date:{' '}
                        {request.created_at
                          ? formatMarksDate(request.created_at)
                          : '—'}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      Reason: {marksDisplay(request.reason)}
                    </Text>
                    <SchoolersButton
                      testID={`marks-correction-view-${request.request_id}`}
                      label="View Request"
                      variant="outline"
                      size="compact"
                      leftIcon={<Eye size={14} color={colors.primary} />}
                      onPress={() => {
                        setCorrectionRefreshError(null);
                        setDetailRequest(request);
                      }}
                      style={styles.alignStart}
                    />
                  </View>
                ))}
              </View>
              <MarksPager
                testID="marks-corrections-pager"
                page={correctionPager.page}
                pageCount={correctionPager.pageCount}
                pageSize={correctionPager.pageSize}
                total={correctionPager.total}
                start={correctionPager.start}
                end={correctionPager.end}
                onChange={correctionPager.setPage}
                label="correction requests"
              />
            </>
          ) : null}
        </SchoolersCard>
      </View>
    );
  };

  const renderResults = () => {
    const overview = overviewQuery.data;
    const statCards: Array<{
      key: string;
      label: string;
      value: string;
      tone: MarksStatTone;
      Icon: typeof Users;
    }> = [
      {
        key: 'total_students',
        label: 'Total Students',
        value: marksCount(overview?.total_students),
        tone: 'blue',
        Icon: Users,
      },
      {
        key: 'results_published',
        label: 'Results Published',
        value: marksCount(overview?.results_published),
        tone: 'green',
        Icon: CheckCircle2,
      },
      {
        key: 'incomplete_results',
        label: 'Incomplete Results',
        value: marksCount(overview?.incomplete_results),
        tone: 'amber',
        Icon: Clock,
      },
      {
        key: 'class_average',
        label: 'Class Average',
        value: marksPercent(overview?.class_average),
        tone: 'blue',
        Icon: TrendingUp,
      },
      {
        key: 'highest_score',
        label: 'Highest Score',
        value: marksPercent(overview?.highest_score),
        tone: 'teal',
        Icon: Trophy,
      },
    ];

    const items = resultsPager.pageItems;

    return (
      <View style={{gap: spacing.space3}}>
        <SchoolersCard
          testID="marks-results-filters"
          contentStyle={{gap: spacing.space3}}>
          <SchoolersDropdown
            testID="marks-results-exam"
            label="Examination"
            value={resultsExamId}
            options={[
              {value: '', label: 'Select examination'},
              ...accessibleExams.map(exam => ({
                value: String(exam.exam_id),
                label: marksDisplay(exam.name),
              })),
            ]}
            onChange={setResultsExamId}
          />
          <View style={[styles.filterRow, {gap: spacing.space2}]}>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="marks-results-class"
                label="Class"
                value={resultClass}
                options={[
                  {value: '', label: 'All Classes'},
                  ...resultClassOptions,
                ]}
                onChange={setResultClass}
              />
            </View>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="marks-results-subject"
                label="Subject"
                value={resultSubject}
                options={[
                  {value: '', label: 'All Subjects'},
                  ...resultSubjectOptions,
                ]}
                onChange={setResultSubject}
              />
            </View>
          </View>
          <SchoolersInput
            testID="marks-results-search"
            label="Search student"
            value={resultSearchInput}
            onChangeText={setResultSearchInput}
            placeholder="Search student"
          />
          <View style={[styles.actionsRow, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="marks-results-apply"
              label="Apply"
              variant="outline"
              size="compact"
              onPress={() => {
                setResultSearch(resultSearchInput);
                setResultPage(1);
              }}
            />
            <SchoolersButton
              testID="marks-results-export"
              label="Export CSV"
              variant="ghost"
              size="compact"
              onPress={() => setExportNotice(MARKS_EXPORT_RESULTS_NOTE)}
            />
          </View>
          {exportNotice ? (
            <FormBanner
              testID="marks-export-notice"
              tone="info"
              message={exportNotice}
            />
          ) : null}
        </SchoolersCard>

        {allExamsLoading ? (
          <SchoolersLoader
            testID="marks-results-exams-loading"
            label="Loading examinations"
          />
        ) : null}
        {allExamsError ? (
          <MarksRetryNotice
            testID="marks-results-exams-error"
            message={allExamsError}
            onRetry={() => void allExamsQuery.refetch()}
          />
        ) : null}
        {!allExamsLoading && !allExamsUnavailable && !selectedResultsExam ? (
          <SchoolersEmptyState
            testID="marks-results-no-exam"
            title="No accessible examination"
            description="Select an examination to see its results."
          />
        ) : null}
        {selectedResultsExam ? (
          <>
            {resultsError ? (
              <MarksRetryNotice
                testID="marks-results-error"
                message={resultsError}
                onRetry={() => {
                  if (overviewUnavailable) {
                    void overviewQuery.refetch();
                  }
                  if (listingUnavailable) {
                    void listingQuery.refetch();
                  }
                }}
              />
            ) : null}
            <View
              testID="marks-results-summary"
              style={[styles.statGrid, {gap: spacing.space2}]}>
              {statCards.map(({key, label, value, tone, Icon}) => (
                <MarksStatCard
                  key={key}
                  testID={`marks-results-stat-${key}`}
                  valueTestID={`marks-results-stat-${key}-value`}
                  label={label}
                  value={value}
                  tone={tone}
                  icon={
                    <Icon
                      size={18}
                      color={marksStatForeground(tone)}
                      strokeWidth={2.2}
                    />
                  }
                />
              ))}
            </View>
            <SchoolersCard
              testID="marks-results-panel"
              title="Student results"
              subtitle="Only published rows returned by the results API are shown."
              contentStyle={{gap: spacing.space3}}>
              {listingLoading ? (
                <SchoolersLoader
                  testID="marks-results-loading"
                  label="Loading results"
                />
              ) : null}
              {!listingLoading &&
              !listingUnavailable &&
              items.length === 0 ? (
                <SchoolersEmptyState
                  testID="marks-results-empty"
                  title="No results"
                  description="No published results match this selection."
                />
              ) : null}
              {items.length > 0 ? (
                <>
                  <View style={{gap: spacing.space2}}>
                    {items.map(row => (
                      <View
                        key={row.student_id}
                        testID={`marks-result-row-${row.student_id}`}
                        style={[
                          styles.rowCard,
                          {
                            backgroundColor: colors.surfaceRaised,
                            borderColor: colors.borderSoft,
                            borderRadius: radii.md,
                            padding: spacing.space3,
                            gap: spacing.space2,
                          },
                        ]}>
                        <View style={styles.rowTop}>
                          <View style={styles.rowCopy}>
                            <Text
                              style={{
                                color: colors.text,
                                fontSize: typography.sizes.sm,
                                fontWeight: typography.weights.bold,
                              }}>
                              {marksDisplay(row.name)}
                            </Text>
                            <Text
                              style={{
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                                marginTop: 2,
                              }}>
                              Admission: {marksDisplay(row.admission_no)} ·
                              Class: {marksDisplay(row.class_name)}
                            </Text>
                          </View>
                          <MarksBadge
                            label={marksDisplay(row.result_status)}
                            tone={
                              row.result_status === 'published'
                                ? 'green'
                                : 'amber'
                            }
                            size="sm"
                          />
                        </View>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                          }}>
                          Obtained: {marksDisplay(row.marks_obtained)} /{' '}
                          {marksDisplay(row.maximum_marks)} · Percentage:{' '}
                          {marksPercent(row.percentage)} · Grade:{' '}
                          {marksDisplay(row.grade)}
                        </Text>
                        <SchoolersButton
                          testID={`marks-result-view-${row.student_id}`}
                          label="View Details"
                          variant="outline"
                          size="compact"
                          onPress={() => setStudent(row)}
                          style={styles.alignStart}
                        />
                      </View>
                    ))}
                  </View>
                  <MarksPager
                    testID="marks-results-pager"
                    page={resultsPager.page}
                    pageCount={resultsPager.pageCount}
                    pageSize={resultsPager.pageSize}
                    total={resultsPager.total}
                    start={resultsPager.start}
                    end={resultsPager.end}
                    onChange={resultsPager.setPage}
                    label="students"
                  />
                </>
              ) : null}
            </SchoolersCard>
            {distribution.rows.length > 0 ? (
              <SchoolersCard
                testID="marks-results-distribution"
                title={distribution.title}
                contentStyle={{gap: spacing.space2}}>
                {distribution.rows.map(item => (
                  <View
                    key={item.label}
                    testID={`marks-distribution-${item.label}`}
                    style={styles.distributionRow}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        flex: 1,
                      }}>
                      {item.label}
                    </Text>
                    <View
                      style={[
                        styles.barTrack,
                        {
                          backgroundColor: colors.neutral100,
                          borderRadius: radii.full,
                        },
                      ]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.max(0, Math.min(100, item.pct))}%`,
                            backgroundColor: colors.primary,
                            borderRadius: radii.full,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {item.count}
                    </Text>
                  </View>
                ))}
              </SchoolersCard>
            ) : null}
          </>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.content, {padding: spacing.space4}]}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={[styles.headerTitleWrap, {gap: spacing.space2}]}>
              <View
                style={[
                  styles.headerIcon,
                  {
                    backgroundColor: colors.primaryLight,
                    borderRadius: radii.md,
                  },
                ]}>
                <GraduationCap size={24} color={colors.primary} />
              </View>
              <View style={styles.headerText}>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.pageTitle,
                    fontWeight: typography.weights.extrabold,
                  }}>
                  Marks & Examinations
                </Text>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.sm,
                    marginTop: 2,
                  }}>
                  Manage examinations, enter marks, review requests and
                  published results.
                </Text>
              </View>
            </View>
            <SchoolersButton
              testID="teacher-marks-enter"
              label="Enter Marks"
              disabled={responsibilitiesLoading}
              leftIcon={<Plus size={16} color={colors.white} />}
              onPress={startEntry}
            />
          </View>
        </View>

        {responsibilitiesUnavailable ? (
          <View style={{marginBottom: spacing.space3}}>
            <MarksRetryNotice
              testID="teacher-marks-responsibilities-error"
              message={`Could not load teacher responsibilities: ${apiErrorMessage(
                responsibilitiesQuery.error,
              )}`}
              onRetry={() => void responsibilitiesQuery.refetch()}
            />
          </View>
        ) : null}

        <View
          testID="teacher-marks-tabs"
          accessibilityRole="tablist"
          style={[styles.tabsRow, {gap: spacing.space2}]}>
          {TABS.map(tab => {
            const selected = activeTab === tab.id;
            const TabIcon = tab.Icon;
            return (
              <Pressable
                key={tab.id}
                testID={`teacher-marks-tab-${tab.id}`}
                accessibilityRole="tab"
                accessibilityState={{selected}}
                onPress={() => selectTab(tab.id)}
                style={[
                  styles.tab,
                  {
                    borderColor: selected ? colors.primary : colors.borderSoft,
                    borderRadius: radii.md,
                    backgroundColor: selected
                      ? colors.primaryLight
                      : colors.surfaceRaised,
                    padding: spacing.space2,
                    gap: spacing.space2,
                  },
                ]}>
                <TabIcon
                  size={15}
                  color={selected ? colors.primary : colors.textMuted}
                />
                <Text
                  style={{
                    color: selected ? colors.primary : colors.text,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                    flex: 1,
                  }}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {activeTab === 'examinations'
          ? renderExaminations()
          : activeTab === 'corrections'
          ? renderCorrections()
          : activeTab === 'results'
          ? renderResults()
          : renderOverview()}
      </ScrollView>

      <ExamDetailsSheet
        visible={detailExam != null}
        exam={detailExam}
        onClose={() => setDetailExam(null)}
        onAction={session => {
          setDetailExam(null);
          openSession(session);
        }}
        onOpenRoster={session => {
          openRoster(session);
        }}
        onViewCorrections={() => {
          setDetailExam(null);
          setActiveTab('corrections');
        }}
      />

      <CorrectionRequestSheet
        visible={detailRequest != null}
        request={detailRequest}
        refreshing={refreshingRequest}
        refreshError={correctionRefreshError}
        onClose={() => {
          setDetailRequest(null);
          setCorrectionRefreshError(null);
        }}
        onViewFullHistory={() => void refreshCorrectionHistory()}
      />

      <StudentResultSheet
        visible={student != null}
        student={student}
        detail={studentDetailQuery.data ?? null}
        history={studentHistoryQuery.data ?? null}
        selectedExamName={selectedResultsExam?.name}
        loading={studentSheetLoading}
        error={studentSheetError}
        onRetry={() => {
          void studentDetailQuery.refetch();
          void studentHistoryQuery.refetch();
        }}
        onClose={() => setStudent(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  scrollView: {flex: 1},
  content: {paddingBottom: 44},
  header: {marginBottom: 12},
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerTitleWrap: {flexDirection: 'row', alignItems: 'flex-start', flex: 1},
  headerIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {flex: 1, minWidth: 180},
  tabsRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12},
  tab: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  statGrid: {flexDirection: 'row', flexWrap: 'wrap'},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  lookupField: {maxWidth: 260},
  alignStart: {alignSelf: 'flex-start'},
  rowCard: {borderWidth: 1},
  rowTop: {flexDirection: 'row', alignItems: 'center', gap: 8},
  rowCopy: {flex: 1},
  metaWrap: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center'},
  dateRow: {flexDirection: 'row', alignItems: 'center', gap: 4},
  actionsRow: {flexDirection: 'row', flexWrap: 'wrap'},
  distributionRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  barTrack: {flex: 1, height: 8, overflow: 'hidden'},
  barFill: {height: 8},
});
