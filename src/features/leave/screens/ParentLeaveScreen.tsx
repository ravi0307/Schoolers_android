import React, {useEffect, useMemo, useState} from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Download,
  FileText,
  GraduationCap,
  Hash,
  History,
  Info,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  Stethoscope,
  Thermometer,
  User,
  UserRound,
  Users,
  XCircle,
} from 'lucide-react-native';
import {apiErrorMessage, resolveMediaUrl} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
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
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import {formatCalendarDate} from '@/shared/format';
import {
  useAcademicYears,
  useCreateLeaveRequest,
  useHolidays,
  useMyChildren,
  useMyLeaves,
} from '../hooks';
import {LeaveCalendar} from '../components/LeaveCalendar';
import type {
  AcademicYear,
  Holiday,
  LeaveFormDraft,
  LeaveFormErrors,
  LeaveRequest,
  ParentChild,
} from '../types';
import {
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPES,
  MAX_REASON,
  PAGE_SIZE,
  buildLeaveActivity,
  childForLeave,
  dateRange,
  dayLabel,
  displayRequestId,
  formatDays,
  formatLeaveTimestamp,
  leaveBelongsToChild,
  leaveDays,
  leaveDaysInYear,
  leaveInYear,
  leaveRangeSummary,
  leaveStatusLabel,
  leaveStatusTone,
  leaveTypeLabel,
  leaveTypeTone,
  validateLeaveDraft,
  yearOptionsFrom,
} from '../utils';

const EMPTY_CHILDREN: ParentChild[] = [];
const EMPTY_LEAVES: LeaveRequest[] = [];
const EMPTY_YEARS: AcademicYear[] = [];
const EMPTY_HOLIDAYS: Holiday[] = [];

interface Notice {
  tone: FormBannerTone;
  message: string;
}

function emptyDraft(child: ParentChild | null): LeaveFormDraft {
  return {
    studentId: child?.student_id ?? null,
    leaveType: LEAVE_TYPES[0],
    fromDate: '',
    toDate: '',
    reason: '',
  };
}

function leaveTypeGlyph(type: string, color: string, size = 16) {
  if (type === 'Sick Leave') return <Thermometer size={size} color={color} />;
  if (type === 'Medical Leave') return <Stethoscope size={size} color={color} />;
  if (type === 'Personal Leave') return <User size={size} color={color} />;
  if (type === 'Casual Leave') return <CalendarDays size={size} color={color} />;
  if (type === 'Family Function') return <Users size={size} color={color} />;
  if (type === 'Emergency Leave') {
    return <AlertTriangle size={size} color={color} />;
  }
  return <FileText size={size} color={color} />;
}

function toneColor(tone: string, colors: ReturnType<typeof useTheme>['colors']) {
  if (tone === 'success') return {bg: colors.successLight, fg: colors.successDark};
  if (tone === 'warning') return {bg: colors.warningSurface, fg: colors.warningText};
  if (tone === 'danger') return {bg: colors.errorLight, fg: colors.errorDark};
  if (tone === 'info') return {bg: colors.infoLight, fg: colors.infoDark};
  if (tone === 'primary') return {bg: colors.primaryLight, fg: colors.primary};
  return {bg: colors.neutral100, fg: colors.neutral700};
}

function activityTone(kind: string) {
  if (kind === 'approved') return 'success';
  if (kind === 'rejected') return 'danger';
  return 'primary';
}

