import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, ScrollView, StyleSheet, Alert} from 'react-native';
import {CalendarCheck2, RefreshCw, CheckCircle2, XCircle, TrendingUp} from 'lucide-react-native';
import * as attendanceApi from '../api';
import type {AttendanceSheetRow, AttendanceRangeRead} from '../types';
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
  SchoolersSearchBar,
  getInitials,
} from '@/design-system/components';
import {useTheme} from '@/design-system/theme';
import {todayIso} from '@/shared/format';
import {
  WORKFLOW_STATUS_LABELS,
  WORKFLOW_STATUS_TONES,
  generateMonthOptions,
} from '../utils';

const DAY_STATUSES = ['Present', 'Absent', 'Unmarked'];

export function TeacherAttendanceScreen() {
  const {colors} = useTheme();

  const [month, setMonth] = useState(() => todayIso().slice(0, 7));
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dailyDate, setDailyDate] = useState(todayIso());
  const [statuses, setStatuses] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [historyStudent, setHistoryStudent] = useState<number | null>(null);

  const bounds = useMemo(() => {
    const [year, monthNum] = month.split('-').map(Number);
    const dateFrom = `${year}-${String(monthNum).padStart(2, '0')}-01`;
    const lastDay = new Date(year, monthNum, 0).getDate();
    const dateTo = `${year}-${String(monthNum).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return {dateFrom, dateTo};
  }, [month]);

  const monthOptions = useMemo(() => generateMonthOptions(month), [month]);

  const [classesData, setClassesData] = useState<any[]>([]);
  const [classesLoading, setClassesLoading] = useState(false);
  const [classesError, setClassesError] = useState<string | null>(null);

  const [rangeData, setRangeData] = useState<AttendanceRangeRead | null>(null);
  const [rangeLoading, setRangeLoading] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const [students, setStudents] = useState<any[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);

  const [sheetData, setSheetData] = useState<AttendanceSheetRow[]>([]);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const owns = true;
  const classId = selectedClass ? parseInt(selectedClass, 10) : null;

  useEffect(() => {
    if (!classesData.length && !classesLoading && !classesError) {
      loadClasses();
    }
  }, [classesData.length, classesLoading, classesError]);

  useEffect(() => {
    if (classId != null) {
      loadRange();
      if (owns) {
        loadStudents();
        loadSheet();
      }
      if (historyStudent) {
        loadHistory(historyStudent);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, month, owns, dailyDate, historyStudent]);

  const loadClasses = async () => {
    setClassesLoading(true);
    setClassesError(null);
    try {
      // Mock data - in real app would come from API
      setClassesData([
        {class_id: 1, class_name: 'Grade 10 A'},
        {class_id: 2, class_name: 'Grade 10 B'},
      ]);
    } catch (err) {
      setClassesError(apiErrorMessage(err));
    } finally {
      setClassesLoading(false);
    }
  };

  const loadRange = async () => {
    if (classId == null) return;
    setRangeLoading(true);
    setRangeError(null);
    try {
      // Mock data - in real app would call API
      const data = await attendanceApi.getClassAttendanceRange(classId, bounds.dateFrom, bounds.dateTo);
      setRangeData(data);
    } catch (err) {
      setRangeError(apiErrorMessage(err));
    } finally {
      setRangeLoading(false);
    }
  };

  const loadStudents = async () => {
    if (classId == null || !owns) return;
    setStudentsLoading(true);
    setStudentsError(null);
    try {
      // Mock data - in real app would call API
      setStudents([
        {student_id: 1, student_name: 'Alice Johnson', roll_number: '1', admission_no: 'A001'},
        {student_id: 2, student_name: 'Bob Smith', roll_number: '2', admission_no: 'A002'},
        {student_id: 3, student_name: 'Carol Williams', roll_number: '3', admission_no: 'A003'},
      ]);
    } catch (err) {
      setStudentsError(apiErrorMessage(err));
    } finally {
      setStudentsLoading(false);
    }
  };

  const loadSheet = async () => {
    if (classId == null || !owns) return;
    setSheetLoading(true);
    setSheetError(null);
    try {
      const data = await attendanceApi.getClassAttendanceSheet(classId, dailyDate);
      setSheetData(data || []);
    } catch (err) {
      setSheetError(apiErrorMessage(err));
    } finally {
      setSheetLoading(false);
    }
  };

  const loadHistory = async (studentId: number) => {
    if (classId == null) return;
    try {
      await attendanceApi.getAttendanceHistory({
        student_id: studentId,
        class_id: classId,
        date_from: bounds.dateFrom,
        date_to: bounds.dateTo,
      });
    } catch {
      // History view is not rendered yet; keep the request harmless until it lands.
    }
  };

  const rangeStudents = useMemo(() => rangeData?.students || [], [rangeData]);
  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rangeStudents.filter((row) => {
      if (query && !`${row.student_name || ''} ${row.admission_no || ''} ${row.roll_number || ''}`.toLowerCase().includes(query)) return false;
      if (statusFilter === 'Present') return Number(row.present) > 0;
      if (statusFilter === 'Absent') return Number(row.absent) > 0;
      return true;
    });
  }, [rangeStudents, search, statusFilter]);

  const rows = useMemo(() => sheetData || [], [sheetData]);
  const savedStatuses = useMemo(() => {
    const next: Record<number, string> = {};
    for (const row of rows) next[row.student_id] = row.status || 'Unmarked';
    return next;
  }, [rows]);

  const workflow = rows[0]?.workflow_status || 'draft';
  const sessionId = rows.find((row) => row.session_id)?.session_id || null;
  const sheetReady = !sheetLoading && !sheetError && sheetData != null;
  const rosterReady = !studentsLoading && !studentsError && students != null;
  const futureDate = dailyDate > todayIso();
  const canEdit = owns && workflow === 'draft' && sheetReady && rosterReady && !futureDate;

  const hasUnsavedStatuses = students.some(
    (student: any) => (statuses[student.student_id] || 'Unmarked') !== (savedStatuses[student.student_id] || 'Unmarked')
  );

  const summary = useMemo(() => {
    const present = Number(rangeData?.present) || 0;
    const absent = Number(rangeData?.absent) || 0;
    return {
      students: rangeStudents.length,
      present,
      absent,
      marked: Number(rangeData?.marked_days) || 0,
      unmarked: rangeStudents.reduce((total: number, row: any) => total + (Number(row.unmarked_days) || 0), 0),
      percentage: rangeStudents.length > 0 ? Math.round((present / (present + absent)) * 100) : 0,
    };
  }, [rangeData, rangeStudents]);

  const persistDraft = async () => {
    const entries = students.map((student: any) => ({
      student_id: student.student_id,
      status: (statuses[student.student_id] || 'Unmarked') as 'Present' | 'Absent' | 'Unmarked',
    }));
    await attendanceApi.saveAttendanceSession({class_id: classId!, date: dailyDate, subject_id: null, entries});
  };

  const saveDraft = async () => {
    if (!canEdit) {
      Alert.alert('Error', 'Only the Class Teacher can edit a draft sheet');
      return;
    }
    setSaving(true);
    try {
      await persistDraft();
      Alert.alert('Success', 'Draft saved');
      loadSheet();
      loadRange();
    } catch (err) {
      Alert.alert('Error', apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const submitSheet = async () => {
    if (!sessionId) {
      Alert.alert('Error', 'Save a draft before submitting');
      return;
    }
    if (!canEdit) {
      Alert.alert('Error', 'Only the Class Teacher can submit a draft sheet');
      return;
    }
    setSaving(true);
    try {
      if (hasUnsavedStatuses) await persistDraft();
      await attendanceApi.submitAttendanceSession(sessionId);
      Alert.alert('Success', 'Attendance submitted for approval');
      loadSheet();
      loadRange();
    } catch (err) {
      Alert.alert('Error', apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const refresh = () => {
    loadClasses();
    loadRange();
    if (owns) {
      loadStudents();
      loadSheet();
    }
    if (historyStudent) loadHistory(historyStudent);
  };

  const classLabel = (id: number) => {
    const cls = classesData.find((c) => c.class_id === id);
    return cls ? cls.class_name : `Class ${id}`;
  };

  return (
    <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <CalendarCheck2 size={26} color={colors.primary} />
          <Text style={styles.headerTitle}>Student Attendance</Text>
        </View>
        <Text style={styles.headerSubtitle}>Monthly attendance records for your assigned classes.</Text>
        <View style={styles.headerControls}>
          <View style={styles.headerField}>
            <Text style={styles.headerLabel}>Class</Text>
            <SchoolersDropdown
              value={selectedClass}
              options={classesData.map((row) => ({
                value: String(row.class_id),
                label: classLabel(row.class_id) + (owns ? ' · Class Teacher' : ' · Subject Teacher'),
              }))}
              onChange={setSelectedClass}
              placeholder="Select class"
              disabled={!classesData.length}
            />
          </View>
          <View style={styles.headerField}>
            <Text style={styles.headerLabel}>Month</Text>
            <SchoolersDropdown
              value={month}
              options={monthOptions.map((entry) => ({value: entry.key, label: entry.label}))}
              onChange={setMonth}
              placeholder="Select month"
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

      {classesLoading && <SchoolersLoader label="Loading classes..." style={styles.spinner} />}

      {classesError && (
        <View style={styles.errorContainer}>
          <SchoolersErrorState message={classesError} />
          <SchoolersButton label="Retry" variant="outline" onPress={loadClasses} />
        </View>
      )}

      {!classesLoading && !classesError && classesData.length === 0 && (
        <SchoolersEmptyState
          title="No attendance classes assigned"
          description="Classes you teach or coordinate will appear here once your assignments load."
        />
      )}

      {!classesLoading && !classesError && classesData.length > 0 && (
        <>
          <View style={styles.summaryGrid}>
            <SchoolersCard style={styles.summaryCard} title="Total Students" subtitle={String(summary.students)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconBlue}>
                  <CheckCircle2 size={20} color={colors.primary} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.students}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Present Days" subtitle={String(summary.present)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconGreen}>
                  <CheckCircle2 size={20} color={colors.success} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.present}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Absent Days" subtitle={String(summary.absent)}>
              <View style={styles.statHeader}>
                <View style={styles.statIconRed}>
                  <XCircle size={20} color={colors.danger} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.absent}</Text>
            </SchoolersCard>
            <SchoolersCard style={styles.summaryCard} title="Attendance %" subtitle={`${summary.percentage}%`}>
              <View style={styles.statHeader}>
                <View style={styles.statIconCyan}>
                  <TrendingUp size={20} color={colors.primary} />
                </View>
              </View>
              <Text style={styles.statValue}>{summary.percentage}%</Text>
            </SchoolersCard>
          </View>

          <SchoolersCard style={styles.tablePanel} title={`Student Attendance – ${selectedClass ? classLabel(classId!) : 'Select a class'}`} subtitle={`${month} · read-only roll-up`}>
            <View style={styles.toolsRow}>
              <SchoolersSearchBar
                value={search}
                onChangeText={setSearch}
                placeholder="Search by student name or admission no..."
              />
              <SchoolersDropdown
                value={statusFilter}
                options={[
                  {value: 'all', label: 'Status: All'},
                  {value: 'Present', label: 'Has present days'},
                  {value: 'Absent', label: 'Has absent days'},
                ]}
                onChange={setStatusFilter}
                placeholder="Status"
              />
            </View>

            {rangeLoading && <SchoolersLoader label="Loading attendance..." style={styles.spinner} />}

            {rangeError && (
              <View style={styles.errorContainer}>
                <SchoolersErrorState message={rangeError} />
                <SchoolersButton label="Retry" variant="outline" onPress={loadRange} />
              </View>
            )}

            {!rangeLoading && !rangeError && filteredStudents.length > 0 && (
              <View style={styles.tableContainer}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableCell, styles.colNum]}>#</Text>
                  <Text style={[styles.tableCell, styles.colStudent]}>Student</Text>
                  <Text style={[styles.tableCell, styles.colAdmission]}>Admission No.</Text>
                  <Text style={[styles.tableCell, styles.colPresent]}>Present</Text>
                  <Text style={[styles.tableCell, styles.colAbsent]}>Absent</Text>
                  <Text style={[styles.tableCell, styles.colUnmarked]}>Unmarked</Text>
                  <Text style={[styles.tableCell, styles.colPercentage]}>Attendance %</Text>
                  <Text style={[styles.tableCell, styles.colStatus]}>Status</Text>
                  <Text style={[styles.tableCell, styles.colHistory]}>History</Text>
                </View>
                {filteredStudents.map((row, index) => (
                  <View key={row.student_id} style={styles.tableRow}>
                    <Text style={[styles.tableCell, styles.colNum]}>{index + 1}</Text>
                    <Text style={[styles.tableCell, styles.colStudent]}>{row.student_name}</Text>
                    <Text style={[styles.tableCell, styles.colAdmission]}>{row.admission_no || '—'}</Text>
                    <Text style={[styles.tableCell, styles.colPresent]}>{row.present}</Text>
                    <Text style={[styles.tableCell, styles.colAbsent]}>{row.absent}</Text>
                    <Text style={[styles.tableCell, styles.colUnmarked]}>{row.unmarked_days}</Text>
                    <Text style={[styles.tableCell, styles.colPercentage]}>{row.percentage}%</Text>
                    <View style={[styles.tableCell, styles.colStatus]}>
                      <SchoolersBadge
                        label={row.percentage >= 75 ? 'On track' : 'Needs attention'}
                        tone={row.percentage >= 75 ? 'success' : 'warning'}
                      />
                    </View>
                    <View style={[styles.tableCell, styles.colHistory]}>
                      <SchoolersButton
                        label="History"
                        variant="outline"
                        size="compact"
                        onPress={() => setHistoryStudent(row.student_id)}
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}

            {!rangeLoading && !rangeError && filteredStudents.length === 0 && (
              <SchoolersEmptyState
                title="No attendance records yet"
                description="No enrolled students or marked days match this class and month."
              />
            )}
          </SchoolersCard>

          {owns && (
            <SchoolersCard style={styles.dailyPanel} title={`Mark daily attendance · ${selectedClass ? classLabel(classId!) : 'Select a class'}`} subtitle="Draft edits are saved before the sheet is submitted.">
              {workflow !== 'draft' && (
                <SchoolersBadge
                  label={WORKFLOW_STATUS_LABELS[workflow]}
                  tone={WORKFLOW_STATUS_TONES[workflow] as any}
                  style={styles.workflowBadge}
                />
              )}

              <View style={styles.dailyControls}>
                <View style={styles.headerField}>
                  <Text style={styles.headerLabel}>Date</Text>
                  <SchoolersInput
                    value={dailyDate}
                    onChangeText={setDailyDate}
                    placeholder="YYYY-MM-DD"
                  />
                </View>
                <View style={styles.filterActions}>
                  <SchoolersButton
                    label="Save draft"
                    variant="primary"
                    onPress={saveDraft}
                    disabled={!canEdit || saving}
                    loading={saving}
                  />
                  <SchoolersButton
                    label="Submit sheet"
                    variant="outline"
                    onPress={submitSheet}
                    disabled={!canEdit || !sessionId || saving}
                    loading={saving}
                  />
                </View>
              </View>

              {studentsLoading || sheetLoading ? (
                <SchoolersLoader label="Loading roster..." style={styles.spinner} />
              ) : students.length > 0 ? (
                <View style={styles.dailyRoster}>
                  {students.map((student: any) => {
                    const row = rows.find((item) => item.student_id === student.student_id);
                    const status = statuses[student.student_id] || 'Unmarked';
                    return (
                      <View key={student.student_id} style={styles.sheetRow}>
                        <View style={styles.studentCell}>
                          <View style={styles.avatar}>
                            <Text style={styles.avatarText}>{getInitials(student.student_name || '?')}</Text>
                          </View>
                          <View style={styles.studentInfo}>
                            <Text style={styles.studentName}>{student.student_name}</Text>
                            <Text style={styles.studentSub}>{student.roll_number || student.admission_no || 'No roll number'}</Text>
                          </View>
                        </View>
                        <SchoolersDropdown
                          value={status}
                          options={DAY_STATUSES.map((option) => ({value: option, label: option}))}
                          onChange={(value) => setStatuses((prev) => ({
                            ...prev,
                            [student.student_id]: value,
                          }))}
                          disabled={!canEdit || saving}
                        />
                        {row?.attendance_id && workflow !== 'draft' && (
                          <SchoolersButton
                            label="Request correction"
                            variant="outline"
                            size="compact"
                            onPress={() => Alert.alert('Request correction', 'Correction requests will be available once the approvals workflow ships.')}
                            disabled={saving}
                          />
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : (
                <SchoolersEmptyState
                  title="No students yet"
                  description="Students enrolled in this class will appear here."
                />
              )}
            </SchoolersCard>
          )}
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
  summaryCard: {flex: 1, minWidth: 150, padding: 16},
  statHeader: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8},
  statIconBlue: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#cce5ff', justifyContent: 'center', alignItems: 'center'},
  statIconGreen: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#d4edda', justifyContent: 'center', alignItems: 'center'},
  statIconRed: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#f8d7da', justifyContent: 'center', alignItems: 'center'},
  statIconCyan: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#d1ecf1', justifyContent: 'center', alignItems: 'center'},
  statLabel: {fontSize: 13, color: '#666'},
  statValue: {fontSize: 24, fontWeight: '700'},
  tablePanel: {marginBottom: 20},
  panelHead: {marginBottom: 12},
  panelTitle: {fontSize: 18, fontWeight: '600'},
  panelSub: {fontSize: 13, color: '#666', marginTop: 2},
  toolsRow: {flexDirection: 'row', gap: 12, marginBottom: 12},
  searchInput: {flex: 1, minWidth: 200},
  statusDropdown: {minWidth: 140},
  tableContainer: {borderWidth: 1, borderColor: '#eee', borderRadius: 8, overflow: 'hidden'},
  tableHeader: {flexDirection: 'row', backgroundColor: '#f8f9fa', borderBottomWidth: 1, borderBottomColor: '#eee'},
  tableRow: {flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#eee', paddingVertical: 10},
  tableCell: {paddingHorizontal: 12, fontSize: 13},
  colNum: {width: 40},
  colStudent: {flex: 2, minWidth: 120},
  colAdmission: {flex: 1, minWidth: 80},
  colPresent: {width: 60, textAlign: 'center'},
  colAbsent: {width: 60, textAlign: 'center'},
  colUnmarked: {width: 70, textAlign: 'center'},
  colPercentage: {width: 80, textAlign: 'center'},
  colStatus: {width: 100},
  colHistory: {width: 90},
  dailyPanel: {marginBottom: 20},
  dailyControls: {flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12},
  filterActions: {flexDirection: 'row', gap: 8, marginTop: 20},
  dateInput: {minWidth: 140},
  dailyRoster: {gap: 8},
  sheetRow: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eee'},
  studentCell: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10},
  avatar: {width: 36, height: 36, borderRadius: 18, backgroundColor: '#007AFF', justifyContent: 'center', alignItems: 'center'},
  avatarText: {color: '#fff', fontSize: 14, fontWeight: '600'},
  studentInfo: {flex: 1},
  studentName: {fontSize: 14, fontWeight: '500'},
  studentSub: {fontSize: 12, color: '#888'},
  workflowBadge: {marginBottom: 12},
  emptyText: {textAlign: 'center', color: '#888', padding: 20},
});

export default TeacherAttendanceScreen;