import React, {useEffect, useMemo, useState} from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Filter,
  History,
  Layers,
  MessageSquare,
  RefreshCw,
  X,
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
import {
  useAdminLeaves,
  useReviewLeaveRequest,
} from '../hooks';
import type {
  LeaveDecisionAction,
  LeaveRequest,
} from '../types';
import {
  ADMIN_LEAVE_ROLE_OPTIONS,
  ADMIN_LEAVE_SORT_OPTIONS,
  ADMIN_LEAVE_STATUS_OPTIONS,
  PAGE_SIZE,
  adminActiveFilterCount,
  adminLeaveCounts,
  dateRange,
  dayLabel,
  displayRequestId,
  filterAdminLeaves,
  formatLeaveTimestamp,
  leaveDays,
  leaveRequesterTone,
  leaveStatusLabel,
  leaveStatusTone,
  leaveTypeLabel,
  splitAdminLeaves,
  validateDecisionRemark,
  type AdminLeaveFilters,
  type AdminLeaveSort,
} from '../utils';

const EMPTY_LEAVES: LeaveRequest[] = [];

interface Notice {
  tone: FormBannerTone;
  message: string;
}

interface DecisionState {
  leave: LeaveRequest;
  action: LeaveDecisionAction;
}

function attachmentFilename(url: string): string {
  return String(url || '').split('/').pop() || 'Leave attachment';
}

function summaryLabelTone(tone: string) {
  if (tone === 'warning') return 'warning';
  if (tone === 'success') return 'success';
  if (tone === 'danger') return 'danger';
  return 'primary';
}

