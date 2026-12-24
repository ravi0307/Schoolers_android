import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  RefreshCw,
  Users,
  XCircle,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersInput,
  SchoolersLoader,
  getInitials,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {formatClock, formatDate, todayIso} from '@/shared/format';
import {
  useMarkStaffAttendance,
  useStaffAttendance,
  useStaffList,
} from '../hooks';
import type {
  StaffAttendanceRecord,
  StaffRecord,
} from '../types';
import {ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUS_TONES} from '../utils';

type StaffStatus = 'Present' | 'Absent' | 'On leave' | 'Half day';

const STAFF_STATUSES: StaffStatus[] = [
  'Present',
  'Absent',
  'On leave',
  'Half day',
];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

interface StaffEditDraft {
  status: StaffStatus;
  checkIn: string;
  checkOut: string;
  remarks: string;
}

interface Notice {
  tone: FormBannerTone;
  message: string;
}

const EMPTY_STAFF: StaffRecord[] = [];
const EMPTY_STAFF_ATTENDANCE: StaffAttendanceRecord[] = [];

function asStaffStatus(value: string | null | undefined): StaffStatus {
  const normalized = String(value ?? '').trim().toLowerCase();
  const match = STAFF_STATUSES.find(
    status => status.toLowerCase() === normalized,
  );
  return match ?? 'Present';
}

function emptyDraft(): StaffEditDraft {
  return {status: 'Present', checkIn: '', checkOut: '', remarks: ''};
}

