/**
 * Admin Staff screen — directory with filters, summary cards, daily staff
 * attendance, local pagination, details drawer and create/edit forms.
 * Mirrors the web `AdminStaff.jsx` page.
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Calendar,
  CheckCircle2,
  Eye,
  Mail,
  Pencil,
  Plus,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {useAuthStore} from '@/core/auth/authStore';
import {
  SchoolersAvatar,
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
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {todayIso} from '@/shared/format';
import {StaffFormSheet} from '../components/StaffFormSheet';
import {StaffViewSheet} from '../components/StaffViewSheet';
import {
  useDeleteStaff,
  useMarkStaffAttendance,
  useStaffAttendanceHistory,
  useStaffDayAttendance,
  useStaffDirectory,
} from '../hooks';
import type {
  NormalizedStaff,
  StaffAttendanceRecord,
  StaffFilters,
} from '../types';
import {
  DEFAULT_STAFF_PAGE_SIZE,
  STAFF_ATTENDANCE_STATUS_OPTIONS,
  STAFF_PAGE_SIZE_OPTIONS,
  canManageStaffRow,
  filterStaff,
  formatStaffDateReadable,
  isoDaysAgo,
  normalizeStaffPerson,
  staffFilterRoleOptions,
  staffIdLabel,
  staffIdOf,
  staffRoleLabel,
  staffRoleTone,
  summarizeStaffAttendance,
} from '../utils';

type StaffFormState =
  | {mode: 'add'}
  | {mode: 'edit'; staff: NormalizedStaff};

interface Notice {
  tone: FormBannerTone;
  message: string;
}

interface DayAttendanceState {
  statuses: Record<number, string>;
  saved: Record<number, string>;
}

const EMPTY_STAFF: NormalizedStaff[] = [];
const EMPTY_ATTENDANCE: StaffAttendanceRecord[] = [];
const EMPTY_DAY_ATTENDANCE: DayAttendanceState = {statuses: {}, saved: {}};

export function AdminStaffScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const user = useAuthStore(state => state.user);
  const canAssignSubAdmin = user?.role === 'admin';

  const today = todayIso();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(today);
  const [applied, setApplied] = useState<StaffFilters>({
    search: '',
    role: '',
    attendance: '',
    date: today,
  });
  const [pageSize, setPageSize] = useState(DEFAULT_STAFF_PAGE_SIZE);
  const [page, setPage] = useState(1);

  const [attendanceDays, setAttendanceDays] = useState<
    Record<string, DayAttendanceState>
  >({});
  const [savingByDate, setSavingByDate] = useState<Record<string, number>>({});
  const appliedDateRef = useRef(applied.date);
  appliedDateRef.current = applied.date;
  const activeAttendance =
    attendanceDays[applied.date] ?? EMPTY_DAY_ATTENDANCE;
  const statuses = activeAttendance.statuses;
  const saved = activeAttendance.saved;
  const savingId = savingByDate[applied.date] ?? null;
  const [markingAll, setMarkingAll] = useState(false);
  const [markAllOpen, setMarkAllOpen] = useState(false);
  const [markAllError, setMarkAllError] = useState<string | null>(null);

  const [notice, setNotice] = useState<Notice | null>(null);
  const [drawerStaffId, setDrawerStaffId] = useState<number | null>(null);
  const [formState, setFormState] = useState<StaffFormState | null>(null);
  const [removeId, setRemoveId] = useState<number | null>(null);

  const staffQuery = useStaffDirectory();
  const dayAttendanceQuery = useStaffDayAttendance(applied.date);
  const markAttendanceMutation = useMarkStaffAttendance();
  const deleteStaffMutation = useDeleteStaff();

  const allStaff = useMemo(
    () => (staffQuery.data ?? EMPTY_STAFF).map(normalizeStaffPerson),
    [staffQuery.data],
  );

  useEffect(() => {
    if (dayAttendanceQuery.isLoading) return;
    const date = applied.date;
    const rows = dayAttendanceQuery.data ?? [];
    const seeded: Record<number, string> = {};
    const recorded: Record<number, string> = {};
    const roster = new Set(allStaff.map(person => staffIdOf(person)));
    rows.forEach(row => {
      if (!roster.has(row.staff_id)) return;
      seeded[row.staff_id] = row.status;
      recorded[row.staff_id] = row.status;
    });
    allStaff.forEach(person => {
      const id = staffIdOf(person);
      if (!seeded[id]) seeded[id] = 'Present';
    });
    setAttendanceDays(current => ({
      ...current,
      [date]: {statuses: seeded, saved: recorded},
    }));
  }, [
    applied.date,
    dayAttendanceQuery.data,
    dayAttendanceQuery.isLoading,
    allStaff,
  ]);

  const totalStaff = allStaff.length;
  const summary = useMemo(
    () => summarizeStaffAttendance(totalStaff, saved),
    [totalStaff, saved],
  );

  const drawerStaff = useMemo(
    () =>
      drawerStaffId == null
        ? null
        : allStaff.find(person => staffIdOf(person) === drawerStaffId) ??
          null,
    [allStaff, drawerStaffId],
  );
  const historyFrom = useMemo(
    () => isoDaysAgo(applied.date, 29),
    [applied.date],
  );
  const historyQuery = useStaffAttendanceHistory(
    historyFrom,
    applied.date,
    drawerStaffId != null,
  );
  const drawerHistory = useMemo(() => {
    if (drawerStaffId == null) return EMPTY_ATTENDANCE;
    return (historyQuery.data ?? []).filter(
      row => row.staff_id === drawerStaffId,
    );
  }, [historyQuery.data, drawerStaffId]);
  const drawerCurrentStatus =
    drawerStaffId != null ? statuses[drawerStaffId] || 'Present' : 'Present';
  const canManageDrawer = drawerStaff
    ? canManageStaffRow(canAssignSubAdmin, drawerStaff)
    : true;

  const roleOptions = useMemo(
    () => staffFilterRoleOptions(allStaff),
    [allStaff],
  );

  const filteredStaff = useMemo(
    () =>
      filterStaff(
        allStaff,
        {
          search: applied.search,
          role: applied.role,
          attendance: applied.attendance,
        },
        statuses,
        saved,
      ),
    [
      allStaff,
      applied.search,
      applied.role,
      applied.attendance,
      statuses,
      saved,
    ],
  );

  const totalPages = Math.max(1, Math.ceil(filteredStaff.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const pageItems = filteredStaff.slice(pageStart, pageStart + pageSize);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const openAdd = () => {
    setNotice(null);
    setFormState({mode: 'add'});
  };

  const openEdit = useCallback((staff: NormalizedStaff) => {
    setNotice(null);
    setDrawerStaffId(null);
    setFormState({mode: 'edit', staff});
  }, []);

  const handleSaved = (message: string) => {
    setNotice({tone: 'success', message});
  };

  const applyFilters = () => {
    setApplied({
      search: search.trim().toLowerCase(),
      role: roleFilter,
      attendance: attendanceFilter,
      date: attendanceDate || today,
    });
    setPage(1);
    setNotice(null);
  };

  const clearFilters = () => {
    const nextToday = todayIso();
    setSearch('');
    setRoleFilter('');
    setAttendanceFilter('');
    setAttendanceDate(nextToday);
    setApplied({search: '', role: '', attendance: '', date: nextToday});
    setPage(1);
    setNotice(null);
  };

  const toggleAttendance = async (
    status: 'Present' | 'Absent',
    staffId: number,
  ) => {
    const originDate = applied.date;
    if (!staffId || savingByDate[originDate] != null) return;
    const previous = statuses[staffId];
    setAttendanceDays(current => {
      const day = current[originDate] ?? EMPTY_DAY_ATTENDANCE;
      return {
        ...current,
        [originDate]: {
          ...day,
          statuses: {...day.statuses, [staffId]: status},
        },
      };
    });
    setSavingByDate(current => ({...current, [originDate]: staffId}));
    setNotice(null);
    try {
      await markAttendanceMutation.mutateAsync({
        date: originDate,
        entries: [
          {
            staff_id: staffId,
            status,
            check_in: null,
            check_out: null,
            remarks: null,
          },
        ],
      });
      setAttendanceDays(current => {
        const day = current[originDate] ?? EMPTY_DAY_ATTENDANCE;
        return {
          ...current,
          [originDate]: {
            ...day,
            statuses: {...day.statuses, [staffId]: status},
            saved: {...day.saved, [staffId]: status},
          },
        };
      });
      if (appliedDateRef.current === originDate) {
        setNotice({
          tone: 'success',
          message: `Attendance marked as ${status}`,
        });
      }
    } catch (error) {
      setAttendanceDays(current => {
        const day = current[originDate] ?? EMPTY_DAY_ATTENDANCE;
        const nextStatuses = {...day.statuses};
        if (previous === undefined) {
          delete nextStatuses[staffId];
        } else {
          nextStatuses[staffId] = previous;
        }
        return {
          ...current,
          [originDate]: {...day, statuses: nextStatuses},
        };
      });
      if (appliedDateRef.current === originDate) {
        setNotice({tone: 'error', message: apiErrorMessage(error)});
      }
    } finally {
      setSavingByDate(current => {
        if (current[originDate] !== staffId) return current;
        const next = {...current};
        delete next[originDate];
        return next;
      });
    }
  };

  const openMarkAll = () => {
    if (!allStaff.length || markingAll) return;
    setMarkAllError(null);
    setMarkAllOpen(true);
  };

  const handleMarkAllPresent = async () => {
    if (!allStaff.length || markingAll) return;
    const originDate = applied.date;
    setMarkingAll(true);
    setMarkAllError(null);
    setNotice(null);
    const entries = allStaff.map(person => ({
      staff_id: staffIdOf(person),
      status: 'Present' as const,
      check_in: null,
      check_out: null,
      remarks: null,
    }));
    const presentMap: Record<number, string> = {};
    entries.forEach(entry => {
      presentMap[entry.staff_id] = 'Present';
    });
    try {
      await markAttendanceMutation.mutateAsync({
        date: originDate,
        entries,
      });
      setAttendanceDays(current => {
        const day = current[originDate] ?? EMPTY_DAY_ATTENDANCE;
        return {
          ...current,
          [originDate]: {
            ...day,
            statuses: {...day.statuses, ...presentMap},
            saved: {...day.saved, ...presentMap},
          },
        };
      });
      if (appliedDateRef.current === originDate) {
        setMarkAllOpen(false);
        setNotice({
          tone: 'success',
          message: `Attendance saved — ${entries.length} marked present`,
        });
      }
    } catch (error) {
      if (appliedDateRef.current === originDate) {
        setMarkAllError(apiErrorMessage(error));
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const handleRemove = async () => {
    if (!removeId) return;
    try {
      await deleteStaffMutation.mutateAsync(removeId);
      setRemoveId(null);
      setNotice({tone: 'success', message: 'Staff removed'});
    } catch {
      // Displayed inline inside the open confirmation dialog.
    }
  };

  const openRemove = (staffId: number) => {
    deleteStaffMutation.reset();
    setRemoveId(staffId);
  };

  const markAllDisabled =
    markingAll || (summary.absent === 0 && summary.notMarked === 0);
  const historyError =
    drawerStaffId != null && historyQuery.isError
      ? apiErrorMessage(historyQuery.error)
      : null;

  return (
    <>
      <ScrollView
        testID="admin-staff-screen"
        style={[styles.scrollView, {backgroundColor: colors.surface}]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={[styles.headerTop, {gap: spacing.space2}]}>
            <View style={styles.headerLeft}>
              <Text
                style={[
                  styles.headerTitle,
                  {color: colors.text, fontSize: typography.sizes.pageTitle},
                ]}>
                Staff Directory
              </Text>
              <View style={[styles.countRow, {marginTop: spacing.space1}]}>
                <SchoolersBadge
                  testID="admin-staff-count"
                  label={`${totalStaff} staff`}
                  tone="primary"
                  size="sm"
                  icon={<Users size={12} color={colors.primary} />}
                />
              </View>
            </View>
            <SchoolersButton
              testID="admin-staff-add"
              label="Add Staff"
              variant="primary"
              size="compact"
              leftIcon={<Plus size={14} color={colors.white} />}
              onPress={openAdd}
            />
          </View>
          <Text
            style={[
              styles.headerSubtitle,
              {
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                marginTop: spacing.space1,
              },
            ]}>
            Manage staff members, their roles and daily attendance.
          </Text>
          <View
            style={[
              styles.dateRow,
              {gap: spacing.space1, marginTop: spacing.space2},
            ]}>
            <Calendar size={14} color={colors.textMuted} />
            <Text
              testID="admin-staff-current-date"
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                fontWeight: typography.weights.semibold,
              }}>
              {formatStaffDateReadable(applied.date)}
            </Text>
          </View>
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="admin-staff-notice"
              tone={notice.tone}
              message={notice.message}
            />
          </View>
        ) : null}

        {dayAttendanceQuery.isError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="admin-staff-attendance-error"
              tone="error"
              message={apiErrorMessage(dayAttendanceQuery.error)}
            />
          </View>
        ) : null}

        {staffQuery.isLoading ? (
          <View testID="admin-staff-loading">
            <SchoolersLoader label="Loading staff..." style={styles.loader} />
          </View>
        ) : staffQuery.isError ? (
          <SchoolersErrorState
            testID="admin-staff-error"
            title="Could not load staff"
            message={apiErrorMessage(staffQuery.error)}
            onRetry={() => void staffQuery.refetch()}
            retryLabel="Retry staff"
          />
        ) : (
          <>
            <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
              <SchoolersCard
                testID="admin-staff-summary-total"
                style={styles.summaryCard}
                title="Total Staff"
                subtitle="Active staff members"
                headerRight={
                  <SchoolersBadge
                    label={String(summary.total)}
                    tone="primary"
                    size="sm"
                  />
                }>
                <Text style={styles.statValue}>{summary.total}</Text>
              </SchoolersCard>
              <SchoolersCard
                testID="admin-staff-summary-present"
                style={styles.summaryCard}
                title="Present"
                subtitle="Marked present today"
                headerRight={
                  <SchoolersBadge
                    label={String(summary.present)}
                    tone="success"
                    size="sm"
                  />
                }>
                <Text style={styles.statValue}>{summary.present}</Text>
              </SchoolersCard>
              <SchoolersCard
                testID="admin-staff-summary-absent"
                style={styles.summaryCard}
                title="Absent"
                subtitle="Marked absent today"
                headerRight={
                  <SchoolersBadge
                    label={String(summary.absent)}
                    tone="warning"
                    size="sm"
                  />
                }>
                <Text style={styles.statValue}>{summary.absent}</Text>
              </SchoolersCard>
              <SchoolersCard
                testID="admin-staff-summary-not-marked"
                style={styles.summaryCard}
                title="Not Marked"
                subtitle="Attendance not recorded"
                headerRight={
                  <SchoolersBadge
                    label={String(summary.notMarked)}
                    tone="neutral"
                    size="sm"
                  />
                }>
                <Text style={styles.statValue}>{summary.notMarked}</Text>
              </SchoolersCard>
            </View>

            <SchoolersCard
              testID="admin-staff-filters"
              style={styles.panel}
              title="Filters"
              subtitle="Search and refine staff members.">
              <View style={{gap: spacing.space3}}>
                <View>
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: typography.sizes.label,
                      fontWeight: typography.weights.semibold,
                      marginBottom: spacing.space1,
                    }}>
                    Search Staff
                  </Text>
                  <SchoolersSearchBar
                    testID="admin-staff-search"
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Search by staff name, ID or email…"
                    onSubmit={applyFilters}
                  />
                </View>
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="admin-staff-role-filter"
                      label="Role"
                      value={roleFilter}
                      options={[
                        {value: '', label: 'All Roles'},
                        ...roleOptions,
                      ]}
                      onChange={setRoleFilter}
                      placeholder="All Roles"
                    />
                  </View>
                  <View style={styles.filterField}>
                    <SchoolersDropdown
                      testID="admin-staff-attendance-filter"
                      label="Attendance Status"
                      value={attendanceFilter}
                      options={[
                        {value: '', label: 'All Status'},
                        ...STAFF_ATTENDANCE_STATUS_OPTIONS.map(status => ({
                          value: status,
                          label: status,
                        })),
                      ]}
                      onChange={setAttendanceFilter}
                      placeholder="All Status"
                    />
                  </View>
                </View>
                <SchoolersDatePicker
                  testID="admin-staff-attendance-date-filter"
                  label="Attendance Date"
                  value={attendanceDate || null}
                  onChange={value => setAttendanceDate(value ?? todayIso())}
                  placeholder="Select attendance date"
                />
                <View style={[styles.filterRow, {gap: spacing.space2}]}>
                  <SchoolersButton
                    testID="admin-staff-apply-filters"
                    label="Apply Filters"
                    variant="primary"
                    size="compact"
                    onPress={applyFilters}
                    style={styles.footerButton}
                  />
                  <SchoolersButton
                    testID="admin-staff-clear-filters"
                    label="Clear Filters"
                    variant="subtle"
                    size="compact"
                    onPress={clearFilters}
                    style={styles.footerButton}
                  />
                </View>
              </View>
            </SchoolersCard>

            <SchoolersCard
              testID="admin-staff-list"
              style={styles.panel}
              title={`Staff Members (${filteredStaff.length})`}
              headerRight={
                filteredStaff.length > 0 ? (
                  <SchoolersButton
                    testID="admin-staff-mark-all"
                    label={markingAll ? 'Saving…' : 'Mark All Present'}
                    variant="outline"
                    size="compact"
                    leftIcon={
                      <CheckCircle2 size={14} color={colors.primary} />
                    }
                    loading={markingAll}
                    disabled={markAllDisabled}
                    onPress={openMarkAll}
                  />
                ) : undefined
              }>
              {!filteredStaff.length ? (
                <SchoolersEmptyState
                  testID="admin-staff-empty"
                  icon={<Users size={26} color={colors.primary} />}
                  title={
                    allStaff.length
                      ? 'No staff members match your search or filters.'
                      : 'No staff members yet.'
                  }
                  description={
                    allStaff.length
                      ? 'Try adjusting the search or filters.'
                      : 'Add your first staff member to get started.'
                  }
                  actionLabel="Add Staff"
                  onAction={openAdd}
                />
              ) : (
                <View style={{gap: spacing.space3}}>
                  <View style={{gap: spacing.space2}}>
                    {pageItems.map(person => {
                      const staffId = staffIdOf(person);
                      const status = statuses[staffId] || 'Present';
                      const roleLabel = staffRoleLabel(person);
                      const isSavingRow = savingId === staffId;
                      const manageable = canManageStaffRow(
                        canAssignSubAdmin,
                        person,
                      );
                      const presentSelected = status === 'Present';
                      const absentSelected = status === 'Absent';
                      return (
                        <View
                          key={staffId}
                          testID={`admin-staff-card-${staffId}`}
                          style={[
                            styles.staffCard,
                            {
                              borderColor: colors.borderSoft,
                              borderRadius: radii.md,
                              padding: spacing.space3,
                            },
                          ]}>
                          <View
                            style={[styles.cardHeader, {gap: spacing.space2}]}>
                            <SchoolersAvatar name={person.name} size={44} />
                            <View style={styles.cardHeaderText}>
                              <Text
                                style={[
                                  styles.staffName,
                                  {
                                    color: colors.text,
                                    fontSize: typography.sizes.sm,
                                  },
                                ]}>
                                {person.name}
                              </Text>
                              <Text
                                style={[
                                  styles.staffIdText,
                                  {color: colors.textMuted},
                                ]}>
                                {staffIdLabel(staffId)}
                              </Text>
                            </View>
                            <SchoolersBadge
                              label={roleLabel}
                              tone={staffRoleTone(roleLabel)}
                              size="sm"
                            />
                          </View>

                          <View
                            style={[
                              styles.attendanceControlRow,
                              {gap: spacing.space2, marginTop: spacing.space2},
                            ]}>
                            <Text
                              style={{
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                                fontWeight: typography.weights.semibold,
                              }}>
                              Attendance
                            </Text>
                            <Pressable
                              testID={`admin-staff-attendance-present-${staffId}`}
                              accessibilityRole="button"
                              accessibilityLabel={`Mark ${person.name} Present`}
                              accessibilityState={{
                                selected: presentSelected,
                                disabled: isSavingRow,
                              }}
                              disabled={isSavingRow}
                              onPress={() =>
                                void toggleAttendance('Present', staffId)
                              }
                              style={[
                                styles.attendanceToggle,
                                {
                                  borderColor: presentSelected
                                    ? colors.success
                                    : colors.borderSoft,
                                  borderRadius: radii.md,
                                  backgroundColor: presentSelected
                                    ? colors.successLight
                                    : colors.surfaceRaised,
                                  opacity: isSavingRow ? 0.5 : 1,
                                },
                              ]}>
                              <CheckCircle2
                                size={12}
                                color={
                                  presentSelected
                                    ? colors.successDark
                                    : colors.textMuted
                                }
                              />
                              <Text
                                style={{
                                  color: presentSelected
                                    ? colors.successDark
                                    : colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  fontWeight: typography.weights.semibold,
                                }}>
                                Present
                              </Text>
                            </Pressable>
                            <Pressable
                              testID={`admin-staff-attendance-absent-${staffId}`}
                              accessibilityRole="button"
                              accessibilityLabel={`Mark ${person.name} Absent`}
                              accessibilityState={{
                                selected: absentSelected,
                                disabled: isSavingRow,
                              }}
                              disabled={isSavingRow}
                              onPress={() =>
                                void toggleAttendance('Absent', staffId)
                              }
                              style={[
                                styles.attendanceToggle,
                                {
                                  borderColor: absentSelected
                                    ? colors.danger
                                    : colors.borderSoft,
                                  borderRadius: radii.md,
                                  backgroundColor: absentSelected
                                    ? colors.errorLight
                                    : colors.surfaceRaised,
                                  opacity: isSavingRow ? 0.5 : 1,
                                },
                              ]}>
                              <XCircle
                                size={12}
                                color={
                                  absentSelected
                                    ? colors.errorDark
                                    : colors.textMuted
                                }
                              />
                              <Text
                                style={{
                                  color: absentSelected
                                    ? colors.errorDark
                                    : colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                  fontWeight: typography.weights.semibold,
                                }}>
                                Absent
                              </Text>
                            </Pressable>
                          </View>

                          <View
                            style={[
                              styles.contactRow,
                              {gap: spacing.space1, marginTop: spacing.space2},
                            ]}>
                            <Mail size={14} color={colors.textMuted} />
                            <Text
                              testID={`admin-staff-email-${staffId}`}
                              style={{
                                color: person.email
                                  ? colors.text
                                  : colors.textSubtle,
                                fontSize: typography.sizes.meta,
                                flex: 1,
                              }}>
                              {person.email || '— Not provided'}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.actionsRow,
                              {gap: spacing.space2, marginTop: spacing.space3},
                            ]}>
                            <SchoolersButton
                              testID={`admin-staff-view-${staffId}`}
                              label="View"
                              variant="outline"
                              size="compact"
                              leftIcon={<Eye size={13} color={colors.primary} />}
                              onPress={() => setDrawerStaffId(staffId)}
                              style={styles.footerButton}
                            />
                            {manageable ? (
                              <>
                                <SchoolersButton
                                  testID={`admin-staff-edit-${staffId}`}
                                  label="Edit"
                                  variant="subtle"
                                  size="compact"
                                  leftIcon={
                                    <Pencil size={13} color={colors.primary} />
                                  }
                                  onPress={() => openEdit(person)}
                                  style={styles.footerButton}
                                />
                                <SchoolersButton
                                  testID={`admin-staff-remove-${staffId}`}
                                  label="Remove"
                                  variant="subtle"
                                  size="compact"
                                  leftIcon={
                                    <Trash2 size={13} color={colors.danger} />
                                  }
                                  onPress={() => openRemove(staffId)}
                                  style={styles.footerButton}
                                />
                              </>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  <Text
                    testID="admin-staff-range"
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                      textAlign: 'center',
                      marginTop: spacing.space1,
                    }}>
                    Showing {filteredStaff.length ? pageStart + 1 : 0}–
                    {Math.min(pageStart + pageSize, filteredStaff.length)} of{' '}
                    {filteredStaff.length} staff members
                  </Text>
                  <View style={styles.paginationRow}>
                    <SchoolersPagination
                      testID="admin-staff-pagination"
                      page={currentPage}
                      totalPages={totalPages}
                      onChange={setPage}
                    />
                    <SchoolersDropdown
                      testID="admin-staff-page-size"
                      label="Page size"
                      value={String(pageSize)}
                      options={STAFF_PAGE_SIZE_OPTIONS}
                      onChange={value => {
                        setPageSize(Number(value));
                        setPage(1);
                      }}
                      placeholder="10 per page"
                    />
                  </View>
                </View>
              )}
            </SchoolersCard>
          </>
        )}
      </ScrollView>

      <StaffViewSheet
        visible={drawerStaffId != null}
        staff={drawerStaff}
        staffId={drawerStaffId}
        history={drawerHistory}
        historyLoading={drawerStaffId != null && historyQuery.isLoading}
        historyError={historyError}
        appliedDate={applied.date}
        currentStatus={drawerCurrentStatus}
        saving={savingId === drawerStaffId}
        canEdit={canManageDrawer}
        onClose={() => setDrawerStaffId(null)}
        onEdit={openEdit}
        onMark={status => {
          if (drawerStaffId != null) {
            void toggleAttendance(status, drawerStaffId);
          }
        }}
      />

      {formState ? (
        <StaffFormSheet
          key={
            formState.mode === 'edit'
              ? `edit-${staffIdOf(formState.staff)}`
              : 'add'
          }
          mode={formState.mode}
          staff={formState.mode === 'edit' ? formState.staff : null}
          canAssignSubAdmin={canAssignSubAdmin}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      ) : null}

      <SchoolersConfirmationDialog
        visible={markAllOpen}
        title="Mark all present"
        message={`Mark all ${allStaff.length} staff members as Present for ${formatStaffDateReadable(
          applied.date,
        )}? This cannot be undone.`}
        confirmLabel="Mark All Present"
        cancelLabel="Cancel"
        loading={markingAll}
        error={markAllError}
        errorTestID="admin-staff-mark-all-error"
        onConfirm={() => void handleMarkAllPresent()}
        onCancel={() => {
          if (!markingAll) {
            setMarkAllOpen(false);
            setMarkAllError(null);
          }
        }}
        testID="admin-staff-mark-all-dialog"
      />

      <SchoolersConfirmationDialog
        visible={removeId != null}
        title="Remove staff member"
        message="Are you sure you want to remove this staff member? This action cannot be undone."
        confirmLabel="Remove"
        cancelLabel="Cancel"
        tone="danger"
        loading={deleteStaffMutation.isPending}
        error={
          deleteStaffMutation.isError
            ? apiErrorMessage(deleteStaffMutation.error)
            : null
        }
        errorTestID="admin-staff-remove-error"
        onConfirm={() => void handleRemove()}
        onCancel={() => {
          if (!deleteStaffMutation.isPending) {
            setRemoveId(null);
            deleteStaffMutation.reset();
          }
        }}
        testID="admin-staff-remove-dialog"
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
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  headerLeft: {flexShrink: 1},
  headerTitle: {fontWeight: '700'},
  headerSubtitle: {lineHeight: 19},
  countRow: {flexDirection: 'row', alignItems: 'center'},
  dateRow: {flexDirection: 'row', alignItems: 'center'},
  loader: {marginTop: 12},
  summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16},
  summaryCard: {flexGrow: 1, flexBasis: 150},
  statValue: {fontWeight: '700', fontSize: 28},
  panel: {marginBottom: 16},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  footerButton: {flex: 1},
  staffCard: {borderWidth: 1},
  cardHeader: {flexDirection: 'row', alignItems: 'center'},
  cardHeaderText: {flex: 1, gap: 2},
  staffName: {fontWeight: '700'},
  staffIdText: {fontSize: 12},
  attendanceControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  attendanceToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  contactRow: {flexDirection: 'row', alignItems: 'center'},
  actionsRow: {flexDirection: 'row'},
  paginationRow: {gap: 8, marginTop: 4},
});
