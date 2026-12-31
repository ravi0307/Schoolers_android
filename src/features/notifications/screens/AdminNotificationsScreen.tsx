/**
 * Admin Notifications screen — read-only notification history sent by Master
 * Admin, with summary cards, filters, local pagination, details sheet and the
 * Mark All as Read action. Mirrors `pages/admin/AdminNotifications.jsx`.
 */

import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  Banknote,
  Bell,
  CalendarDays,
  CheckCircle,
  Eye,
  Filter,
  Inbox,
  Mail,
  RefreshCw,
  Rocket,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {useAuthStore} from '@/core/auth/authStore';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersLoader,
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {AdminNotificationDetailsSheet} from '../components/AdminNotificationDetailsSheet';
import {
  useAdminNotifications,
  useMarkAllAdminNotificationsRead,
} from '../hooks';
import type {
  AdminNotificationFilters,
  AdminNotificationRecord,
} from '../types';
import {
  ADMIN_NOTIFICATION_CATEGORY_OPTIONS,
  ADMIN_NOTIFICATION_PAGE_SIZE_OPTIONS,
  ADMIN_NOTIFICATION_READ_STATUS_OPTIONS,
  ADMIN_NOTIFICATION_SORT_OPTIONS,
  DEFAULT_ADMIN_NOTIFICATION_PAGE_SIZE,
  EMPTY_ADMIN_NOTIFICATION_FILTERS,
  adminMarkAllResultMessage,
  adminNotificationActiveFilterCount,
  adminNotificationCategory,
  adminNotificationReadStatus,
  adminNotificationSender,
  adminNotificationTimestamp,
  adminNotificationTitle,
  filterAdminNotifications,
  formatAdminNotificationDate,
  summarizeAdminNotifications,
  validateAdminNotificationDateRange,
} from '../utils';

interface Notice {
  tone: FormBannerTone;
  message: string;
}

type CategoryTone = 'info' | 'warning' | 'primary' | 'neutral';

const EMPTY_ADMIN_NOTIFICATIONS: AdminNotificationRecord[] = [];

function categoryIcon(
  category: string,
  size: number,
  color: string,
): React.ReactNode {
  switch (category) {
    case 'Dues':
      return <Banknote size={size} color={color} />;
    case 'Activation':
      return <Rocket size={size} color={color} />;
    case 'General':
      return <Bell size={size} color={color} />;
    default:
      return <Mail size={size} color={color} />;
  }
}

function categoryTone(category: string): CategoryTone {
  switch (category) {
    case 'General':
      return 'info';
    case 'Dues':
      return 'warning';
    case 'Activation':
      return 'primary';
    default:
      return 'neutral';
  }
}

interface SummaryCardProps {
  testID: string;
  title: string;
  subtitle: string;
  value: number;
  icon: React.ReactNode;
  onPress: () => void;
}

function SummaryCard({
  testID,
  title,
  subtitle,
  value,
  icon,
  onPress,
}: SummaryCardProps): React.JSX.Element {
  const {colors, radii} = useTheme();
  return (
    <SchoolersCard
      testID={testID}
      style={styles.summaryCard}
      title={title}
      subtitle={subtitle}
      onPress={onPress}
      headerRight={
        <View
          style={[
            styles.summaryIcon,
            {backgroundColor: colors.primaryLight, borderRadius: radii.full},
          ]}>
          {icon}
        </View>
      }>
      <Text style={[styles.statValue, {color: colors.text}]}>{value}</Text>
    </SchoolersCard>
  );
}

