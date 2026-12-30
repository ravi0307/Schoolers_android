/**
 * Admin Broadcast screen — feed, summaries, filters, tabs, local pagination,
 * details sheet and create/edit/delete flows. Mirrors the web
 * `pages/admin/AdminBroadcast.jsx` page.
 */

import React, {useEffect, useMemo, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  CalendarDays,
  Filter,
  Inbox,
  Megaphone,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {useAuthStore} from '@/core/auth/authStore';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersConfirmationDialog,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersLoader,
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {useClasses} from '@/features/academics';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {BroadcastFormSheet} from '../components/BroadcastFormSheet';
import {BroadcastViewSheet} from '../components/BroadcastViewSheet';
import {
  useBroadcastFeed,
  useBroadcastRoutes,
  useDeleteBroadcast,
} from '../hooks';
import type {
  BroadcastDirection,
  BroadcastFilters,
  BroadcastRead,
  BroadcastSort,
} from '../types';
import {
  BROADCAST_AUDIENCE_FILTER_OPTIONS,
  BROADCAST_DIRECTION_FILTER_OPTIONS,
  BROADCAST_SORT_OPTIONS,
  DEFAULT_BROADCAST_PAGE_SIZE,
  EMPTY_BROADCAST_FILTERS,
  allowedBroadcastScopes,
  broadcastPreview,
  broadcastRoleName,
  broadcastScopeLabel,
  broadcastSenderName,
  broadcastTitle,
  canManageBroadcast,
  filterBroadcasts,
  formatBroadcastDate,
  recentBroadcastCount,
  splitBroadcastsByAuthor,
  validateBroadcastDateRange,
} from '../utils';

type BroadcastFormState =
  | {mode: 'add'}
  | {mode: 'edit'; broadcast: BroadcastRead};

interface Notice {
  tone: FormBannerTone;
  message: string;
}

const EMPTY_BROADCASTS: BroadcastRead[] = [];

export function AdminBroadcastScreen(): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const user = useAuthStore(state => state.user);

  const [filters, setFilters] = useState<BroadcastFilters>({
    ...EMPTY_BROADCAST_FILTERS,
  });
  const [appliedFilters, setAppliedFilters] = useState<BroadcastFilters>({
    ...EMPTY_BROADCAST_FILTERS,
  });
  const [filterError, setFilterError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'posted' | 'received'>('posted');
  const [page, setPage] = useState(1);

  const [notice, setNotice] = useState<Notice | null>(null);
  const [viewBroadcastId, setViewBroadcastId] = useState<number | null>(null);
  const [formState, setFormState] = useState<BroadcastFormState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<BroadcastRead | null>(
    null,
  );

  const canViewRoutes = allowedBroadcastScopes(user?.role).includes('route');
  const broadcastsQuery = useBroadcastFeed();
  const classesQuery = useClasses();
  const routesQuery = useBroadcastRoutes(canViewRoutes);
  const deleteBroadcastMutation = useDeleteBroadcast();

  const allBroadcasts = broadcastsQuery.data ?? EMPTY_BROADCASTS;
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const routes = useMemo(() => routesQuery.data ?? [], [routesQuery.data]);

  const classNames = useMemo(
    () =>
      new Map(
        classes.map(item => [String(item.class_id), item.name] as const),
      ),
    [classes],
  );
  const routeNames = useMemo(
    () =>
      new Map(routes.map(item => [String(item.route_id), item.name] as const)),
    [routes],
  );

  const {posted: allPosted, received: allReceived} = useMemo(
    () => splitBroadcastsByAuthor(allBroadcasts, user),
    [allBroadcasts, user],
  );

  const recentCount = useMemo(
    () => recentBroadcastCount(allBroadcasts),
    [allBroadcasts],
  );

  const filteredBroadcasts = useMemo(
    () => filterBroadcasts(allBroadcasts, appliedFilters, classNames, routeNames),
    [allBroadcasts, appliedFilters, classNames, routeNames],
  );

  const {posted: filteredPosted, received: filteredReceived} = useMemo(
    () => splitBroadcastsByAuthor(filteredBroadcasts, user),
    [filteredBroadcasts, user],
  );

  const activeItems =
    activeTab === 'posted' ? filteredPosted : filteredReceived;
  const visibleItems =
    appliedFilters.direction === 'all' ||
    appliedFilters.direction === activeTab
      ? activeItems
      : [];

  const totalPages = Math.max(
    1,
    Math.ceil(visibleItems.length / DEFAULT_BROADCAST_PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * DEFAULT_BROADCAST_PAGE_SIZE;
  const pageItems = visibleItems.slice(
    pageStart,
    pageStart + DEFAULT_BROADCAST_PAGE_SIZE,
  );

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const selectedBroadcast = useMemo(
    () =>
      viewBroadcastId == null
        ? null
        : allBroadcasts.find(
            item => item.broadcast_id === viewBroadcastId,
          ) ?? null,
    [allBroadcasts, viewBroadcastId],
  );

  const hasActiveFilters = (
    Object.keys(EMPTY_BROADCAST_FILTERS) as Array<keyof BroadcastFilters>
  ).some(key => appliedFilters[key] !== EMPTY_BROADCAST_FILTERS[key]);

  const setFilter = <K extends keyof BroadcastFilters>(
    name: K,
    value: BroadcastFilters[K],
  ) => {
    setFilters(current => ({...current, [name]: value}));
  };

  const applyFilters = () => {
    const rangeError = validateBroadcastDateRange(filters.from, filters.to);
    if (rangeError) {
      setFilterError(rangeError);
      return;
    }
    setFilterError(null);
    setAppliedFilters({...filters});
    setActiveTab(filters.direction === 'received' ? 'received' : 'posted');
    setPage(1);
    setNotice(null);
  };

  const clearFilters = () => {
    setFilters({...EMPTY_BROADCAST_FILTERS});
    setAppliedFilters({...EMPTY_BROADCAST_FILTERS});
    setFilterError(null);
    setActiveTab('posted');
    setPage(1);
    setNotice(null);
  };

  const changeTab = (tab: 'posted' | 'received') => {
    setActiveTab(tab);
    setPage(1);
  };

  const openAdd = () => {
    setNotice(null);
    setFormState({mode: 'add'});
  };

  const openEdit = (broadcast: BroadcastRead) => {
    setNotice(null);
    setViewBroadcastId(null);
    setFormState({mode: 'edit', broadcast});
  };

  const handleSaved = (message: string) => {
    setNotice({tone: 'success', message});
  };

  const openDelete = (broadcast: BroadcastRead) => {
    deleteBroadcastMutation.reset();
    setPendingDelete(broadcast);
  };

  const handleDelete = async () => {
    if (!pendingDelete) {
      return;
    }
    try {
      await deleteBroadcastMutation.mutateAsync(pendingDelete.broadcast_id);
      if (viewBroadcastId === pendingDelete.broadcast_id) {
        setViewBroadcastId(null);
      }
      setPendingDelete(null);
      setNotice({tone: 'success', message: 'Broadcast deleted'});
    } catch {
      // Displayed inline inside the open confirmation dialog.
    }
  };

  const postedDisabled = appliedFilters.direction === 'received';
  const receivedDisabled = appliedFilters.direction === 'posted';

  return (
    <>
      <ScrollView
        testID="admin-broadcast-screen"
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={[styles.headerTop, {gap: spacing.space2}]}>
            <View style={styles.headerText}>
              <Text
                style={[
                  styles.headerTitle,
                  {color: colors.text, fontSize: typography.sizes.pageTitle},
                ]}>
                Broadcast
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
                Communicate important updates and announcements across your
                school community.
              </Text>
            </View>
            {!formState ? (
              <SchoolersButton
                testID="admin-broadcast-add"
                label="New Broadcast"
                variant="primary"
                size="compact"
                leftIcon={<Plus size={14} color={colors.white} />}
                onPress={openAdd}
              />
            ) : null}
          </View>
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="admin-broadcast-notice"
              tone={notice.tone}
              message={notice.message}
            />
          </View>
        ) : null}

        {broadcastsQuery.isLoading ? (
          <View testID="admin-broadcast-loading">
            <SchoolersLoader
              label="Loading broadcasts..."
              style={styles.loader}
            />
          </View>
        ) : broadcastsQuery.isError ? (
          <SchoolersErrorState
            testID="admin-broadcast-error"
            title="Could not load broadcasts"
            message={apiErrorMessage(broadcastsQuery.error)}
            onRetry={() => void broadcastsQuery.refetch()}
            retryLabel="Retry broadcasts"
          />
        ) : (
          <>
            <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
              <SchoolersCard
                testID="admin-broadcast-summary-total"
                style={styles.summaryCard}
                title="Total Broadcasts"
                subtitle="All announcements">
                <Text style={styles.statValue}>{allBroadcasts.length}</Text>
              </SchoolersCard>
              <SchoolersCard
                testID="admin-broadcast-summary-sent"
                style={styles.summaryCard}
                title="Sent"
                subtitle="Posted by you">
                <Text style={styles.statValue}>{allPosted.length}</Text>
              </SchoolersCard>
              <SchoolersCard
                testID="admin-broadcast-summary-received"
                style={styles.summaryCard}
                title="Received"
                subtitle="From other users">
                <Text style={styles.statValue}>{allReceived.length}</Text>
              </SchoolersCard>
              <SchoolersCard
                testID="admin-broadcast-summary-recent"
                style={styles.summaryCard}
                title="Recent"
                subtitle="In the last 7 days">
                <Text style={styles.statValue}>{recentCount}</Text>
              </SchoolersCard>
            </View>

            <SchoolersCard
              testID="admin-broadcast-filters"
              style={styles.panel}
              title="Filters"
              subtitle="Search and refine broadcasts.">
              <View style={{gap: spacing.space3}}>
                <View>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.label,
                      fontWeight: typography.weights.semibold,
                      marginBottom: spacing.space1,
                    }}>
                    Search broadcasts
                  </Text>
                  <SchoolersSearchBar
                    testID="admin-broadcast-search"
                    value={filters.search}
                    onChangeText={value => setFilter('search', value)}
                    onSubmit={applyFilters}
                    placeholder="Search sender or message content..."
                  />
                </View>
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="admin-broadcast-audience-filter"
                      label="Audience"
                      value={filters.audience}
                      options={BROADCAST_AUDIENCE_FILTER_OPTIONS}
                      onChange={value =>
                        setFilter('audience', value as BroadcastFilters['audience'])
                      }
                      placeholder="All audiences"
                    />
                  </View>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="admin-broadcast-direction-filter"
                      label="Direction"
                      value={filters.direction}
                      options={BROADCAST_DIRECTION_FILTER_OPTIONS}
                      onChange={value =>
                        setFilter(
                          'direction',
                          value as BroadcastDirection,
                        )
                      }
                      placeholder="All broadcasts"
                    />
                  </View>
                </View>
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <SchoolersDatePicker
                    testID="admin-broadcast-from-filter"
                    label="From Date"
                    value={filters.from || null}
                    onChange={value => setFilter('from', value ?? '')}
                    placeholder="Select start date"
                    containerStyle={styles.filterField}
                  />
                  <SchoolersDatePicker
                    testID="admin-broadcast-to-filter"
                    label="To Date"
                    value={filters.to || null}
                    onChange={value => setFilter('to', value ?? '')}
                    placeholder="Select end date"
                    containerStyle={styles.filterField}
                  />
                </View>
                <SchoolersDropdown
                  testID="admin-broadcast-sort-filter"
                  label="Sort By"
                  value={filters.sort}
                  options={BROADCAST_SORT_OPTIONS}
                  onChange={value => setFilter('sort', value as BroadcastSort)}
                  placeholder="Newest first"
                />
                {filterError ? (
                  <Text
                    testID="admin-broadcast-filter-error"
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
                    testID="admin-broadcast-apply-filters"
                    label="Apply Filters"
                    variant="primary"
                    size="compact"
                    leftIcon={<Filter size={14} color={colors.white} />}
                    onPress={applyFilters}
                    style={styles.footerButton}
                  />
                  <SchoolersButton
                    testID="admin-broadcast-clear-filters"
                    label="Clear"
                    variant="subtle"
                    size="compact"
                    onPress={clearFilters}
                    style={styles.footerButton}
                  />
                </View>
              </View>
            </SchoolersCard>

            <SchoolersCard
              testID="admin-broadcast-feed"
              style={styles.panel}
              title="Broadcast Feed">
              <View style={{gap: spacing.space3}}>
                <View style={[styles.tabsRow, {gap: spacing.space2}]}>
                  <Pressable
                    testID="admin-broadcast-tab-posted"
                    accessibilityRole="tab"
                    accessibilityState={{
                      selected: activeTab === 'posted',
                      disabled: postedDisabled,
                    }}
                    disabled={postedDisabled}
                    onPress={() => changeTab('posted')}
                    style={[
                      styles.tab,
                      {
                        borderColor:
                          activeTab === 'posted'
                            ? colors.primary
                            : colors.borderSoft,
                        borderRadius: radii.md,
                        backgroundColor:
                          activeTab === 'posted'
                            ? colors.primaryLight
                            : colors.surfaceRaised,
                        opacity: postedDisabled ? 0.5 : 1,
                        padding: spacing.space2,
                      },
                    ]}>
                    <Send
                      size={15}
                      color={
                        activeTab === 'posted'
                          ? colors.primary
                          : colors.textMuted
                      }
                    />
                    <Text
                      style={{
                        flex: 1,
                        color:
                          activeTab === 'posted'
                            ? colors.primary
                            : colors.text,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                      }}>
                      Posted by Me / School
                    </Text>
                    <SchoolersBadge
                      label={String(filteredPosted.length)}
                      tone={activeTab === 'posted' ? 'primary' : 'neutral'}
                      size="sm"
                    />
                  </Pressable>
                  <Pressable
                    testID="admin-broadcast-tab-received"
                    accessibilityRole="tab"
                    accessibilityState={{
                      selected: activeTab === 'received',
                      disabled: receivedDisabled,
                    }}
                    disabled={receivedDisabled}
                    onPress={() => changeTab('received')}
                    style={[
                      styles.tab,
                      {
                        borderColor:
                          activeTab === 'received'
                            ? colors.primary
                            : colors.borderSoft,
                        borderRadius: radii.md,
                        backgroundColor:
                          activeTab === 'received'
                            ? colors.primaryLight
                            : colors.surfaceRaised,
                        opacity: receivedDisabled ? 0.5 : 1,
                        padding: spacing.space2,
                      },
                    ]}>
                    <Inbox
                      size={15}
                      color={
                        activeTab === 'received'
                          ? colors.primary
                          : colors.textMuted
                      }
                    />
                    <Text
                      style={{
                        flex: 1,
                        color:
                          activeTab === 'received'
                            ? colors.primary
                            : colors.text,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                      }}>
                      Received Broadcasts
                    </Text>
                    <SchoolersBadge
                      label={String(filteredReceived.length)}
                      tone={activeTab === 'received' ? 'primary' : 'neutral'}
                      size="sm"
                    />
                  </Pressable>
                </View>
                {hasActiveFilters ? (
                  <Text
                    testID="admin-broadcast-filters-applied"
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                    }}>
                    Filters applied
                  </Text>
                ) : null}

                {visibleItems.length === 0 ? (
                  <SchoolersEmptyState
                    testID="admin-broadcast-empty"
                    icon={<Megaphone size={26} color={colors.primary} />}
                    title={
                      allBroadcasts.length
                        ? 'No broadcasts match the selected filters.'
                        : 'No broadcasts to display yet.'
                    }
                  />
                ) : (
                  <>
                    <View style={{gap: spacing.space3}}>
                      {pageItems.map(item => {
                        const ownBroadcast = allPosted.some(
                          posted => posted.broadcast_id === item.broadcast_id,
                        );
                        const manageable = canManageBroadcast(item, user);
                        const preview = broadcastPreview(item);
                        const className = classNames.get(
                          String(item.class_id),
                        );
                        return (
                          <View
                            key={item.broadcast_id}
                            testID={`admin-broadcast-card-${item.broadcast_id}`}
                            style={[
                              styles.broadcastCard,
                              {
                                borderColor: colors.borderSoft,
                                borderRadius: radii.md,
                                padding: spacing.space3,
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
                                <Megaphone size={18} color={colors.primary} />
                              </View>
                              <View style={styles.cardHeaderText}>
                                <Text
                                  style={{
                                    color: colors.text,
                                    fontSize: typography.sizes.sm,
                                    fontWeight: typography.weights.bold,
                                  }}>
                                  {broadcastSenderName(item)}
                                </Text>
                                <SchoolersBadge
                                  label={broadcastRoleName(item)}
                                  tone="neutral"
                                  size="sm"
                                />
                              </View>
                              {ownBroadcast ? (
                                <SchoolersBadge
                                  label="Posted"
                                  tone="success"
                                  size="sm"
                                />
                              ) : null}
                            </View>

                            <Text
                              style={[
                                styles.cardTitle,
                                {
                                  color: colors.text,
                                  fontSize: typography.sizes.md,
                                  marginTop: spacing.space2,
                                },
                              ]}
                              numberOfLines={1}>
                              {broadcastTitle(item)}
                            </Text>
                            <Text
                              style={{
                                color: colors.textMuted,
                                fontSize: typography.sizes.sm,
                                lineHeight:
                                  typography.sizes.sm *
                                  typography.lineHeights.body,
                                marginTop: spacing.space1,
                              }}
                              numberOfLines={3}>
                              {preview}
                            </Text>

                            <View
                              style={[
                                styles.metaRow,
                                {gap: spacing.space1, marginTop: spacing.space2},
                              ]}>
                              <Users size={14} color={colors.textMuted} />
                              <Text
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  flex: 1,
                                }}>
                                {broadcastScopeLabel(
                                  item,
                                  classNames,
                                  routeNames,
                                )}
                              </Text>
                            </View>
                            {item.scope === 'class' && className ? (
                              <Text
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  marginTop: spacing.space1,
                                }}>
                                Class/section: {className}
                              </Text>
                            ) : null}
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
                                {formatBroadcastDate(item.created_at)}
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.actionsRow,
                                {gap: spacing.space2, marginTop: spacing.space3},
                              ]}>
                              {manageable ? (
                                <>
                                  <SchoolersButton
                                    testID={`admin-broadcast-edit-${item.broadcast_id}`}
                                    label="Edit"
                                    variant="subtle"
                                    size="compact"
                                    leftIcon={
                                      <Pencil
                                        size={13}
                                        color={colors.primary}
                                      />
                                    }
                                    onPress={() => openEdit(item)}
                                    style={styles.footerButton}
                                  />
                                  <SchoolersButton
                                    testID={`admin-broadcast-delete-${item.broadcast_id}`}
                                    label="Delete"
                                    variant="subtle"
                                    size="compact"
                                    leftIcon={
                                      <Trash2 size={13} color={colors.danger} />
                                    }
                                    onPress={() => openDelete(item)}
                                    style={styles.footerButton}
                                  />
                                </>
                              ) : null}
                              <SchoolersButton
                                testID={`admin-broadcast-view-${item.broadcast_id}`}
                                label="View Details"
                                variant="outline"
                                size="compact"
                                onPress={() =>
                                  setViewBroadcastId(item.broadcast_id)
                                }
                                style={styles.footerButton}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>

                    <Text
                      testID="admin-broadcast-range"
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        textAlign: 'center',
                        marginTop: spacing.space1,
                      }}>
                      Showing {pageStart + 1}–
                      {Math.min(
                        pageStart + DEFAULT_BROADCAST_PAGE_SIZE,
                        visibleItems.length,
                      )}{' '}
                      of {visibleItems.length} broadcasts · Page {currentPage}{' '}
                      of {totalPages}
                    </Text>
                    <SchoolersPagination
                      testID="admin-broadcast-pagination"
                      page={currentPage}
                      totalPages={totalPages}
                      onChange={setPage}
                    />
                  </>
                )}
              </View>
            </SchoolersCard>
          </>
        )}
      </ScrollView>

      <BroadcastViewSheet
        visible={selectedBroadcast != null}
        broadcast={selectedBroadcast}
        classNames={classNames}
        routeNames={routeNames}
        onClose={() => setViewBroadcastId(null)}
      />

      {formState ? (
        <BroadcastFormSheet
          key={
            formState.mode === 'edit'
              ? `edit-${formState.broadcast.broadcast_id}`
              : 'add'
          }
          mode={formState.mode}
          broadcast={formState.mode === 'edit' ? formState.broadcast : null}
          actorRole={user?.role}
          classes={classes}
          routes={routes}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      ) : null}

      <SchoolersConfirmationDialog
        visible={pendingDelete != null}
        title="Delete this broadcast?"
        message="This will remove the broadcast from the school feed."
        confirmLabel={
          deleteBroadcastMutation.isPending ? 'Deleting…' : 'Delete'
        }
        cancelLabel="Cancel"
        tone="danger"
        loading={deleteBroadcastMutation.isPending}
        error={
          deleteBroadcastMutation.isError
            ? apiErrorMessage(deleteBroadcastMutation.error)
            : null
        }
        errorTestID="admin-broadcast-delete-error"
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleteBroadcastMutation.isPending) {
            setPendingDelete(null);
            deleteBroadcastMutation.reset();
          }
        }}
        testID="admin-broadcast-delete-dialog"
      />
    </>
  );
}

const styles = StyleSheet.create({
  scrollView: {flex: 1},
  content: {padding: 16, paddingBottom: 40},
  header: {marginBottom: 16},
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  headerText: {flex: 1, minWidth: 180},
  headerTitle: {fontWeight: '700'},
  headerSubtitle: {lineHeight: 19},
  loader: {marginTop: 12},
  summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16},
  summaryCard: {flexGrow: 1, flexBasis: 150},
  statValue: {fontWeight: '700', fontSize: 28},
  panel: {marginBottom: 16},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  footerButton: {flex: 1},
  tabsRow: {flexDirection: 'row', flexWrap: 'wrap'},
  tab: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
  },
  broadcastCard: {borderWidth: 1},
  cardHeader: {flexDirection: 'row', alignItems: 'center'},
  cardIconWrap: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {flex: 1, alignItems: 'flex-start', gap: 2},
  cardTitle: {fontWeight: '700'},
  metaRow: {flexDirection: 'row', alignItems: 'center'},
  actionsRow: {flexDirection: 'row'},
});
