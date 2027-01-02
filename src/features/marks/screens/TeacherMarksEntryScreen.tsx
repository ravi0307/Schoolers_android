/**
 * Teacher Marks Entry — native mirror of the web
 * `pages/teacher/TeacherMarksEntry.jsx` session mark-entry workflow.
 */

import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Eye,
  FileText,
  GraduationCap,
  Save,
  Send,
  Target,
  TrendingUp,
  Trophy,
  Upload,
  Users,
  XCircle,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersAvatar,
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersConfirmationDialog,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersInput,
  SchoolersLoader,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {useGradeLevels} from '@/features/academics';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import type {
  EntryDraft,
  EntryValidation,
  RosterStudent,
  SessionRoster,
  TeacherMarksEntryParams,
} from '../types';
import {
  MARKS_BULK_IMPORT_NOTE,
  MARKS_EXPORT_SESSION_NOTE,
  MARKS_IMPORT_TEMPLATE_NOTE,
  MARKS_READ_ONLY_NOTE,
  MARKS_ROSTER_PAGE_SIZE_OPTIONS,
  asArray,
  assessmentLabel,
  assessmentStatusesForStudents,
  buildCreateMarkPayload,
  buildUpdateMarkPayload,
  canEnterSession,
  examinationRows,
  filterRosterStudents,
  gradeLevelOptions,
  idOf,
  marksDisplay,
  missingRosterRows,
  missingSubmitMessage,
  reconcileEntryDrafts,
  resultLabel,
  resultTone,
  rosterCounters,
  rowEditable,
  sameId,
  statusText,
  validateEntry,
  workflowBadgeTone,
} from '../utils';
import {useMarksLocalPagination} from '../pagination';
import {
  useCreateMarkCorrectionRequest,
  useCreateSessionMark,
  useSessionRoster,
  useSubmitSessionMarks,
  useTeacherExaminations,
  useUpdateSessionMark,
} from '../hooks';
import {buildCorrectionRequestPayload} from '../utils';
import {MarksBadge} from '../components/MarksBadge';
import {MarksPager} from '../components/MarksPager';
import {MarksRetryNotice} from '../components/MarksRetryNotice';
import {
  MarksStatCard,
  marksStatForeground,
  type MarksStatTone,
} from '../components/MarksStatCard';
import {CorrectionFormSheet} from '../components/CorrectionFormSheet';
import {ReviewMarksSheet} from '../components/ReviewMarksSheet';

export interface TeacherMarksEntryNavigation {
  navigate: (screen: 'TeacherMarks') => void;
}

export interface TeacherMarksEntryRoute {
  params?: Partial<TeacherMarksEntryParams>;
}

export interface TeacherMarksEntryScreenProps {
  route?: TeacherMarksEntryRoute;
  navigation?: TeacherMarksEntryNavigation;
}

interface Notice {
  tone: FormBannerTone;
  message: string;
}

type CounterKey =
  | 'total'
  | 'entered'
  | 'missing'
  | 'passed'
  | 'failed'
  | 'average'
  | 'highest'
  | 'lowest';

const COUNTER_CARDS: Array<{
  key: CounterKey;
  label: string;
  tone: MarksStatTone;
  Icon: typeof Users;
}> = [
  {key: 'total', label: 'Total Students', tone: 'blue', Icon: Users},
  {key: 'entered', label: 'Marks Entered', tone: 'green', Icon: FileText},
  {key: 'missing', label: 'Pending', tone: 'amber', Icon: Clock},
  {key: 'passed', label: 'Passed', tone: 'green', Icon: CheckCircle2},
  {key: 'failed', label: 'Failed', tone: 'red', Icon: XCircle},
  {key: 'average', label: 'Average', tone: 'blue', Icon: TrendingUp},
  {key: 'highest', label: 'Highest', tone: 'green', Icon: ArrowUp},
  {key: 'lowest', label: 'Lowest', tone: 'purple', Icon: ArrowDown},
];

const RESULT_FILTER_OPTIONS = [
  {value: '', label: 'Result: All'},
  {value: 'passed', label: 'Result: Passed'},
  {value: 'failed', label: 'Result: Failed'},
  {value: 'pending', label: 'Result: Pending'},
];

function shownCount(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : String(value);
}