export function AdminNotificationsScreen(): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const user = useAuthStore(state => state.user);
  const schoolId = user?.schoolId;

  const notificationsQuery = useAdminNotifications(schoolId);
  const markAllMutation = useMarkAllAdminNotificationsRead();

  const [filters, setFilters] = useState<AdminNotificationFilters>({
    ...EMPTY_ADMIN_NOTIFICATION_FILTERS,
  });
  const [appliedFilters, setAppliedFilters] = useState<AdminNotificationFilters>(
    {...EMPTY_ADMIN_NOTIFICATION_FILTERS},
  );
  const [filterError, setFilterError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(
    DEFAULT_ADMIN_NOTIFICATION_PAGE_SIZE,
  );
  const [detailId, setDetailId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const allData = notificationsQuery.data ?? EMPTY_ADMIN_NOTIFICATIONS;
  const summary = useMemo(() => summarizeAdminNotifications(allData), [allData]);
  const filtered = useMemo(
    () => filterAdminNotifications(allData, appliedFilters),
    [allData, appliedFilters],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const pageItems = filtered.slice(pageStart, pageStart + pageSize);
  const activeFilterCount = adminNotificationActiveFilterCount(appliedFilters);

  const selectedNotification = useMemo(
    () =>
      detailId == null
        ? null
        : allData.find(item => item.notification_id === detailId) ?? null,
    [allData, detailId],
  );

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const setFilter = <K extends keyof AdminNotificationFilters>(
    name: K,
    value: AdminNotificationFilters[K],
  ) => {
    setFilters(current => ({...current, [name]: value}));
  };

  const applyFilters = () => {
    const rangeError = validateAdminNotificationDateRange(
      filters.from,
      filters.to,
    );
    if (rangeError) {
      setFilterError(rangeError);
      return;
    }
    setFilterError(null);
    setAppliedFilters({...filters});
    setPage(1);
    setNotice({
      tone: 'info',
      message:
        adminNotificationActiveFilterCount(filters) > 0
          ? 'Filters applied'
          : 'Showing all notifications',
    });
  };

  const clearFilters = () => {
    setFilters({...EMPTY_ADMIN_NOTIFICATION_FILTERS});
    setAppliedFilters({...EMPTY_ADMIN_NOTIFICATION_FILTERS});
    setFilterError(null);
    setPage(1);
    setNotice(null);
  };

  const selectSummaryFilter = (
    kind: 'total' | 'unread' | 'read' | 'recent',
  ) => {
    let next: AdminNotificationFilters;
    if (kind === 'total') {
      next = {...EMPTY_ADMIN_NOTIFICATION_FILTERS};
    } else if (kind === 'recent') {
      next = {
        ...appliedFilters,
        search: '',
        category: '',
        readStatus: '',
        from: '',
        to: '',
        recentOnly: true,
      };
    } else {
      next = {
        ...appliedFilters,
        search: '',
        category: '',
        readStatus: kind === 'unread' ? 'Unread' : 'Read',
        recentOnly: false,
      };
    }
    setFilters(next);
    setAppliedFilters(next);
    setFilterError(null);
    setPage(1);
    setNotice(null);
  };

  const handleMarkAllRead = async () => {
    if (markAllMutation.isPending) {
      return;
    }
    setNotice(null);
    const unreadIds = allData
      .filter(item => adminNotificationReadStatus(item) === 'Unread')
      .map(item => item.notification_id);
    if (unreadIds.length === 0) {
      setNotice({tone: 'info', message: 'No unread notifications'});
      return;
    }
    try {
      const outcome = await markAllMutation.mutateAsync(unreadIds);
      setNotice({
        tone: outcome.failed > 0 ? 'info' : 'success',
        message: adminMarkAllResultMessage(outcome.total, outcome.failed),
      });
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  const refresh = () => {
    setNotice(null);
    void notificationsQuery.refetch();
  };

  const showMarkAllBusy = markAllMutation.isPending;

  return (
    <>
      <ScrollView
        testID="admin-notifications-screen"
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text
              accessibilityRole="header"
              style={[
                styles.headerTitle,
                {color: colors.text, fontSize: typography.sizes.pageTitle},
              ]}>
              Notifications
            </Text>
            <Text
              style={[
                styles.headerSubtitle,
                {
                  color: colors.textMuted,
                  fontSize: typography.sizes.sm,
                  marginTop: spacing.space1,
                },
              ]}>
              Manage announcements and notifications sent by Master Admin
              regarding dues, activation and school updates.
            </Text>
          </View>
          <View style={[styles.headerActions, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-notifications-refresh"
              label="Refresh"
              variant="outline"
              size="compact"
              leftIcon={<RefreshCw size={14} color={colors.primary} />}
              onPress={refresh}
              disabled={notificationsQuery.isLoading}
              style={styles.headerButton}
            />
            <SchoolersButton
              testID="admin-notifications-mark-all"
              label="Mark All as Read"
              variant="primary"
              size="compact"
              leftIcon={<CheckCircle size={14} color={colors.white} />}
              onPress={() => void handleMarkAllRead()}
              loading={showMarkAllBusy}
              disabled={
                notificationsQuery.isLoading ||
                showMarkAllBusy ||
                summary.unread === 0
              }
              style={styles.headerButton}
            />
          </View>
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="admin-notifications-notice"
              tone={notice.tone}
              message={notice.message}
            />
          </View>
        ) : null}

        {notificationsQuery.isLoading ? (
          <View testID="admin-notifications-loading">
            <SchoolersLoader
              label="Loading notifications…"
              style={styles.loader}
            />
          </View>
        ) : notificationsQuery.isError ? (
          <SchoolersErrorState
            testID="admin-notifications-error"
            title="Could not load notifications"
            message={apiErrorMessage(notificationsQuery.error)}
            onRetry={() => void notificationsQuery.refetch()}
            retryLabel="Retry"
          />
        ) : (
          <>
            <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
              <SummaryCard
                testID="admin-notifications-summary-total"
                title="Total Notifications"
                subtitle="All notifications in the portal"
                value={summary.total}
                icon={<Bell size={20} color={colors.primary} />}
                onPress={() => selectSummaryFilter('total')}
              />
              <SummaryCard
                testID="admin-notifications-summary-unread"
                title="Unread"
                subtitle="Pending to be read"
                value={summary.unread}
                icon={<Mail size={20} color={colors.primary} />}
                onPress={() => selectSummaryFilter('unread')}
              />
              <SummaryCard
                testID="admin-notifications-summary-read"
                title="Read"
                subtitle="Already read notifications"
                value={summary.read}
                icon={<Inbox size={20} color={colors.primary} />}
                onPress={() => selectSummaryFilter('read')}
              />
              <SummaryCard
                testID="admin-notifications-summary-recent"
                title="Recent"
                subtitle="Notifications in last 7 days"
                value={summary.recent}
                icon={<CalendarDays size={20} color={colors.primary} />}
                onPress={() => selectSummaryFilter('recent')}
              />
            </View>

            <SchoolersCard
              testID="admin-notifications-filters"
              style={styles.panel}
              title="Filters"
              subtitle="Search and refine notifications.">
              <View style={{gap: spacing.space3}}>
                <View>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.label,
                      fontWeight: typography.weights.semibold,
                      marginBottom: spacing.space1,
                    }}>
                    Search by title or message
                  </Text>
                  <SchoolersSearchBar
                    testID="admin-notifications-search"
                    value={filters.search}
                    onChangeText={value => setFilter('search', value)}
                    onSubmit={applyFilters}
                    placeholder="Search by title or message..."
                  />
                </View>
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="admin-notifications-category-filter"
                      label="Category"
                      value={filters.category}
                      options={ADMIN_NOTIFICATION_CATEGORY_OPTIONS}
                      onChange={value => setFilter('category', value)}
                      placeholder="All Categories"
                    />
                  </View>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="admin-notifications-read-status-filter"
                      label="Read Status"
                      value={filters.readStatus}
                      options={ADMIN_NOTIFICATION_READ_STATUS_OPTIONS}
                      onChange={value =>
                        setFilter(
                          'readStatus',
                          value as AdminNotificationFilters['readStatus'],
                        )
                      }
                      placeholder="All"
                    />
                  </View>
                </View>
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <SchoolersDatePicker
                    testID="admin-notifications-from-filter"
                    label="From Date"
                    value={filters.from || null}
                    onChange={value => setFilter('from', value ?? '')}
                    placeholder="Select start date"
                    containerStyle={styles.filterField}
                  />
                  <SchoolersDatePicker
                    testID="admin-notifications-to-filter"
                    label="To Date"
                    value={filters.to || null}
                    onChange={value => setFilter('to', value ?? '')}
                    placeholder="Select end date"
                    containerStyle={styles.filterField}
                  />
                </View>
                <SchoolersDropdown
                  testID="admin-notifications-sort-filter"
                  label="Sort By"
                  value={filters.sort}
                  options={ADMIN_NOTIFICATION_SORT_OPTIONS}
                  onChange={value =>
                    setFilter(
                      'sort',
                      value as AdminNotificationFilters['sort'],
                    )
                  }
                  placeholder="Newest First"
                />
                {filterError ? (
                  <Text
                    testID="admin-notifications-filter-error"
                    accessibilityRole="alert"
                    style={{
                      color: colors.danger,
                      fontSize: typography.sizes.sm,
                    }}>
                    {filterError}
                  </Text>
                ) : null}
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <SchoolersButton
                    testID="admin-notifications-apply-filters"
                    label="Apply Filters"
                    variant="primary"
                    size="compact"
                    leftIcon={<Filter size={14} color={colors.white} />}
                    onPress={applyFilters}
                    style={styles.footerButton}
                  />
                  <SchoolersButton
                    testID="admin-notifications-clear-filters"
                    label="Clear Filters"
                    variant="subtle"
                    size="compact"
                    onPress={clearFilters}
                    style={styles.footerButton}
                  />
                </View>
                {activeFilterCount > 0 ? (
                  <Text
                    testID="admin-notifications-filters-applied"
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                    }}>
                    {activeFilterCount} active filter
                    {activeFilterCount > 1 ? 's' : ''}
                  </Text>
                ) : null}
              </View>
            </SchoolersCard>

            <SchoolersCard
              testID="admin-notifications-list"
              style={styles.panel}
              title="Notification History">
              <View style={{gap: spacing.space3}}>
                {filtered.length === 0 ? (
                  <SchoolersEmptyState
                    testID="admin-notifications-empty"
                    icon={<Bell size={26} color={colors.primary} />}
                    title="No notifications match your search or filters."
                  />
                ) : (
                  <>
                    <View style={{gap: spacing.space3}}>
                      {pageItems.map(item => {
                        const isRead =
                          adminNotificationReadStatus(item) === 'Read';
                        const title = adminNotificationTitle(item);
                        const category = adminNotificationCategory(item);
                        const statusLabel = isRead ? 'Read' : 'Unread';
                        return (
                          <Pressable
                            key={item.notification_id}
                            testID={`admin-notifications-card-${item.notification_id}`}
                            onPress={() => setDetailId(item.notification_id)}
                            accessibilityRole="button"
                            accessibilityLabel={`View details: ${title}`}
                            style={({pressed}) => [
                              styles.notificationCard,
                              {
                                borderColor: isRead
                                  ? colors.borderSoft
                                  : colors.primary,
                                borderLeftWidth: isRead ? 1 : 3,
                                borderRadius: radii.md,
                                backgroundColor: colors.card,
                                padding: spacing.space3,
                                opacity: pressed ? 0.92 : 1,
                              },
                            ]}>
                            <View
                              style={[
                                styles.cardHeader,
                                {gap: spacing.space2},
                              ]}>
                              <View
                                style={[
                                  styles.cardIconWrap,
                                  {
                                    backgroundColor: colors.primaryLight,
                                    borderRadius: radii.full,
                                  },
                                ]}>
                                {categoryIcon(category, 18, colors.primary)}
                              </View>
                              <View style={styles.cardHeaderText}>
                                <Text
                                  style={{
                                    color: colors.text,
                                    fontSize: typography.sizes.sm,
                                    fontWeight: typography.weights.bold,
                                  }}
                                  numberOfLines={3}>
                                  {title}
                                </Text>
                                <View
                                  style={[
                                    styles.badgesRow,
                                    {
                                      gap: spacing.space1,
                                      marginTop: spacing.space1,
                                    },
                                  ]}>
                                  <SchoolersBadge
                                    testID={`admin-notifications-card-${item.notification_id}-category`}
                                    label={category}
                                    tone={categoryTone(category)}
                                    size="sm"
                                  />
                                  <SchoolersBadge
                                    testID={`admin-notifications-card-${item.notification_id}-status`}
                                    label={statusLabel}
                                    tone={isRead ? 'neutral' : 'primary'}
                                    size="sm"
                                  />
                                </View>
                              </View>
                            </View>

                            <View
                              style={[
                                styles.metaRow,
                                {gap: spacing.space1, marginTop: spacing.space2},
                              ]}>
                              <Mail size={14} color={colors.textMuted} />
                              <Text
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                }}>
                                {adminNotificationSender(item)}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.metaRow,
                                {gap: spacing.space1, marginTop: spacing.space1},
                              ]}>
                              <CalendarDays
                                size={14}
                                color={colors.textMuted}
                              />
                              <Text
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                }}>
                                {formatAdminNotificationDate(
                                  adminNotificationTimestamp(item),
                                )}
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.actionsRow,
                                {gap: spacing.space2, marginTop: spacing.space3},
                              ]}>
                              <SchoolersButton
                                testID={`admin-notifications-view-${item.notification_id}`}
                                label="View Details"
                                variant="outline"
                                size="compact"
                                leftIcon={<Eye size={13} color={colors.primary} />}
                                onPress={() =>
                                  setDetailId(item.notification_id)
                                }
                                style={styles.viewButton}
                              />
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Text
                      testID="admin-notifications-range"
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        textAlign: 'center',
                        marginTop: spacing.space1,
                      }}>
                      Showing {filtered.length ? pageStart + 1 : 0}–
                      {Math.min(pageStart + pageSize, filtered.length)} of{' '}
                      {filtered.length} notifications
                    </Text>
                    <View style={styles.paginationRow}>
                      <SchoolersPagination
                        testID="admin-notifications-pagination"
                        page={currentPage}
                        totalPages={totalPages}
                        onChange={setPage}
                      />
                      <SchoolersDropdown
                        testID="admin-notifications-page-size"
                        label="Page size"
                        value={String(pageSize)}
                        options={ADMIN_NOTIFICATION_PAGE_SIZE_OPTIONS}
                        onChange={value => {
                          setPageSize(Number(value));
                          setPage(1);
                        }}
                        placeholder="10 per page"
                      />
                    </View>
                  </>
                )}
              </View>
            </SchoolersCard>
          </>
        )}
      </ScrollView>

      <AdminNotificationDetailsSheet
        visible={selectedNotification != null}
        notification={selectedNotification}
        onClose={() => setDetailId(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrollView: {flex: 1},
  content: {padding: 16, paddingBottom: 40},
  header: {marginBottom: 16, gap: 12},
  headerText: {width: '100%'},
  headerTitle: {fontWeight: '700'},
  headerSubtitle: {lineHeight: 19},
  headerActions: {flexDirection: 'row', flexWrap: 'wrap'},
  headerButton: {flexGrow: 1, flexBasis: 140},
  loader: {marginTop: 12},
  summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16},
  summaryCard: {flexGrow: 1, flexBasis: 150},
  summaryIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {fontWeight: '700', fontSize: 28},
  panel: {marginBottom: 16},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  footerButton: {flex: 1},
  notificationCard: {borderWidth: 1},
  cardHeader: {flexDirection: 'row', alignItems: 'flex-start'},
  cardIconWrap: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {flex: 1},
  badgesRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
  metaRow: {flexDirection: 'row', alignItems: 'center'},
  actionsRow: {flexDirection: 'row'},
  viewButton: {flexGrow: 1},
  paginationRow: {gap: 8, marginTop: 4},
});
