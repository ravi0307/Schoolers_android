/**
 * Parent Marks & Examinations — native mirror of the web
 * `pages/parent/ParentMarks.jsx` marks dashboard.
 */

import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Users,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersButton,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersLoader,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {useAcademicPeriods, useAcademicYears, useExaminationTypes} from '@/features/academics';
import {
  flattenParentExaminations,
  formatMarksDate,
  formatSubjectScore,
  hasMarks,
  isResultsPublished,
} from '../utils';
import {MarksBadge} from '../components/MarksBadge';
import {MarksStatCard} from '../components/MarksStatCard';
import {MarksRetryNotice} from '../components/MarksRetryNotice';
import {ParentMarksDetailSheet} from '../components/ParentMarksDetailSheet';
import {ParentReportCardSheet} from '../components/ParentReportCardSheet';
import {ParentExamScheduleSheet} from '../components/ParentExamScheduleSheet';
import {
  useParentChildren,
  useParentExamSchedule,
  useParentMarks,
  useParentReportCard,
  useParentStudentMarksDetail,
} from '../hooks';
// Types imported via hooks; kept for reference if needed elsewhere

type TabKey = 'marks' | 'report' | 'exams';

const TABS: Array<{key: TabKey; label: string}> = [
  {key: 'marks', label: 'Marks'},
  {key: 'report', label: 'Report Card'},
  {key: 'exams', label: 'Exam Schedule'},
];

interface ParentMarksScreenProps {
  navigation?: {
    navigate: (screen: string, params?: Record<string, unknown>) => void;
  };
}