function timeInputValue(value: string | null | undefined): string {
  if (!value) return '';
  const text = String(value).trim();
  const match = /^(\d{1,2}):(\d{2})/.exec(text);
  if (!match) return text;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function staffStatusBucket(
  status: string,
): 'present' | 'absent' | 'leave' | 'halfDay' | 'other' {
  const value = status.trim().toLowerCase();
  if (value === 'present') return 'present';
  if (value === 'absent') return 'absent';
  if (value === 'on leave' || value === 'on_leave' || value === 'leave') {
    return 'leave';
  }
  if (value === 'half day' || value === 'half_day' || value === 'halfday') {
    return 'halfDay';
  }
  return 'other';
}

export function AdminAttendanceScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();
  const todayKey = todayIso();

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);
  const [draft, setDraft] = useState<StaffEditDraft>(emptyDraft);
  const [editError, setEditError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);

  const staffListQuery = useStaffList();
  const attendanceParams = useMemo(
    () => ({date_from: selectedDate, date_to: selectedDate}),
    [selectedDate],
  );
  const attendanceQuery = useStaffAttendance(attendanceParams);
  const markMutation = useMarkStaffAttendance();

  const staffList = staffListQuery.data ?? EMPTY_STAFF;
  const activeStaff = useMemo(
    () => staffList.filter(staff => staff.is_active),
    [staffList],
  );
  const attendanceRows = attendanceQuery.data ?? EMPTY_STAFF_ATTENDANCE;

  const attendanceMap = useMemo(() => {
    const map = new Map<number, StaffAttendanceRecord>();
    for (const record of attendanceRows) {
      map.set(record.staff_id, record);
    }
    return map;
  }, [attendanceRows]);

  useEffect(() => {
    setEditingStaffId(null);
    setDraft(emptyDraft());
    setEditError(null);
    setNotice(null);
  }, [selectedDate]);

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    let halfDay = 0;
    let marked = 0;
    for (const staff of activeStaff) {
      const record = attendanceMap.get(staff.staff_id);
      if (!record) continue;
      marked += 1;
      const bucket = staffStatusBucket(String(record.status || ''));
      if (bucket === 'present') present += 1;
      else if (bucket === 'absent') absent += 1;
      else if (bucket === 'leave') leave += 1;
      else if (bucket === 'halfDay') halfDay += 1;
    }
    return {
      total: activeStaff.length,
      marked,
      present,
      absent,
      leave,
      halfDay,
      unmarked: Math.max(0, activeStaff.length - marked),
    };
  }, [activeStaff, attendanceMap]);

  const openEditor = (
    staffId: number,
    record: StaffAttendanceRecord | undefined,
  ) => {
    setEditingStaffId(staffId);
    setEditError(null);
    setNotice(null);
    setDraft(
      record
        ? {
            status: asStaffStatus(record.status),
            checkIn: timeInputValue(record.check_in),
            checkOut: timeInputValue(record.check_out),
            remarks: record.remarks ?? '',
          }
        : emptyDraft(),
    );
  };

  const closeEditor = () => {
    setEditingStaffId(null);
    setDraft(emptyDraft());
    setEditError(null);
  };

  const saveStaffAttendance = async (staffId: number) => {
    if (saving) return;
    const checkIn = draft.checkIn.trim();
    const checkOut = draft.checkOut.trim();
    if (selectedDate > todayKey) {
      setEditError('Attendance cannot be marked for a future date.');
      return;
    }
    if (checkIn && !TIME_PATTERN.test(checkIn)) {
      setEditError('Check-in must use 24-hour HH:MM format, e.g. 08:30.');
      return;
    }
    if (checkOut && !TIME_PATTERN.test(checkOut)) {
      setEditError('Check-out must use 24-hour HH:MM format, e.g. 16:30.');
      return;
    }

    setEditError(null);
    setSaving(true);
    setNotice(null);
    try {
      await markMutation.mutateAsync({
        date: selectedDate,
        entries: [
          {
            staff_id: staffId,
            status: draft.status,
            check_in: checkIn || null,
            check_out: checkOut || null,
            remarks: draft.remarks.trim() || null,
          },
        ],
      });
      setEditingStaffId(null);
      setDraft(emptyDraft());
      setNotice({
        tone: 'success',
        message: `Staff attendance saved for ${formatDate(
          selectedDate,
          'MMM d, yyyy',
        )}.`,
      });
    } catch (err) {
      setEditError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const quickMarkPresent = async (staffId: number) => {
    if (saving) return;
    if (selectedDate > todayKey) {
      setNotice({
        tone: 'error',
        message: 'Attendance cannot be marked for a future date.',
      });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await markMutation.mutateAsync({
        date: selectedDate,
        entries: [
          {
            staff_id: staffId,
            status: 'Present',
            check_in: null,
            check_out: null,
            remarks: null,
          },
        ],
      });
      setNotice({tone: 'success', message: 'Marked present.'});
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    } finally {
      setSaving(false);
    }
  };

  const refresh = () => {
    void staffListQuery.refetch();
    void attendanceQuery.refetch();
  };

  const loading = staffListQuery.isLoading || attendanceQuery.isLoading;
  const hasError = staffListQuery.isError || attendanceQuery.isError;
  const dateLabel = formatDate(selectedDate, 'EEEE, MMMM d, yyyy');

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
              Staff Attendance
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
          Mark and manage staff attendance for your school.
        </Text>

        <View style={[styles.headerControls, {gap: spacing.space3}]}>
          <View style={styles.dateField}>
            <SchoolersDatePicker
              label="Date"
              value={selectedDate}
              onChange={value => {
                if (value) setSelectedDate(value);
              }}
              maxDate={todayKey}
            />
          </View>
          <Text
            style={[
              styles.dateHint,
              {
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                marginTop: spacing.space1,
              },
            ]}>
            Attendance can be recorded for today or an earlier date.
          </Text>
        </View>
      </View>

      {notice ? (
        <View style={{marginBottom: spacing.space3}}>
          <FormBanner
            testID="admin-attendance-notice"
            tone={notice.tone}
            message={notice.message}
          />
        </View>
      ) : null}

      {loading ? (
        <SchoolersLoader
          label="Loading staff attendance..."
          style={styles.spinner}
        />
      ) : hasError ? (
        <View style={{gap: spacing.space2}}>
          {staffListQuery.isError ? (
            <SchoolersErrorState
              title="Could not load staff"
              message={apiErrorMessage(staffListQuery.error)}
              onRetry={() => {
                void staffListQuery.refetch();
              }}
              retryLabel="Retry staff"
            />
          ) : null}
          {attendanceQuery.isError ? (
            <SchoolersErrorState
              title="Could not load staff attendance"
              message={apiErrorMessage(attendanceQuery.error)}
              onRetry={() => {
                void attendanceQuery.refetch();
              }}
              retryLabel="Retry attendance"
            />
          ) : null}
        </View>
      ) : (
        <>
          <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
            <SchoolersCard
              style={styles.summaryCard}
              title="Total Staff"
              subtitle="Active">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.primaryLight},
                ]}>
                <Users size={20} color={colors.primary} />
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
              title="Present"
              subtitle="Today">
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
                {summary.present}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Absent"
              subtitle="Today">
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
                {summary.absent}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="On Leave"
              subtitle="Today">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.warningSurface},
                ]}>
                <Calendar size={20} color={colors.warning} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.leave}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Half Day"
              subtitle="Today">
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.infoLight},
                ]}>
                <Clock size={20} color={colors.infoDark} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.halfDay}
              </Text>
            </SchoolersCard>
            <SchoolersCard
              style={styles.summaryCard}
              title="Unmarked"
              subtitle={`${summary.marked} of ${summary.total} marked`}>
              <View
                style={[
                  styles.statIcon,
                  {backgroundColor: colors.neutral100},
                ]}>
                <CalendarCheck2 size={20} color={colors.textMuted} />
              </View>
              <Text
                style={[
                  styles.statValue,
                  {color: colors.text, fontSize: typography.sizes.xxl},
                ]}>
                {summary.unmarked}
              </Text>
            </SchoolersCard>
          </View>

          <SchoolersCard
            style={styles.panel}
            title={`Staff Attendance – ${dateLabel}`}
            subtitle={`${summary.marked} of ${summary.total} staff marked`}>
            {activeStaff.length === 0 ? (
              <SchoolersEmptyState
                title="No active staff found"
                description="No active staff members are registered in this school."
              />
            ) : (
              <View style={{gap: spacing.space3}}>
                {activeStaff.map(staff => {
                  const record = attendanceMap.get(staff.staff_id);
                  const isEditing = editingStaffId === staff.staff_id;
                  const displayStatus = record
                    ? ATTENDANCE_STATUS_LABELS[record.status] ?? record.status
                    : 'Unmarked';
                  const displayTone = record
                    ? ATTENDANCE_STATUS_TONES[record.status] ?? 'neutral'
                    : 'neutral';
                  const roleLabel =
                    staff.role_title || staff.role || staff.person_type || 'Staff';
                  return (
                    <View
                      key={staff.staff_id}
                      testID={`staff-attendance-card-${staff.staff_id}`}
                      style={[
                        styles.staffCard,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.lg,
                          padding: spacing.space3,
                        },
                      ]}>
                      <View style={styles.staffHeader}>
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
                            {getInitials(staff.name || '?')}
                          </Text>
                        </View>
                        <View style={styles.staffInfo}>
                          <Text
                            style={[
                              styles.staffName,
                              {
                                color: colors.text,
                                fontSize: typography.sizes.md,
                                fontWeight: typography.weights.bold,
                              },
                            ]}>
                            {staff.name}
                          </Text>
                          <Text
                            style={[
                              styles.staffRole,
                              {
                                color: colors.textMuted,
                                fontSize: typography.sizes.meta,
                              },
                            ]}>
                            {roleLabel}
                          </Text>
                        </View>
                        <SchoolersBadge
                          label={displayStatus}
                          tone={displayTone}
                          size="sm"
                        />
                      </View>

                      {isEditing ? (
                        <View style={{gap: spacing.space3, marginTop: spacing.space3}}>
                          <SchoolersDropdown
                            label="Status"
                            value={draft.status}
                            options={STAFF_STATUSES.map(status => ({
                              value: status,
                              label: status,
                            }))}
                            onChange={value =>
                              setDraft(prev => ({
                                ...prev,
                                status: asStaffStatus(value),
                              }))
                            }
                            disabled={saving}
                          />
                          <View style={[styles.timeRow, {gap: spacing.space2}]}>
                            <View style={styles.timeField}>
                              <SchoolersInput
                                label="Check-in"
                                value={draft.checkIn}
                                onChangeText={value =>
                                  setDraft(prev => ({...prev, checkIn: value}))
                                }
                                placeholder="HH:MM"
                                autoCapitalize="none"
                                editable={!saving}
                              />
                            </View>
                            <View style={styles.timeField}>
                              <SchoolersInput
                                label="Check-out"
                                value={draft.checkOut}
                                onChangeText={value =>
                                  setDraft(prev => ({...prev, checkOut: value}))
                                }
                                placeholder="HH:MM"
                                autoCapitalize="none"
                                editable={!saving}
                              />
                            </View>
                          </View>
                          <SchoolersInput
                            label="Remarks"
                            value={draft.remarks}
                            onChangeText={value =>
                              setDraft(prev => ({...prev, remarks: value}))
                            }
                            placeholder="Optional remarks"
                            editable={!saving}
                          />
                          {editError ? (
                            <FormBanner tone="error" message={editError} />
                          ) : null}
                          <View style={[styles.editActions, {gap: spacing.space2}]}>
                            <SchoolersButton
                              label="Cancel"
                              variant="outline"
                              size="compact"
                              onPress={closeEditor}
                              disabled={saving}
                            />
                            <SchoolersButton
                              label="Save"
                              variant="primary"
                              size="compact"
                              onPress={() => {
                                void saveStaffAttendance(staff.staff_id);
                              }}
                              disabled={saving}
                              loading={saving}
                            />
                          </View>
                        </View>
                      ) : (
                        <>
                          <View style={[styles.staffDetails, {marginTop: spacing.space2}]}>
                            <Text
                              style={[
                                styles.staffDetailText,
                                {
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                },
                              ]}>
                              Check-in: {formatClock(record?.check_in || null)}
                            </Text>
                            <Text
                              style={[
                                styles.staffDetailText,
                                {
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                },
                              ]}>
                              Check-out: {formatClock(record?.check_out || null)}
                            </Text>
                            <Text
                              style={[
                                styles.staffDetailText,
                                {
                                  color: colors.textMuted,
                                  fontSize: typography.sizes.meta,
                                },
                              ]}>
                              Remarks: {record?.remarks || '—'}
                            </Text>
                          </View>
                          <View style={[styles.cardActions, {gap: spacing.space2}]}>
                            <SchoolersButton
                              label={record ? 'Edit' : 'Mark attendance'}
                              variant="outline"
                              size="compact"
                              onPress={() => openEditor(staff.staff_id, record)}
                              disabled={saving}
                            />
                            {!record ? (
                              <SchoolersButton
                                label="Mark Present"
                                variant="primary"
                                size="compact"
                                onPress={() => {
                                  void quickMarkPresent(staff.staff_id);
                                }}
                                disabled={saving}
                              />
                            ) : null}
                          </View>
                        </>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </SchoolersCard>
        </>
      )}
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
  headerSubtitle: {marginTop: 4},
  headerControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    marginTop: 12,
  },
  dateField: {minWidth: 200, flexGrow: 1},
  dateHint: {},
  spinner: {marginTop: 40},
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
  staffCard: {borderWidth: 1},
  staffHeader: {flexDirection: 'row', alignItems: 'center', gap: 10},
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 12, fontWeight: '700'},
  staffInfo: {flex: 1},
  staffName: {},
  staffRole: {marginTop: 2},
  staffDetails: {gap: 2},
  staffDetailText: {},
  cardActions: {flexDirection: 'row', alignItems: 'center', marginTop: 10},
  editActions: {flexDirection: 'row', alignItems: 'center'},
  timeRow: {flexDirection: 'row', flexWrap: 'wrap'},
  timeField: {flex: 1, minWidth: 130},
});

export default AdminAttendanceScreen;
