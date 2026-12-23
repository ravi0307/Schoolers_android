import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {Bell, CheckCheck, RotateCcw, SlidersHorizontal} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersEmptyState,
  SchoolersFilterSheet,
  SchoolersLoader,
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
  type FilterValues,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {categoryLabel} from '@/shared/communication';
import {formatDateTime} from '@/shared/format';
import {NotificationCard} from '../components/NotificationCard';
import {NotificationDetailSheet} from '../components/NotificationDetailSheet';
import {
  useMarkAllTeacherNotificationsRead,
  useMarkTeacherNotification,
  useTeacherNotificationDetail,
  useTeacherNotifications,
  useTeacherUnreadCount,
} from '../hooks';
import type {NotificationFilters, TeacherNotificationRecord} from '../types';
import {
  EMPTY_NOTIFICATION_FILTERS,
  PAGE_SIZE,
  TEACHER_NOTIFICATION_CATEGORIES,
  applyNotificationFilterValues,
  buildNotificationParams,
  notificationContext,
  notificationFilterSections,
  notificationFilterValues,
  notificationModuleLabel,
} from '../utils';

interface Notice {
  tone: FormBannerTone;
  message: string;
}

const FILTER_SECTIONS = notificationFilterSections(
  TEACHER_NOTIFICATION_CATEGORIES,
);

