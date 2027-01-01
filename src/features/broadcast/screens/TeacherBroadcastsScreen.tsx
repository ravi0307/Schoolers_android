/**
 * Teacher Broadcasts screen — native mirror of the web
 * `pages/teacher/TeacherBroadcasts.jsx` and `TeacherBroadcast.jsx` flows.
 *
 * Lists the signed-in teacher's sent broadcasts, drafts and received
 * broadcasts with immediate filters, sorting, local pagination, a details
 * sheet and create/edit/publish/delete actions.
 */

import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  CalendarDays,
  CircleCheck,
  Clock3,
  FileText,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  UsersRound,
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
import {useMyTeacherResponsibilities} from '@/features/attendance';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {BroadcastCategoryIcon} from '../components/BroadcastCategoryIcon';
import {LookupErrorNotice} from '../components/LookupErrorNotice';
import {TeacherBroadcastFormSheet} from '../components/TeacherBroadcastFormSheet';
import {TeacherBroadcastViewSheet} from '../components/TeacherBroadcastViewSheet';
import {useBroadcastFeed, useDeleteBroadcast} from '../hooks';
import type {
  BroadcastRead,
  TeacherBroadcastFilters,
  TeacherBroadcastFormAction,
  TeacherBroadcastKpiKey,
  TeacherBroadcastSort,
  TeacherBroadcastSortKey,
  TeacherBroadcastTab,
  TeacherBroadcastsParams,
} from '../types';
import {
  TEACHER_BROADCAST_AUDIENCE_FILTER_OPTIONS,
  TEACHER_BROADCAST_DEFAULT_FILTERS,
  TEACHER_BROADCAST_DEFAULT_SORT,
  TEACHER_BROADCAST_PAGE_SIZE,
  TEACHER_BROADCAST_PAGE_SIZE_OPTIONS,
  TEACHER_BROADCAST_STATUS_FILTER_OPTIONS,
  filterTeacherBroadcasts,
  isOwnBroadcastDraft,
  teacherAllowedClassIds,
  teacherAssignedClasses,
  teacherBroadcastAudienceLabel,
  teacherBroadcastCategoryIcon,
  teacherBroadcastCategoryOptions,
  teacherBroadcastCounts,
  teacherBroadcastDateParts,
  teacherBroadcastEmptyState,
  teacherBroadcastKpis,
  teacherBroadcastSnippet,
  teacherBroadcastStatusLabel,
  teacherBroadcastStatusTone,
  teacherBroadcastTabItems,
  teacherBroadcastTabs,
  teacherBroadcastTitle,
  teacherCanSchoolBroadcast,
  toggleTeacherBroadcastSort,
} from '../teacherUtils';
import {splitBroadcastsByAuthor} from '../utils';

type BroadcastFormState =
  | {mode: 'create'}
  | {mode: 'edit'; broadcast: BroadcastRead};

interface Notice {
  tone: FormBannerTone;
  message: string;
}

export interface TeacherBroadcastsRoute {
  params?: TeacherBroadcastsParams | undefined;
}

export interface TeacherBroadcastsNavigation {
  setParams?: (params: Partial<TeacherBroadcastsParams>) => void;
}

export interface TeacherBroadcastsScreenProps {
  route?: TeacherBroadcastsRoute;
  navigation?: TeacherBroadcastsNavigation;
}

const EMPTY_BROADCASTS: BroadcastRead[] = [];

const KPI_PALETTE: Record<
  TeacherBroadcastKpiKey,
  {background: string; foreground: string}
> = {
  total: {background: '#d7e8f0', foreground: '#104863'},
  published: {background: '#d9f2e5', foreground: '#0f5132'},
  drafts: {background: '#ece5fb', foreground: '#5222dc'},
  expired: {background: '#fffbeb', foreground: '#805100'},
  archived: {background: '#eaf1f4', foreground: '#3e5664'},
};

const TAB_ICONS = {
  sent: Send,
  drafts: FileText,
  received: Bell,
} as const;

