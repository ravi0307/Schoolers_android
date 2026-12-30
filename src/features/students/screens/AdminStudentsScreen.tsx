/**
 * Admin Students screen — directory with search/class/status/gender/date
 * filters, summary cards, local sorting and pagination, details drawer and
 * create/edit forms. Mirrors the web `AdminStudents.jsx` page and its
 * `StudentViewDrawer`, `StudentAddDrawer` and `StudentEditDrawer` drawers.
 */

import React, {useCallback, useMemo, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Eye, Pencil, Plus, RefreshCw, Users} from 'lucide-react-native';
import {apiErrorMessage, resolveMediaUrl} from '@/core/api/client';
import {
  SchoolersAvatar,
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
import {useClasses} from '@/features/academics';
import {FormBanner} from '@/shared/components/FormBanner';
import {StudentFormSheet} from '../components/StudentFormSheet';
import {StudentViewSheet} from '../components/StudentViewSheet';
import {useStudentsDirectory, useStudentsSummary} from '../hooks';
import type {
  StudentRead,
  StudentSortDirection,
  StudentSortField,
  StudentStatusFilter,
} from '../types';
import {
  DEFAULT_STUDENT_PAGE_SIZE,
  STUDENT_GENDER_OPTIONS,
  STUDENT_PAGE_SIZE_OPTIONS,
  STUDENT_SORT_DIRECTION_OPTIONS,
  STUDENT_SORT_OPTIONS,
  STUDENT_STATUS_OPTIONS,
  attendanceLabel,
  attendanceTone,
  filterStudents,
  sortStudents,
  statusLabel,
  statusTone,
} from '../utils';

interface AppliedStudentFilters {
  search: string;
  classId: string;
  status: StudentStatusFilter;
  gender: string;
  attendanceDate: string;
}

type StudentFormState =
  | {mode: 'add'}
  | {mode: 'edit'; student: StudentRead};

const EMPTY_STUDENTS: StudentRead[] = [];

export function AdminStudentsScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StudentStatusFilter>('all');
  const [genderFilter, setGenderFilter] = useState('');
  const [attendanceDate, setAttendanceDate] = useState('');
  const [applied, setApplied] = useState<AppliedStudentFilters>({
    search: '',
    classId: '',
    status: 'all',
    gender: '',
    attendanceDate: '',
  });
  const [pageSize, setPageSize] = useState(DEFAULT_STUDENT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<StudentSortField>('name');
  const [sortDir, setSortDir] = useState<StudentSortDirection>('asc');
  const [notice, setNotice] = useState<string | null>(null);
  const [viewStudent, setViewStudent] = useState<StudentRead | null>(null);
  const [formState, setFormState] = useState<StudentFormState | null>(null);

  const classesQuery = useClasses();
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  const queryParams = useMemo(
    () => ({
      search: applied.search || undefined,
      class_id: applied.classId ? Number(applied.classId) : undefined,
      attendance_date: applied.attendanceDate || undefined,
    }),
    [applied.search, applied.classId, applied.attendanceDate],
  );
  const studentsQuery = useStudentsDirectory(queryParams);
  const summaryQuery = useStudentsSummary(applied.attendanceDate);

  const students = studentsQuery.data ?? EMPTY_STUDENTS;

  const classNameFor = useCallback(
    (classId: number) => {
      if (!classId) return 'Unassigned';
      const match = classes.find(cls => cls.class_id === classId);
      return match ? match.name : 'Unassigned';
    },
    [classes],
  );

  const filteredStudents = useMemo(() => {
    const filtered = filterStudents(students, {
      status: applied.status,
      gender: applied.gender,
    });
    return sortStudents(filtered, sort, sortDir, classNameFor);
  }, [students, applied.status, applied.gender, sort, sortDir, classNameFor]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / pageSize),
  );
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const pageItems = filteredStudents.slice(pageStart, pageStart + pageSize);

  const summary = summaryQuery.data;
  const summaryLoading = summaryQuery.isLoading;
  const totalStudents = summary
    ? summary.total_students
    : summaryLoading
    ? '–'
    : students.length;
  const activeStudents = summary
    ? summary.active_students
    : summaryLoading
    ? '–'
    : students.length;
  const presentToday = summary
    ? summary.present_today
    : summaryLoading
    ? '–'
    : 0;
  const absentToday = summary
    ? summary.absent_today
    : summaryLoading
    ? '–'
    : 0;
  const hasActiveFilters = Boolean(
    applied.search ||
      applied.classId ||
      applied.attendanceDate ||
      applied.gender ||
      applied.status !== 'all',
  );
  const isFilteredEmpty = hasActiveFilters || students.length > 0;

  const openAdd = () => {
    setNotice(null);
    setFormState({mode: 'add'});
  };

  const openEdit = useCallback((student: StudentRead) => {
    setNotice(null);
    setViewStudent(null);
    setFormState({mode: 'edit', student});
  }, []);

  const handleSaved = (message: string) => {
    setNotice(message);
  };

  const applyFilters = () => {
    setApplied({
      search: search.trim(),
      classId: classFilter,
      status: statusFilter,
      gender: genderFilter,
      attendanceDate,
    });
    setPage(1);
    setNotice(null);
  };

  const clearFilters = () => {
    setSearch('');
    setClassFilter('');
    setStatusFilter('all');
    setGenderFilter('');
    setAttendanceDate('');
    setApplied({
      search: '',
      classId: '',
      status: 'all',
      gender: '',
      attendanceDate: '',
    });
    setPage(1);
    setNotice(null);
  };

  const refresh = () => {
    void studentsQuery.refetch();
    void summaryQuery.refetch();
    void classesQuery.refetch();
  };

  const pageSizeOptions = STUDENT_PAGE_SIZE_OPTIONS;

  return (
    <ScrollView
      testID="admin-students-screen"
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text
            style={[
              styles.headerTitle,
              {color: colors.text, fontSize: typography.sizes.pageTitle},
            ]}>
            Student Management
          </Text>
          <View style={[styles.headerActions, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-students-refresh"
              label="Refresh"
              variant="outline"
              size="compact"
              leftIcon={<RefreshCw size={14} color={colors.primary} />}
              onPress={refresh}
            />
            <SchoolersButton
              testID="admin-students-add"
              label="+ Add Student"
              variant="primary"
              size="compact"
              leftIcon={<Plus size={14} color={colors.white} />}
              onPress={openAdd}
            />
          </View>
        </View>
        <Text
          style={[
            styles.headerSubtitle,
            {color: colors.textMuted, fontSize: typography.sizes.sm},
          ]}>
          Manage student records, admissions, class assignments and attendance.
        </Text>
      </View>

      {notice ? (
        <View style={{marginBottom: spacing.space3}}>
          <FormBanner
            testID="admin-students-notice"
            tone="success"
            message={notice}
          />
        </View>
      ) : null}

      {classesQuery.isError ? (
        <View style={{marginBottom: spacing.space3, gap: spacing.space2}}>
          <FormBanner
            testID="admin-students-classes-error"
            tone="error"
            message={`Could not load classes: ${apiErrorMessage(
              classesQuery.error,
            )}`}
          />
          <SchoolersButton
            testID="admin-students-classes-retry"
            label="Retry classes"
            variant="outline"
            size="compact"
            onPress={() => void classesQuery.refetch()}
          />
        </View>
      ) : null}

      <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
        <SchoolersCard
          testID="admin-students-summary-total"
          style={styles.summaryCard}
          title="Total Students"
          subtitle="All students in your school"
          headerRight={
            <SchoolersBadge
              label={String(totalStudents)}
              tone="primary"
              size="sm"
            />
          }>
          <Text style={styles.statValue}>{totalStudents}</Text>
        </SchoolersCard>
        <SchoolersCard
          testID="admin-students-summary-active"
          style={styles.summaryCard}
          title="Active Students"
          subtitle="Currently active students"
          headerRight={
            <SchoolersBadge
              label={String(activeStudents)}
              tone="success"
              size="sm"
            />
          }>
          <Text style={styles.statValue}>{activeStudents}</Text>
        </SchoolersCard>
        <SchoolersCard
          testID="admin-students-summary-present"
          style={styles.summaryCard}
          title="Present Today"
          subtitle="Marked present for selected date"
          headerRight={
            <SchoolersBadge
              label={String(presentToday)}
              tone="success"
              size="sm"
            />
          }>
          <Text style={styles.statValue}>{presentToday}</Text>
        </SchoolersCard>
        <SchoolersCard
          testID="admin-students-summary-absent"
          style={styles.summaryCard}
          title="Absent Today"
          subtitle="Marked absent for selected date"
          headerRight={
            <SchoolersBadge
              label={String(absentToday)}
              tone="warning"
              size="sm"
            />
          }>
          <Text style={styles.statValue}>{absentToday}</Text>
        </SchoolersCard>
      </View>

      <SchoolersCard
        testID="admin-students-filters"
        style={styles.panel}
        title="Filters"
        subtitle="Search and refine students.">
        <View style={{gap: spacing.space3}}>
          <SchoolersSearchBar
            testID="admin-students-search"
            value={search}
            onChangeText={setSearch}
            placeholder="Name, admission no. or roll no."
            onSubmit={applyFilters}
          />
          <SchoolersDropdown
            testID="admin-students-class-filter"
            label="Class"
            value={classFilter}
            options={[
              {value: '', label: 'All classes'},
              ...classes.map(cls => ({
                value: String(cls.class_id),
                label: cls.name,
              })),
            ]}
            onChange={setClassFilter}
            placeholder="All classes"
          />
          <View style={[styles.filterRow, {gap: spacing.space2}]}>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="admin-students-status-filter"
                label="Status"
                value={statusFilter}
                options={STUDENT_STATUS_OPTIONS.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
                onChange={value =>
                  setStatusFilter(value as StudentStatusFilter)
                }
                placeholder="All Status"
              />
            </View>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="admin-students-gender-filter"
                label="Gender"
                value={genderFilter}
                options={STUDENT_GENDER_OPTIONS.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
                onChange={setGenderFilter}
                placeholder="All Genders"
              />
            </View>
          </View>
          <SchoolersDatePicker
            testID="admin-students-attendance-date-filter"
            label="Attendance Date"
            value={attendanceDate || null}
            onChange={value => setAttendanceDate(value ?? '')}
            placeholder="Any date"
          />
          <View style={[styles.filterRow, {gap: spacing.space2}]}>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="admin-students-sort-field"
                label="Sort By"
                value={sort}
                options={STUDENT_SORT_OPTIONS.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
                onChange={value => {
                  setSort(value as StudentSortField);
                  setPage(1);
                }}
                placeholder="Name"
              />
            </View>
            <View style={styles.filterField}>
              <SchoolersDropdown
                testID="admin-students-sort-direction"
                label="Order"
                value={sortDir}
                options={STUDENT_SORT_DIRECTION_OPTIONS.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
                onChange={value => {
                  setSortDir(value as StudentSortDirection);
                  setPage(1);
                }}
                placeholder="Ascending"
              />
            </View>
          </View>
          <View style={[styles.filterRow, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-students-apply-filters"
              label="Apply Filters"
              variant="primary"
              size="compact"
              onPress={applyFilters}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-students-clear-filters"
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
        testID="admin-students-list"
        style={styles.panel}
        title="Student Directory"
        subtitle={`${filteredStudents.length} student${
          filteredStudents.length === 1 ? '' : 's'
        } found`}
        headerRight={
          <SchoolersBadge
            label={String(filteredStudents.length)}
            tone="primary"
            size="sm"
          />
        }>
        {studentsQuery.isLoading ? (
          <View testID="admin-students-loading">
            <SchoolersLoader label="Loading students..." style={styles.loader} />
          </View>
        ) : studentsQuery.isError ? (
          <SchoolersErrorState
            testID="admin-students-error"
            title="Could not load students"
            message={apiErrorMessage(studentsQuery.error)}
            onRetry={() => void studentsQuery.refetch()}
            retryLabel="Retry students"
          />
        ) : !filteredStudents.length ? (
          <SchoolersEmptyState
            testID="admin-students-empty"
            icon={<Users size={26} color={colors.primary} />}
            title={
              isFilteredEmpty ? 'No students match.' : 'No students yet.'
            }
            description={
              isFilteredEmpty
                ? 'No students match the current filters.'
                : 'Add your first student to get started.'
            }
            actionLabel="+ Add Student"
            onAction={openAdd}
          />
        ) : (
          <View style={{gap: spacing.space3}}>
            <View style={{gap: spacing.space2}}>
              {pageItems.map(student => {
                const attendance = attendanceLabel(student.attendance_status);
                const isActive = student.is_active !== false;
                return (
                  <TouchableOpacity
                    key={student.student_id}
                    testID={`admin-students-card-${student.student_id}`}
                    activeOpacity={0.85}
                    onPress={() => setViewStudent(student)}
                    style={[
                      styles.studentCard,
                      {
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <View style={styles.cardHeader}>
                      <SchoolersAvatar
                        uri={resolveMediaUrl(student.photo_url) || null}
                        name={student.name}
                        size={44}
                      />
                      <View style={styles.cardHeaderText}>
                        <Text
                          style={[
                            styles.studentName,
                            {
                              color: colors.text,
                              fontSize: typography.sizes.sm,
                            },
                          ]}>
                          {student.name}
                        </Text>
                        <Text
                          style={[
                            styles.admissionText,
                            {color: colors.textMuted},
                          ]}>
                          Adm. No: {student.admission_no}
                        </Text>
                        <View style={styles.badgeRow}>
                          <SchoolersBadge
                            label={attendance}
                            tone={attendanceTone(student.attendance_status)}
                            size="sm"
                          />
                          <SchoolersBadge
                            label={statusLabel(isActive)}
                            tone={statusTone(isActive)}
                            size="sm"
                          />
                        </View>
                      </View>
                    </View>

                    <View style={[styles.detailGrid, {marginTop: spacing.space2}]}>
                      <View style={styles.detailItem}>
                        <Text
                          style={[styles.detailLabel, {color: colors.textMuted}]}>
                          Roll Number
                        </Text>
                        <Text style={[styles.detailValue, {color: colors.text}]}>
                          {student.roll_number || '—'}
                        </Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text
                          style={[styles.detailLabel, {color: colors.textMuted}]}>
                          Class
                        </Text>
                        <Text style={[styles.detailValue, {color: colors.text}]}>
                          {classNameFor(student.class_id)}
                        </Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text
                          style={[styles.detailLabel, {color: colors.textMuted}]}>
                          Gender
                        </Text>
                        <Text style={[styles.detailValue, {color: colors.text}]}>
                          {student.gender || '—'}
                        </Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text
                          style={[styles.detailLabel, {color: colors.textMuted}]}>
                          Parent / Guardian
                        </Text>
                        <Text style={[styles.detailValue, {color: colors.text}]}>
                          {student.parent_name || 'Not provided'}
                        </Text>
                      </View>
                      <View style={styles.detailItem}>
                        <Text
                          style={[styles.detailLabel, {color: colors.textMuted}]}>
                          Contact
                        </Text>
                        <Text style={[styles.detailValue, {color: colors.text}]}>
                          {student.parent_phone || '—'}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.actionsRow, {gap: spacing.space2}]}>
                      <SchoolersButton
                        testID={`admin-students-view-${student.student_id}`}
                        label="View"
                        variant="outline"
                        size="compact"
                        leftIcon={<Eye size={13} color={colors.primary} />}
                        onPress={() => setViewStudent(student)}
                        style={styles.footerButton}
                      />
                      <SchoolersButton
                        testID={`admin-students-edit-${student.student_id}`}
                        label="Edit"
                        variant="subtle"
                        size="compact"
                        leftIcon={<Pencil size={13} color={colors.primary} />}
                        onPress={() => openEdit(student)}
                        style={styles.footerButton}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text
              testID="admin-students-range"
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                textAlign: 'center',
                marginTop: spacing.space1,
              }}>
              Showing {filteredStudents.length ? pageStart + 1 : 0}–
              {Math.min(pageStart + pageSize, filteredStudents.length)} of{' '}
              {filteredStudents.length} students
            </Text>
            <View style={styles.paginationRow}>
              <SchoolersPagination
                testID="admin-students-pagination"
                page={currentPage}
                totalPages={totalPages}
                onChange={setPage}
              />
              <SchoolersDropdown
                testID="admin-students-page-size"
                label="Page size"
                value={String(pageSize)}
                options={pageSizeOptions}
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

      <StudentViewSheet
        visible={Boolean(viewStudent)}
        student={viewStudent}
        onClose={() => setViewStudent(null)}
        onEdit={openEdit}
      />

      {formState ? (
        <StudentFormSheet
          key={
            formState.mode === 'edit'
              ? `edit-${formState.student.student_id}`
              : 'add'
          }
          mode={formState.mode}
          student={formState.mode === 'edit' ? formState.student : null}
          classes={classes}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      ) : null}
    </ScrollView>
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
    gap: 8,
  },
  headerTitle: {fontWeight: '700', flexShrink: 1},
  headerSubtitle: {marginTop: 4, lineHeight: 19},
  headerActions: {flexDirection: 'row', flexWrap: 'wrap'},
  loader: {marginTop: 12},
  summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16},
  summaryCard: {flexGrow: 1, flexBasis: 150},
  statValue: {fontWeight: '700', fontSize: 28},
  panel: {marginBottom: 16},
  filterRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  footerButton: {flex: 1},
  studentCard: {borderWidth: 1},
  cardHeader: {flexDirection: 'row', alignItems: 'center', gap: 10},
  cardHeaderText: {flex: 1, gap: 3},
  studentName: {fontWeight: '700'},
  admissionText: {fontSize: 12},
  badgeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2},
  detailGrid: {flexDirection: 'row', flexWrap: 'wrap', rowGap: 8},
  detailItem: {width: '50%', paddingRight: 8},
  detailLabel: {fontSize: 11, fontWeight: '600'},
  detailValue: {fontSize: 12, fontWeight: '600'},
  actionsRow: {flexDirection: 'row', marginTop: 10},
  paginationRow: {gap: 8, marginTop: 4},
});