/** Teacher notification inbox: server unread badge, filters and card list. */
export function TeacherNotificationsScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const [filters, setFilters] = useState<NotificationFilters>(
    EMPTY_NOTIFICATION_FILTERS,
  );
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [detailNotice, setDetailNotice] = useState<Notice | null>(null);

  const params = useMemo(
    () => buildNotificationParams(filters, page, PAGE_SIZE),
    [filters, page],
  );
  const listQuery = useTeacherNotifications(params);
  const unreadQuery = useTeacherUnreadCount();
  const detailQuery = useTeacherNotificationDetail(openId);
  const markMutation = useMarkTeacherNotification();
  const markAllMutation = useMarkAllTeacherNotificationsRead();

  const result = listQuery.data;
  const items = result?.items ?? [];
  const unreadCount = unreadQuery.data?.count ?? 0;
  const detail = openId !== null ? detailQuery.data ?? null : null;
  const listError = listQuery.error ? apiErrorMessage(listQuery.error) : null;
  const detailError =
    openId !== null && detailQuery.error
      ? apiErrorMessage(detailQuery.error)
      : null;
  const toggling = markMutation.isPending;
  const markingAll = markAllMutation.isPending;

  useEffect(() => {
    if (!result) {
      return;
    }
    const maxPage = Math.max(1, result.total_pages || 1);
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [result, page]);

  const updateFilter = (key: keyof NotificationFilters, value: string) => {
    setPage(1);
    setFilters(current => ({...current, [key]: value}));
  };

  const commitSearch = () => {
    updateFilter('search', searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    updateFilter('search', '');
  };

  const resetFilters = () => {
    setSearchInput('');
    setPage(1);
    setFilters(EMPTY_NOTIFICATION_FILTERS);
  };

  const handleApplyFilters = (values: FilterValues) => {
    setPage(1);
    setFilters(current => applyNotificationFilterValues(values, current));
  };

  const openDetail = (notificationId: number) => {
    setDetailNotice(null);
    setOpenId(notificationId);
  };

  const closeDetail = () => {
    if (toggling) {
      return;
    }
    setOpenId(null);
    setDetailNotice(null);
  };

  const handleCardMarkRead = async (notificationId: number) => {
    setNotice(null);
    try {
      await markMutation.mutateAsync({id: notificationId, read: true});
      setNotice({tone: 'success', message: 'Marked as read'});
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  const handleDetailToggle = async (record: TeacherNotificationRecord) => {
    if (toggling) {
      return;
    }
    const read = !record.read_at;
    setDetailNotice(null);
    try {
      await markMutation.mutateAsync({id: record.notification_id, read});
      setDetailNotice({
        tone: 'success',
        message: read ? 'Marked as read' : 'Marked as unread',
      });
    } catch (err) {
      setDetailNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  const handleMarkAll = async () => {
    if (markingAll || unreadCount === 0) {
      return;
    }
    setNotice(null);
    try {
      await markAllMutation.mutateAsync();
      setNotice({tone: 'success', message: 'All notifications marked as read'});
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  return (
    <View testID="teacher-notifications-screen" style={[styles.root, {backgroundColor: colors.surface}]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={{
          padding: spacing.space4,
          paddingBottom: spacing.space8,
        }}
        keyboardShouldPersistTaps="handled">
        <View style={{marginBottom: spacing.space4}}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: typography.sizes.pageTitle,
              fontWeight: typography.weights.extrabold,
            }}>
            Notifications Inbox
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              marginTop: spacing.space1,
            }}>
            Stay updated with important announcements, alerts and updates.
          </Text>
          <View style={[styles.headerActions, {marginTop: spacing.space3}]}>
            <SchoolersBadge
              testID="teacher-unread-badge"
              label={`${unreadCount} unread`}
              tone={unreadCount > 0 ? 'info' : 'neutral'}
              size="sm"
              style={{marginRight: spacing.space2}}
            />
            <SchoolersButton
              testID="teacher-mark-all-button"
              label="Mark all as read"
              variant="outline"
              size="compact"
              leftIcon={<CheckCheck size={16} color={colors.primary} />}
              onPress={() => {
                void handleMarkAll();
              }}
              loading={markingAll}
              disabled={markingAll || toggling || unreadCount === 0}
              style={styles.markAllButton}
            />
          </View>
        </View>

        <SchoolersSearchBar
          testID="teacher-notifications-search-input"
          value={searchInput}
          onChangeText={setSearchInput}
          onSubmit={commitSearch}
          onClear={handleClearSearch}
          placeholder="Search notifications by title or message"
          containerStyle={{marginBottom: spacing.space2}}
        />
        <View style={[styles.filterActions, {marginBottom: spacing.space4}]}>
          <SchoolersButton
            testID="teacher-notifications-filters-button"
            label="Filters"
            variant="outline"
            size="compact"
            leftIcon={<SlidersHorizontal size={15} color={colors.primary} />}
            onPress={() => setFilterOpen(true)}
            style={styles.actionButton}
          />
          <SchoolersButton
            testID="teacher-notifications-reset-button"
            label="Reset"
            variant="subtle"
            size="compact"
            leftIcon={<RotateCcw size={15} color={colors.primary} />}
            onPress={resetFilters}
            style={styles.actionButton}
          />
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="teacher-notifications-notice-banner"
              message={notice.message}
              tone={notice.tone}
            />
          </View>
        ) : null}

        {listError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="teacher-notifications-error-banner"
              message={listError}
              tone="error"
            />
          </View>
        ) : null}

        {listQuery.isLoading ? (
          <SchoolersLoader
            label="Loading notifications"
            testID="teacher-notifications-loader"
          />
        ) : items.length === 0 ? (
          <SchoolersEmptyState
            testID="teacher-notifications-empty-state"
            icon={<Bell size={26} color={colors.primary} />}
            title="No notifications found"
            description="Try another search or filter. New notices for your account will appear here."
            actionLabel={listQuery.error ? 'Try Again' : undefined}
            onAction={
              listQuery.error
                ? () => {
                    void listQuery.refetch();
                  }
                : undefined
            }
          />
        ) : (
          <View>
            {items.map(item => {
              const meta = [
                categoryLabel(item.category),
                notificationModuleLabel(item),
                formatDateTime(item.created_at),
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <NotificationCard
                  key={item.notification_id}
                  record={item}
                  meta={meta}
                  onOpen={() => openDetail(item.notification_id)}
                  onMarkRead={() => {
                    void handleCardMarkRead(item.notification_id);
                  }}
                  markReadBusy={
                    toggling && markMutation.variables?.id === item.notification_id
                  }
                />
              );
            })}
            <SchoolersPagination
              testID="teacher-notifications-pagination"
              page={page}
              totalPages={Math.max(1, result?.total_pages ?? 1)}
              onChange={setPage}
            />
          </View>
        )}
      </ScrollView>

      <SchoolersFilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Notification filters"
        sections={FILTER_SECTIONS}
        value={notificationFilterValues(filters)}
        onApply={handleApplyFilters}
        onReset={resetFilters}
        testID="teacher-notifications-filter-sheet"
      />

      <NotificationDetailSheet<TeacherNotificationRecord>
        visible={openId !== null}
        onClose={closeDetail}
        record={detail}
        loading={openId !== null && detailQuery.isLoading}
        error={detailError}
        busy={toggling}
        onToggleRead={
          detail
            ? () => {
                void handleDetailToggle(detail);
              }
            : undefined
        }
        sourceContext={detail ? notificationContext(detail) : []}
        renderMeta={record => [
          {label: 'Related module', value: notificationModuleLabel(record)},
        ]}
        note="Read state is per teacher. Sender details and attachments are not recorded for this notification type."
        notice={detailNotice}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  markAllButton: {
    marginLeft: 'auto',
  },
  filterActions: {
    flexDirection: 'row',
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4,
  },
});