export function ParentLeaveScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();

  const [studentId, setStudentId] = useState<number | null>(null);
  const [yearId, setYearId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [fromFilter, setFromFilter] = useState('');
  const [toFilter, setToFilter] = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [detailLeave, setDetailLeave] = useState<LeaveRequest | null>(null);
  const [applyVisible, setApplyVisible] = useState(false);
  const [draft, setDraft] = useState<LeaveFormDraft>(() => emptyDraft(null));
  const [errors, setErrors] = useState<LeaveFormErrors>({});
  const [applyError, setApplyError] = useState<string | null>(null);
  const [duration, setDuration] = useState<'Full Day' | 'Half Day'>('Full Day');

  const childrenQuery = useMyChildren();
  const leavesQuery = useMyLeaves();
  const yearsQuery = useAcademicYears();
  const holidaysQuery = useHolidays();
  const createMutation = useCreateLeaveRequest();

  const children = childrenQuery.data ?? EMPTY_CHILDREN;
  const allLeaves = leavesQuery.data ?? EMPTY_LEAVES;
  const academicYears = yearsQuery.data ?? EMPTY_YEARS;
  const holidays = holidaysQuery.data ?? EMPTY_HOLIDAYS;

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

  const mine = useMemo(
    () =>
      allLeaves.filter(leave =>
        leaveBelongsToChild(leave, selectedChild, children),
      ),
    [allLeaves, selectedChild, children],
  );

  const years = useMemo(
    () => yearOptionsFrom(academicYears, mine),
    [academicYears, mine],
  );

  useEffect(() => {
    if (yearId !== 'all' && !years.some(year => year.id === yearId)) {
      setYearId('all');
    }
  }, [years, yearId]);

  const selectedYear = years.find(year => year.id === yearId) ?? null;
  const yearLeaves = useMemo(
    () => mine.filter(leave => leaveInYear(leave, selectedYear)),
    [mine, selectedYear],
  );

  const summary = useMemo(() => {
    const approved = yearLeaves.filter(leave => leave.status === 'Approved');
    const pending = yearLeaves.filter(leave => leave.status === 'Pending');
    const rejected = yearLeaves.filter(leave => leave.status === 'Rejected');
    const daysFor = (list: LeaveRequest[]) =>
      list.reduce(
        (total, leave) => total + leaveDaysInYear(leave, selectedYear),
        0,
      );
    return {
      total: yearLeaves.length,
      approved: approved.length,
      pending: pending.length,
      rejected: rejected.length,
      approvedDays: daysFor(approved),
      pendingDays: daysFor(pending),
      rejectedDays: daysFor(rejected),
    };
  }, [yearLeaves, selectedYear]);

  const activeTypes = useMemo(() => {
    const types = new Set<string>();
    for (const leave of yearLeaves) {
      const type = leaveTypeLabel(leave);
      if (type !== 'Leave') types.add(type);
    }
    for (const type of LEAVE_TYPES) types.add(type);
    return [...types].sort((a, b) => a.localeCompare(b));
  }, [yearLeaves]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return yearLeaves.filter(leave => {
      if (statusFilter !== 'all' && leave.status !== statusFilter) return false;
      if (typeFilter !== 'all' && leaveTypeLabel(leave) !== typeFilter) {
        return false;
      }
      if (fromFilter && leave.to_date < fromFilter) return false;
      if (toFilter && leave.from_date > toFilter) return false;
      if (!query) return true;
      const haystack = [
        displayRequestId(leave.leave_id),
        String(leave.leave_id),
        leave.reason || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [yearLeaves, statusFilter, typeFilter, fromFilter, toFilter, search]);

  useEffect(() => {
    setPage(1);
  }, [studentId, yearId, statusFilter, typeFilter, fromFilter, toFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const activity = useMemo(() => buildLeaveActivity(yearLeaves), [yearLeaves]);
  const visibleActivity = showAllActivity ? activity : activity.slice(0, 4);

  const detailChild = detailLeave
    ? childForLeave(detailLeave, children, selectedChild)
    : null;

  const rangeSummary = useMemo(
    () =>
      draft.fromDate && draft.toDate
        ? leaveRangeSummary(draft.fromDate, draft.toDate, holidays)
        : {days: 0, weekendCount: 0, holidayCount: 0},
    [draft.fromDate, draft.toDate, holidays],
  );
  const draftDays = leaveDays(draft.fromDate, draft.toDate, duration);
  const draftChild =
    children.find(child => child.student_id === draft.studentId) ?? null;

  const hasActiveFilters =
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    fromFilter !== '' ||
    toFilter !== '' ||
    search !== '';

  const clearFilters = () => {
    setStatusFilter('all');
    setTypeFilter('all');
    setFromFilter('');
    setToFilter('');
    setSearch('');
    setShowDateFilter(false);
  };

  const openApply = () => {
    setDraft(emptyDraft(selectedChild));
    setErrors({});
    setApplyError(null);
    setDuration('Full Day');
    setApplyVisible(true);
  };

  const closeApply = () => {
    if (createMutation.isPending) return;
    setApplyVisible(false);
    setApplyError(null);
    setErrors({});
  };

  const setDraftField = <K extends keyof LeaveFormDraft>(
    field: K,
    value: LeaveFormDraft[K],
  ) => {
    setDraft(prev => ({...prev, [field]: value}));
    setErrors(prev => ({...prev, [field]: undefined}));
  };

  const submitApply = async () => {
    if (createMutation.isPending) return;
    const validation = validateLeaveDraft({
      draft,
      children,
      leaves: allLeaves,
    });
    setErrors(validation.errors);
    if (Object.keys(validation.errors).length > 0) {
      setApplyError('Please fix the highlighted fields');
      return;
    }
    const child = children.find(
      kid => String(kid.student_id) === String(draft.studentId),
    );
    if (!child) return;
    setApplyError(null);
    try {
      await createMutation.mutateAsync({
        requester_type: 'Student',
        requester_name: child.name,
        student_id: child.student_id,
        from_date: draft.fromDate,
        to_date: draft.toDate,
        reason: draft.reason.trim(),
        leave_type: draft.leaveType,
        attachment_url: null,
      });
      setApplyVisible(false);
      setNotice({
        tone: 'success',
        message: `Leave request sent to School Admin for ${child.name}.`,
      });
    } catch (err) {
      setApplyError(apiErrorMessage(err));
    }
  };

  const refresh = () => {
    void childrenQuery.refetch();
    void leavesQuery.refetch();
    void yearsQuery.refetch();
    void holidaysQuery.refetch();
  };

  const openAttachment = (url: string | null) => {
    if (!url) return;
    const resolved = resolveMediaUrl(url);
    if (!resolved) {
      setNotice({
        tone: 'error',
        message: 'This attachment link could not be resolved.',
      });
      return;
    }
    void Linking.openURL(resolved).catch(() => {
      setNotice({
        tone: 'error',
        message: 'Could not open the attachment on this device.',
      });
    });
  };

  const childrenLoading = childrenQuery.isLoading;
  const leavesLoading = leavesQuery.isLoading;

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
              Leave Management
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
        <Text
          style={[
            styles.headerSubtitle,
            {color: colors.textMuted, fontSize: typography.sizes.sm},
          ]}>
          Apply for leave and track your child's leave requests.
        </Text>

        <View style={[styles.headerControls, {gap: spacing.space3}]}>
          <View style={styles.headerField}>
            <SchoolersDropdown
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
                label="Academic Year"
                value={yearId}
                options={[
                  {value: 'all', label: 'All years'},
                  ...years.map(year => ({
                    value: year.id,
                    label: year.label,
                  })),
                ]}
                onChange={setYearId}
              />
            </View>
          ) : null}
        </View>

        <SchoolersButton
          label="Apply for Leave"
          variant="primary"
          leftIcon={<CalendarPlus size={16} color={colors.white} />}
          onPress={openApply}
          disabled={!selectedChild}
          style={{marginTop: spacing.space3, alignSelf: 'flex-start'}}
        />
      </View>

      {notice ? (
        <View style={{marginBottom: spacing.space3}}>
          <FormBanner
            testID="parent-leave-notice"
            tone={notice.tone}
            message={notice.message}
          />
        </View>
      ) : null}

      {childrenQuery.isError ? (
        <SchoolersErrorState
          title="Could not load your children"
          message={apiErrorMessage(childrenQuery.error)}
          onRetry={() => {
            void childrenQuery.refetch();
          }}
          retryLabel="Retry children"
        />
      ) : childrenLoading ? (
        <SchoolersLoader
          label="Loading your children..."
          style={styles.spinner}
        />
      ) : !children.length ? (
        <SchoolersEmptyState
          icon={<Users size={26} color={colors.primary} />}
          title="No linked children"
          description="Your account is not linked to any student records yet."
        />
      ) : (
        <>
          <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
            <SchoolersCard
              style={styles.summaryCard}
              title="Total Requests"
              subtitle={selectedYear ? selectedYear.label : 'All years'}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.primaryLight},
                ]}>
                <CalendarRange size={20} color={colors.primary} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.total}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Approved"
              subtitle={dayLabel(summary.approvedDays)}>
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
                {summary.approved}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Pending"
              subtitle={dayLabel(summary.pendingDays)}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.warningSurface},
                ]}>
                <Clock3 size={20} color={colors.warning} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.pending}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Rejected"
              subtitle={dayLabel(summary.rejectedDays)}>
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
                {summary.rejected}
              </Text>
            </SchoolersCard>
          </View>

          <SchoolersCard
            testID="parent-leave-panel"
            style={styles.panel}
            title="My Leave Requests"
            subtitle={
              selectedChild
                ? `Requests filed for ${selectedChild.name}.`
                : 'Requests filed for your child.'}>
            <View style={{gap: spacing.space3}}>
              <SchoolersSearchBar
                testID="leave-search-input"
                value={search}
                onChangeText={setSearch}
                placeholder="Search by request ID or reason"
              />
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <View style={styles.filterField}>
                  <SchoolersDropdown
                    value={statusFilter}
                    options={LEAVE_STATUS_OPTIONS}
                    onChange={setStatusFilter}
                  />
                </View>
                <View style={styles.filterField}>
                  <SchoolersDropdown
                    value={typeFilter}
                    options={[
                      {value: 'all', label: 'All Leave Types'},
                      ...activeTypes.map(type => ({
                        value: type,
                        label: type,
                      })),
                    ]}
                    onChange={setTypeFilter}
                  />
                </View>
              </View>
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <SchoolersButton
                  label={
                    showDateFilter
                      ? 'Hide date range'
                      : fromFilter || toFilter
                        ? 'Date range (active)'
                        : 'Date range'
                  }
                  variant="outline"
                  size="compact"
                  leftIcon={
                    <CalendarDays size={14} color={colors.primary} />
                  }
                  onPress={() => setShowDateFilter(value => !value)}
                />
                {hasActiveFilters ? (
                  <SchoolersButton
                    label="Clear Filters"
                    variant="subtle"
                    size="compact"
                    onPress={clearFilters}
                  />
                ) : null}
              </View>
              {showDateFilter ? (
                <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                  <View style={styles.dateFilterField}>
                    <SchoolersDatePicker
                      label="From"
                      value={fromFilter || null}
                      onChange={value => setFromFilter(value ?? '')}
                      maxDate={toFilter || undefined}
                    />
                  </View>
                  <View style={styles.dateFilterField}>
                    <SchoolersDatePicker
                      label="To"
                      value={toFilter || null}
                      onChange={value => setToFilter(value ?? '')}
                      minDate={fromFilter || undefined}
                    />
                  </View>
                </View>
              ) : null}
            </View>

            <View style={{marginTop: spacing.space3}}>
              {leavesQuery.isError ? (
                <SchoolersErrorState
                  title="Could not load leave requests"
                  message={apiErrorMessage(leavesQuery.error)}
                  onRetry={() => {
                    void leavesQuery.refetch();
                  }}
                  retryLabel="Retry leave requests"
                />
              ) : leavesLoading ? (
                <SchoolersLoader
                  label="Loading leave requests..."
                  style={styles.spinner}
                />
              ) : !filteredRows.length ? (
                <SchoolersEmptyState
                  icon={<CalendarDays size={26} color={colors.primary} />}
                  title="No leave requests yet."
                  description={
                    yearLeaves.length
                      ? 'No requests match the current filters. Try clearing them.'
                      : "Apply for leave and your child's requests will appear here."
                  }
                  actionLabel={
                    !yearLeaves.length ? 'Apply for Leave' : undefined
                  }
                  onAction={!yearLeaves.length ? openApply : undefined}
                />
              ) : (
                <>
                  <View style={{gap: spacing.space2}}>
                    {pageItems.map(leave => {
                      const type = leaveTypeLabel(leave);
                      const tone = leaveTypeTone(type);
                      const palette = toneColor(tone, colors);
                      return (
                        <Pressable
                          key={leave.leave_id}
                          testID={`leave-request-card-${leave.leave_id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`View ${displayRequestId(
                            leave.leave_id,
                          )}`}
                          onPress={() => setDetailLeave(leave)}
                          style={({pressed}) => [
                            styles.requestCard,
                            {
                              borderColor: colors.borderSoft,
                              borderRadius: radii.md,
                              padding: spacing.space3,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}>
                          <View style={styles.requestHeader}>
                            <View
                              style={[
                                styles.typeIcon,
                                {
                                  backgroundColor: palette.bg,
                                  borderRadius: radii.full,
                                },
                              ]}>
                              {leaveTypeGlyph(type, palette.fg, 16)}
                            </View>
                            <View style={styles.requestTitleWrap}>
                              <Text
                                style={[
                                  styles.requestTitle,
                                  {
                                    color: colors.text,
                                    fontSize: typography.sizes.sm,
                                  },
                                ]}>
                                {type}
                              </Text>
                              <Text
                                style={[
                                  styles.requestMeta,
                                  {
                                    color: colors.textMuted,
                                    fontSize: typography.sizes.xs,
                                  },
                                ]}>
                                {displayRequestId(leave.leave_id)} ·{' '}
                                {formatDays(
                                  leaveDays(leave.from_date, leave.to_date),
                                )}{' '}
                                {leaveDays(leave.from_date, leave.to_date) === 1
                                  ? 'day'
                                  : 'days'}
                              </Text>
                            </View>
                            <SchoolersBadge
                              label={leaveStatusLabel(leave.status)}
                              tone={leaveStatusTone(leave.status)}
                              size="sm"
                            />
                          </View>
                          <View
                            style={[
                              styles.requestDetailRow,
                              {marginTop: spacing.space2},
                            ]}>
                            <CalendarDays
                              size={14}
                              color={colors.textMuted}
                            />
                            <Text
                              style={[
                                styles.requestDetailText,
                                {
                                  color: colors.text,
                                  fontSize: typography.sizes.meta,
                                },
                              ]}>
                              {dateRange(leave.from_date, leave.to_date)}
                            </Text>
                          </View>
                          <Text
                            numberOfLines={2}
                            style={[
                              styles.requestReason,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                                marginTop: spacing.space1,
                              },
                            ]}>
                            {leave.reason || 'No reason recorded.'}
                          </Text>
                        </Pressable>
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
              )}
            </View>
          </SchoolersCard>

          <SchoolersCard
            style={styles.panel}
            title="Recent Leave Activity"
            subtitle="Status changes recorded for this child."
            headerRight={
              activity.length > 4 ? (
                <SchoolersButton
                  label={showAllActivity ? 'Show Less' : 'View All'}
                  variant="ghost"
                  size="compact"
                  onPress={() => setShowAllActivity(value => !value)}
                />
              ) : undefined
            }>
            {visibleActivity.length ? (
              <View style={{gap: spacing.space2}}>
                {visibleActivity.map(event => {
                  const palette = toneColor(
                    activityTone(event.kind),
                    colors,
                  );
                  return (
                    <View
                      key={event.id}
                      style={[
                        styles.activityRow,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                        },
                      ]}>
                      <View
                        style={[
                          styles.activityIcon,
                          {
                            backgroundColor: palette.bg,
                            borderRadius: radii.full,
                          },
                        ]}>
                        {event.kind === 'approved' ? (
                          <CheckCircle2 size={15} color={palette.fg} />
                        ) : event.kind === 'rejected' ? (
                          <XCircle size={15} color={palette.fg} />
                        ) : (
                          <Send size={15} color={palette.fg} />
                        )}
                      </View>
                      <View style={styles.activityBody}>
                        <Text
                          style={[
                            styles.activityTitle,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.sm,
                            },
                          ]}>
                          {event.title}
                        </Text>
                        <Text
                          style={[
                            styles.activityDescription,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {event.description}
                        </Text>
                        {event.remark ? (
                          <Text
                            style={[
                              styles.activityDescription,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.xs,
                              },
                            ]}>
                            Remark: {event.remark}
                          </Text>
                        ) : null}
                        <Text
                          style={[
                            styles.activityTime,
                            {
                              color: colors.textSubtle,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          {formatLeaveTimestamp(event.at)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <SchoolersEmptyState
                icon={<History size={26} color={colors.primary} />}
                title="No leave activity yet"
                description="Submitted and reviewed requests will appear here."
              />
            )}
          </SchoolersCard>

          <LeaveCalendar leaves={yearLeaves} holidays={holidays} />

          <SchoolersCard
            style={styles.panel}
            title="Leave Guidelines"
            headerRight={<Info size={16} color={colors.textMuted} />}>
            <View style={{gap: spacing.space2}}>
              {[
                'Submit leave requests at least 1 day in advance, if possible.',
                'Attach a medical certificate for sick leave when applicable.',
                'Every request is subject to school administration review.',
                'You will be notified once your request is processed.',
              ].map(guideline => (
                <View key={guideline} style={styles.guidelineRow}>
                  <CheckCircle2 size={14} color={colors.success} />
                  <Text
                    style={[
                      styles.guidelineText,
                      {
                        color: colors.textMuted,
                        fontSize: typography.sizes.sm,
                      },
                    ]}>
                    {guideline}
                  </Text>
                </View>
              ))}
            </View>
          </SchoolersCard>
        </>
      )}

      <SchoolersBottomSheet
        visible={Boolean(detailLeave)}
        onClose={() => setDetailLeave(null)}
        title={
          detailLeave
            ? `Leave Request ${displayRequestId(detailLeave.leave_id)}`
            : 'Leave Request'
        }
        subtitle={
          detailLeave
            ? `Submitted ${formatLeaveTimestamp(detailLeave.created_at)}`
            : undefined
        }
        testID="leave-details-sheet"
        footer={
          <SchoolersButton
            label="Close"
            variant="outline"
            onPress={() => setDetailLeave(null)}
            fullWidth
          />
        }>
        {detailLeave ? (
          <View style={{gap: spacing.space4}}>
            {(() => {
              const days = leaveDays(
                detailLeave.from_date,
                detailLeave.to_date,
              );
              const type = leaveTypeLabel(detailLeave);
              const palette = toneColor(leaveTypeTone(type), colors);
              const decided =
                detailLeave.status === 'Approved' ||
                detailLeave.status === 'Rejected';
              const cancelled = detailLeave.status === 'Cancelled';
              const studentName =
                detailChild?.name ||
                detailLeave.requester_name ||
                'Student name not recorded';
              return (
                <>
                  <View
                    style={[
                      styles.detailHero,
                      {
                        backgroundColor: colors.surfaceRaised,
                        borderColor: colors.borderSoft,
                        borderRadius: radii.lg,
                        padding: spacing.space4,
                      },
                    ]}>
                    <View style={styles.detailHeroTop}>
                      <SchoolersBadge
                        label={dayLabel(days)}
                        tone={leaveTypeTone(type)}
                        icon={<CalendarRange size={13} color={palette.fg} />}
                        size="sm"
                      />
                      <SchoolersBadge
                        label={leaveStatusLabel(detailLeave.status)}
                        tone={leaveStatusTone(detailLeave.status)}
                        size="sm"
                      />
                    </View>
                    <Text
                      style={[
                        styles.detailHeroTitle,
                        {
                          color: colors.text,
                          fontSize: typography.sizes.lg,
                          marginTop: spacing.space2,
                        },
                      ]}>
                      {type}
                    </Text>
                    <View
                      style={[
                        styles.detailHeroMeta,
                        {marginTop: spacing.space2},
                      ]}>
                      <View style={styles.detailMetaItem}>
                        <CalendarDays size={15} color={colors.textMuted} />
                        <Text
                          style={[
                            styles.detailMetaText,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {dateRange(
                            detailLeave.from_date,
                            detailLeave.to_date,
                          )}
                        </Text>
                      </View>
                      <View style={styles.detailMetaItem}>
                        <Hash size={15} color={colors.textMuted} />
                        <Text
                          style={[
                            styles.detailMetaText,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {displayRequestId(detailLeave.leave_id)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={{gap: spacing.space2}}>
                    <View style={styles.sectionTitleRow}>
                      <UserRound size={17} color={colors.primary} />
                      <Text
                        style={[
                          styles.sectionTitle,
                          {
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                          },
                        ]}>
                        Student Information
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.studentCard,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                        },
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
                          {getInitials(studentName)}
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
                          {studentName}
                        </Text>
                        <View style={styles.studentMetaRow}>
                          <GraduationCap
                            size={13}
                            color={colors.textMuted}
                          />
                          <Text
                            style={[
                              styles.studentMetaText,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {detailChild?.class_name ||
                              (detailChild?.class_id
                                ? `Class ${detailChild.class_id}`
                                : 'Class not recorded')}
                          </Text>
                        </View>
                        <View style={styles.studentMetaRow}>
                          <Hash size={13} color={colors.textMuted} />
                          <Text
                            style={[
                              styles.studentMetaText,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {detailChild?.admission_no
                              ? `Admission No. ${detailChild.admission_no}`
                              : 'Admission number not recorded'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View>
                    <View style={styles.sectionTitleRow}>
                      <ClipboardList size={17} color={colors.primary} />
                      <Text
                        style={[
                          styles.sectionTitle,
                          {
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                          },
                        ]}>
                        Leave Information
                      </Text>
                    </View>
                    <InfoList style={{marginTop: spacing.space1}}>
                      <InfoRow label="Leave Type" value={type} />
                      <InfoRow label="Duration" value={dayLabel(days)} />
                      <InfoRow
                        label="From Date"
                        value={formatCalendarDate(detailLeave.from_date)}
                      />
                      <InfoRow
                        label="To Date"
                        value={formatCalendarDate(detailLeave.to_date)}
                      />
                      <InfoRow
                        label="Request ID"
                        value={displayRequestId(detailLeave.leave_id)}
                      />
                      <InfoRow
                        label="Submitted"
                        value={formatLeaveTimestamp(detailLeave.created_at)}
                      />
                    </InfoList>
                  </View>

                  <View>
                    <View style={styles.sectionTitleRow}>
                      <Clock3 size={17} color={colors.primary} />
                      <Text
                        style={[
                          styles.sectionTitle,
                          {
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                          },
                        ]}>
                        Request Timeline
                      </Text>
                    </View>
                    <View style={{gap: spacing.space2, marginTop: spacing.space2}}>
                      {[
                        {
                          key: 'submitted',
                          label: 'Submitted',
                          status: 'Completed',
                          tone: 'success',
                          time: formatLeaveTimestamp(detailLeave.created_at),
                        },
                        {
                          key: 'review',
                          label: cancelled
                            ? 'Request Cancelled'
                            : 'Under Review',
                          status: cancelled
                            ? 'Cancelled'
                            : decided
                              ? 'Completed'
                              : 'In progress',
                          tone: cancelled
                            ? 'neutral'
                            : decided
                              ? 'success'
                              : 'warning',
                          time: cancelled
                            ? 'Request no longer active'
                            : decided
                              ? 'Decision recorded'
                              : 'Awaiting school admin',
                        },
                        {
                          key: 'decision',
                          label: cancelled
                            ? 'No decision needed'
                            : detailLeave.status === 'Approved'
                              ? 'Approved'
                              : detailLeave.status === 'Rejected'
                                ? 'Rejected'
                                : 'Awaiting decision',
                          status: cancelled
                            ? 'Cancelled'
                            : detailLeave.status === 'Pending'
                              ? 'Pending'
                              : 'Completed',
                          tone: cancelled
                            ? 'neutral'
                            : detailLeave.status === 'Approved'
                              ? 'success'
                              : detailLeave.status === 'Rejected'
                                ? 'danger'
                                : 'neutral',
                          time: cancelled
                            ? 'Request closed by cancellation'
                            : decided
                              ? formatLeaveTimestamp(reviewedAt(detailLeave))
                              : 'No decision recorded yet',
                        },
                      ].map(event => {
                        const eventPalette = toneColor(
                          event.tone,
                          colors,
                        );
                        return (
                          <View key={event.key} style={styles.timelineRow}>
                            <View
                              style={[
                                styles.timelineIcon,
                                {
                                  backgroundColor: eventPalette.bg,
                                  borderRadius: radii.full,
                                },
                              ]}>
                              {event.tone === 'success' ? (
                                <CheckCircle2
                                  size={14}
                                  color={eventPalette.fg}
                                />
                              ) : event.tone === 'danger' ? (
                                <XCircle
                                  size={14}
                                  color={eventPalette.fg}
                                />
                              ) : (
                                <Clock3
                                  size={14}
                                  color={eventPalette.fg}
                                />
                              )}
                            </View>
                            <View style={styles.timelineBody}>
                              <View style={styles.timelineHead}>
                                <Text
                                  style={[
                                    styles.timelineLabel,
                                    {
                                      color: colors.text,
                                      fontSize: typography.sizes.sm,
                                    },
                                  ]}>
                                  {event.label}
                                </Text>
                                <SchoolersBadge
                                  label={event.status}
                                  tone={
                                    event.tone === 'neutral'
                                      ? 'neutral'
                                      : event.tone === 'success'
                                        ? 'success'
                                        : event.tone === 'danger'
                                          ? 'danger'
                                          : 'warning'
                                  }
                                  size="sm"
                                />
                              </View>
                              <Text
                                style={[
                                  styles.timelineTime,
                                  {
                                    color: colors.textMuted,
                                    fontSize: typography.sizes.xs,
                                  },
                                ]}>
                                {event.time}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  <View>
                    <View style={styles.sectionTitleRow}>
                      <MessageSquare size={17} color={colors.primary} />
                      <Text
                        style={[
                          styles.sectionTitle,
                          {
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                          },
                        ]}>
                        Remarks
                      </Text>
                    </View>
                    <InfoList style={{marginTop: spacing.space1}}>
                      <InfoRow
                        label="Reason"
                        value={detailLeave.reason || 'No reason recorded.'}
                      />
                      <InfoRow
                        label="Admin Remarks"
                        value={
                          detailLeave.review_remark ||
                          'No administrator remarks recorded.'
                        }
                      />
                      <InfoRow
                        label={
                          detailLeave.status === 'Approved'
                            ? 'Approved By'
                            : 'Reviewed By'
                        }
                        value={
                          decided
                            ? detailLeave.reviewed_by || '—'
                            : '—'
                        }
                      />
                      <InfoRow
                        label={
                          detailLeave.status === 'Approved'
                            ? 'Approved On'
                            : detailLeave.status === 'Rejected'
                              ? 'Rejected On'
                              : 'Reviewed On'
                        }
                        value={
                          decided
                            ? formatLeaveTimestamp(reviewedAt(detailLeave))
                            : '—'
                        }
                      />
                    </InfoList>
                  </View>

                  {detailLeave.attachment_url ? (
                    <View>
                      <View style={styles.sectionTitleRow}>
                        <FileText size={17} color={colors.primary} />
                        <Text
                          style={[
                            styles.sectionTitle,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.sm,
                            },
                          ]}>
                          Documents
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.documentRow,
                          {
                            borderColor: colors.borderSoft,
                            borderRadius: radii.md,
                            padding: spacing.space3,
                            marginTop: spacing.space2,
                          },
                        ]}>
                        <FileText size={16} color={colors.textMuted} />
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.documentName,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {attachmentFilename(detailLeave.attachment_url)}
                        </Text>
                        <SchoolersButton
                          label="Open"
                          variant="outline"
                          size="compact"
                          leftIcon={
                            <Download size={13} color={colors.primary} />
                          }
                          onPress={() =>
                            openAttachment(detailLeave.attachment_url)
                          }
                        />
                      </View>
                    </View>
                  ) : null}

                  {!decided && !cancelled ? (
                    <FormBanner
                      tone="info"
                      message="This request is still awaiting review. Approval or rejection will appear here automatically when the school records a decision."
                    />
                  ) : null}
                </>
              );
            })()}
          </View>
        ) : null}
      </SchoolersBottomSheet>

      <SchoolersBottomSheet
        visible={applyVisible}
        onClose={closeApply}
        title="Apply for Leave"
        subtitle="Submit a new leave request for your child."
        testID="leave-apply-sheet"
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              label="Cancel"
              variant="outline"
              onPress={closeApply}
              disabled={createMutation.isPending}
              style={styles.footerButton}
            />
            <SchoolersButton
              label={
                createMutation.isPending
                  ? 'Submitting...'
                  : 'Submit Leave Request'
              }
              variant="primary"
              leftIcon={<Send size={15} color={colors.white} />}
              onPress={() => {
                void submitApply();
              }}
              loading={createMutation.isPending}
              disabled={createMutation.isPending}
              style={styles.footerButton}
            />
          </View>
        }>
        <View style={{gap: spacing.space3}}>
          {applyError ? <FormBanner tone="error" message={applyError} /> : null}

          <SchoolersDropdown
            label="Student"
            required
            value={draft.studentId != null ? String(draft.studentId) : ''}
            options={children.map(child => ({
              value: String(child.student_id),
              label: `${child.name} · ${
                child.class_name || `Class ${child.class_id}`
              }`,
            }))}
            onChange={value => setDraftField('studentId', Number(value))}
            placeholder="Select a child"
            error={errors.studentId}
            testID="leave-form-student"
          />

          <SchoolersDropdown
            label="Leave Type"
            required
            value={draft.leaveType}
            options={LEAVE_TYPES.map(type => ({value: type, label: type}))}
            onChange={value => setDraftField('leaveType', value)}
            error={errors.leaveType}
            testID="leave-form-type"
          />

          <View style={{gap: spacing.space1}}>
            <Text
              style={[
                styles.fieldLabel,
                {
                  color: colors.text,
                  fontSize: typography.sizes.label,
                },
              ]}>
              Duration <Text style={{color: colors.danger}}>*</Text>
            </Text>
            <View style={[styles.segmented, {gap: spacing.space2}]}>
              {(['Full Day', 'Half Day'] as const).map(option => {
                const active = duration === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="radio"
                    accessibilityState={{selected: active}}
                    onPress={() => setDuration(option)}
                    style={[
                      styles.segment,
                      {
                        backgroundColor: active
                          ? colors.primary
                          : colors.inputBg,
                        borderColor: active
                          ? colors.primary
                          : colors.inputBorder,
                        borderRadius: radii.md,
                      },
                    ]}>
                    <Text
                      style={{
                        color: active ? colors.white : colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.filtersRow, {gap: spacing.space2}]}>
            <View style={styles.dateFilterField}>
              <SchoolersDatePicker
                label="From Date"
                required
                value={draft.fromDate || null}
                onChange={value =>
                  setDraftField('fromDate', value ?? '')
                }
                maxDate={draft.toDate || undefined}
                error={errors.fromDate}
                testID="leave-form-from"
              />
            </View>
            <View style={styles.dateFilterField}>
              <SchoolersDatePicker
                label="To Date"
                required
                value={draft.toDate || null}
                onChange={value => setDraftField('toDate', value ?? '')}
                minDate={draft.fromDate || undefined}
                error={errors.toDate}
                testID="leave-form-to"
              />
            </View>
          </View>

          <View
            style={[
              styles.daysSummary,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderSoft,
                borderRadius: radii.md,
                padding: spacing.space3,
              },
            ]}>
            <View style={styles.daysSummaryLabelRow}>
              <CalendarDays size={16} color={colors.textMuted} />
              <Text
                style={[
                  styles.daysSummaryLabel,
                  {color: colors.textMuted, fontSize: typography.sizes.sm},
                ]}>
                Total Leave Days
              </Text>
            </View>
            <Text
              style={[
                styles.daysSummaryValue,
                {color: colors.text, fontSize: typography.sizes.lg},
              ]}>
              {dayLabel(draftDays)}
            </Text>
          </View>
          <Text
            style={[
              styles.hintText,
              {color: colors.textMuted, fontSize: typography.sizes.xs},
            ]}>
            The school receives only the selected dates. Half Day is a preview
            of the leave-day count; the saved request remains date-based.
          </Text>
          {draft.fromDate &&
          draft.toDate &&
          (rangeSummary.weekendCount > 0 || rangeSummary.holidayCount > 0) ? (
            <Text
              style={[
                styles.hintText,
                {color: colors.warningText, fontSize: typography.sizes.xs},
              ]}>
              This range includes{' '}
              {rangeSummary.weekendCount > 0
                ? `${rangeSummary.weekendCount} weekend date${
                    rangeSummary.weekendCount === 1 ? '' : 's'
                  }`
                : ''}
              {rangeSummary.weekendCount > 0 &&
              rangeSummary.holidayCount > 0
                ? ' and '
                : ''}
              {rangeSummary.holidayCount > 0
                ? `${rangeSummary.holidayCount} school holiday${
                    rangeSummary.holidayCount === 1 ? '' : 's'
                  }`
                : ''}
              . The leave service records the dates exactly as entered.
            </Text>
          ) : null}

          <SchoolersInput
            label="Reason"
            required
            value={draft.reason}
            onChangeText={value => setDraftField('reason', value)}
            placeholder="e.g. Attending a family event."
            multiline
            numberOfLines={4}
            maxLength={MAX_REASON}
            error={errors.reason}
            hint={`${draft.reason.length} / ${MAX_REASON} characters`}
            inputStyle={{minHeight: 96, textAlignVertical: 'top'}}
            testID="leave-form-reason"
          />

          <View
            style={[
              styles.attachmentNote,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderSoft,
                borderRadius: radii.md,
                padding: spacing.space3,
              },
            ]}>
            <Paperclip size={16} color={colors.textMuted} />
            <View style={styles.attachmentNoteBody}>
              <Text
                style={[
                  styles.attachmentNoteTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Supporting Document (optional)
              </Text>
              <Text
                style={[
                  styles.attachmentNoteText,
                  {color: colors.textMuted, fontSize: typography.sizes.xs},
                ]}>
                Attachment upload is not available in the Android app yet. You
                can add documents from the Schoolers web portal.
              </Text>
            </View>
          </View>

          {draftChild ? (
            <Text
              style={[
                styles.hintText,
                {color: colors.textMuted, fontSize: typography.sizes.xs},
              ]}>
              Request will be filed for {draftChild.name}
              {draftChild.class_name ? ` · ${draftChild.class_name}` : ''}.
            </Text>
          ) : null}
        </View>
      </SchoolersBottomSheet>
    </ScrollView>
  );
}

function reviewedAt(leave: LeaveRequest): string | null {
  return leave.reviewed_at;
}

function attachmentFilename(url: string): string {
  return String(url || '').split('/').pop() || 'Leave attachment';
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
  headerSubtitle: {marginTop: 4},
  headerControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    marginTop: 12,
  },
  headerField: {minWidth: 170, flexGrow: 1},
  spinner: {marginTop: 24},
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
  panel: {marginBottom: 16},
  filtersRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  dateFilterField: {minWidth: 150, flex: 1},
  pagination: {marginTop: 8},
  requestCard: {borderWidth: 1},
  requestHeader: {flexDirection: 'row', alignItems: 'center', gap: 10},
  typeIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestTitleWrap: {flex: 1},
  requestTitle: {fontWeight: '700'},
  requestMeta: {marginTop: 2},
  requestDetailRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  requestDetailText: {flex: 1},
  requestReason: {lineHeight: 18},
  activityRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1},
  activityIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityBody: {flex: 1, gap: 2},
  activityTitle: {fontWeight: '700'},
  activityDescription: {lineHeight: 18},
  activityTime: {marginTop: 2},
  guidelineRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 8},
  guidelineText: {flex: 1, lineHeight: 20},
  detailHero: {borderWidth: 1},
  detailHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailHeroTitle: {fontWeight: '700'},
  detailHeroMeta: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  detailMetaItem: {flexDirection: 'row', alignItems: 'center', gap: 5},
  detailMetaText: {},
  sectionTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  sectionTitle: {fontWeight: '700'},
  studentCard: {flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1},
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 12, fontWeight: '700'},
  studentInfo: {flex: 1, gap: 3},
  studentName: {fontWeight: '700'},
  studentMetaRow: {flexDirection: 'row', alignItems: 'center', gap: 5},
  studentMetaText: {},
  timelineRow: {flexDirection: 'row', alignItems: 'flex-start', gap: 10},
  timelineIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineBody: {flex: 1},
  timelineHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timelineLabel: {fontWeight: '600', flex: 1},
  timelineTime: {marginTop: 2},
  documentRow: {flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1},
  documentName: {flex: 1},
  sheetFooter: {flexDirection: 'row', alignItems: 'center'},
  footerButton: {flex: 1},
  fieldLabel: {fontWeight: '600'},
  segmented: {flexDirection: 'row'},
  segment: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  daysSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  daysSummaryLabelRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  daysSummaryLabel: {},
  daysSummaryValue: {fontWeight: '700'},
  hintText: {lineHeight: 17},
  attachmentNote: {flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1},
  attachmentNoteBody: {flex: 1, gap: 2},
  attachmentNoteTitle: {fontWeight: '600'},
  attachmentNoteText: {lineHeight: 17},
});

export default ParentLeaveScreen;