export function TeacherMarksEntryScreen({
  route,
  navigation,
}: TeacherMarksEntryScreenProps = {}): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const sessionId = idOf(route?.params?.sessionId);

  const [drafts, setDrafts] = useState<Record<number, EntryDraft>>({});
  const dirtyRef = useRef<Record<number, boolean>>({});
  const revisionsRef = useRef<Record<number, number>>({});
  const createdMarkIdsRef = useRef<Record<number, number>>({});
  const [dirtyIds, setDirtyIds] = useState<Record<number, boolean>>({});
  const [savingIds, setSavingIds] = useState<Record<number, boolean>>({});
  const savingIdsRef = useRef<Record<number, boolean>>({});
  const [savingAll, setSavingAll] = useState(false);
  const [submitPrompt, setSubmitPrompt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [correctionRow, setCorrectionRow] = useState<RosterStudent | null>(
    null,
  );
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [submittingPrep, setSubmittingPrep] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const examsQuery = useTeacherExaminations();
  const rosterQuery = useSessionRoster(sessionId, sessionId != null);

  const sessionRow = useMemo(
    () =>
      examinationRows(examsQuery.data).find(row =>
        sameId(row.session_id, sessionId),
      ) ?? null,
    [examsQuery.data, sessionId],
  );
  const examination = useMemo(
    () =>
      (examsQuery.data?.examinations ?? []).find(exam =>
        exam.sessions.some(row => sameId(row.session_id, sessionId)),
      ) ?? null,
    [examsQuery.data, sessionId],
  );
  const roster = rosterQuery.data ?? null;
  const gradeMode =
    String(roster?.result_format || sessionRow?.result_format || '').toLowerCase() ===
    'grade';
  const gradeScaleId = roster?.grade_scale_id ?? sessionRow?.grade_scale_id ?? null;
  const gradeLevelsQuery = useGradeLevels(
    gradeScaleId,
    gradeMode && gradeScaleId != null && Number.isFinite(gradeScaleId),
  );
  const gradeOptions = useMemo(
    () => gradeLevelOptions(gradeLevelsQuery.data).map(option => option.value),
    [gradeLevelsQuery.data],
  );

  const canEdit = Boolean(sessionRow && canEnterSession(sessionRow));
  const workflow =
    sessionRow?.workflow_status || roster?.students?.[0]?.workflow_status || '';
  const counters = useMemo(() => rosterCounters(roster), [roster]);
  const allStudents = useMemo(
    () => asArray<RosterStudent>(roster?.students),
    [roster],
  );
  const students = useMemo(
    () =>
      filterRosterStudents(allStudents, {
        search: studentSearch,
        statusFilter,
        resultFilter,
      }),
    [allStudents, studentSearch, statusFilter, resultFilter],
  );
  const assessmentStatuses = useMemo(
    () => assessmentStatusesForStudents(allStudents),
    [allStudents],
  );
  const missingRows = useMemo(
    () => missingRosterRows(allStudents),
    [allStudents],
  );
  const dirtyCount = Object.keys(dirtyIds).length;
  const rosterResetKey = `${sessionId}|${studentSearch}|${statusFilter}|${resultFilter}`;
  const rosterPager = useMarksLocalPagination(
    students,
    pageSize,
    rosterResetKey,
  );

  const examsLoading = examsQuery.isLoading;
  const rosterLoading = rosterQuery.isLoading;
  const examsUnavailable =
    examsQuery.isError && examsQuery.data === undefined;
  const rosterUnavailable =
    rosterQuery.isError && rosterQuery.data === undefined;
  const examsError = examsUnavailable
    ? apiErrorMessage(examsQuery.error)
    : null;
  const rosterError = rosterUnavailable
    ? apiErrorMessage(rosterQuery.error)
    : null;

  const createMutation = useCreateSessionMark();
  const updateMutation = useUpdateSessionMark();
  const submitMutation = useSubmitSessionMarks();
  const correctionMutation = useCreateMarkCorrectionRequest();

  useEffect(() => {
    dirtyRef.current = {};
    revisionsRef.current = {};
    createdMarkIdsRef.current = {};
    savingIdsRef.current = {};
    setDrafts({});
    setDirtyIds({});
    setSavingIds({});
    setCorrectionRow(null);
    setCorrectionError(null);
    setReviewOpen(false);
    setShowImport(false);
    setNotice(null);
  }, [sessionId]);

  useEffect(() => {
    if (roster == null) {
      return;
    }
    setDrafts(previous =>
      reconcileEntryDrafts(roster, previous, dirtyRef.current, gradeMode),
    );
  }, [roster, gradeMode]);

  const editableRow = (row: RosterStudent): boolean =>
    rowEditable(row, canEdit);

  const markDirty = (
    studentId: number,
    patch: Partial<EntryDraft>,
  ): void => {
    revisionsRef.current[studentId] =
      (revisionsRef.current[studentId] || 0) + 1;
    dirtyRef.current[studentId] = true;
    setDrafts(previous => ({
      ...previous,
      [studentId]: {
        status: previous[studentId]?.status ?? 'present',
        value: previous[studentId]?.value ?? '',
        ...patch,
      },
    }));
    setDirtyIds({...dirtyRef.current});
  };

  const clearDirty = (studentId: number, revision: number): void => {
    if (revisionsRef.current[studentId] !== revision) {
      return;
    }
    delete dirtyRef.current[studentId];
    setDirtyIds({...dirtyRef.current});
  };

  const clearAllDirty = (): void => {
    dirtyRef.current = {};
    setDirtyIds({});
  };

  const showNotice = (tone: FormBannerTone, message: string): void => {
    setNotice({tone, message});
  };

  const saveRow = async (
    row: RosterStudent,
    quiet = false,
  ): Promise<boolean> => {
    if (!editableRow(row) || savingIdsRef.current[row.student_id]) {
      return false;
    }
    const draft = drafts[row.student_id] ?? {status: 'present', value: ''};
    const validated = validateEntry(row, draft, gradeMode, roster?.max_marks);
    if (validated.error) {
      if (!quiet) {
        showNotice('error', validated.error);
      }
      return false;
    }
    savingIdsRef.current[row.student_id] = true;
    setSavingIds(previous => ({...previous, [row.student_id]: true}));
    const savedRevision = revisionsRef.current[row.student_id];
    const markId =
      row.mark_id ?? createdMarkIdsRef.current[row.student_id] ?? null;
    try {
      if (markId != null) {
        await updateMutation.mutateAsync({
          markId,
          payload: buildUpdateMarkPayload(validated),
        });
      } else {
        const created = await createMutation.mutateAsync(
          buildCreateMarkPayload(
            sessionId,
            row,
            validated,
            roster?.subject_id ?? sessionRow?.subject_id,
          ),
        );
        const createdId = idOf(created?.mark_id);
        if (createdId != null) {
          createdMarkIdsRef.current[row.student_id] = createdId;
        }
      }
      clearDirty(row.student_id, savedRevision);
      if (!quiet) {
        showNotice('success', 'Draft saved');
      }
      await rosterQuery.refetch();
      return true;
    } catch (error) {
      if (!quiet) {
        showNotice('error', apiErrorMessage(error));
      }
      return false;
    } finally {
      delete savingIdsRef.current[row.student_id];
      setSavingIds(previous => {
        const next = {...previous};
        delete next[row.student_id];
        return next;
      });
    }
  };

  const saveAllDrafts = async (): Promise<void> => {
    if (
      !canEdit ||
      !dirtyCount ||
      savingAll ||
      submitting ||
      submittingPrep
    ) {
      return;
    }
    setSavingAll(true);
    try {
      const savedSnapshots: Record<
        number,
        {draft: EntryDraft; revision: number}
      > = {};
      for (const row of allStudents) {
        if (!dirtyRef.current[row.student_id]) {
          continue;
        }
        savedSnapshots[row.student_id] = {
          draft: drafts[row.student_id] ?? {status: 'present', value: ''},
          revision: revisionsRef.current[row.student_id],
        };
      }
      let savedAny = false;
      const writeRow = async (row: RosterStudent): Promise<boolean> => {
        const snapshot = savedSnapshots[row.student_id];
        if (!snapshot) {
          return true;
        }
        const validated = validateEntry(
          row,
          snapshot.draft,
          gradeMode,
          roster?.max_marks,
        );
        if (validated.error) {
          showNotice('error', 'Fix the highlighted draft before saving all rows');
          return false;
        }
        savingIdsRef.current[row.student_id] = true;
        setSavingIds(previous => ({...previous, [row.student_id]: true}));
        const markId =
          row.mark_id ?? createdMarkIdsRef.current[row.student_id] ?? null;
        try {
          if (markId != null) {
            await updateMutation.mutateAsync({
              markId,
              payload: buildUpdateMarkPayload(validated),
            });
          } else {
            const created = await createMutation.mutateAsync(
              buildCreateMarkPayload(
                sessionId,
                row,
                validated,
                roster?.subject_id ?? sessionRow?.subject_id,
              ),
            );
            const createdId = idOf(created?.mark_id);
            if (createdId != null) {
              createdMarkIdsRef.current[row.student_id] = createdId;
            }
          }
          clearDirty(row.student_id, snapshot.revision);
          savedAny = true;
          return true;
        } catch (error) {
          showNotice('error', apiErrorMessage(error));
          return false;
        } finally {
          delete savingIdsRef.current[row.student_id];
          setSavingIds(previous => {
            const next = {...previous};
            delete next[row.student_id];
            return next;
          });
        }
      };
      const busyRows: RosterStudent[] = [];
      let aborted = false;
      for (const row of allStudents) {
        if (!dirtyRef.current[row.student_id]) {
          continue;
        }
        if (savingIdsRef.current[row.student_id]) {
          busyRows.push(row);
          continue;
        }
        if (!(await writeRow(row))) {
          aborted = true;
          break;
        }
      }
      for (const row of busyRows) {
        if (aborted) {
          break;
        }
        if (!dirtyRef.current[row.student_id]) {
          continue;
        }
        if (savingIdsRef.current[row.student_id]) {
          continue;
        }
        if (!(await writeRow(row))) {
          aborted = true;
          break;
        }
      }
      const stillSaving = busyRows.some(
        row =>
          dirtyRef.current[row.student_id] &&
          savingIdsRef.current[row.student_id],
      );
      if (stillSaving) {
        showNotice('info', 'Some rows were still saving — try again in a moment');
      }
      if (savedAny) {
        await rosterQuery.refetch();
        void examsQuery.refetch();
        if (!aborted && !stillSaving) {
          showNotice('success', 'All drafts saved');
        }
      }
    } finally {
      setSavingAll(false);
    }
  };

  const submitSession = async (): Promise<void> => {
    if (sessionId == null) {
      return;
    }
    setSubmitting(true);
    setSubmitPrompt(false);
    try {
      const submitted = await submitMutation.mutateAsync(sessionId);
      const missing = asArray<number>(submitted?.missing_student_ids);
      clearAllDirty();
      showNotice(
        missing.length ? 'info' : 'success',
        missing.length
          ? `Submitted · missing: ${missing.join(', ')}`
          : 'Marks submitted for review',
      );
      await Promise.all([rosterQuery.refetch(), examsQuery.refetch()]);
    } catch (error) {
      showNotice('error', apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const refreshRosterForAction = async (
    action: 'reviewing' | 'submitting',
  ): Promise<SessionRoster | null> => {
    try {
      const result = await rosterQuery.refetch();
      if (result.error || result.data === undefined) {
        const message = result.error
          ? apiErrorMessage(result.error)
          : 'The server returned no roster data';
        showNotice(
          'error',
          `Could not refresh the roster before ${action}: ${message}`,
        );
        return null;
      }
      return result.data;
    } catch (error) {
      showNotice(
        'error',
        `Could not refresh the roster before ${action}: ${apiErrorMessage(
          error,
        )}`,
      );
      return null;
    }
  };

  const requestSubmit = async (): Promise<void> => {
    if (!canEdit || submitting || savingAll || submittingPrep) {
      return;
    }
    setSubmittingPrep(true);
    try {
      if (dirtyCount) {
        for (const row of allStudents) {
          if (!dirtyRef.current[row.student_id]) {
            continue;
          }
          const saved = await saveRow(row, true);
          if (!saved) {
            showNotice(
              'error',
              'Save or correct every edited row before submitting',
            );
            return;
          }
        }
        await examsQuery.refetch();
      }
      const updatedRoster = await refreshRosterForAction('submitting');
      if (!updatedRoster) {
        return;
      }
      const updatedRows = asArray<RosterStudent>(updatedRoster.students);
      const updatedMissing = missingRosterRows(updatedRows);
      if (
        updatedMissing.length ||
        Number(updatedRoster.summary?.missing) > 0
      ) {
        setSubmitPrompt(true);
        return;
      }
      await submitSession();
    } finally {
      setSubmittingPrep(false);
    }
  };

  const openReview = async (): Promise<void> => {
    if (!canEdit || reviewing || savingAll || submitting || submittingPrep) {
      return;
    }
    setReviewing(true);
    try {
      if (dirtyCount) {
        for (const row of allStudents) {
          if (!dirtyRef.current[row.student_id]) {
            continue;
          }
          const saved = await saveRow(row, true);
          if (!saved) {
            showNotice(
              'error',
              'Save or correct every edited row before reviewing',
            );
            return;
          }
        }
        await examsQuery.refetch();
      }
      const updatedRoster = await refreshRosterForAction('reviewing');
      if (!updatedRoster) {
        return;
      }
      setReviewOpen(true);
    } catch (error) {
      showNotice('error', apiErrorMessage(error));
    } finally {
      setReviewing(false);
    }
  };

  const submitCorrection = async (
    validated: EntryValidation,
    reason: string,
  ): Promise<void> => {
    if (!correctionRow?.mark_id || savingCorrection) {
      return;
    }
    setSavingCorrection(true);
    setCorrectionError(null);
    try {
      await correctionMutation.mutateAsync(
        buildCorrectionRequestPayload(correctionRow.mark_id, validated, reason),
      );
      showNotice('success', 'Correction request sent for review');
      setCorrectionRow(null);
    } catch (error) {
      setCorrectionError(apiErrorMessage(error));
    } finally {
      setSavingCorrection(false);
    }
  };

  if (!examsLoading && !rosterLoading && !sessionRow && !examsUnavailable) {
    return (
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.content, {padding: spacing.space4}]}>
        <View style={styles.header}>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.pageTitle,
              fontWeight: typography.weights.extrabold,
            }}>
            Marks Entry
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              marginTop: 2,
            }}>
            This session is not in your assigned scope.
          </Text>
        </View>
        <SchoolersEmptyState
          testID="marks-entry-unavailable"
          title="Session unavailable"
          description="Open Marks & Examinations to choose one of your sessions."
          actionLabel="Back to Marks & Examinations"
          onAction={() => navigation?.navigate('TeacherMarks')}
        />
      </ScrollView>
    );
  }

  const metaItems: Array<[React.ReactNode, string, string]> = [
    [
      <CalendarDays key="year" size={18} color={colors.textMuted} />,
      'Academic Year',
      marksDisplay(examination?.academic_year || sessionRow?.academic_year),
    ],
    [
      <GraduationCap key="period" size={18} color={colors.textMuted} />,
      'Academic Period',
      marksDisplay(
        examination?.academic_period || sessionRow?.academic_period,
      ),
    ],
    [
      <Users key="class" size={18} color={colors.textMuted} />,
      'Class',
      marksDisplay(sessionRow?.class_name || roster?.class_id),
    ],
    [
      <BookOpen key="subject" size={18} color={colors.textMuted} />,
      'Subject',
      marksDisplay(sessionRow?.subject_name || roster?.subject_id),
    ],
    [
      <Trophy key="max" size={18} color={colors.textMuted} />,
      'Maximum Marks',
      marksDisplay(roster?.max_marks ?? sessionRow?.max_marks),
    ],
    [
      <Target key="pass" size={18} color={colors.textMuted} />,
      'Passing Marks',
      marksDisplay(roster?.passing_marks ?? sessionRow?.passing_marks),
    ],
  ];

  const entryLocked = reviewing || submittingPrep || savingAll || submitting;
  const showRosterLoader =
    (rosterLoading || examsLoading) && roster == null;
  const rosterErrorMessage = rosterError ?? examsError;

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
                <ClipboardList size={24} color={colors.primary} />
              </View>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.pageTitle,
                  fontWeight: typography.weights.extrabold,
                }}>
                Marks Entry
              </Text>
            </View>
            <SchoolersButton
              testID="marks-entry-back"
              label="Back to Marks & Examinations"
              variant="ghost"
              size="compact"
              onPress={() => navigation?.navigate('TeacherMarks')}
            />
          </View>
        </View>

        {!canEdit && !examsLoading && !rosterLoading ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="marks-entry-readonly"
              tone="info"
              message={MARKS_READ_ONLY_NOTE}
            />
          </View>
        ) : null}

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="marks-entry-notice"
              tone={notice.tone}
              message={notice.message}
            />
          </View>
        ) : null}

        <View
          testID="marks-entry-session-strip"
          style={[
            styles.sessionStrip,
            {
              backgroundColor: colors.card,
              borderColor: colors.borderSoft,
              borderRadius: radii.lg,
              padding: spacing.space3,
              gap: spacing.space2,
              marginBottom: spacing.space3,
            },
          ]}>
          <View style={styles.sessionNameRow}>
            <ClipboardList size={18} color={colors.primary} />
            <Text
              testID="marks-entry-exam-name"
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
                flex: 1,
              }}>
              {marksDisplay(
                examination?.name || sessionRow?.examination_name,
              )}
            </Text>
          </View>
          <View style={[styles.metaWrap, {gap: spacing.space3}]}>
            {metaItems.map(([icon, label, value]) => (
              <View key={label} style={styles.metaItem}>
                {icon}
                <View style={styles.metaCopy}>
                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                    }}>
                    {label}
                  </Text>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                    }}>
                    {value}
                  </Text>
                </View>
              </View>
            ))}
            <View style={styles.metaItem}>
              <View style={styles.metaCopy}>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    fontWeight: typography.weights.semibold,
                  }}>
                  Status
                </Text>
                <MarksBadge
                  testID="marks-entry-workflow"
                  label={statusText(workflow || 'draft')}
                  tone={workflowBadgeTone(workflow || 'draft')}
                  size="sm"
                />
              </View>
            </View>
          </View>
        </View>

        <View
          testID="marks-entry-counters"
          style={[styles.statGrid, {gap: spacing.space2, marginBottom: spacing.space3}]}>
          {COUNTER_CARDS.map(({key, label, tone, Icon}) => (
            <MarksStatCard
              key={key}
              testID={`marks-entry-counter-${key}`}
              valueTestID={`marks-entry-counter-${key}-value`}
              label={label}
              value={shownCount(counters[key])}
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
          testID="marks-entry-grid"
          contentStyle={{gap: spacing.space3}}>
          <SchoolersSearchBar
            testID="marks-entry-search"
            value={studentSearch}
            onChangeText={setStudentSearch}
            placeholder="Search by student name or admission no..."
          />
          <View style={[styles.filterRow, {gap: spacing.space2}]}>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="marks-entry-status-filter"
                label="Assessment status"
                value={statusFilter}
                options={[
                  {value: '', label: 'All Students'},
                  ...assessmentStatuses.map(status => ({
                    value: status,
                    label: assessmentLabel(status),
                  })),
                ]}
                onChange={setStatusFilter}
              />
            </View>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="marks-entry-result-filter"
                label="Result"
                value={resultFilter}
                options={RESULT_FILTER_OPTIONS}
                onChange={setResultFilter}
              />
            </View>
          </View>
          <View style={[styles.actionsRow, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="marks-entry-import-toggle"
              label="Import Marks"
              variant="ghost"
              size="compact"
              disabled={!canEdit || entryLocked}
              leftIcon={<Upload size={16} color={colors.primary} />}
              onPress={() => setShowImport(open => !open)}
            />
            <SchoolersButton
              testID="marks-entry-export"
              label="Export"
              variant="ghost"
              size="compact"
              leftIcon={<Download size={16} color={colors.primary} />}
              onPress={() => showNotice('info', MARKS_EXPORT_SESSION_NOTE)}
            />
          </View>

          {showRosterLoader ? (
            <SchoolersLoader
              testID="marks-entry-loading"
              label="Loading marks roster"
            />
          ) : rosterErrorMessage ? (
            <MarksRetryNotice
              testID="marks-entry-error"
              message={rosterErrorMessage}
              onRetry={() => {
                void rosterQuery.refetch();
                void examsQuery.refetch();
              }}
            />
          ) : students.length === 0 ? (
            <SchoolersEmptyState
              testID="marks-entry-empty"
              title="No students in this session"
              description="The roster returned by the server is empty."
            />
          ) : (
            <>
              {gradeMode && gradeOptions.length > 0 ? (
                <Text
                  testID="marks-entry-grade-hint"
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                  }}>
                  Grades: {gradeOptions.join(', ')}
                </Text>
              ) : null}
              <View style={{gap: spacing.space2}}>
                {rosterPager.pageItems.map((row, index) => {
                  const editable = editableRow(row);
                  const draft = drafts[row.student_id] ?? {
                    status: 'present',
                    value: '',
                  };
                  const isDirty = Boolean(dirtyIds[row.student_id]);
                  const isSaving = Boolean(savingIds[row.student_id]);
                  const label = resultLabel(row);
                  const rollNo = marksDisplay(
                    row.roll_no ??
                      row.roll_number ??
                      row.roll ??
                      row.rollNumber,
                  );
                  const present =
                    String(draft.status).toLowerCase() === 'present';
                  return (
                    <View
                      key={row.student_id}
                      testID={`marks-entry-row-${row.student_id}`}
                      style={[
                        styles.studentCard,
                        {
                          backgroundColor: colors.surfaceRaised,
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                          gap: spacing.space2,
                        },
                      ]}>
                      <View style={styles.studentTop}>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                          }}>
                          #{rosterPager.start + index + 1}
                        </Text>
                        <SchoolersAvatar
                          name={row.name || '?'}
                          size={34}
                        />
                        <View style={styles.studentCopy}>
                          <Text
                            style={{
                              color: colors.text,
                              fontSize: typography.sizes.sm,
                              fontWeight: typography.weights.bold,
                            }}>
                            {marksDisplay(
                              row.name || `Student #${row.student_id}`,
                            )}
                          </Text>
                          <Text
                            style={{
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                              marginTop: 2,
                            }}>
                            Roll: {rollNo} · Admission:{' '}
                            {marksDisplay(row.admission_no)}
                          </Text>
                          {row.is_withheld ? (
                            <Text
                              style={{
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              }}>
                              Withheld
                            </Text>
                          ) : null}
                        </View>
                        {row.grade ? (
                          <SchoolersBadge
                            label={row.grade}
                            tone="primary"
                            size="sm"
                          />
                        ) : null}
                      </View>

                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        Maximum Marks:{' '}
                        {marksDisplay(row.max_marks ?? roster?.max_marks)}
                      </Text>

                      <View style={[styles.scoreArea, {gap: spacing.space2}]}>
                        {editable && present ? (
                          <View style={styles.scoreInputWrap}>
                            <SchoolersInput
                              testID={`marks-entry-${
                                gradeMode ? 'grade' : 'score'
                              }-${row.student_id}`}
                              accessibilityLabel={`${
                                gradeMode ? 'Grade' : 'Score'
                              } for ${row.name}`}
                              value={draft.value}
                              editable={!entryLocked}
                              keyboardType={
                                gradeMode ? 'default' : 'number-pad'
                              }
                              onChangeText={value =>
                                markDirty(row.student_id, {value})
                              }
                            />
                          </View>
                        ) : (
                          <Text
                            testID={`marks-entry-value-${row.student_id}`}
                            style={{
                              color:
                                label.toLowerCase() === 'failed'
                                  ? colors.danger
                                  : colors.text,
                              fontSize: typography.sizes.sm,
                              fontWeight: typography.weights.semibold,
                            }}>
                            {marksDisplay(
                              gradeMode ? row.grade : row.score,
                            )}
                          </Text>
                        )}
                        {editable && isDirty ? (
                          <SchoolersButton
                            testID={`marks-entry-save-${row.student_id}`}
                            label={isSaving ? '…' : 'Save'}
                            accessibilityLabel={`Save ${row.name}`}
                            variant="outline"
                            size="compact"
                            disabled={isSaving || reviewing || submitting}
                            onPress={() => void saveRow(row)}
                          />
                        ) : null}
                      </View>

                      <View style={[styles.resultArea, {gap: spacing.space2}]}>
                        {editable ? (
                          <>
                            <View style={styles.statusDropdown}>
                              <SchoolersDropdown
                                testID={`marks-entry-status-${row.student_id}`}
                                value={draft.status}
                                options={assessmentStatuses.map(status => ({
                                  value: status,
                                  label: assessmentLabel(status),
                                }))}
                                onChange={status =>
                                  markDirty(row.student_id, {status})
                                }
                                disabled={entryLocked}
                              />
                            </View>
                            {present ? (
                              <MarksBadge
                                label={label}
                                tone={resultTone(label)}
                                size="sm"
                              />
                            ) : null}
                          </>
                        ) : (
                          <>
                            <MarksBadge
                              testID={`marks-entry-result-${row.student_id}`}
                              label={label}
                              tone={resultTone(label)}
                              size="sm"
                            />
                            {String(row.workflow_status).toLowerCase() ===
                              'published' && row.mark_id != null ? (
                              <SchoolersButton
                                testID={`marks-entry-correction-${row.student_id}`}
                                label="Request correction"
                                variant="outline"
                                size="compact"
                                disabled={entryLocked}
                                onPress={() => {
                                  setCorrectionError(null);
                                  setCorrectionRow(row);
                                }}
                              />
                            ) : null}
                          </>
                        )}
                      </View>

                      <Text
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        }}>
                        Remarks: {marksDisplay(row.remarks)}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <MarksPager
                testID="marks-entry-pager"
                pageSizeTestID="marks-entry-page-size"
                page={rosterPager.page}
                pageCount={rosterPager.pageCount}
                pageSize={rosterPager.pageSize}
                total={rosterPager.total}
                start={rosterPager.start}
                end={rosterPager.end}
                onChange={rosterPager.setPage}
                pageSizeOptions={MARKS_ROSTER_PAGE_SIZE_OPTIONS}
                onPageSizeChange={setPageSize}
                alwaysShow
                label="students"
              />
            </>
          )}
        </SchoolersCard>

        <View
          testID="marks-entry-footer-actions"
          style={[styles.footerActions, {gap: spacing.space2, marginTop: spacing.space3}]}>
          <SchoolersButton
            testID="marks-entry-save-all"
            label={savingAll ? 'Saving…' : 'Save Draft'}
            variant="outline"
            disabled={!canEdit || !dirtyCount || entryLocked}
            leftIcon={<Save size={16} color={colors.primary} />}
            onPress={() => void saveAllDrafts()}
            style={styles.footerButton}
          />
          <SchoolersButton
            testID="marks-entry-review"
            label={reviewing ? 'Reviewing…' : 'Review Marks'}
            variant="outline"
            disabled={!canEdit || entryLocked}
            leftIcon={<Eye size={16} color={colors.primary} />}
            onPress={() => void openReview()}
            style={styles.footerButton}
          />
          <SchoolersButton
            testID="marks-entry-submit"
            label={submitting ? 'Submitting…' : 'Submit Marks'}
            disabled={!canEdit || entryLocked}
            leftIcon={<Send size={16} color={colors.white} />}
            onPress={() => void requestSubmit()}
            style={styles.footerButton}
          />
        </View>

        {showImport && canEdit ? (
          <SchoolersCard
            testID="marks-entry-import-panel"
            title="Bulk import"
            subtitle="Preview every row first; nothing is written until you commit."
            style={{marginTop: spacing.space3}}
            contentStyle={{gap: spacing.space3}}>
            <FormBanner
              testID="marks-entry-import-notice"
              tone="info"
              message={MARKS_BULK_IMPORT_NOTE}
            />
            <View style={[styles.actionsRow, {gap: spacing.space2}]}>
              <SchoolersButton
                testID="marks-entry-download-template"
                label="Download template"
                variant="outline"
                size="compact"
                onPress={() =>
                  showNotice('info', MARKS_IMPORT_TEMPLATE_NOTE)
                }
              />
              <SchoolersButton
                testID="marks-entry-import-export"
                label="Export CSV"
                variant="outline"
                size="compact"
                onPress={() =>
                  showNotice('info', MARKS_EXPORT_SESSION_NOTE)
                }
              />
            </View>
          </SchoolersCard>
        ) : null}
      </ScrollView>

      <SchoolersConfirmationDialog
        visible={submitPrompt}
        title="Students are still missing marks"
        message={missingSubmitMessage(missingRows, roster?.summary?.missing)}
        confirmLabel="Submit anyway"
        cancelLabel="Cancel"
        loading={submitting}
        onConfirm={() => void submitSession()}
        onCancel={() => setSubmitPrompt(false)}
        testID="marks-entry-submit-dialog"
      />

      <CorrectionFormSheet
        visible={correctionRow != null}
        row={correctionRow}
        subjectName={sessionRow?.subject_name}
        maxMarks={roster?.max_marks ?? sessionRow?.max_marks}
        gradeMode={gradeMode}
        gradeOptions={gradeOptions}
        assessmentStatuses={assessmentStatuses}
        saving={savingCorrection}
        error={correctionError}
        onClose={() => {
          if (!savingCorrection) {
            setCorrectionRow(null);
            setCorrectionError(null);
          }
        }}
        onFieldChange={() => setCorrectionError(null)}
        onSubmit={(validated, reason) => void submitCorrection(validated, reason)}
      />

      <ReviewMarksSheet
        visible={reviewOpen}
        examName={examination?.name || sessionRow?.examination_name}
        counters={counters}
        students={allStudents}
        gradeMode={gradeMode}
        canEdit={canEdit}
        submitting={submitting}
        onClose={() => setReviewOpen(false)}
        onSubmit={() => {
          setReviewOpen(false);
          void requestSubmit();
        }}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerTitleWrap: {flexDirection: 'row', alignItems: 'center'},
  headerIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionStrip: {borderWidth: 1},
  sessionNameRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  metaWrap: {flexDirection: 'row', flexWrap: 'wrap'},
  metaItem: {flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 130},
  metaCopy: {flex: 1},
  statGrid: {flexDirection: 'row', flexWrap: 'wrap'},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  actionsRow: {flexDirection: 'row', flexWrap: 'wrap'},
  studentCard: {borderWidth: 1},
  studentTop: {flexDirection: 'row', alignItems: 'center', gap: 8},
  studentCopy: {flex: 1},
  scoreArea: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
  scoreInputWrap: {flex: 1, minWidth: 120},
  resultArea: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
  statusDropdown: {minWidth: 130, flex: 1, maxWidth: 220},
  footerActions: {flexDirection: 'row', flexWrap: 'wrap'},
  footerButton: {flex: 1, minWidth: 140},
});