export function ParentMarksScreen({
  navigation: _navigation,
}: ParentMarksScreenProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  // Tab state
  const [tab, setTab] = useState<TabKey>('marks');

  // Filter state
  const [yearId, setYearId] = useState<number | null>(null);
  const [periodId, setPeriodId] = useState<number | null>(null);
  const [typeId, setTypeId] = useState<number | null>(null);
  const [childId, setChildId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [searchCommitted, setSearchCommitted] = useState('');

  // Detail sheet state
  const [detailExamId, setDetailExamId] = useState<number | null>(null);
  const [detailChildId, setDetailChildId] = useState<number | null>(null);
  const [reportCardOpen, setReportCardOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleChildId, setScheduleChildId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Data queries
  const yearsQuery = useAcademicYears();
  const periodsQuery = useAcademicPeriods(yearId, yearId != null);
  const typesQuery = useExaminationTypes();
  const childrenQuery = useParentChildren();

  const filters = useMemo(
    () => ({
      yearId,
      periodId,
      typeId,
      childId,
    }),
    [yearId, periodId, typeId, childId],
  );

  const marksQuery = useParentMarks({
    year_id: filters.yearId,
    period_id: filters.periodId,
    type_id: filters.typeId,
    child_id: filters.childId,
  });

  const reportCardQuery = useParentReportCard(
    childId,
    yearId,
    reportCardOpen || tab === 'report',
  );

  const scheduleQuery = useParentExamSchedule(
    scheduleChildId,
    yearId,
    scheduleOpen,
  );

  const detailQuery = useParentStudentMarksDetail(
    detailExamId,
    detailChildId,
    detailExamId != null && detailChildId != null,
  );

  // Reset period when year changes
  useEffect(() => {
    setPeriodId(null);
  }, [yearId]);

  // Clear notice after a delay, but keep it visible while a sheet is open
  useEffect(() => {
    if (!notice) return;
    if (detailExamId != null || reportCardOpen || scheduleOpen) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice, detailExamId, reportCardOpen, scheduleOpen]);

  const years = useMemo(() => yearsQuery.data ?? [], [yearsQuery.data]);
  const periods = useMemo(() => periodsQuery.data ?? [], [periodsQuery.data]);
  const examTypes = useMemo(() => typesQuery.data ?? [], [typesQuery.data]);
  const children = useMemo(() => childrenQuery.data ?? [], [childrenQuery.data]);

  const examinations = useMemo(
    () => marksQuery.data?.examinations ?? [],
    [marksQuery.data],
  );
  const summary = useMemo(
    () => marksQuery.data?.summary,
    [marksQuery.data],
  );

  // Local search over flattened session rows
  const sessionRows = useMemo(
    () => flattenParentExaminations(examinations),
    [examinations],
  );

  const visibleRows = useMemo(() => {
    const q = searchCommitted.trim().toLowerCase();
    if (!q) return sessionRows;
    return sessionRows.filter(
      row =>
        row.exam_name.toLowerCase().includes(q) ||
        row.class_name.toLowerCase().includes(q) ||
        row.subject_name.toLowerCase().includes(q) ||
        row.child_name.toLowerCase().includes(q),
    );
  }, [sessionRows, searchCommitted]);

  const selectedChild = children.find(c => c.child_id === childId) ?? null;
  const selectedChildName = selectedChild?.child_name ?? null;

  // Error handling - only show unavailable if no cached data
  const marksError =
    marksQuery.isError && marksQuery.data === undefined
      ? apiErrorMessage(marksQuery.error)
      : null;

  const childrenError =
    childrenQuery.isError && childrenQuery.data === undefined
      ? apiErrorMessage(childrenQuery.error)
      : null;

  const yearOptions = useMemo(
    () =>
      years.map(year => ({
        value: String(year.year_id),
        label: year.name,
      })),
    [years],
  );

  const periodOptions = useMemo(
    () =>
      periods.map(period => ({
        value: String(period.period_id),
        label: period.name,
      })),
    [periods],
  );

  const typeOptions = useMemo(
    () =>
      examTypes.map(type => ({
        value: String(type.type_id),
        label: type.name,
      })),
    [examTypes],
  );

  const childOptions = useMemo(
    () =>
      children.map(child => ({
        value: String(child.child_id),
        label: child.child_name,
      })),
    [children],
  );

  const hasFilters =
    yearId != null ||
    periodId != null ||
    typeId != null ||
    childId != null ||
    searchCommitted !== '';

  const resetFilters = () => {
    setYearId(null);
    setPeriodId(null);
    setTypeId(null);
    setChildId(null);
    setSearch('');
    setSearchCommitted('');
  };

  const openDetail = (examId: number, selectedChildId: number) => {
    setDetailExamId(examId);
    setDetailChildId(selectedChildId);
  };

  const closeDetail = () => {
    setDetailExamId(null);
    setDetailChildId(null);
  };

  const openReportCard = () => {
    setReportCardOpen(true);
  };

  const closeReportCard = () => {
    setReportCardOpen(false);
  };

  const openSchedule = (selectedChildId: number | null) => {
    setScheduleChildId(selectedChildId ?? childId);
    setScheduleOpen(true);
  };

  const closeSchedule = () => {
    setScheduleOpen(false);
    setScheduleChildId(null);
  };

  const handleDownloadReportCard = () => {
    setNotice(
      'Report card downloads are not available in the Android app yet. Use the web portal to download report cards.',
    );
  };

  const handleExportSchedule = () => {
    setNotice(
      'Exam schedule export is not available in the Android app yet. Use the web portal to export the schedule.',
    );
  };

  return (
    <View testID="parent-marks-screen" style={styles.screen}>
      <ScrollView
        contentContainerStyle={{
          padding: spacing.space4,
          gap: spacing.space4,
        }}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text
              accessibilityRole="header"
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
              }}>
              Marks & Examinations
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.body,
                marginTop: spacing.space1,
              }}>
              Track exam marks, report cards and schedules for your children.
            </Text>
          </View>
          <SchoolersButton
            testID="parent-marks-view-report"
            label="Report Card"
            variant="primary"
            size="compact"
            leftIcon={<FileText size={16} color={colors.white} />}
            onPress={openReportCard}
            disabled={childId == null}
          />
        </View>

        {/* Summary cards */}
        {summary ? (
          <View testID="parent-marks-summary" style={styles.summaryRow}>
            <MarksStatCard
              testID="parent-marks-summary-total"
              title="Total Exams"
              value={summary.total_examinations}
              tone="info"
              icon={<ClipboardList size={16} color={colors.primary} />}
            />
            <MarksStatCard
              testID="parent-marks-summary-upcoming"
              title="Upcoming"
              value={summary.upcoming}
              tone="warning"
              icon={<Clock size={16} color={colors.warning} />}
            />
            <MarksStatCard
              testID="parent-marks-summary-published"
              title="Results Published"
              value={summary.results_published}
              tone="success"
              icon={<CheckCircle2 size={16} color={colors.success} />}
            />
            <MarksStatCard
              testID="parent-marks-summary-children"
              title="Children"
              value={summary.total_children}
              tone="purple"
              icon={<Users size={16} color={colors.primary} />}
            />
          </View>
        ) : null}

        {/* Children error */}
        {childrenError ? (
          <MarksRetryNotice
            testID="parent-marks-children-error"
            message={childrenError}
            onRetry={() => void childrenQuery.refetch()}
          />
        ) : null}

        {/* Notice */}
        {notice ? (
          <FormBanner
            testID="parent-marks-notice"
            tone="info"
            message={notice}
          />
        ) : null}

        {/* Tabs */}
        <View testID="parent-marks-tabs" style={styles.tabs}>
          {TABS.map(item => {
            const active = tab === item.key;
            return (
              <SchoolersButton
                key={item.key}
                testID={`parent-marks-tab-${item.key}`}
                label={item.label}
                variant={active ? 'primary' : 'ghost'}
                size="compact"
                onPress={() => setTab(item.key)}
                style={styles.tabButton}
              />
            );
          })}
        </View>

        {/* Filters */}
        <View testID="parent-marks-filters" style={styles.filters}>
          <SchoolersDropdown
            testID="parent-marks-year-filter"
            label="Academic Year"
            placeholder="All years"
            options={yearOptions}
            value={yearId ? String(yearId) : null}
            onChange={value => setYearId(value ? Number(value) : null)}
          />
          <SchoolersDropdown
            testID="parent-marks-period-filter"
            label="Academic Period"
            placeholder="All periods"
            options={periodOptions}
            value={periodId ? String(periodId) : null}
            onChange={value => setPeriodId(value ? Number(value) : null)}
            disabled={yearId == null}
          />
          <SchoolersDropdown
            testID="parent-marks-type-filter"
            label="Examination Type"
            placeholder="All types"
            options={typeOptions}
            value={typeId ? String(typeId) : null}
            onChange={value => setTypeId(value ? Number(value) : null)}
          />
          <SchoolersDropdown
            testID="parent-marks-child-filter"
            label="Child"
            placeholder="All children"
            options={childOptions}
            value={childId ? String(childId) : null}
            onChange={value => setChildId(value ? Number(value) : null)}
          />
          <SchoolersSearchBar
            testID="parent-marks-search"
            placeholder="Search exams, subjects, children..."
            value={search}
            onChangeText={setSearch}
            onSubmit={() => setSearchCommitted(search)}
            onClear={() => {
              setSearch('');
              setSearchCommitted('');
            }}
          />
          {hasFilters && (
            <SchoolersButton
              testID="parent-marks-reset-filters"
              label="Reset filters"
              variant="ghost"
              size="compact"
              onPress={resetFilters}
              style={styles.resetButton}
            />
          )}
        </View>

        {/* Marks tab */}
        {tab === 'marks' && (
          <View testID="parent-marks-panel">
            {marksQuery.isLoading ? (
              <SchoolersLoader testID="parent-marks-loading" />
            ) : marksError ? (
              <MarksRetryNotice
                testID="parent-marks-error"
                message={marksError}
                onRetry={() => void marksQuery.refetch()}
              />
            ) : visibleRows.length === 0 ? (
              <SchoolersEmptyState
                testID="parent-marks-empty"
                title="No marks found"
                description="No examinations match the selected filters."
              />
            ) : (
              <View style={{gap: spacing.space2}}>
                {visibleRows.map(row => (
                  <View
                    key={`${row.exam_id}-${row.session_id}-${row.child_id}`}
                    testID={`parent-marks-row-${row.session_id}-${row.child_id}`}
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
                      <View style={styles.rowTitleWrap}>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.body,
                            fontWeight: typography.weights.bold,
                          }}>
                          {row.exam_name}
                        </Text>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.sm,
                            marginTop: 2,
                          }}>
                          {row.child_name} · {row.class_name}
                        </Text>
                      </View>
                      <MarksBadge
                        variant="workflow"
                        status={row.workflow_status as any}
                        size="sm"
                      />
                    </View>
                    <View style={styles.rowMeta}>
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.xs}}>
                        {row.subject_name}
                      </Text>
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.xs}}>
                        {formatMarksDate(row.exam_date || row.date)}
                      </Text>
                    </View>
                    {hasMarks(row) ? (
                      <View style={styles.rowMarks}>
                        <Text style={{color: colors.text, fontSize: typography.sizes.body, fontWeight: typography.weights.semibold}}>
                          {row.score != null ? `${row.score}/${row.max_marks}` : '—'}
                        </Text>
                        {row.percentage != null && (
                          <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                            {row.percentage.toFixed(1)}%
                          </Text>
                        )}
                        {row.grade && (
                          <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                            Grade: {row.grade}
                          </Text>
                        )}
                        {row.result_status && (
                          <MarksBadge
                            variant="result"
                            status={row.result_status as any}
                            size="sm"
                          />
                        )}
                      </View>
                    ) : (
                      <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm, fontStyle: 'italic'}}>
                        Results not published yet
                      </Text>
                    )}
                    {isResultsPublished(row) && (
                      <SchoolersButton
                        testID={`parent-marks-view-${row.session_id}-${row.child_id}`}
                        label="View Details"
                        variant="outline"
                        size="compact"
                        onPress={() => openDetail(row.exam_id, row.child_id)}
                        style={styles.rowAction}
                      />
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Report card tab */}
        {tab === 'report' && (
          <View testID="parent-report-panel">
            {childId == null && children.length > 0 ? (
              <SchoolersEmptyState
                testID="parent-report-no-child"
                title="Select a child"
                description="Choose a child from the filters above to view their report card."
              />
            ) : reportCardQuery.isLoading ? (
              <SchoolersLoader testID="parent-report-loading" />
            ) : reportCardQuery.isError && reportCardQuery.data === undefined ? (
              <MarksRetryNotice
                testID="parent-report-error"
                message={apiErrorMessage(reportCardQuery.error)}
                onRetry={() => void reportCardQuery.refetch()}
              />
            ) : reportCardQuery.data ? (
              <View style={{gap: spacing.space2}}>
                <View
                  style={[
                    styles.overallCard,
                    {
                      backgroundColor: colors.surfaceRaised,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space4,
                    },
                  ]}>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.sectionTitle,
                      fontWeight: typography.weights.bold,
                    }}>
                    {reportCardQuery.data.overall.average_percentage != null
                      ? `${reportCardQuery.data.overall.average_percentage.toFixed(1)}%`
                      : '—'}
                  </Text>
                  <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                    Average across {reportCardQuery.data.overall.total_examinations} exams
                  </Text>
                </View>
                {reportCardQuery.data.examinations.map(exam => (
                  <View
                    key={exam.exam_id}
                    testID={`parent-report-exam-${exam.exam_id}`}
                    style={[
                      styles.rowCard,
                      {
                        backgroundColor: colors.card,
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <View style={styles.rowTop}>
                      <Text
                        style={{
                          color: colors.text,
                          fontSize: typography.sizes.body,
                          fontWeight: typography.weights.bold,
                        }}>
                        {exam.exam_name}
                      </Text>
                      <Text style={{color: colors.text, fontSize: typography.sizes.body}}>
                        {exam.overall_percentage != null
                          ? `${exam.overall_percentage.toFixed(1)}%`
                          : '—'}
                      </Text>
                    </View>
                    <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm, marginTop: 2}}>
                      {formatMarksDate(exam.exam_date)}
                    </Text>
                    <View style={{marginTop: spacing.space2, gap: spacing.space1}}>
                      {exam.subjects.map(subject => (
                        <View key={subject.subject_id} style={styles.subjectRow}>
                          <Text style={{color: colors.text, fontSize: typography.sizes.sm, flex: 1}}>
                            {subject.subject_name}
                          </Text>
                          <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm}}>
                            {formatSubjectScore(
                              subject.score,
                              subject.max_marks,
                              subject.grade,
                            )}
                          </Text>
                          {subject.assessment_status ? (
                            <MarksBadge
                              variant="assessment"
                              status={subject.assessment_status as any}
                              size="sm"
                            />
                          ) : null}
                          {subject.result_status && (
                            <MarksBadge
                              variant="result"
                              status={subject.result_status as any}
                              size="sm"
                            />
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
                <SchoolersButton
                  testID="parent-report-download"
                  label="Download Report Card"
                  variant="outline"
                  onPress={handleDownloadReportCard}
                />
              </View>
            ) : (
              <SchoolersEmptyState
                testID="parent-report-empty"
                title="No report card"
                description="No report card data available for the selected filters."
              />
            )}
          </View>
        )}

        {/* Exam schedule tab */}
        {tab === 'exams' && (
          <View testID="parent-exams-panel">
            <SchoolersButton
              testID="parent-exams-open-schedule"
              label="View Full Schedule"
              variant="primary"
              onPress={() => openSchedule(childId)}
              disabled={childId == null}
              style={styles.scheduleButton}
            />
            {childId == null && children.length > 0 ? (
              <SchoolersEmptyState
                testID="parent-exams-no-child"
                title="Select a child"
                description="Choose a child from the filters above to view their exam schedule."
              />
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Detail sheet */}
      <ParentMarksDetailSheet
        visible={detailExamId != null && detailChildId != null}
        examName={
          examinations.find(e => e.exam_id === detailExamId)?.name ?? null
        }
        detail={detailQuery.data ?? null}
        loading={detailQuery.isLoading}
        error={
          detailQuery.isError && detailQuery.data === undefined
            ? apiErrorMessage(detailQuery.error)
            : null
        }
        notice={notice}
        onClose={closeDetail}
        onRetry={() => void detailQuery.refetch()}
        onDownloadReportCard={handleDownloadReportCard}
      />

      {/* Report card sheet */}
      <ParentReportCardSheet
        visible={reportCardOpen}
        studentName={selectedChildName}
        reportCard={reportCardQuery.data ?? null}
        loading={reportCardQuery.isLoading && reportCardOpen}
        error={
          reportCardQuery.isError && reportCardQuery.data === undefined
            ? apiErrorMessage(reportCardQuery.error)
            : null
        }
        onClose={closeReportCard}
        onRetry={() => void reportCardQuery.refetch()}
        onDownload={handleDownloadReportCard}
      />

      {/* Exam schedule sheet */}
      <ParentExamScheduleSheet
        visible={scheduleOpen}
        studentName={selectedChildName}
        schedule={scheduleQuery.data ?? null}
        loading={scheduleQuery.isLoading && scheduleOpen}
        error={
          scheduleQuery.isError && scheduleQuery.data === undefined
            ? apiErrorMessage(scheduleQuery.error)
            : null
        }
        onClose={closeSchedule}
        onRetry={() => void scheduleQuery.refetch()}
        onExport={handleExportSchedule}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tabs: {
    flexDirection: 'row',
    gap: 8,
  },
  tabButton: {
    flex: 1,
  },
  filters: {
    gap: 12,
  },
  resetButton: {
    alignSelf: 'flex-start',
  },
  rowCard: {},
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  rowTitleWrap: {
    flex: 1,
  },
  rowMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  rowMarks: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  rowAction: {
    alignSelf: 'flex-start',
  },
  overallCard: {},
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  scheduleButton: {
    alignSelf: 'flex-start',
  },
});