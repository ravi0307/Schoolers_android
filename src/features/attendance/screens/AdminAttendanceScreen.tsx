import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, ScrollView, StyleSheet, Alert} from 'react-native';
import {CalendarCheck2, Calendar, RefreshCw, CheckCircle2, XCircle} from 'lucide-react-native';
import * as attendanceApi from '../api';
import type {StaffAttendanceRecord} from '../types';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersCard,
  SchoolersButton,
  SchoolersDropdown,
  SchoolersLoader,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersBadge,
  SchoolersInput,
} from '@/design-system/components';
import {useTheme} from '@/design-system/theme';
import {todayIso, formatClock} from '@/shared/format';
import {ATTENDANCE_STATUS_TONES} from '../utils';

const STAFF_STATUSES = ['Present', 'Absent', 'On leave', 'Half day'];

export function AdminAttendanceScreen() {
  const {colors} = useTheme();

  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [staffAttendance, setStaffAttendance] = useState<StaffAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [staffList, setStaffList] = useState<any[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);
  const [editingStatus, setEditingStatus] = useState<string>('Present');
  const [editingCheckIn, setEditingCheckIn] = useState<string>('');
  const [editingCheckOut, setEditingCheckOut] = useState<string>('');
  const [editingRemarks, setEditingRemarks] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadStaffAttendance();
    loadStaffList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const loadStaffAttendance = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await attendanceApi.getStaffAttendance({
        date_from: selectedDate,
        date_to: selectedDate,
      });
      setStaffAttendance(data || []);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const loadStaffList = async () => {
    setStaffLoading(true);
    setStaffError(null);
    try {
      // Mock data - in real app would come from API
      setStaffList([
        {staff_id: 1, staff_name: 'John Teacher', name: 'John Teacher', person_type: 'Teacher'},
        {staff_id: 2, staff_name: 'Jane Admin', name: 'Jane Admin', person_type: 'Admin'},
        {staff_id: 3, staff_name: 'Bob Support', name: 'Bob Support', person_type: 'Support Staff'},
      ]);
    } catch (err) {
      setStaffError(apiErrorMessage(err));
    } finally {
      setStaffLoading(false);
    }
  };

  const handleMarkAttendance = async (staffId: number, status: string) => {
    setSaving(true);
    try {
      await attendanceApi.markStaffAttendance({
        date: selectedDate,
        entries: [{
          staff_id: staffId,
          status: status as any,
          check_in: editingCheckIn || null,
          check_out: editingCheckOut || null,
          remarks: editingRemarks || null,
        }],
      });
      Alert.alert('Success', 'Staff attendance marked');
      setEditingStaffId(null);
      setEditingStatus('Present');
      setEditingCheckIn('');
      setEditingCheckOut('');
      setEditingRemarks('');
      loadStaffAttendance();
    } catch (err) {
      Alert.alert('Error', apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickMark = async (staffId: number, status: string) => {
    setSaving(true);
    try {
      await attendanceApi.markStaffAttendance({
        date: selectedDate,
        entries: [{
          staff_id: staffId,
          status: status as any,
          check_in: null,
          check_out: null,
          remarks: null,
        }],
      });
      loadStaffAttendance();
    } catch (err) {
      Alert.alert('Error', apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const refresh = () => {
    loadStaffAttendance();
    loadStaffList();
  };

  const staffAttendanceMap = useMemo(() => {
    const map = new Map<number, StaffAttendanceRecord>();
    for (const record of staffAttendance) {
      map.set(record.staff_id, record);
    }
    return map;
  }, [staffAttendance]);

  const summary = useMemo(() => {
    const present = staffAttendance.filter((r) => r.status === 'Present').length;
    const absent = staffAttendance.filter((r) => r.status === 'Absent').length;
    const leave = staffAttendance.filter((r) => r.status === 'On leave').length;
    const halfDay = staffAttendance.filter((r) => r.status === 'Half day').length;
    return {
      total: staffList.length,
      marked: staffAttendance.length,
      present,
      absent,
      leave,
      halfDay,
      unmarked: staffList.length - staffAttendance.length,
    };
  }, [staffAttendance, staffList]);

  return (
    <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <CalendarCheck2 size={26} color={colors.primary} />
          <Text style={styles.headerTitle}>Staff Attendance</Text>
        </View>
        <Text style={styles.headerSubtitle}>Mark and manage staff attendance for your school.</Text>
        <View style={styles.headerControls}>
          <View style={styles.headerField}>
            <Text style={styles.headerLabel}>Date</Text>
            <SchoolersInput
              value={selectedDate}
              onChangeText={setSelectedDate}
              placeholder="YYYY-MM-DD"
            />
          </View>
          <SchoolersButton
            label="Refresh"
            variant="outline"
            leftIcon={<RefreshCw size={15} />}
            onPress={refresh}
          />
        </View>
      </View>

      {loading && <SchoolersLoader label="Loading attendance..." style={styles.spinner} />}

      {error && (
        <View style={styles.errorContainer}>
          <SchoolersErrorState message={error} />
          <SchoolersButton label="Retry" variant="outline" onPress={loadStaffAttendance} />
        </View>
      )}

      {staffLoading && <SchoolersLoader label="Loading staff..." style={styles.spinner} />}

      {staffError && (
        <View style={styles.errorContainer}>
          <SchoolersErrorState message={staffError} />
          <SchoolersButton label="Retry" variant="outline" onPress={loadStaffList} />
        </View>
      )}

      {!loading && !error && !staffLoading && !staffError && (
        <>
          <View style={styles.summaryGrid}>
            <SchoolersCard style={styles.summaryCard} title="Total Staff" subtitle={String(summary.total)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconBlue}>
                  <CheckCircle2 size={20} color={colors.primary} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.total}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Present" subtitle={String(summary.present)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconGreen}>
                  <CheckCircle2 size={20} color={colors.success} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.present}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Absent" subtitle={String(summary.absent)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconRed}>
                  <XCircle size={20} color={colors.danger} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.absent}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="On Leave" subtitle={String(summary.leave)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconYellow}>
                  <Calendar size={20} color={colors.warning} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.leave}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Marked" subtitle={`${summary.marked} / ${summary.total}`}>
              <View style={styles.statHeader}>
                <View style={styles.statIconCyan}>
                  <CalendarCheck2 size={20} color={colors.primary} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.marked} / {summary.total}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Unmarked" subtitle={String(summary.unmarked)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconGray}>
                  <Calendar size={20} color="#888" />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.unmarked}</Text>
            </SchoolersCard>
          </View>

          <SchoolersCard style={styles.tablePanel} title={`Staff Attendance – ${selectedDate}`} subtitle="Mark attendance for each staff member">
            {staffList.length === 0 ? (
              <SchoolersEmptyState
                title="No staff found"
                description="No staff members are registered in this school."
              />
            ) : (
              <View style={styles.tableContainer}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableCell, styles.colStaff]}>Staff Name</Text>
                  <Text style={[styles.tableCell, styles.colType]}>Person Type</Text>
                  <Text style={[styles.tableCell, styles.colStatus]}>Status</Text>
                  <Text style={[styles.tableCell, styles.colCheckIn]}>Check-in</Text>
                  <Text style={[styles.tableCell, styles.colCheckOut]}>Check-out</Text>
                  <Text style={[styles.tableCell, styles.colRemarks]}>Remarks</Text>
                  <Text style={[styles.tableCell, styles.colActions]}>Actions</Text>
                </View>
                {staffList.map((staff) => {
                  const record = staffAttendanceMap.get(staff.staff_id);
                  const isEditing = editingStaffId === staff.staff_id;
                  return (
                    <View key={staff.staff_id} style={styles.tableRow}>
                      <Text style={[styles.tableCell, styles.colStaff]}>{staff.name || staff.staff_name}</Text>
                      <Text style={[styles.tableCell, styles.colType]}>{staff.person_type || '—'}</Text>
                      {isEditing ? (
                        <>
                          <View style={[styles.tableCell, styles.colStatus]}>
                            <SchoolersDropdown
                              value={editingStatus}
                              options={STAFF_STATUSES.map((s) => ({value: s, label: s}))}
                              onChange={setEditingStatus}
                            />
                          </View>
                          <View style={[styles.tableCell, styles.colCheckIn]}>
                            <SchoolersInput
                              value={editingCheckIn}
                              onChangeText={setEditingCheckIn}
                              placeholder="HH:MM"
                            />
                          </View>
                          <View style={[styles.tableCell, styles.colCheckOut]}>
                            <SchoolersInput
                              value={editingCheckOut}
                              onChangeText={setEditingCheckOut}
                              placeholder="HH:MM"
                            />
                          </View>
                          <View style={[styles.tableCell, styles.colRemarks]}>
                            <SchoolersInput
                              value={editingRemarks}
                              onChangeText={setEditingRemarks}
                              placeholder="Remarks"
                            />
                          </View>
                          <View style={[styles.tableCell, styles.colActions]}>
                            <SchoolersButton
                              label="Save"
                              variant="primary"
                              size="compact"
                              onPress={() => handleMarkAttendance(staff.staff_id, editingStatus)}
                              disabled={saving}
                              loading={saving}
                            />
                            <SchoolersButton
                              label="Cancel"
                              variant="outline"
                              size="compact"
                              onPress={() => setEditingStaffId(null)}
                              disabled={saving}
                            />
                          </View>
                        </>
                      ) : (
                        <>
                          <View style={[styles.tableCell, styles.colStatus]}>
                            <SchoolersBadge
                              label={record?.status || 'Unmarked'}
                              tone={ATTENDANCE_STATUS_TONES[record?.status || ''] as any || 'neutral'}
                            />
                          </View>
                          <Text style={[styles.tableCell, styles.colCheckIn]}>{formatClock(record?.check_in || null)}</Text>
                          <Text style={[styles.tableCell, styles.colCheckOut]}>{formatClock(record?.check_out || null)}</Text>
                          <Text style={[styles.tableCell, styles.colRemarks]}>{record?.remarks || '—'}</Text>
                          <View style={[styles.tableCell, styles.colActions]}>
                            <SchoolersButton
                              label="Edit"
                              variant="outline"
                              size="compact"
                              onPress={() => {
                                setEditingStaffId(staff.staff_id);
                                setEditingStatus(record?.status || 'Present');
                                setEditingCheckIn(record?.check_in || '');
                                setEditingCheckOut(record?.check_out || '');
                                setEditingRemarks(record?.remarks || '');
                              }}
                            />
                            {!record && (
                              <SchoolersButton
                                label="Mark Present"
                                variant="primary"
                                size="compact"
                                onPress={() => handleQuickMark(staff.staff_id, 'Present')}
                                disabled={saving}
                              />
                            )}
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
  scrollView: {flex: 1, backgroundColor: '#f5f5f5'},
  content: {padding: 16, paddingBottom: 32},
  header: {marginBottom: 20},
  headerLeft: {flexDirection: 'row', alignItems: 'center', gap: 10},
  headerTitle: {fontSize: 24, fontWeight: '700'},
  headerSubtitle: {fontSize: 14, color: '#666', marginTop: 2},
  headerControls: {flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8},
  headerField: {minWidth: 180},
  headerLabel: {fontSize: 12, color: '#888', marginBottom: 4},
  spinner: {marginTop: 40},
  errorContainer: {marginBottom: 16},
  summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20},
  summaryCard: {flex: 1, minWidth: 120, padding: 16},
  statHeader: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8},
  statIconBlue: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#cce5ff', justifyContent: 'center', alignItems: 'center'},
  statIconGreen: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#d4edda', justifyContent: 'center', alignItems: 'center'},
  statIconRed: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#f8d7da', justifyContent: 'center', alignItems: 'center'},
  statIconYellow: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#fff3cd', justifyContent: 'center', alignItems: 'center'},
  statIconCyan: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#d1ecf1', justifyContent: 'center', alignItems: 'center'},
  statIconGray: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#e2e3e5', justifyContent: 'center', alignItems: 'center'},
  statLabel: {fontSize: 13, color: '#666'},
  statValue: {fontSize: 24, fontWeight: '700'},
  tablePanel: {marginBottom: 20},
  panelHead: {marginBottom: 12},
  panelTitle: {fontSize: 18, fontWeight: '600'},
  panelSub: {fontSize: 13, color: '#666', marginTop: 2},
  tableContainer: {borderWidth: 1, borderColor: '#eee', borderRadius: 8, overflow: 'hidden'},
  tableHeader: {flexDirection: 'row', backgroundColor: '#f8f9fa', borderBottomWidth: 1, borderBottomColor: '#eee'},
  tableRow: {flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#eee', paddingVertical: 10},
  tableCell: {paddingHorizontal: 12, fontSize: 13},
  colStaff: {flex: 2, minWidth: 120},
  colType: {flex: 1, minWidth: 80},
  colStatus: {width: 90},
  colCheckIn: {width: 80},
  colCheckOut: {width: 80},
  colRemarks: {flex: 2, minWidth: 100},
  colActions: {width: 120, flexDirection: 'row', gap: 4},
  emptyText: {textAlign: 'center', color: '#888', padding: 20},
});

export default AdminAttendanceScreen;