export function AdminLeaveScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sort, setSort] = useState<AdminLeaveSort>('newest');
  const [pendingPage, setPendingPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [detailLeave, setDetailLeave] = useState<LeaveRequest | null>(null);
  const [decision, setDecision] = useState<DecisionState | null>(null);
  const [remark, setRemark] = useState('');
  const [remarkError, setRemarkError] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const leavesQuery = useAdminLeaves();
  const reviewMutation = useReviewLeaveRequest();
  const allLeaves = leavesQuery.data ?? EMPTY_LEAVES;

  const filters = useMemo<AdminLeaveFilters>(
    () => ({
      search,
      role: roleFilter,
      status: statusFilter,
      fromDate,
      toDate,
      sort,
    }),
    [search, roleFilter, statusFilter, fromDate, toDate, sort],
  );

  const filtered = useMemo(
    () => filterAdminLeaves(allLeaves, filters),
    [allLeaves, filters],
  );
  const counts = useMemo(() => adminLeaveCounts(allLeaves), [allLeaves]);
  const {pending, history} = useMemo(
    () => splitAdminLeaves(filtered),
    [filtered],
  );

  useEffect(() => {
    setPendingPage(1);
    setHistoryPage(1);
  }, [search, roleFilter, statusFilter, fromDate, toDate, sort]);

  const pendingTotalPages = Math.max(
    1,
    Math.ceil(pending.length / PAGE_SIZE),
  );
  const pendingCurrentPage = Math.min(pendingPage, pendingTotalPages);
  const pendingItems = pending.slice(
    (pendingCurrentPage - 1) * PAGE_SIZE,
    pendingCurrentPage * PAGE_SIZE,
  );

  const historyTotalPages = Math.max(
    1,
    Math.ceil(history.length / PAGE_SIZE),
  );
  const historyCurrentPage = Math.min(historyPage, historyTotalPages);
  const historyItems = history.slice(
    (historyCurrentPage - 1) * PAGE_SIZE,
    historyCurrentPage * PAGE_SIZE,
  );

  const activeFilterCount = adminActiveFilterCount(filters);
  const hasActiveFilters = activeFilterCount > 0;

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
    setFromDate('');
    setToDate('');
    setSort('newest');
  };

  const refresh = () => {
    void leavesQuery.refetch();
  };

  const applyFilters = () => {
    setNotice({
      tone: 'info',
      message:
        activeFilterCount > 0
          ? 'Filters applied'
          : 'Showing all leave requests',
    });
  };

  const handleExport = () => {
    setNotice({
      tone: 'info',
      message:
        'CSV export is not available in the Android app yet. You can export leave requests from the Schoolers web portal.',
    });
  };

  const openDecision = (
    leave: LeaveRequest,
    action: LeaveDecisionAction,
  ) => {
    setDecision({leave, action});
    setRemark('');
    setRemarkError(null);
    setDecisionError(null);
  };

  const closeDecision = () => {
    if (reviewMutation.isPending) return;
    setDecision(null);
    setRemark('');
    setRemarkError(null);
    setDecisionError(null);
  };

  const confirmDecision = async () => {
    if (!decision || reviewMutation.isPending) return;
    const validationError = validateDecisionRemark(remark);
    if (validationError) {
      setRemarkError(validationError);
      return;
    }
    setRemarkError(null);
    setDecisionError(null);
    const action = decision.action;
    try {
      await reviewMutation.mutateAsync({
        leaveId: decision.leave.leave_id,
        action,
        remark: remark.trim(),
      });
      setDecision(null);
      setRemark('');
      setRemarkError(null);
      setNotice({
        tone: 'success',
        message:
          action === 'Approved'
            ? 'Leave request approved'
            : 'Leave request rejected',
      });
    } catch (err) {
      setDecisionError(apiErrorMessage(err));
    }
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

  return (
    <ScrollView
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <FileText size={26} color={colors.primary} />
            <Text
              style={[
                styles.headerTitle,
                {color: colors.text, fontSize: typography.sizes.pageTitle},
              ]}>
              Leave Requests
            </Text>
          </View>
        </View>
        <Text
          style={[
            styles.headerSubtitle,
            {color: colors.textMuted, fontSize: typography.sizes.sm},
          ]}>
          Review and manage leave applications from teachers, students, staff,
          and pilots.
        </Text>
        <View style={[styles.headerActions, {gap: spacing.space2}]}>
          <SchoolersButton
            testID="admin-leave-refresh"
            label="Refresh"
            variant="outline"
            size="compact"
            leftIcon={<RefreshCw size={15} color={colors.primary} />}
            onPress={refresh}
          />
          <SchoolersButton
            testID="admin-leave-export"
            label="Export"
            variant="outline"
            size="compact"
            leftIcon={<Download size={15} color={colors.primary} />}
            onPress={handleExport}
          />
        </View>
      </View>

      {notice ? (
        <View style={{marginBottom: spacing.space3}}>
          <FormBanner
            testID="admin-leave-notice"
            tone={notice.tone}
            message={notice.message}
          />
        </View>
      ) : null}

      {leavesQuery.isError ? (
        <SchoolersErrorState
          title="Could not load leave requests"
          message={apiErrorMessage(leavesQuery.error)}
          onRetry={refresh}
          retryLabel="Retry leave requests"
        />
      ) : leavesQuery.isLoading ? (
        <SchoolersLoader
          label="Loading leave requests..."
          style={styles.spinner}
        />
      ) : (
        <>
          <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
            <SchoolersCard
              testID="admin-leave-summary-pending"
              onPress={() => setStatusFilter('Pending')}
              style={[
                styles.summaryCard,
                statusFilter === 'Pending'
                  ? {borderColor: colors.primary}
                  : null,
              ]}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.warningSurface},
                ]}>
                <Clock3 size={20} color={colors.warning} />
              </View>
              <Text
                style={[
                  styles.summaryLabel,
                  {color: colors.textMuted, fontSize: typography.sizes.meta},
                ]}>
                Pending
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {counts.pending}
              </Text>
              <Text
                style={[
                  styles.summarySub,
                  {color: colors.textMuted, fontSize: typography.sizes.xs},
                ]}>
                Awaiting approval
              </Text>
            </SchoolersCard>
            <SchoolersCard
              testID="admin-leave-summary-approved"
              onPress={() => setStatusFilter('Approved')}
              style={[
                styles.summaryCard,
                statusFilter === 'Approved'
                  ? {borderColor: colors.primary}
                  : null,
              ]}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.successLight},
                ]}>
                <CheckCircle2 size={20} color={colors.success} />
              </View>
              <Text
                style={[
                  styles.summaryLabel,
                  {color: colors.textMuted, fontSize: typography.sizes.meta},
                ]}>
                Approved
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {counts.approved}
              </Text>
              <Text
                style={[
                  styles.summarySub,
                  {color: colors.textMuted, fontSize: typography.sizes.xs},
                ]}>
                Approved requests
              </Text>
            </SchoolersCard>
            <SchoolersCard
              testID="admin-leave-summary-rejected"
              onPress={() => setStatusFilter('Rejected')}
              style={[
                styles.summaryCard,
                statusFilter === 'Rejected'
                  ? {borderColor: colors.primary}
                  : null,
              ]}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.errorLight},
                ]}>
                <XCircle size={20} color={colors.danger} />
              </View>
              <Text
                style={[
                  styles.summaryLabel,
                  {color: colors.textMuted, fontSize: typography.sizes.meta},
                ]}>
                Rejected
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {counts.rejected}
              </Text>
              <Text
                style={[
                  styles.summarySub,
                  {color: colors.textMuted, fontSize: typography.sizes.xs},
                ]}>
                Rejected requests
              </Text>
            </SchoolersCard>
            <SchoolersCard
              testID="admin-leave-summary-total"
              onPress={clearFilters}
              style={styles.summaryCard}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.primaryLight},
                ]}>
                <Layers size={20} color={colors.primary} />
              </View>
              <Text
                style={[
                  styles.summaryLabel,
                  {color: colors.textMuted, fontSize: typography.sizes.meta},
                ]}>
                Total Requests
              </Text>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {counts.total}
              </Text>
              <Text
                style={[
                  styles.summarySub,
                  {color: colors.textMuted, fontSize: typography.sizes.xs},
                ]}>
                All leave applications
              </Text>
            </SchoolersCard>
          </View>

          <SchoolersCard
            testID="admin-leave-filters"
            style={styles.panel}
            title="Filters"
            subtitle={
              hasActiveFilters
                ? `${activeFilterCount} active filter${
                    activeFilterCount === 1 ? '' : 's'
                  }`
                : 'Search and refine leave requests.'
            }>
            <View style={{gap: spacing.space3}}>
              <SchoolersSearchBar
                testID="admin-leave-search"
                value={search}
                onChangeText={setSearch}
                placeholder="Search by applicant name"
              />
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <View style={styles.filterField}>
                  <SchoolersDropdown
                    label="Role"
                    value={roleFilter}
                    options={ADMIN_LEAVE_ROLE_OPTIONS}
                    onChange={setRoleFilter}
                    testID="admin-leave-role-filter"
                  />
                </View>
                <View style={styles.filterField}>
                  <SchoolersDropdown
                    label="Status"
                    value={statusFilter}
                    options={ADMIN_LEAVE_STATUS_OPTIONS}
                    onChange={setStatusFilter}
                    testID="admin-leave-status-filter"
                  />
                </View>
              </View>
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <View style={styles.dateFilterField}>
                  <SchoolersDatePicker
                    testID="admin-leave-from"
                    label="From Date"
                    value={fromDate || null}
                    onChange={value => setFromDate(value ?? '')}
                    maxDate={toDate || undefined}
                  />
                </View>
                <View style={styles.dateFilterField}>
                  <SchoolersDatePicker
                    testID="admin-leave-to"
                    label="To Date"
                    value={toDate || null}
                    onChange={value => setToDate(value ?? '')}
                    minDate={fromDate || undefined}
                  />
                </View>
              </View>
              <View style={styles.filterField}>
                <SchoolersDropdown
                  label="Sort By"
                  value={sort}
                  options={ADMIN_LEAVE_SORT_OPTIONS}
                  onChange={value =>
                    setSort(value === 'oldest' ? 'oldest' : 'newest')
                  }
                  testID="admin-leave-sort-filter"
                />
              </View>
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <SchoolersButton
                  testID="admin-leave-apply-filters"
                  label="Apply Filters"
                  variant="primary"
                  size="compact"
                  leftIcon={<Filter size={14} color={colors.white} />}
                  onPress={applyFilters}
                />
                {hasActiveFilters ? (
                  <SchoolersButton
                    testID="admin-leave-clear-filters"
                    label="Clear Filters"
                    variant="subtle"
                    size="compact"
                    onPress={clearFilters}
                  />
                ) : null}
              </View>
            </View>
          </SchoolersCard>

          <SchoolersCard
            testID="admin-leave-pending-section"
            style={styles.panel}
            title="Pending Requests"
            subtitle={`${pending.length} awaiting review`}
            headerRight={
              <SchoolersBadge
                label={String(pending.length)}
                tone={summaryLabelTone('warning')}
                size="sm"
              />
            }>
            {!pending.length ? (
              <SchoolersEmptyState
                icon={<Clock3 size={26} color={colors.primary} />}
                title="No pending requests."
                description={
                  allLeaves.length
                    ? 'No pending requests match the current filters.'
                    : 'New leave applications will appear here for review.'
                }
              />
            ) : (
              <>
                <View style={{gap: spacing.space2}}>
                  {pendingItems.map(leave => (
                    <View
                      key={leave.leave_id}
                      testID={`admin-leave-pending-card-${leave.leave_id}`}
                      style={[
                        styles.requestCard,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                        },
                      ]}>
                      <View style={styles.cardHeader}>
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
                            {getInitials(leave.requester_name)}
                          </Text>
                        </View>
                        <View style={styles.cardHeaderText}>
                          <Text
                            style={[
                              styles.name,
                              {
                                color: colors.text,
                                fontSize: typography.sizes.sm,
                              },
                            ]}>
                            {leave.requester_name}
                          </Text>
                          <View style={styles.badgeRow}>
                            <SchoolersBadge
                              label={leave.requester_type || 'Requester'}
                              tone={leaveRequesterTone(leave.requester_type)}
                              size="sm"
                            />
                            <SchoolersBadge
                              label={leaveStatusLabel(leave.status)}
                              tone={leaveStatusTone(leave.status)}
                              size="sm"
                            />
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.requestId,
                            {
                              color: colors.textSubtle,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          {displayRequestId(leave.leave_id)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.detailRow,
                          {marginTop: spacing.space2},
                        ]}>
                        <CalendarDays size={14} color={colors.textMuted} />
                        <Text
                          style={[
                            styles.detailText,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {dateRange(leave.from_date, leave.to_date)}
                        </Text>
                        <Text
                          style={[
                            styles.metaText,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          · {dayLabel(leaveDays(leave.from_date, leave.to_date))}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.reasonText,
                          {
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                            marginTop: spacing.space1,
                          },
                        ]}>
                        {leave.reason || 'No reason recorded.'}
                      </Text>
                      <Text
                        style={[
                          styles.metaText,
                          {
                            color: colors.textSubtle,
                            fontSize: typography.sizes.xs,
                            marginTop: spacing.space1,
                          },
                        ]}>
                        Requested {formatLeaveTimestamp(leave.created_at)}
                      </Text>

                      <View
                        style={[
                          styles.actionRow,
                          {gap: spacing.space2, marginTop: spacing.space2},
                        ]}>
                        <SchoolersButton
                          testID={`admin-leave-approve-${leave.leave_id}`}
                          label="Approve"
                          variant="primary"
                          size="compact"
                          leftIcon={<Check size={14} color={colors.white} />}
                          onPress={() => openDecision(leave, 'Approved')}
                          style={styles.actionButton}
                        />
                        <SchoolersButton
                          testID={`admin-leave-reject-${leave.leave_id}`}
                          label="Reject"
                          variant="danger"
                          size="compact"
                          leftIcon={<X size={14} color={colors.white} />}
                          onPress={() => openDecision(leave, 'Rejected')}
                          style={styles.actionButton}
                        />
                      </View>
                      <SchoolersButton
                        testID={`admin-leave-view-${leave.leave_id}`}
                        label="View Details"
                        variant="outline"
                        size="compact"
                        fullWidth
                        onPress={() => setDetailLeave(leave)}
                        style={{marginTop: spacing.space2}}
                      />
                    </View>
                  ))}
                </View>
                <SchoolersPagination
                  testID="admin-leave-pending-pagination"
                  page={pendingCurrentPage}
                  totalPages={pendingTotalPages}
                  onChange={setPendingPage}
                  style={styles.pagination}
                />
              </>
            )}
          </SchoolersCard>

          <SchoolersCard
            testID="admin-leave-history-section"
            style={styles.panel}
            title="Leave History"
            subtitle={`${history.length} reviewed request${
              history.length === 1 ? '' : 's'
            }`}
            headerRight={
              <SchoolersBadge
                label={String(history.length)}
                tone={summaryLabelTone('primary')}
                size="sm"
              />
            }>
            {!history.length ? (
              <SchoolersEmptyState
                icon={<History size={26} color={colors.primary} />}
                title="No approved or rejected requests yet."
                description={
                  allLeaves.length
                    ? 'No reviewed requests match the current filters.'
                    : 'Decisions on leave requests will appear here.'
                }
              />
            ) : (
              <>
                <View style={{gap: spacing.space2}}>
                  {historyItems.map(leave => (
                    <View
                      key={leave.leave_id}
                      testID={`admin-leave-history-card-${leave.leave_id}`}
                      style={[
                        styles.requestCard,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space3,
                        },
                      ]}>
                      <View style={styles.cardHeader}>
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
                            {getInitials(leave.requester_name)}
                          </Text>
                        </View>
                        <View style={styles.cardHeaderText}>
                          <Text
                            style={[
                              styles.name,
                              {
                                color: colors.text,
                                fontSize: typography.sizes.sm,
                              },
                            ]}>
                            {leave.requester_name}
                          </Text>
                          <View style={styles.badgeRow}>
                            <SchoolersBadge
                              label={leave.requester_type || 'Requester'}
                              tone={leaveRequesterTone(leave.requester_type)}
                              size="sm"
                            />
                            <SchoolersBadge
                              label={leaveStatusLabel(leave.status)}
                              tone={leaveStatusTone(leave.status)}
                              size="sm"
                            />
                          </View>
                        </View>
                        <Text
                          style={[
                            styles.requestId,
                            {
                              color: colors.textSubtle,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          {displayRequestId(leave.leave_id)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.detailRow,
                          {marginTop: spacing.space2},
                        ]}>
                        <CalendarDays size={14} color={colors.textMuted} />
                        <Text
                          style={[
                            styles.detailText,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.meta,
                            },
                          ]}>
                          {dateRange(leave.from_date, leave.to_date)}
                        </Text>
                        <Text
                          style={[
                            styles.metaText,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          · {dayLabel(leaveDays(leave.from_date, leave.to_date))}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.reasonText,
                          {
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                            marginTop: spacing.space1,
                          },
                        ]}>
                        {leave.reason || 'No reason recorded.'}
                      </Text>

                      <View
                        style={[
                          styles.reviewBlock,
                          {
                            borderColor: colors.borderSoft,
                            borderRadius: radii.sm,
                            padding: spacing.space2,
                            marginTop: spacing.space2,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.reviewLine,
                            {
                              color: colors.textMuted,
                              fontSize: typography.sizes.xs,
                            },
                          ]}>
                          Reviewed by {leave.reviewed_by || '—'}
                          {leave.reviewed_at
                            ? ` · ${formatLeaveTimestamp(leave.reviewed_at)}`
                            : ''}
                        </Text>
                        <Text
                          style={[
                            styles.reviewLine,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.meta,
                              marginTop: spacing.space1,
                            },
                          ]}>
                          {leave.review_remark || 'No review remarks.'}
                        </Text>
                      </View>

                      <SchoolersButton
                        testID={`admin-leave-view-${leave.leave_id}`}
                        label="View Details"
                        variant="outline"
                        size="compact"
                        fullWidth
                        onPress={() => setDetailLeave(leave)}
                        style={{marginTop: spacing.space2}}
                      />
                    </View>
                  ))}
                </View>
                <SchoolersPagination
                  testID="admin-leave-history-pagination"
                  page={historyCurrentPage}
                  totalPages={historyTotalPages}
                  onChange={setHistoryPage}
                  style={styles.pagination}
                />
              </>
            )}
          </SchoolersCard>
        </>
      )}

      <SchoolersBottomSheet
        visible={Boolean(decision)}
        onClose={closeDecision}
        title={
          decision?.action === 'Approved'
            ? 'Approve leave request'
            : 'Reject leave request'
        }
        subtitle={
          decision
            ? `${decision.leave.requester_name} · ${decision.leave.requester_type}`
            : undefined
        }
        testID="admin-leave-decision-sheet"
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              label="Cancel"
              variant="outline"
              onPress={closeDecision}
              disabled={reviewMutation.isPending}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-leave-confirm-decision"
              label={
                reviewMutation.isPending
                  ? 'Saving...'
                  : decision?.action === 'Approved'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'
              }
              variant={
                decision?.action === 'Approved' ? 'primary' : 'danger'
              }
              onPress={() => {
                void confirmDecision();
              }}
              loading={reviewMutation.isPending}
              style={styles.footerButton}
            />
          </View>
        }>
        {decision ? (
          <View style={{gap: spacing.space3}}>
            {decisionError ? (
              <FormBanner
                testID="admin-leave-decision-error"
                tone="error"
                message={decisionError}
              />
            ) : null}
            <View
              style={[
                styles.decisionSummary,
                {
                  backgroundColor: colors.surfaceRaised,
                  borderColor: colors.borderSoft,
                  borderRadius: radii.md,
                  padding: spacing.space3,
                },
              ]}>
              <Text
                style={[
                  styles.name,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                {decision.leave.requester_name}
              </Text>
              <Text
                style={[
                  styles.decisionMeta,
                  {
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    marginTop: spacing.space1,
                  },
                ]}>
                {dateRange(
                  decision.leave.from_date,
                  decision.leave.to_date,
                )}{' '}
                ·{' '}
                {dayLabel(
                  leaveDays(
                    decision.leave.from_date,
                    decision.leave.to_date,
                  ),
                )}
              </Text>
              <Text
                style={[
                  styles.decisionMeta,
                  {
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    marginTop: spacing.space1,
                  },
                ]}>
                {leaveTypeLabel(decision.leave)}
                {decision.leave.reason ? ` · ${decision.leave.reason}` : ''}
              </Text>
            </View>
            <SchoolersInput
              testID="admin-leave-remark-input"
              label="Remark"
              required
              value={remark}
              onChangeText={value => {
                setRemark(value);
                if (remarkError) setRemarkError(null);
              }}
              placeholder="e.g. Approved. Please ensure all pending work is handed over."
              multiline
              numberOfLines={3}
              error={remarkError}
              inputStyle={{minHeight: 88, textAlignVertical: 'top'}}
            />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.xs,
              }}>
              A remark is required and is shared with the requester.
            </Text>
          </View>
        ) : null}
      </SchoolersBottomSheet>

      <SchoolersBottomSheet
        visible={Boolean(detailLeave)}
        onClose={() => setDetailLeave(null)}
        title="Leave Request Details"
        subtitle={
          detailLeave
            ? `${detailLeave.requester_name} · ${detailLeave.requester_type} · ${detailLeave.status}`
            : undefined
        }
        testID="admin-leave-details-sheet"
        footer={
          <SchoolersButton
            label="Close"
            variant="outline"
            onPress={() => setDetailLeave(null)}
            fullWidth
          />
        }>
        {detailLeave
          ? (() => {
              const days = leaveDays(
                detailLeave.from_date,
                detailLeave.to_date,
              );
              return (
                <View style={{gap: spacing.space4}}>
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
                    <View style={styles.cardHeader}>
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
                          {getInitials(detailLeave.requester_name)}
                        </Text>
                      </View>
                      <View style={styles.cardHeaderText}>
                        <Text
                          style={[
                            styles.name,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.sm,
                            },
                          ]}>
                          {detailLeave.requester_name}
                        </Text>
                        <View style={styles.badgeRow}>
                          <SchoolersBadge
                            label={
                              detailLeave.requester_type || 'Requester'
                            }
                            tone={leaveRequesterTone(
                              detailLeave.requester_type,
                            )}
                            size="sm"
                          />
                          <SchoolersBadge
                            label={leaveStatusLabel(detailLeave.status)}
                            tone={leaveStatusTone(detailLeave.status)}
                            size="sm"
                          />
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.requestId,
                          {
                            color: colors.textSubtle,
                            fontSize: typography.sizes.xs,
                          },
                        ]}>
                        {displayRequestId(detailLeave.leave_id)}
                      </Text>
                    </View>
                  </View>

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
                        Request Information
                      </Text>
                    </View>
                    <InfoList style={{marginTop: spacing.space1}}>
                      <InfoRow
                        label="Leave Type"
                        value={leaveTypeLabel(detailLeave)}
                      />
                      <InfoRow
                        label="Leave Period"
                        value={dateRange(
                          detailLeave.from_date,
                          detailLeave.to_date,
                        )}
                      />
                      <InfoRow label="Total Days" value={dayLabel(days)} />
                      <InfoRow
                        label="Requested On"
                        value={formatLeaveTimestamp(detailLeave.created_at)}
                      />
                      <InfoRow
                        label="Status"
                        value={leaveStatusLabel(detailLeave.status)}
                      />
                      <InfoRow
                        label="Reason"
                        value={detailLeave.reason || 'Not provided'}
                      />
                    </InfoList>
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
                        Review Information
                      </Text>
                    </View>
                    <InfoList style={{marginTop: spacing.space1}}>
                      <InfoRow
                        label="Reviewed By"
                        value={detailLeave.reviewed_by || '—'}
                      />
                      <InfoRow
                        label="Reviewed On"
                        value={formatLeaveTimestamp(detailLeave.reviewed_at)}
                      />
                      <InfoRow
                        label="Remarks"
                        value={detailLeave.review_remark || '—'}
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

                  {detailLeave.status === 'Pending' ? (
                    <FormBanner
                      tone="info"
                      message="This request is awaiting review. Use Approve or Reject from the Pending Requests queue."
                    />
                  ) : null}
                </View>
              );
            })()
          : null}
      </SchoolersBottomSheet>
    </ScrollView>
  );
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
  headerSubtitle: {marginTop: 4, lineHeight: 19},
  headerActions: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 12},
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
  summaryLabel: {fontWeight: '600'},
  statValue: {fontWeight: '700'},
  summarySub: {marginTop: 2},
  panel: {marginBottom: 16},
  filtersRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  dateFilterField: {minWidth: 150, flex: 1},
  pagination: {marginTop: 8},
  requestCard: {borderWidth: 1},
  cardHeader: {flexDirection: 'row', alignItems: 'center', gap: 10},
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 12, fontWeight: '700'},
  cardHeaderText: {flex: 1, gap: 4},
  name: {fontWeight: '700'},
  badgeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  requestId: {alignSelf: 'flex-start'},
  detailRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6},
  detailText: {flexGrow: 1},
  metaText: {},
  reasonText: {lineHeight: 18},
  actionRow: {flexDirection: 'row', alignItems: 'center'},
  actionButton: {flex: 1},
  reviewBlock: {borderWidth: 1},
  reviewLine: {lineHeight: 17},
  sheetFooter: {flexDirection: 'row', alignItems: 'center'},
  footerButton: {flex: 1},
  decisionSummary: {borderWidth: 1},
  decisionMeta: {lineHeight: 18},
  detailHero: {borderWidth: 1},
  sectionTitleRow: {flexDirection: 'row', alignItems: 'center', gap: 6},
  sectionTitle: {fontWeight: '700'},
  documentRow: {flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1},
  documentName: {flex: 1},
});

export default AdminLeaveScreen;
