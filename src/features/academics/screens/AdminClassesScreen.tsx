import React, {useCallback, useMemo, useRef, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Eye, Plus, X} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersInput,
  SchoolersLoader,
  SchoolersPagination,
  SchoolersSearchBar,
  SchoolersConfirmationDialog,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {
  ClassSubject,
  TeacherRead,
  useClassOfferings,
  useClasses,
  useCreateClass,
  useDeleteClass,
  usePaginatedStudents,
  useTeachers,
  useUpdateClass,
} from '@/features/academics';
import {
  CLASS_SORT_OPTIONS,
  CLASS_STUDENT_COUNT_OPTIONS,
  filterClasses,
} from '@/features/academics/utils';
import type {SchoolClass} from '@/features/academics/types';

const PAGE_SIZE = 25;

export function AdminClassesScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();

  const [search, setSearch] = useState('');
  const [teacherFilter, setTeacherFilter] = useState<string | null>(null);
  const [studentCountFilter, setStudentCountFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('name');

  const classesQuery = useClasses();
  const teachersQuery = useTeachers();
  const createClass = useCreateClass();
  const updateClass = useUpdateClass();
  const deleteClassMutation = useDeleteClass();

  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const teachers = useMemo(() => teachersQuery.data ?? [], [teachersQuery.data]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [className, setClassName] = useState('');
  const [classTeacherStaffId, setClassTeacherStaffId] = useState<string | null>(null);

  const [_removeOpen, setRemoveOpen] = useState(false);
  const [removeId, setRemoveId] = useState<number | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'students' | 'subjects' | 'teacher'>('overview');
  const [drawerClassId, setDrawerClassId] = useState<number | null>(null);

  const formSessionRef = useRef(0);
  const savingRef = useRef(false);
  const isSavingClass = createClass.isPending || updateClass.isPending;
  const activeClassError = editingId != null ? updateClass.error : createClass.error;
  const hasActiveClassError = editingId != null ? updateClass.isError : createClass.isError;

  const filteredClasses = useMemo(
    () =>
      filterClasses(classes as any, teachers as any, {
        search,
        teacherId: teacherFilter,
        studentCount: studentCountFilter as any,
        sortBy: sortBy as any,
      }),
    [classes, teachers, search, teacherFilter, studentCountFilter, sortBy],
  );

  const totalClasses = classes.length;
  const classesWithTeacher = classes.filter(c => Boolean(c.class_teacher_staff_id)).length;
  const classesWithoutTeacher = totalClasses - classesWithTeacher;
  const totalStudents = classes.reduce((sum, c) => sum + (c.student_count || 0), 0);

  const optionMap = new Map(teachers.map(t => [t.staff_id, t.name]));

  const openDrawer = useCallback((classId: number) => {
    setDrawerClassId(classId);
    setDrawerTab('overview');
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    setDrawerClassId(null);
    setDrawerTab('overview');
  }, []);

  const resetClassForm = () => {
    formSessionRef.current += 1;
    savingRef.current = false;
    setFormOpen(false);
    setEditingId(null);
    setClassName('');
    setClassTeacherStaffId(null);
    createClass.reset();
    updateClass.reset();
  };

  const closeClassForm = () => {
    // Backdrop, Close and Android Back all reach here, so guard them too.
    if (savingRef.current || isSavingClass) return;
    resetClassForm();
  };

  const startCreateClass = () => {
    createClass.reset();
    updateClass.reset();
    formSessionRef.current += 1;
    setEditingId(null);
    setClassName('');
    setClassTeacherStaffId(null);
    setFormOpen(true);
  };

  const startEditClass = (cls: SchoolClass) => {
    createClass.reset();
    updateClass.reset();
    formSessionRef.current += 1;
    setEditingId(cls.class_id);
    setClassName(cls.name || '');
    setClassTeacherStaffId(
      cls.class_teacher_staff_id ? String(cls.class_teacher_staff_id) : null,
    );
    setFormOpen(true);
  };

  const handleCreate = async () => {
    const trimmed = className.trim();
    if (!trimmed) return;
    const session = formSessionRef.current;
    savingRef.current = true;
    try {
      await createClass.mutateAsync({
        name: trimmed,
        class_teacher_staff_id:
          classTeacherStaffId ? Number(classTeacherStaffId) : null,
      });
      if (formSessionRef.current !== session) return;
      resetClassForm();
    } catch {
      // shown inline from the active mutation error state
    } finally {
      if (formSessionRef.current === session) {
        savingRef.current = false;
      }
    }
  };

  const handleSave = async () => {
    if (!editingId) return;
    const trimmed = className.trim();
    if (!trimmed) return;
    const session = formSessionRef.current;
    savingRef.current = true;
    try {
      await updateClass.mutateAsync({
        id: editingId,
        payload: {
          name: trimmed,
          class_teacher_staff_id:
            classTeacherStaffId ? Number(classTeacherStaffId) : null,
        },
      });
      if (formSessionRef.current !== session) return;
      resetClassForm();
    } catch {
      // shown inline from the active mutation error state
    } finally {
      if (formSessionRef.current === session) {
        savingRef.current = false;
      }
    }
  };

  const handleRemove = async () => {
    if (!removeId) return;
    try {
      await deleteClassMutation.mutateAsync(removeId);
      setRemoveOpen(false);
      setRemoveId(null);
      deleteClassMutation.reset();
    } catch {
      // shown inside the open confirmation dialog
    }
  };

  const clearFilters = () => {
    setSearch('');
    setTeacherFilter(null);
    setStudentCountFilter('all');
    setSortBy('name');
  };

  const refresh = () => {
    void classesQuery.refetch();
  };

  const teacherNameFor = (staffId: number | null) => {
    if (!staffId) return 'Not assigned';
    return optionMap.get(staffId) || 'Not assigned';
  };

  return (
    <ScrollView
      testID="admin-classes-screen"
      style={[styles.scrollView, {backgroundColor: colors.surface}]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerLeft}>
            <Text
              style={[
                styles.headerTitle,
                {color: colors.text, fontSize: typography.sizes.pageTitle},
              ]}>
              Classes
            </Text>
          </View>
          <View style={[styles.headerActions, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-classes-refresh"
              label="Refresh"
              variant="outline"
              size="compact"
              leftIcon={<X size={14} color={colors.primary} />}
              onPress={refresh}
            />
            <SchoolersButton
              testID="admin-classes-add"
              label="+ Add Class"
              variant="primary"
              size="compact"
              leftIcon={<Plus size={14} color={colors.white} />}
              onPress={startCreateClass}
            />
          </View>
        </View>
        <Text
          style={[
            styles.headerSubtitle,
            {color: colors.textMuted, fontSize: typography.sizes.sm},
          ]}>
          Manage classes, class teachers, student assignments, and class details.
        </Text>
      </View>

      {classesQuery.isError ? (
        <SchoolersErrorState
          testID="admin-classes-error"
          title="Could not load classes"
          message={apiErrorMessage(classesQuery.error)}
          onRetry={refresh}
          retryLabel="Retry classes"
        />
      ) : classesQuery.isLoading ? (
        <View testID="admin-classes-loading">
          <SchoolersLoader label="Loading classes..." style={styles.spinner} />
        </View>
      ) : (
        <>
          <View style={[styles.summaryGrid, {gap: spacing.space3}]}>
            <SchoolersCard
              testID="admin-classes-summary-total"
              style={styles.summaryCard}
              title="Total Classes"
              subtitle="All classes in your school"
              headerRight={
                <SchoolersBadge
                  label={String(totalClasses)}
                  tone="primary"
                  size="sm"
                />
              }>
              <Text style={styles.statValue}>{totalClasses}</Text>
            </SchoolersCard>
            <SchoolersCard
              testID="admin-classes-summary-students"
              style={styles.summaryCard}
              title="Total Students"
              subtitle="Students enrolled across classes"
              headerRight={
                <SchoolersBadge label={String(totalStudents)} tone="neutral" size="sm" />
              }>
              <Text style={styles.statValue}>{totalStudents}</Text>
            </SchoolersCard>
            <SchoolersCard
              testID="admin-classes-summary-with-teacher"
              style={styles.summaryCard}
              title="Classes With Teachers"
              subtitle="Have an assigned class teacher"
              headerRight={
                <SchoolersBadge
                  label={String(classesWithTeacher)}
                  tone="success"
                  size="sm"
                />
              }>
              <Text style={styles.statValue}>{classesWithTeacher}</Text>
            </SchoolersCard>
            <SchoolersCard
              testID="admin-classes-summary-without-teacher"
              style={styles.summaryCard}
              title="Classes Without Teachers"
              subtitle="Awaiting teacher assignment"
              headerRight={
                <SchoolersBadge
                  label={String(classesWithoutTeacher)}
                  tone="warning"
                  size="sm"
                />
              }>
              <Text style={styles.statValue}>{classesWithoutTeacher}</Text>
            </SchoolersCard>
          </View>

          <SchoolersCard
            testID="admin-classes-filters"
            style={styles.panel}
            title="Filters"
            subtitle={
              search || teacherFilter || studentCountFilter !== 'all' || sortBy !== 'name'
                ? 'Filters applied'
                : 'Search and refine classes.'
            }>
            <View style={{gap: spacing.space3}}>
              <SchoolersSearchBar
                testID="admin-classes-search"
                value={search}
                onChangeText={setSearch}
                placeholder="Search by class name"
              />
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <View style={styles.filterField}>
                  <SchoolersDropdown
                    label="Class Teacher"
                    value={teacherFilter ?? ''}
                    options={[
                      {value: '', label: 'All Teachers'},
                      ...teachers.map(t => ({value: String(t.staff_id), label: t.name})),
                    ]}
                    onChange={value => setTeacherFilter(value || null)}
                    placeholder="All Teachers"
                    testID="admin-classes-teacher-filter"
                  />
                </View>
                <View style={styles.filterField}>
                  <SchoolersDropdown
                    label="Student Count"
                    value={studentCountFilter}
                    options={CLASS_STUDENT_COUNT_OPTIONS.map(o => ({value: o.value, label: o.label}))}
                    onChange={setStudentCountFilter}
                    placeholder="All sizes"
                    testID="admin-classes-student-count-filter"
                  />
                </View>
              </View>
              <View style={styles.filterField}>
                <SchoolersDropdown
                  label="Sort By"
                  value={sortBy}
                  options={CLASS_SORT_OPTIONS.map(o => ({value: o.value, label: o.label}))}
                  onChange={setSortBy}
                  placeholder="Sort by"
                  testID="admin-classes-sort-filter"
                />
              </View>
              <View style={[styles.filtersRow, {gap: spacing.space2}]}>
                <SchoolersButton
                  testID="admin-classes-apply-filters"
                  label="Apply Filters"
                  variant="primary"
                  size="compact"
                  leftIcon={<Plus size={14} color={colors.white} />}
                  onPress={() => {}}
                />
                {(search || teacherFilter || studentCountFilter !== 'all' || sortBy !== 'name') ? (
                  <SchoolersButton
                    testID="admin-classes-clear-filters"
                    label="Clear Filters"
                    variant="subtle"
                    size="compact"
                    onPress={clearFilters}
                  />
                ) : null}
              </View>
            </View>
          </SchoolersCard>

          <SchoolersCard
            testID="admin-classes-list"
            style={styles.panel}
            title="Class Directory"
            subtitle={`${filteredClasses.length} class${filteredClasses.length === 1 ? '' : 'es'} found`}
            headerRight={
              <SchoolersBadge label={String(filteredClasses.length)} tone="primary" size="sm" />
            }>
            {!filteredClasses.length ? (
              <SchoolersEmptyState
                testID="admin-classes-empty"
                icon={<Plus size={26} color={colors.primary} />}
                title="No classes found."
                description={
                  classes.length
                    ? 'No classes match the current filters.'
                    : 'Add your first class to get started.'
                }
                actionLabel="+ Add Class"
                onAction={startCreateClass}
              />
            ) : (
              <>
                <View style={{gap: spacing.space2}}>
                  {filteredClasses.map(cls => (
                    <TouchableOpacity
                      key={cls.class_id}
                      testID={`admin-classes-card-${cls.class_id}`}
                      style={[
                        styles.classCard,
                        {borderColor: colors.borderSoft, borderRadius: RADII.md, padding: spacing.space3},
                      ]}
                      onPress={() => openDrawer(cls.class_id)}>
                      <View style={styles.cardHeader}>
                        <View style={styles.avatarWrap}>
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
                              {initials(cls.name)}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.cardHeaderText}>
                          <Text
                            style={[
                              styles.className,
                              {color: colors.text, fontSize: typography.sizes.sm},
                            ]}>
                            {cls.name}
                          </Text>
                          <View style={styles.badgeRow}>
                            <SchoolersBadge
                              label={`#${String(cls.class_id).padStart(3, '0')}`}
                              tone="neutral"
                              size="sm"
                            />
                            <SchoolersBadge
                              label={teacherNameFor(cls.class_teacher_staff_id)}
                              tone={cls.class_teacher_staff_id ? 'success' : 'warning'}
                              size="sm"
                            />
                          </View>
                        </View>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Students</Text>
                        <Text style={styles.detailValue}>{cls.student_count}</Text>
                        <Text style={styles.divider}>·</Text>
                        <Text style={styles.detailLabel}>Teacher</Text>
                        <Text style={styles.detailValue}>
                          {teacherNameFor(cls.class_teacher_staff_id)}
                        </Text>
                      </View>
                      <View style={styles.actionsWrap}>
                        <SchoolersButton
                          testID={`admin-classes-view-${cls.class_id}`}
                          label="Details"
                          variant="outline"
                          size="compact"
                          leftIcon={<Eye size={13} color={colors.primary} />}
                          onPress={() => openDrawer(cls.class_id)}
                          style={styles.actionButton}
                        />
                        <SchoolersButton
                          testID={`admin-classes-edit-${cls.class_id}`}
                          label="Edit"
                          variant="subtle"
                          size="compact"
                          onPress={() => startEditClass(cls)}
                          style={styles.actionButton}
                        />
                        <SchoolersButton
                          testID={`admin-classes-remove-${cls.class_id}`}
                          label="Remove"
                          variant="danger"
                          size="compact"
                          onPress={() => {
                            deleteClassMutation.reset();
                            setRemoveId(cls.class_id);
                            setRemoveOpen(true);
                          }}
                          style={styles.actionButton}
                        />
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
          </SchoolersCard>

          <SchoolersConfirmationDialog
            visible={Boolean(removeId)}
            title="Remove class"
            message="Removing this class will soft-delete it. Its timetable and enrolment records are preserved."
            confirmLabel="Remove"
            cancelLabel="Cancel"
            tone="danger"
            loading={deleteClassMutation.isPending}
            error={
              deleteClassMutation.isError
                ? apiErrorMessage(deleteClassMutation.error)
                : null
            }
            errorTestID="admin-classes-remove-error"
            onConfirm={() => void handleRemove()}
            onCancel={() => {
              setRemoveOpen(false);
              setRemoveId(null);
              deleteClassMutation.reset();
            }}
            testID="admin-classes-remove-dialog"
          />
        </>
      )}

      <SchoolersBottomSheet
        visible={formOpen}
        onClose={closeClassForm}
        title={editingId ? 'Edit Class' : 'Add Class'}
        subtitle={
          editingId
            ? 'Update this class and its class teacher.'
            : 'Create a new class and optionally assign a class teacher.'
        }
        testID="admin-classes-form-sheet"
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              label="Cancel"
              variant="outline"
              onPress={closeClassForm}
              disabled={isSavingClass}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-classes-form-save"
              label={
                isSavingClass
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Add Class'
              }
              variant="primary"
              onPress={() => {
                if (editingId) {
                  void handleSave();
                } else {
                  void handleCreate();
                }
              }}
              loading={isSavingClass}
              style={styles.footerButton}
            />
          </View>
        }>
        {formOpen ? (
          <View style={{gap: spacing.space3}}>
            {hasActiveClassError && (
              <FormBanner
                testID="admin-classes-form-error"
                tone="error"
                message={apiErrorMessage(activeClassError)}
              />
            )}
            <SchoolersInput
              testID="admin-classes-name-input"
              label="Class name"
              required
              value={className}
              onChangeText={setClassName}
              placeholder="e.g. Grade 6 - A"
              error={hasActiveClassError ? 'Enter a class name' : undefined}
            />
            <SchoolersDropdown
              label="Class teacher"
              value={classTeacherStaffId ?? ''}
              options={[
                {value: '', label: 'No class teacher'},
                ...teachers.map(t => ({value: String(t.staff_id), label: t.name})),
              ]}
              onChange={value => setClassTeacherStaffId(value || null)}
              placeholder="No class teacher"
              error={hasActiveClassError ? 'Could not assign teacher' : undefined}
              testID="admin-classes-teacher-dropdown"
              disabled={isSavingClass}
            />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.xs,
                marginTop: spacing.space1,
              }}>
              Leave the teacher unset to create the class without a class teacher.
            </Text>
          </View>
        ) : null}
      </SchoolersBottomSheet>

      <SchoolersBottomSheet
        visible={drawerOpen}
        onClose={closeDrawer}
        title="Class Details"
        subtitle={
          drawerClassId != null
            ? classes.find(c => c.class_id === drawerClassId)?.name
            : undefined
        }
        testID="admin-classes-details-sheet"
        footer={
          <SchoolersButton
            label="Close"
            variant="outline"
            onPress={closeDrawer}
            fullWidth
          />
        }>
        {drawerOpen && drawerClassId != null ? (
          <ClassDrawer
            key={drawerClassId}
            classId={drawerClassId}
            tab={drawerTab}
            onTabChange={setDrawerTab}
          />
        ) : null}
      </SchoolersBottomSheet>
    </ScrollView>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface ClassDrawerProps {
  classId: number;
  tab: 'overview' | 'students' | 'subjects' | 'teacher';
  onTabChange: (tab: 'overview' | 'students' | 'subjects' | 'teacher') => void;
  // closeDrawer intentionally omitted - bottom sheet is controlled by parent
}

function ClassDrawer({
  classId,
  tab,
  onTabChange,
}: ClassDrawerProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();

  const [studentPage, setStudentPage] = useState(1);
  const classesQuery = useClasses();
  const offeringsQuery = useClassOfferings(classId);
  const studentsQuery = usePaginatedStudents(classId, studentPage);
  const teachersQuery = useTeachers();

  const cls = classesQuery.data?.find(c => c.class_id === classId);
  const teacherName = cls
    ? teachersQuery.data?.find(t => t.staff_id === cls.class_teacher_staff_id)?.name ??
      'Not assigned'
    : 'Not assigned';

  const offerings = offeringsQuery.data ?? [];

  return (
    <View style={{gap: spacing.space4}}>
      <View style={styles.tabBar}>
        {['overview', 'students', 'subjects', 'teacher'].map(t => (
          <TouchableOpacity
            key={t}
            testID={`admin-classes-drawer-tab-${t}`}
            style={[
              styles.tabButton,
              tab === t && styles.tabButtonActive,
            ]}
            onPress={() => onTabChange(t as 'overview' | 'students' | 'subjects' | 'teacher')}>
            <Text
              style={[
                styles.tabLabel,
                {
                  color: tab === t ? colors.primary : colors.textMuted,
                  fontWeight: typography.weights.semibold,
                },
              ]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'overview' ? (
        <View style={{gap: spacing.space3}}>
          <View
            style={[
              styles.infoBox,
              {backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft},
            ]}>
            <Text style={styles.infoLabel}>Class Name</Text>
            <Text style={styles.infoValue}>{cls?.name || '—'}</Text>
            <Text style={styles.infoLabel}>Class ID</Text>
            <Text style={styles.infoValue}>#{String(classId).padStart(3, '0')}</Text>
            <Text style={styles.infoLabel}>Class Teacher</Text>
            <Text style={styles.infoValue}>{teacherName}</Text>
            <Text style={styles.infoLabel}>Total Students</Text>
            <Text style={styles.infoValue}>{cls?.student_count || 0}</Text>
          </View>
        </View>
      ) : tab === 'students' ? (
        <StudentsView
          studentsQuery={studentsQuery}
          page={studentPage}
          onPageChange={setStudentPage}
        />
      ) : tab === 'subjects' ? (
        <SubjectsView offerings={offerings} offeringsQuery={offeringsQuery} />
      ) : (
        <TeacherView cls={cls} teachers={teachersQuery.data ?? []} />
      )}
    </View>
  );
}

function StudentsView({
  studentsQuery,
  page: requestedPage,
  onPageChange,
}: {
  studentsQuery: ReturnType<typeof usePaginatedStudents>;
  page: number;
  onPageChange: (page: number) => void;
}): React.JSX.Element {
  const {colors, spacing, radii} = useTheme();
  const studentsPage = studentsQuery.data;

  if (studentsQuery.isError) {
    return (
      <SchoolersErrorState
        title="Could not load students"
        message={apiErrorMessage(studentsQuery.error)}
        onRetry={() => void studentsQuery.refetch()}
        retryLabel="Retry students"
      />
    );
  }
  if (studentsQuery.isLoading) {
    return <SchoolersLoader label="Loading students..." style={styles.spinner} />;
  }

  const students = studentsPage?.students ?? [];
  const total = studentsPage?.total ?? 0;
  const page = studentsPage?.page ?? requestedPage;
  const pageSize = studentsPage?.page_size ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <View style={{gap: spacing.space3}}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Students</Text>
        <Text style={styles.sectionSubtitle}>
          {total} student{total === 1 ? '' : 's'} in this class
        </Text>
      </View>
      {!students.length ? (
        <SchoolersEmptyState
          icon={<Text style={{fontSize: 26}}>👤</Text>}
          title="No students in this class."
          description="Students assigned to this class will appear here."
        />
      ) : (
        <View style={{gap: spacing.space2}}>
          {students.map(student => (
            <View
              key={student.student_id}
              testID={`admin-classes-drawer-student-${student.student_id}`}
              style={[
                styles.studentRow,
                {borderColor: colors.borderSoft, borderRadius: radii.md, padding: spacing.space2},
              ]}>
              <View style={styles.avatarWrap}>
                <View
                  style={[
                    styles.avatar,
                    {backgroundColor: colors.primaryLight},
                  ]}>
                  <Text style={[styles.avatarText, {color: colors.primary}]}>
                    {initials(student.name)}
                  </Text>
                </View>
              </View>
              <View style={styles.studentInfo}>
                <Text style={[styles.studentName, {color: colors.text}]}>
                  {student.name}
                </Text>
                <Text style={styles.studentSub}>
                  {student.admission_no ? `Admission ${student.admission_no}` : '—'}
                  {student.class_name ? ` · ${student.class_name}` : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
      {totalPages > 1 && (
        <SchoolersPagination
          testID="admin-classes-drawer-students-pagination"
          page={page}
          totalPages={totalPages}
          onChange={onPageChange}
          style={styles.pagination}
        />
      )}
    </View>
  );
}

function SubjectsView({
  offerings,
  offeringsQuery,
}: {
  offerings: ClassSubject[];
  offeringsQuery: ReturnType<typeof useClassOfferings>;
}): React.JSX.Element {
  const {colors, spacing, radii} = useTheme();

  if (offeringsQuery.isError) {
    return (
      <SchoolersErrorState
        title="Could not load subjects"
        message={apiErrorMessage(offeringsQuery.error)}
        onRetry={() => void offeringsQuery.refetch()}
        retryLabel="Retry subjects"
      />
    );
  }
  if (offeringsQuery.isLoading) {
    return <SchoolersLoader label="Loading subjects..." style={styles.spinner} />;
  }

  return (
    <View style={{gap: spacing.space3}}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Subjects</Text>
        <Text style={styles.sectionSubtitle}>
          {offerings.length} subject{offerings.length === 1 ? '' : 's'} assigned to this class
        </Text>
      </View>
      {!offerings.length ? (
        <SchoolersEmptyState
          icon={<Text style={{fontSize: 26}}>📖</Text>}
          title="No subjects assigned yet."
          description="Subjects will appear here once they are offered for this class."
        />
      ) : (
        <View style={{gap: spacing.space2}}>
          {offerings.map(offering => (
            <View
              key={offering.subject_id}
              testID={`admin-classes-drawer-subject-${offering.subject_id}`}
              style={[
                styles.subjectRow,
                {borderColor: colors.borderSoft, borderRadius: radii.md, padding: spacing.space2},
              ]}>
              <View style={styles.subjectInfo}>
                <Text style={[styles.subjectName, {color: colors.text}]}>
                  {offering.subject_name}
                </Text>
                <Text style={styles.subjectSub}>
                  {offering.is_required ? 'Required' : 'Elective'}
                </Text>
              </View>
              <SchoolersBadge
                label={offering.is_required ? 'Required' : 'Elective'}
                tone={offering.is_required ? 'primary' : 'neutral'}
                size="sm"
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function TeacherView({
  cls,
  teachers,
}: {
  cls: SchoolClass | undefined;
  teachers: TeacherRead[];
}): React.JSX.Element {
  const {colors, spacing} = useTheme();

  const teacher = teachers.find(t => t.staff_id === cls?.class_teacher_staff_id);

  return (
    <View style={{gap: spacing.space3}}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Class Teacher</Text>
        <Text style={styles.sectionSubtitle}>
          Assigned staff member for this class
        </Text>
      </View>
      {!teacher ? (
        <SchoolersEmptyState
          icon={<Text style={{fontSize: 26}}>👨‍🏫</Text>}
          title="No class teacher assigned."
          description="Assign a teacher from the Edit Class form to manage this class."
        />
      ) : (
        <View
          style={[
            styles.infoBox,
            {backgroundColor: colors.surfaceRaised, borderColor: colors.borderSoft},
          ]}>
          <Text style={styles.infoLabel}>Teacher</Text>
          <Text style={styles.infoValue}>{teacher.name}</Text>
          <Text style={styles.infoLabel}>Staff ID</Text>
          <Text style={styles.infoValue}>#{String(teacher.staff_id).padStart(3, '0')}</Text>
          <Text style={styles.infoLabel}>Role</Text>
          <Text style={styles.infoValue}>{teacher.role_title || teacher.role}</Text>
          <Text style={styles.infoLabel}>Status</Text>
          <Text style={styles.infoValue}>
            {teacher.is_active ? 'Active' : 'Inactive'}
          </Text>
        </View>
      )}
    </View>
  );
}

const SPACE = {space1: 4, space2: 8, space3: 12, space4: 16};
const RADII = {sm: 6, md: 10};
const COLORS = {
  primary: '#104863',
  primaryLight: '#d7e8f0',
  text: '#142c3b',
  textMuted: '#536a77',
  textSubtle: '#687e8a',
  borderSoft: '#d5e0e5',
  success: '#176b49',
  warning: '#805100',
};

const styles = StyleSheet.create({
  scrollView: {flex: 1},
  content: {padding: 16, paddingBottom: 32},
  header: {marginBottom: 16},
  headerTop: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  headerLeft: {flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1},
  headerTitle: {fontWeight: '700'},
  headerSubtitle: {marginTop: 4, lineHeight: 19},
  headerActions: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 12},
  spinner: {marginTop: 24},
  summaryGrid: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16},
  summaryCard: {flexGrow: 1, flexBasis: 150},
  statValue: {fontWeight: '700', fontSize: 28},
  panel: {marginBottom: 16},
  filtersRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end'},
  filterField: {minWidth: 140, flex: 1},
  pagination: {marginTop: 8},
  classCard: {borderWidth: 1},
  cardHeader: {flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10},
  avatarWrap: {flex: 0, flexDirection: 'row', alignItems: 'center'},
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 12, fontWeight: '700'},
  cardHeaderText: {flex: 1, gap: 4},
  className: {fontWeight: '700'},
  badgeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  detailRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 6},
  detailLabel: {fontSize: 12, color: COLORS.textMuted},
  detailValue: {fontWeight: '600', fontSize: 12},
  divider: {color: COLORS.textSubtle},
  actionsWrap: {flexDirection: 'row', gap: SPACE.space2, marginTop: SPACE.space2},
  actionButton: {flex: 1},
  sheetFooter: {flexDirection: 'row', alignItems: 'center'},
  footerButton: {flex: 1},
  tabBar: {flexDirection: 'row', gap: 6, marginBottom: SPACE.space3},
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACE.space2,
    borderColor: COLORS.borderSoft,
    borderWidth: 1,
    borderRadius: RADII.md,
  },
  tabButtonActive: {borderColor: COLORS.primary, backgroundColor: COLORS.primaryLight},
  tabLabel: {fontSize: 12},
  infoBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACE.space3,
    gap: SPACE.space2,
  },
  infoLabel: {fontSize: 12, color: COLORS.textMuted, fontWeight: '600'},
  infoValue: {fontSize: 14, color: COLORS.text, fontWeight: '600'},
  sectionHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACE.space1},
  sectionTitle: {fontWeight: '700', fontSize: 14, color: COLORS.text},
  sectionSubtitle: {fontSize: 12, color: COLORS.textMuted},
  studentRow: {flexDirection: 'row', alignItems: 'center', gap: SPACE.space2},
  studentInfo: {flex: 1},
  studentName: {fontWeight: '600', color: COLORS.text},
  studentSub: {fontSize: 12, color: COLORS.textMuted},
  subjectRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.space2, paddingVertical: SPACE.space1},
  subjectInfo: {flex: 1},
  subjectName: {fontWeight: '600', color: COLORS.text},
  subjectSub: {fontSize: 12, color: COLORS.textMuted},
});

export default AdminClassesScreen;
