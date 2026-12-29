/**
 * Admin holidays screen — calendar grid + grouped list + add/edit form with
 * conflict checking. Mirrors `schoolers_frontend/src/pages/admin/AdminHolidays.jsx`.
 */

import React, {useMemo, useRef, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {ChevronLeft, ChevronRight, Clock, Plus} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {getSessionVersion} from '@/core/auth/session';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersConfirmationDialog,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersInput,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {
  academicsTodayIso,
  buildMonthGrid,
  formatHolidayLength,
  formatHolidayRangeWithDays,
  groupHolidayRows,
  holidayDateMap,
  holidayCategoryEmoji,
  holidayCategoryLabel,
  holidayCategoryTone,
  holidayStatus,
  groupsOverlappingYear,
  monthTitle,
  shiftMonth,
  summarizeHolidays,
  HOLIDAY_CATEGORIES,
} from '@/features/academics/utils';
import {
  useAcademicYears,
  useCreateHoliday,
  useDeleteHoliday,
  useHolidays,
  useHolidayConflicts,
  useUpdateHoliday,
} from '@/features/academics/hooks';
import type {HolidayConflicts, HolidayGroup} from '@/features/academics/types';

const CATEGORY_OPTIONS = HOLIDAY_CATEGORIES.map(category => ({
  value: category.value,
  label: category.label,
}));

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface HolidayFormPayload {
  occasion: string;
  holiday_date: string;
  end_date: string;
  category: string;
  description?: string;
}

interface PendingConflict {
  result: HolidayConflicts;
  payload: HolidayFormPayload;
  editingId: number | null;
  sessionId: number;
  sessionVersion: number;
}

function conflictCount(result: HolidayConflicts): number {
  return (
    (result.holidays?.length ?? 0) +
    (result.academic_events?.length ?? 0) +
    (result.examination_sessions?.length ?? 0)
  );
}

export function AdminHolidaysScreen(): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  const todayIso = academicsTodayIso();
  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [occasion, setOccasion] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('other');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [removeAnchorId, setRemoveAnchorId] = useState<number | null>(null);
  const [pendingConflict, setPendingConflict] = useState<PendingConflict | null>(null);
  const formSessionRef = useRef(0);
  const savingRef = useRef(false);

  const holidaysQuery = useHolidays();
  const yearsQuery = useAcademicYears();
  const createHoliday = useCreateHoliday();
  const updateHoliday = useUpdateHoliday();
  const deleteHoliday = useDeleteHoliday();
  const conflictsMutation = useHolidayConflicts();

  const holidays = useMemo(() => holidaysQuery.data ?? [], [holidaysQuery.data]);
  const years = useMemo(() => yearsQuery.data ?? [], [yearsQuery.data]);

  const activeYear = useMemo(
    () => years.find(year => year.is_active) ?? years[0] ?? null,
    [years],
  );

  const groups = useMemo(() => groupHolidayRows(holidays), [holidays]);
  const scopedGroups = useMemo(
    () => groupsOverlappingYear(groups, activeYear),
    [groups, activeYear],
  );
  const summary = useMemo(
    () => summarizeHolidays(groups, todayIso, activeYear),
    [groups, todayIso, activeYear],
  );
  const dateMap = useMemo(() => holidayDateMap(groups), [groups]);
  const grid = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, todayIso),
    [viewYear, viewMonth, todayIso],
  );

  const monthHolidayCount = useMemo(
    () => grid.filter(cell => cell.inMonth && dateMap.has(cell.iso)).length,
    [grid, dateMap],
  );

  const resetHolidayForm = () => {
    formSessionRef.current += 1;
    savingRef.current = false;
    setFormOpen(false);
    setEditingId(null);
    setOccasion('');
    setHolidayDate('');
    setEndDate('');
    setCategory('other');
    setDescription('');
    setFormError(null);
    setPendingConflict(null);
    createHoliday.reset();
    updateHoliday.reset();
    conflictsMutation.reset();
  };

  const closeForm = () => {
    // Backdrop, Close and Android Back all reach here. Cancel stays available
    // during the read-only conflict lookup so a pending attempt is invalidated.
    if (savingRef.current || createHoliday.isPending || updateHoliday.isPending) {
      return;
    }
    resetHolidayForm();
  };

  const beginHolidayForm = () => {
    formSessionRef.current += 1;
    savingRef.current = false;
    setPendingConflict(null);
    setFormError(null);
    createHoliday.reset();
    updateHoliday.reset();
    conflictsMutation.reset();
  };

  const openCreate = () => {
    beginHolidayForm();
    setEditingId(null);
    setOccasion('');
    setHolidayDate('');
    setEndDate('');
    setCategory('other');
    setDescription('');
    setFormOpen(true);
  };

  const openEdit = (group: HolidayGroup) => {
    beginHolidayForm();
    setEditingId(group.anchor_id);
    setOccasion(group.occasion);
    setHolidayDate(group.start);
    setEndDate(group.end);
    setCategory(group.category || 'other');
    setDescription(group.description || '');
    setFormOpen(true);
  };

  const isAttemptCurrent = (sessionId: number, sessionVersion: number) =>
    formSessionRef.current === sessionId &&
    getSessionVersion() === sessionVersion;

  const submitHoliday = async (
    payload: HolidayFormPayload,
    targetEditingId: number | null,
    sessionId: number,
    sessionVersion: number,
  ) => {
    // Bind the write to the account/session and form that initiated the check.
    if (!isAttemptCurrent(sessionId, sessionVersion)) return;
    savingRef.current = true;
    try {
      if (targetEditingId != null) {
        await updateHoliday.mutateAsync({id: targetEditingId, payload});
      } else {
        await createHoliday.mutateAsync(payload);
      }
      if (!isAttemptCurrent(sessionId, sessionVersion)) return;
      resetHolidayForm();
    } catch (err) {
      if (!isAttemptCurrent(sessionId, sessionVersion)) return;
      setFormError(apiErrorMessage(err));
    } finally {
      if (formSessionRef.current === sessionId) {
        savingRef.current = false;
      }
    }
  };

  const handleSave = async () => {
    const trimmedOccasion = occasion.trim();
    if (!trimmedOccasion || !holidayDate) return;
    const payload: HolidayFormPayload = {
      occasion: trimmedOccasion,
      holiday_date: holidayDate,
      end_date: endDate || holidayDate,
      category,
      description: description.trim() || undefined,
    };
    const targetEditingId = editingId;
    const sessionId = formSessionRef.current;
    const sessionVersion = getSessionVersion();
    setFormError(null);
    try {
      const result = await conflictsMutation.mutateAsync({
        start_date: payload.holiday_date,
        end_date: payload.end_date,
        exclude_holiday_id: targetEditingId ?? undefined,
      });
      if (!isAttemptCurrent(sessionId, sessionVersion)) return;
      if (conflictCount(result) > 0) {
        setPendingConflict({
          result,
          payload,
          editingId: targetEditingId,
          sessionId,
          sessionVersion,
        });
        return;
      }
      await submitHoliday(payload, targetEditingId, sessionId, sessionVersion);
    } catch (err) {
      if (!isAttemptCurrent(sessionId, sessionVersion)) return;
      setFormError(apiErrorMessage(err));
    }
  };

  const handleRemove = async () => {
    if (removeAnchorId == null) return;
    try {
      await deleteHoliday.mutateAsync(removeAnchorId);
      setRemoveAnchorId(null);
      deleteHoliday.reset();
    } catch {
      // shown inside the open confirmation dialog
    }
  };

  const removeGroup = useMemo(
    () =>
      removeAnchorId == null
        ? null
        : groups.find(group => group.anchor_id === removeAnchorId) ?? null,
    [removeAnchorId, groups],
  );

  if (holidaysQuery.isLoading) {
    return (
      <View
        style={[styles.centered, {backgroundColor: colors.surface}]}
        testID="admin-holidays-loading">
        <SchoolersLoader />
      </View>
    );
  }

  if (holidaysQuery.isError) {
    return (
      <View style={[styles.centered, {backgroundColor: colors.surface, padding: spacing.space4}]}>
        <SchoolersErrorState
          title="Could not load holidays"
          message={apiErrorMessage(holidaysQuery.error)}
          onRetry={() => holidaysQuery.refetch()}
          testID="admin-holidays-error"
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        padding: spacing.space4,
        paddingBottom: spacing.space8,
        backgroundColor: colors.surface,
      }}
      keyboardShouldPersistTaps="handled"
      testID="admin-holidays-screen">
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text
            style={[
              styles.pageTitle,
              {color: colors.text, fontSize: typography.sizes.pageTitle},
            ]}>
            Holiday Calendar
          </Text>
          <Text style={[styles.pageSubtitle, {color: colors.textMuted}]}>
            Plan school closures, breaks and events.
          </Text>
        </View>
        <SchoolersButton
          testID="admin-holidays-add"
          label="Add Holiday"
          variant="primary"
          size="compact"
          leftIcon={<Plus size={15} color={colors.white} />}
          onPress={openCreate}
        />
      </View>

      {/* Summary cards */}
      <View style={[styles.summaryRow, {gap: spacing.space2}]}>
        <View
          testID="admin-holidays-kpi-total"
          style={[
            styles.kpiCard,
            {backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft},
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>Holidays</Text>
          <Text style={[styles.kpiValue, {color: colors.text}]}>
            {summary.totalHolidays}
          </Text>
        </View>
        <View
          testID="admin-holidays-kpi-upcoming"
          style={[
            styles.kpiCard,
            {backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft},
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>Upcoming</Text>
          <Text style={[styles.kpiValue, {color: colors.success}]}>
            {summary.upcomingHolidays}
          </Text>
        </View>
        <View
          testID="admin-holidays-kpi-days"
          style={[
            styles.kpiCard,
            {backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft},
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>Days off</Text>
          <Text style={[styles.kpiValue, {color: colors.warning}]}>
            {summary.totalDaysOff}
          </Text>
        </View>
      </View>

      {/* Next holiday banner */}
      {summary.nextHoliday ? (
        <View
          testID="admin-holidays-next"
          style={[
            styles.nextBanner,
            {backgroundColor: colors.primaryLight, borderColor: colors.borderSoft},
          ]}>
          <Clock size={18} color={colors.primary} />
          <View style={styles.nextText}>
            <Text style={[styles.nextTitle, {color: colors.text}]}>
              {summary.nextHoliday.occasion}
            </Text>
            <Text style={[styles.nextMeta, {color: colors.textMuted}]}>
              {formatHolidayRangeWithDays(summary.nextHoliday.start, summary.nextHoliday.end)}
              {' · '}
              {formatHolidayLength(summary.nextHoliday.days)}
              {summary.daysUntilNext ? ` · ${summary.daysUntilNext}` : ''}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Calendar */}
      <SchoolersCard
        style={styles.sectionCard}
        title={monthTitle(viewYear, viewMonth)}
        subtitle={`${monthHolidayCount} holiday day${monthHolidayCount === 1 ? '' : 's'} this month`}>
        <View style={styles.calendarNav}>
          <TouchableOpacity
            testID="admin-holidays-calendar-prev"
            accessibilityLabel="Previous month"
            style={styles.calendarNavButton}
            onPress={() => {
              const next = shiftMonth(viewYear, viewMonth, -1);
              setViewYear(next.year);
              setViewMonth(next.monthIndex);
            }}>
            <ChevronLeft size={18} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            testID="admin-holidays-calendar-today"
            onPress={() => {
              const now = new Date();
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
            }}>
            <Text style={[styles.calendarTodayLabel, {color: colors.primary}]}>
              Today
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="admin-holidays-calendar-next"
            accessibilityLabel="Next month"
            style={styles.calendarNavButton}
            onPress={() => {
              const next = shiftMonth(viewYear, viewMonth, 1);
              setViewYear(next.year);
              setViewMonth(next.monthIndex);
            }}>
            <ChevronRight size={18} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.weekHeaderRow}>
          {WEEKDAY_HEADERS.map(day => (
            <Text key={day} style={[styles.weekHeader, {color: colors.textMuted}]}>
              {day}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {grid.map(cell => {
            const group = dateMap.get(cell.iso);
            const tone = group ? holidayCategoryTone(group.category) : null;
            return (
              <TouchableOpacity
                key={cell.iso}
                testID={`admin-holidays-day-${cell.iso}`}
                disabled={!group}
                onPress={() => group && openEdit(group)}
                style={[
                  styles.dayCell,
                  {borderRadius: radii.sm},
                  !cell.inMonth && styles.dayOutside,
                  cell.isWeekend && styles.dayWeekend,
                  cell.isToday && {borderColor: colors.primary, borderWidth: 1},
                  group && {
                    backgroundColor:
                      tone === 'vacation'
                        ? colors.primaryLight
                        : colors.primaryLight,
                  },
                ]}>
                <Text
                  style={[
                    styles.dayNumber,
                    {color: cell.inMonth ? colors.text : colors.textMuted},
                  ]}>
                  {cell.day}
                </Text>
                {group ? (
                  <Text numberOfLines={1} style={styles.dayEmoji}>
                    {holidayCategoryEmoji(group.category)}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </SchoolersCard>

      {/* Holiday list */}
      <SchoolersCard
        style={styles.sectionCard}
        title="Holiday List"
        subtitle={
          scopedGroups.length === 1
            ? '1 holiday in the active year'
            : `${scopedGroups.length} holidays in the active year`
        }
        testID="admin-holidays-list">
        {yearsQuery.isLoading ? (
          <Text
            testID="admin-holidays-years-loading"
            style={[styles.yearWarning, {color: colors.textMuted}]}>
            Loading academic years; showing all holidays.
          </Text>
        ) : yearsQuery.isError ? (
          <Text style={[styles.yearWarning, {color: colors.warning}]}>
            Academic years could not be loaded; showing all holidays.
          </Text>
        ) : null}
        {!scopedGroups.length ? (
          <SchoolersEmptyState
            icon={<Clock size={26} color={colors.primary} />}
            title="No holidays yet"
            description="Add your first holiday so teachers and parents can plan around it."
            actionLabel="Add Holiday"
            onAction={openCreate}
            testID="admin-holidays-empty"
          />
        ) : (
          <View style={{gap: spacing.space2}}>
            {scopedGroups.map(group => {
              const status = holidayStatus(group.start, group.end, todayIso);
              return (
                <View
                  key={group.anchor_id}
                  testID={`admin-holidays-group-${group.anchor_id}`}
                  style={[
                    styles.groupCard,
                    {backgroundColor: colors.surface, borderColor: colors.borderSoft},
                  ]}>
                  <View style={styles.groupTop}>
                    <Text style={[styles.groupEmoji, {fontSize: 20}]}>
                      {holidayCategoryEmoji(group.category)}
                    </Text>
                    <View style={styles.groupMain}>
                      <Text style={[styles.groupOccasion, {color: colors.text}]}>
                        {group.occasion}
                      </Text>
                      <Text style={[styles.groupDates, {color: colors.textMuted}]}>
                        {formatHolidayRangeWithDays(group.start, group.end)}
                        {' · '}
                        {formatHolidayLength(group.days)}
                      </Text>
                      {group.description ? (
                        <Text style={[styles.groupDescription, {color: colors.textMuted}]}>
                          {group.description}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.groupBadges}>
                      <SchoolersBadge
                        label={holidayCategoryLabel(group.category)}
                        tone="neutral"
                        size="sm"
                      />
                      <SchoolersBadge
                        label={status === 'ongoing' ? 'Ongoing' : status === 'past' ? 'Past' : 'Upcoming'}
                        tone={status === 'ongoing' ? 'success' : status === 'past' ? 'neutral' : 'info'}
                        size="sm"
                      />
                    </View>
                  </View>
                  <View style={styles.groupActions}>
                    <SchoolersButton
                      testID={`admin-holidays-edit-${group.anchor_id}`}
                      label="Edit"
                      variant="outline"
                      size="compact"
                      onPress={() => openEdit(group)}
                    />
                    <SchoolersButton
                      testID={`admin-holidays-remove-${group.anchor_id}`}
                      label="Remove"
                      variant="outline"
                      size="compact"
                      onPress={() => {
                        deleteHoliday.reset();
                        setRemoveAnchorId(group.anchor_id);
                      }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </SchoolersCard>

      {/* Form sheet */}
      <SchoolersBottomSheet
        visible={formOpen}
        onClose={closeForm}
        title={editingId != null ? 'Edit Holiday' : 'Add Holiday'}
        subtitle={
          editingId != null
            ? 'Update the occasion, dates or category.'
            : 'New holiday dates are checked against existing entries.'
        }
        testID="admin-holidays-form-sheet">
        {formError ? (
          <FormBanner
            testID="admin-holidays-form-error"
            tone="error"
            message={formError}
          />
        ) : null}
        <View style={{gap: spacing.space3}}>
          <SchoolersInput
            testID="admin-holidays-occasion-input"
            label="Occasion"
            required
            value={occasion}
            onChangeText={setOccasion}
            placeholder="e.g. Winter Break"
          />
          <SchoolersInput
            testID="admin-holidays-start-input"
            label="Start date"
            required
            value={holidayDate}
            onChangeText={setHolidayDate}
            placeholder="YYYY-MM-DD"
            hint="Calendar date in the school's local timezone."
          />
          <SchoolersInput
            testID="admin-holidays-end-input"
            label="End date"
            value={endDate}
            onChangeText={setEndDate}
            placeholder="YYYY-MM-DD (same as start if single day)"
          />
          <SchoolersDropdown
            testID="admin-holidays-category-input"
            label="Category"
            value={category}
            options={CATEGORY_OPTIONS}
            onChange={value => setCategory(value || 'other')}
            placeholder="Select a category"
          />
          <SchoolersInput
            testID="admin-holidays-description-input"
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="Optional note for staff and parents"
            multiline
          />
          <View style={styles.sheetActions}>
            <SchoolersButton
              label="Cancel"
              variant="outline"
              onPress={closeForm}
              disabled={createHoliday.isPending || updateHoliday.isPending}
            />
            <SchoolersButton
              testID="admin-holidays-form-save"
              label={editingId != null ? 'Save Changes' : 'Add Holiday'}
              variant="primary"
              onPress={() => void handleSave()}
              loading={
                createHoliday.isPending ||
                updateHoliday.isPending ||
                conflictsMutation.isPending
              }
            />
          </View>
        </View>
      </SchoolersBottomSheet>

      {/* Conflict confirmation */}
      <SchoolersConfirmationDialog
        visible={pendingConflict != null}
        title="Date conflicts found"
        message={
          pendingConflict
            ? `This period overlaps ${conflictCount(pendingConflict.result)} existing entr${
                conflictCount(pendingConflict.result) === 1 ? 'y' : 'ies'
              }. Save anyway?`
            : ''
        }
        confirmLabel="Save anyway"
        cancelLabel="Review dates"
        tone="danger"
        loading={createHoliday.isPending || updateHoliday.isPending}
        onConfirm={() => {
          const pending = pendingConflict;
          setPendingConflict(null);
          if (!pending) return;
          void submitHoliday(
            pending.payload,
            pending.editingId,
            pending.sessionId,
            pending.sessionVersion,
          );
        }}
        onCancel={() => setPendingConflict(null)}
        testID="admin-holidays-conflict-confirm"
      />

      {/* Remove confirmation */}
      <SchoolersConfirmationDialog
        visible={removeAnchorId != null}
        title="Remove holiday"
        message={
          removeGroup
            ? `Remove "${removeGroup.occasion}" (${formatHolidayLength(removeGroup.days)})? All days in the range will be freed.`
            : 'Remove this holiday?'
        }
        confirmLabel="Remove"
        cancelLabel="Cancel"
        tone="danger"
        loading={deleteHoliday.isPending}
        error={
          deleteHoliday.isError ? apiErrorMessage(deleteHoliday.error) : null
        }
        errorTestID="admin-holidays-delete-error"
        onConfirm={() => void handleRemove()}
        onCancel={() => {
          setRemoveAnchorId(null);
          deleteHoliday.reset();
        }}
        testID="admin-holidays-remove-confirm"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1},
  centered: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerText: {flex: 1, marginRight: 12},
  pageTitle: {fontWeight: '700'},
  pageSubtitle: {fontSize: 13, marginTop: 2},
  summaryRow: {flexDirection: 'row', marginBottom: 16},
  kpiCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  kpiLabel: {fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5},
  kpiValue: {fontSize: 24, fontWeight: '700', marginTop: 4},
  nextBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  nextText: {flex: 1},
  nextTitle: {fontWeight: '600', fontSize: 14},
  nextMeta: {fontSize: 12, marginTop: 2},
  sectionCard: {marginBottom: 16},
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  calendarNavButton: {padding: 6},
  calendarTodayLabel: {fontSize: 13, fontWeight: '600'},
  weekHeaderRow: {flexDirection: 'row'},
  weekHeader: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    paddingBottom: 6,
  },
  grid: {flexDirection: 'row', flexWrap: 'wrap'},
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOutside: {opacity: 0.35},
  dayWeekend: {backgroundColor: 'rgba(0,0,0,0.03)'},
  dayNumber: {fontSize: 12},
  dayEmoji: {fontSize: 9},
  yearWarning: {fontSize: 12, marginBottom: 8},
  groupCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  groupTop: {flexDirection: 'row', alignItems: 'flex-start'},
  groupEmoji: {marginRight: 10},
  groupMain: {flex: 1},
  groupOccasion: {fontWeight: '600', fontSize: 14},
  groupDates: {fontSize: 12, marginTop: 2},
  groupDescription: {fontSize: 12, marginTop: 4},
  groupBadges: {alignItems: 'flex-end', gap: 4},
  groupActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
  },
  inlineError: {fontSize: 12, marginTop: 8},
  sheetActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
});

export default AdminHolidaysScreen;