function KpiIcon({
  name,
  color,
}: {
  name: TeacherBroadcastKpiKey;
  color: string;
}): React.JSX.Element {
  switch (name) {
    case 'total':
      return <Megaphone size={22} color={color} />;
    case 'published':
      return <CircleCheck size={22} color={color} />;
    case 'drafts':
      return <FileText size={22} color={color} />;
    case 'expired':
      return <Clock3 size={22} color={color} />;
    case 'archived':
    default:
      return <Archive size={22} color={color} />;
  }
}

function validTab(value: unknown): TeacherBroadcastTab | null {
  return value === 'sent' || value === 'drafts' || value === 'received'
    ? value
    : null;
}

export function TeacherBroadcastsScreen({
  route,
  navigation,
}: TeacherBroadcastsScreenProps = {}): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const user = useAuthStore(state => state.user);

  const initialTab = validTab(route?.params?.tab) ?? 'sent';
  const initialBroadcastId = route?.params?.broadcast ?? null;
  const initialCreate = route?.params?.create === true;

  const [activeTab, setActiveTab] = useState<TeacherBroadcastTab>(initialTab);
  const [filters, setFilters] = useState<TeacherBroadcastFilters>({
    ...TEACHER_BROADCAST_DEFAULT_FILTERS,
  });
  const [sort, setSort] = useState<TeacherBroadcastSort>({
    ...TEACHER_BROADCAST_DEFAULT_SORT,
  });
  const [pageSize, setPageSize] = useState<number>(TEACHER_BROADCAST_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialBroadcastId,
  );
  const [formState, setFormState] = useState<BroadcastFormState | null>(() =>
    initialCreate ? {mode: 'create'} : null,
  );
  const [deleteTarget, setDeleteTarget] = useState<BroadcastRead | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const broadcastsQuery = useBroadcastFeed();
  const classesQuery = useClasses();
  const responsibilitiesQuery = useMyTeacherResponsibilities();
  const deleteBroadcastMutation = useDeleteBroadcast();

  const allBroadcasts = broadcastsQuery.data ?? EMPTY_BROADCASTS;
  const allowedClassIds = useMemo(
    () => teacherAllowedClassIds(responsibilitiesQuery.data),
    [responsibilitiesQuery.data],
  );
  const allowedClasses = useMemo(
    () => teacherAssignedClasses(classesQuery.data ?? [], allowedClassIds),
    [classesQuery.data, allowedClassIds],
  );
  const canSchoolBroadcast = teacherCanSchoolBroadcast(
    responsibilitiesQuery.data,
  );

  // A lookup is unavailable only when its request failed and no cached data
  // exists; cached lookup data stays visible after a background refetch
  // failure.
  const classesUnavailable =
    classesQuery.isError && classesQuery.data === undefined;
  const responsibilitiesUnavailable =
    responsibilitiesQuery.isError && responsibilitiesQuery.data === undefined;
  const classesLookupError = classesUnavailable
    ? `Could not load classes: ${apiErrorMessage(classesQuery.error)}`
    : null;
  const responsibilitiesLookupError = responsibilitiesUnavailable
    ? `Could not load teacher responsibilities: ${apiErrorMessage(
        responsibilitiesQuery.error,
      )}`
    : null;

  const {posted: ownBroadcasts, received: receivedBroadcasts} = useMemo(
    () => splitBroadcastsByAuthor(allBroadcasts, user),
    [allBroadcasts, user],
  );

  const counts = useMemo(
    () => teacherBroadcastCounts(ownBroadcasts),
    [ownBroadcasts],
  );
  const kpis = useMemo(
    () => teacherBroadcastKpis(counts, broadcastsQuery.isLoading),
    [counts, broadcastsQuery.isLoading],
  );
  const tabs = useMemo(
    () =>
      teacherBroadcastTabs(
        ownBroadcasts,
        receivedBroadcasts,
        broadcastsQuery.isLoading,
      ),
    [ownBroadcasts, receivedBroadcasts, broadcastsQuery.isLoading],
  );

  const tabItems = useMemo(
    () => teacherBroadcastTabItems(allBroadcasts, activeTab, user),
    [allBroadcasts, activeTab, user],
  );
  const categoryOptions = useMemo(
    () => [
      {value: 'all', label: 'All Categories'},
      ...teacherBroadcastCategoryOptions(allBroadcasts),
    ],
    [allBroadcasts],
  );
  const filtered = useMemo(
    () => filterTeacherBroadcasts(tabItems, filters, sort),
    [tabItems, filters, sort],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const pageItems = filtered.slice(pageStart, pageStart + pageSize);

  useEffect(() => {
    if (page !== currentPage) {
      setPage(currentPage);
    }
  }, [page, currentPage]);

  const selectedBroadcast = useMemo(
    () =>
      selectedId == null
        ? null
        : allBroadcasts.find(item => item.broadcast_id === selectedId) ?? null,
    [allBroadcasts, selectedId],
  );

  const hasActiveFilters = (
    Object.keys(TEACHER_BROADCAST_DEFAULT_FILTERS) as Array<
      keyof TeacherBroadcastFilters
    >
  ).some(key => filters[key] !== TEACHER_BROADCAST_DEFAULT_FILTERS[key]);

  const closeDetails = () => {
    setSelectedId(null);
    navigation?.setParams?.({broadcast: undefined});
  };

  const openDetails = (item: BroadcastRead) => {
    setSelectedId(item.broadcast_id);
    navigation?.setParams?.({broadcast: item.broadcast_id});
  };

  const selectTab = (tab: TeacherBroadcastTab) => {
    setActiveTab(tab);
    setPage(1);
    setSelectedId(null);
    setNotice(null);
    navigation?.setParams?.({tab, broadcast: undefined});
  };

  const setFilter = <K extends keyof TeacherBroadcastFilters>(
    key: K,
    value: TeacherBroadcastFilters[K],
  ) => {
    setFilters(current => ({...current, [key]: value}));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters({...TEACHER_BROADCAST_DEFAULT_FILTERS});
    setPage(1);
  };

  const toggleSort = (key: TeacherBroadcastSortKey) => {
    setSort(current => toggleTeacherBroadcastSort(current, key));
  };

  const changePageSize = (value: string) => {
    const size = Number(value);
    if (
      (TEACHER_BROADCAST_PAGE_SIZE_OPTIONS as readonly number[]).includes(size)
    ) {
      setPageSize(size);
      setPage(1);
    }
  };

  const openCreate = () => {
    setNotice(null);
    setSelectedId(null);
    navigation?.setParams?.({broadcast: undefined});
    setFormState({mode: 'create'});
  };

  const openEdit = (broadcast: BroadcastRead) => {
    setNotice(null);
    setSelectedId(null);
    navigation?.setParams?.({broadcast: undefined});
    setFormState({mode: 'edit', broadcast});
  };

  const handleFormSaved = (
    action: TeacherBroadcastFormAction,
    message: string,
  ) => {
    const nextTab: TeacherBroadcastTab =
      action === 'draft' ? 'drafts' : 'sent';
    setFormState(null);
    setActiveTab(nextTab);
    setPage(1);
    setSelectedId(null);
    setNotice({tone: 'success', message});
    navigation?.setParams?.({tab: nextTab, broadcast: undefined});
  };

  const openDelete = (broadcast: BroadcastRead) => {
    deleteBroadcastMutation.reset();
    setNotice(null);
    setDeleteTarget(broadcast);
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    const deletedId = deleteTarget.broadcast_id;
    try {
      await deleteBroadcastMutation.mutateAsync(deletedId);
      if (selectedId === deletedId) {
        setSelectedId(null);
        navigation?.setParams?.({broadcast: undefined});
      }
      setDeleteTarget(null);
      setNotice({tone: 'success', message: 'Draft deleted'});
    } catch {
      // Displayed inline inside the open confirmation dialog.
    }
  };

  // Route param sync -------------------------------------------------------

  const tabParam = validTab(route?.params?.tab);
  const previousTabParamRef = useRef<TeacherBroadcastTab | null>(tabParam);
  useEffect(() => {
    if (!tabParam) {
      return;
    }
    const previous = previousTabParamRef.current;
    previousTabParamRef.current = tabParam;
    if (previous === tabParam) {
      return;
    }
    setActiveTab(tabParam);
    setPage(1);
    setSelectedId(null);
    setNotice(null);
  }, [tabParam]);

  const createParam = route?.params?.create === true;
  const consumedCreateRef = useRef(initialCreate);
  useEffect(() => {
    if (!createParam) {
      consumedCreateRef.current = false;
      return;
    }
    if (consumedCreateRef.current) {
      return;
    }
    consumedCreateRef.current = true;
    setNotice(null);
    setSelectedId(null);
    setFormState({mode: 'create'});
    navigation?.setParams?.({create: undefined});
  }, [createParam, navigation]);

  const broadcastParam = route?.params?.broadcast ?? null;
  const previousBroadcastParamRef = useRef<number | null>(broadcastParam);
  useEffect(() => {
    const previous = previousBroadcastParamRef.current;
    previousBroadcastParamRef.current = broadcastParam;
    if (broadcastParam == null) {
      if (previous != null) {
        setSelectedId(null);
      }
      return;
    }
    setSelectedId(broadcastParam);
  }, [broadcastParam]);

  useEffect(() => {
    if (selectedId == null) {
      return;
    }
    if (broadcastsQuery.isLoading || !broadcastsQuery.data) {
      return;
    }
    const exists = broadcastsQuery.data.some(
      item => item.broadcast_id === selectedId,
    );
    if (!exists) {
      setSelectedId(null);
      if (route?.params?.broadcast != null) {
        navigation?.setParams?.({broadcast: undefined});
      }
    }
  }, [
    selectedId,
    broadcastsQuery.isLoading,
    broadcastsQuery.data,
    route?.params?.broadcast,
    navigation,
  ]);

  const pageSizeOptions = TEACHER_BROADCAST_PAGE_SIZE_OPTIONS.map(size => ({
    value: String(size),
    label: String(size),
  }));

  return (
    <>
      <ScrollView
        testID="teacher-broadcast-screen"
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={[styles.headerTop, {gap: spacing.space2}]}>
            <View style={styles.headerText}>
              <Text
                accessibilityRole="header"
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.pageTitle,
                  fontWeight: typography.weights.extrabold,
                }}>
                Broadcasts
              </Text>
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.sm,
                  lineHeight:
                    typography.sizes.sm * typography.lineHeights.body,
                  marginTop: spacing.space1,
                }}>
                Manage your announcements, sent broadcasts and drafts.
              </Text>
            </View>
            <SchoolersButton
              testID="teacher-broadcast-create"
              label="Create Broadcast"
              variant="primary"
              size="compact"
              leftIcon={<Plus size={15} color={colors.white} />}
              onPress={openCreate}
            />
          </View>
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="teacher-broadcast-notice"
              tone={notice.tone}
              message={notice.message}
            />
          </View>
        ) : null}

        {classesLookupError || responsibilitiesLookupError ? (
          <View
            testID="teacher-broadcast-lookup-errors"
            style={{gap: spacing.space2, marginBottom: spacing.space3}}>
            {classesLookupError ? (
              <LookupErrorNotice
                testID="teacher-broadcast-classes-error"
                message={classesLookupError}
                retryLabel="Retry classes"
                onRetry={() => void classesQuery.refetch()}
              />
            ) : null}
            {responsibilitiesLookupError ? (
              <LookupErrorNotice
                testID="teacher-broadcast-responsibilities-error"
                message={responsibilitiesLookupError}
                retryLabel="Retry responsibilities"
                onRetry={() => void responsibilitiesQuery.refetch()}
              />
            ) : null}
          </View>
        ) : null}

        {broadcastsQuery.isLoading ? (
          <View testID="teacher-broadcast-loading">
            <SchoolersLoader
              label="Loading broadcasts..."
              style={styles.loader}
            />
          </View>
        ) : broadcastsQuery.isError ? (
          <SchoolersErrorState
            testID="teacher-broadcast-error"
            title="Could not load broadcasts"
            message={apiErrorMessage(broadcastsQuery.error)}
            onRetry={() => void broadcastsQuery.refetch()}
            retryLabel="Retry broadcasts"
          />
        ) : (
          <>
            <View
              testID="teacher-broadcast-kpi-grid"
              style={[styles.kpiGrid, {gap: spacing.space3}]}>
              {kpis.map(kpi => {
                const tone = KPI_PALETTE[kpi.key];
                return (
                  <SchoolersCard
                    key={kpi.key}
                    testID={`teacher-broadcast-kpi-${kpi.key}`}
                    style={styles.kpiCard}>
                    <View style={[styles.kpiRow, {gap: spacing.space2}]}>
                      <View
                        style={[
                          styles.kpiIcon,
                          {
                            backgroundColor: tone.background,
                            borderRadius: radii.md,
                          },
                        ]}>
                        <KpiIcon name={kpi.key} color={tone.foreground} />
                      </View>
                      <View style={styles.kpiText}>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.meta,
                            fontWeight: typography.weights.semibold,
                          }}>
                          {kpi.label}
                        </Text>
                        <Text
                          testID={`teacher-broadcast-kpi-${kpi.key}-value`}
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.xl,
                            fontWeight: typography.weights.extrabold,
                          }}>
                          {String(kpi.value)}
                        </Text>
                      </View>
                    </View>
                  </SchoolersCard>
                );
              })}
            </View>

            <View
              testID="teacher-broadcast-tabs"
              accessibilityRole="tablist"
              style={[styles.tabsRow, {gap: spacing.space2}]}>
              {tabs.map(tab => {
                const TabIcon = TAB_ICONS[tab.key];
                const selected = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    testID={`teacher-broadcast-tab-${tab.key}`}
                    accessibilityRole="tab"
                    accessibilityState={{selected}}
                    onPress={() => selectTab(tab.key)}
                    style={[
                      styles.tab,
                      {
                        borderColor: selected
                          ? colors.primary
                          : colors.borderSoft,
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
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <SchoolersCard
              testID="teacher-broadcast-filters"
              style={styles.panel}
              title="Filters"
              subtitle="Search and refine broadcasts.">
              <View style={{gap: spacing.space3}}>
                <SchoolersSearchBar
                  testID="teacher-broadcast-search"
                  value={filters.search}
                  onChangeText={value => setFilter('search', value)}
                  placeholder="Search by title or message..."
                />
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="teacher-broadcast-audience-filter"
                      label="Audience"
                      value={filters.audience}
                      options={TEACHER_BROADCAST_AUDIENCE_FILTER_OPTIONS}
                      onChange={value =>
                        setFilter(
                          'audience',
                          value as TeacherBroadcastFilters['audience'],
                        )
                      }
                      placeholder="All Audiences"
                    />
                  </View>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="teacher-broadcast-category-filter"
                      label="Category"
                      value={filters.category}
                      options={categoryOptions}
                      onChange={value => setFilter('category', value)}
                      placeholder="All Categories"
                    />
                  </View>
                </View>
                <SchoolersDropdown
                  testID="teacher-broadcast-status-filter"
                  label="Status"
                  value={filters.status}
                  options={TEACHER_BROADCAST_STATUS_FILTER_OPTIONS}
                  onChange={value => setFilter('status', value)}
                  placeholder="All Status"
                />
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <SchoolersDatePicker
                    testID="teacher-broadcast-from-filter"
                    label="Created from"
                    value={filters.dateFrom || null}
                    onChange={value => setFilter('dateFrom', value ?? '')}
                    placeholder="Start date"
                    containerStyle={styles.filterField}
                  />
                  <SchoolersDatePicker
                    testID="teacher-broadcast-to-filter"
                    label="Created to"
                    value={filters.dateTo || null}
                    onChange={value => setFilter('dateTo', value ?? '')}
                    placeholder="End date"
                    containerStyle={styles.filterField}
                  />
                </View>
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <SchoolersButton
                    testID="teacher-broadcast-reset"
                    label="Reset"
                    variant="subtle"
                    size="compact"
                    leftIcon={<RotateCcw size={14} color={colors.primary} />}
                    onPress={resetFilters}
                  />
                  {hasActiveFilters ? (
                    <Text
                      testID="teacher-broadcast-filters-applied"
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        fontWeight: typography.weights.semibold,
                      }}>
                      Filters applied
                    </Text>
                  ) : null}
                </View>
              </View>
            </SchoolersCard>

            <SchoolersCard
              testID="teacher-broadcast-list-card"
              style={styles.panel}
              title="Broadcasts">
              <View style={{gap: spacing.space3}}>
                <View style={[styles.toolbarRow, {gap: spacing.space2}]}>
                  <SchoolersButton
                    testID="teacher-broadcast-sort-created_at"
                    label="Created Date"
                    variant={
                      sort.key === 'created_at' ? 'subtle' : 'outline'
                    }
                    size="compact"
                    rightIcon={
                      sort.key === 'created_at' ? (
                        sort.dir === 'asc' ? (
                          <ArrowUp size={13} color={colors.primary} />
                        ) : (
                          <ArrowDown size={13} color={colors.primary} />
                        )
                      ) : (
                        <ArrowUpDown size={13} color={colors.textMuted} />
                      )
                    }
                    onPress={() => toggleSort('created_at')}
                    style={styles.toolbarButton}
                  />
                  <SchoolersButton
                    testID="teacher-broadcast-sort-published_at"
                    label="Published Date"
                    variant={
                      sort.key === 'published_at' ? 'subtle' : 'outline'
                    }
                    size="compact"
                    rightIcon={
                      sort.key === 'published_at' ? (
                        sort.dir === 'asc' ? (
                          <ArrowUp size={13} color={colors.primary} />
                        ) : (
                          <ArrowDown size={13} color={colors.primary} />
                        )
                      ) : (
                        <ArrowUpDown size={13} color={colors.textMuted} />
                      )
                    }
                    onPress={() => toggleSort('published_at')}
                    style={styles.toolbarButton}
                  />
                </View>
                <View style={styles.pageSizeField}>
                  <SchoolersDropdown
                    testID="teacher-broadcast-page-size"
                    label="Rows per page"
                    value={String(pageSize)}
                    options={pageSizeOptions}
                    onChange={changePageSize}
                    placeholder="10"
                  />
                </View>

                {filtered.length === 0 ? (
                  <SchoolersEmptyState
                    testID="teacher-broadcast-empty"
                    icon={<Megaphone size={26} color={colors.primary} />}
                    title={teacherBroadcastEmptyState(activeTab).title}
                    description={
                      teacherBroadcastEmptyState(activeTab).description
                    }
                    actionLabel={
                      teacherBroadcastEmptyState(activeTab).showCreate
                        ? 'Create a broadcast'
                        : undefined
                    }
                    onAction={
                      teacherBroadcastEmptyState(activeTab).showCreate
                        ? openCreate
                        : undefined
                    }
                  />
                ) : (
                  <>
                    <View style={{gap: spacing.space3}}>
                      {pageItems.map((item, index) => {
                        const ownDraft = isOwnBroadcastDraft(item, user);
                        const stamp = teacherBroadcastDateParts(
                          item.created_at,
                        );
                        const published = teacherBroadcastDateParts(
                          item.published_at,
                        );
                        const createdLabel = stamp.time
                          ? `${stamp.date} · ${stamp.time}`
                          : stamp.date;
                        const publishedLabel = published.time
                          ? `${published.date} · ${published.time}`
                          : published.date;
                        return (
                          <View
                            key={item.broadcast_id}
                            testID={`teacher-broadcast-row-${item.broadcast_id}`}
                            style={[
                              styles.broadcastCard,
                              {
                                borderColor: colors.borderSoft,
                                borderRadius: radii.md,
                                padding: spacing.space3,
                              },
                            ]}>
                            <View
                              style={[styles.rowTop, {gap: spacing.space2}]}>
                              <Text
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                }}>
                                #{pageStart + index + 1}
                              </Text>
                              <View
                                style={[
                                  styles.rowIcon,
                                  {
                                    backgroundColor: colors.primaryLight,
                                    borderRadius: radii.full,
                                  },
                                ]}>
                                <BroadcastCategoryIcon
                                  name={teacherBroadcastCategoryIcon(
                                    item.category,
                                  )}
                                  size={17}
                                  color={colors.primary}
                                />
                              </View>
                              <Pressable
                                testID={`teacher-broadcast-title-${item.broadcast_id}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Open ${
                                  item.title || 'Untitled broadcast'
                                }`}
                                onPress={() => openDetails(item)}
                                style={styles.titleButton}>
                                <Text
                                  style={{
                                    color: colors.text,
                                    fontSize: typography.sizes.sm,
                                    fontWeight: typography.weights.bold,
                                  }}
                                  numberOfLines={1}>
                                  {teacherBroadcastTitle(item)}
                                </Text>
                                <Text
                                  style={{
                                    color: colors.textMuted,
                                    fontSize: typography.sizes.meta,
                                    marginTop: 2,
                                  }}
                                  numberOfLines={2}>
                                  {teacherBroadcastSnippet(item.message) ||
                                    'No message'}
                                </Text>
                              </Pressable>
                              <SchoolersBadge
                                testID={`teacher-broadcast-status-${item.broadcast_id}`}
                                label={teacherBroadcastStatusLabel(
                                  item.publication_status,
                                )}
                                tone={teacherBroadcastStatusTone(
                                  item.publication_status,
                                )}
                                size="sm"
                              />
                            </View>

                            <View
                              style={[
                                styles.metaRow,
                                {gap: spacing.space1, marginTop: spacing.space2},
                              ]}>
                              <UsersRound
                                size={14}
                                color={colors.textMuted}
                              />
                              <Text
                                testID={`teacher-broadcast-audience-${item.broadcast_id}`}
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  flex: 1,
                                }}>
                                {teacherBroadcastAudienceLabel(
                                  item,
                                  allowedClasses,
                                )}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.metaRow,
                                {gap: spacing.space1, marginTop: spacing.space1},
                              ]}>
                              <Text
                                testID={`teacher-broadcast-recipients-${item.broadcast_id}`}
                                accessibilityLabel="Recipient counts are not recorded for broadcasts"
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                }}>
                                Recipients: —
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
                                testID={`teacher-broadcast-created-${item.broadcast_id}`}
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  flex: 1,
                                }}>
                                Created: {createdLabel}
                              </Text>
                            </View>
                            <View
                              style={[
                                styles.metaRow,
                                {gap: spacing.space1, marginTop: spacing.space1},
                              ]}>
                              <Send size={14} color={colors.textMuted} />
                              <Text
                                testID={`teacher-broadcast-published-${item.broadcast_id}`}
                                style={{
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  flex: 1,
                                }}>
                                Published: {publishedLabel}
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.actionsRow,
                                {gap: spacing.space2, marginTop: spacing.space3},
                              ]}>
                              {ownDraft ? (
                                <>
                                  <SchoolersButton
                                    testID={`teacher-broadcast-edit-${item.broadcast_id}`}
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
                                    style={styles.actionButton}
                                  />
                                  <SchoolersButton
                                    testID={`teacher-broadcast-delete-${item.broadcast_id}`}
                                    label="Delete"
                                    variant="subtle"
                                    size="compact"
                                    leftIcon={
                                      <Trash2 size={13} color={colors.danger} />
                                    }
                                    onPress={() => openDelete(item)}
                                    style={styles.actionButton}
                                  />
                                </>
                              ) : null}
                              <SchoolersButton
                                testID={`teacher-broadcast-view-${item.broadcast_id}`}
                                label="View"
                                variant="outline"
                                size="compact"
                                onPress={() => openDetails(item)}
                                style={styles.actionButton}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>

                    <Text
                      testID="teacher-broadcast-range"
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        textAlign: 'center',
                        marginTop: spacing.space1,
                      }}>
                      Showing {pageStart + 1}–
                      {Math.min(pageStart + pageSize, filtered.length)} of{' '}
                      {filtered.length} broadcasts · Page {currentPage} of{' '}
                      {totalPages}
                    </Text>
                    <SchoolersPagination
                      testID="teacher-broadcast-pagination"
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

      <TeacherBroadcastViewSheet
        visible={selectedBroadcast != null}
        broadcast={selectedBroadcast}
        classes={allowedClasses}
        user={user}
        onClose={closeDetails}
        onDeleteDraft={openDelete}
        onContinueEditing={openEdit}
      />

      {formState ? (
        <TeacherBroadcastFormSheet
          key={
            formState.mode === 'edit'
              ? `edit-${formState.broadcast.broadcast_id}`
              : 'create'
          }
          mode={formState.mode}
          broadcast={formState.mode === 'edit' ? formState.broadcast : null}
          classes={allowedClasses}
          canSchoolBroadcast={canSchoolBroadcast}
          classesLoading={classesQuery.isPending}
          responsibilitiesLoading={responsibilitiesQuery.isPending}
          classesError={classesLookupError}
          responsibilitiesError={responsibilitiesLookupError}
          onRetryClasses={() => void classesQuery.refetch()}
          onRetryResponsibilities={() => void responsibilitiesQuery.refetch()}
          onClose={() => setFormState(null)}
          onSaved={handleFormSaved}
        />
      ) : null}

      <SchoolersConfirmationDialog
        visible={deleteTarget != null}
        title="Delete this draft?"
        message="This draft will be removed from your broadcast list. Published broadcasts cannot be deleted by teachers."
        confirmLabel={
          deleteBroadcastMutation.isPending ? 'Deleting…' : 'Delete draft'
        }
        cancelLabel="Cancel"
        tone="danger"
        loading={deleteBroadcastMutation.isPending}
        error={
          deleteBroadcastMutation.isError
            ? apiErrorMessage(deleteBroadcastMutation.error)
            : null
        }
        errorTestID="teacher-broadcast-delete-error"
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleteBroadcastMutation.isPending) {
            setDeleteTarget(null);
            deleteBroadcastMutation.reset();
          }
        }}
        testID="teacher-broadcast-delete-dialog"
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
  loader: {marginTop: 12},
  kpiGrid: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12},
  kpiCard: {flexGrow: 1, flexBasis: 150},
  kpiRow: {flexDirection: 'row', alignItems: 'center'},
  kpiIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiText: {flex: 1},
  tabsRow: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12},
  tab: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  panel: {marginBottom: 16},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  toolbarRow: {flexDirection: 'row', flexWrap: 'wrap'},
  toolbarButton: {flex: 1, minWidth: 140},
  pageSizeField: {width: 150},
  broadcastCard: {borderWidth: 1},
  rowTop: {flexDirection: 'row', alignItems: 'flex-start'},
  rowIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleButton: {flex: 1},
  metaRow: {flexDirection: 'row', alignItems: 'center'},
  actionsRow: {flexDirection: 'row', flexWrap: 'wrap'},
  actionButton: {flex: 1, minWidth: 84},
});
