/**
 * Admin subjects screen — subject catalog with search/status/sort filters,
 * summary KPIs, pagination and a create/edit form plus activate/deactivate
 * confirmations. Mirrors `schoolers_frontend/src/pages/admin/AdminSubjects.jsx`.
 */

import React, {useMemo, useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {BookOpen, Plus} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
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
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {
  filterSubjects,
  SUBJECT_SORT_OPTIONS,
  SUBJECT_STATUS_OPTIONS,
} from '@/features/academics/utils';
import {
  useActivateSubject,
  useCreateSubject,
  useDeactivateSubject,
  useSubjects,
  useUpdateSubject,
} from '@/features/academics/hooks';

const PAGE_SIZE = 10;

type StatusFilter = 'all' | 'active' | 'inactive';
type SortFilter = 'A-Z' | 'Z-A';

interface ToggleTarget {
  id: number;
  toActive: boolean;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AdminSubjectsScreen(): React.JSX.Element {
  const {colors, spacing, typography, radii} = useTheme();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortFilter>('A-Z');
  const [page, setPage] = useState(1);

  const subjectsQuery = useSubjects();
  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const activateSubject = useActivateSubject();
  const deactivateSubject = useDeactivateSubject();

  const subjects = useMemo(() => subjectsQuery.data ?? [], [subjectsQuery.data]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectDescription, setSubjectDescription] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [toggleTarget, setToggleTarget] = useState<ToggleTarget | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const formSessionRef = useRef(0);
  const savingRef = useRef(false);
  const isSavingSubject = createSubject.isPending || updateSubject.isPending;

  const filteredSubjects = useMemo(
    () => filterSubjects(subjects, {search, status: statusFilter, sortBy}),
    [subjects, search, statusFilter, sortBy],
  );

  const totalPages = Math.max(1, Math.ceil(filteredSubjects.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredSubjects.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const totalSubjects = subjects.length;
  const activeSubjects = subjects.filter(s => s.is_active).length;
  const inactiveSubjects = totalSubjects - activeSubjects;
  const classesAssignedTotal = subjects.reduce(
    (sum, s) => sum + (s.classes_assigned || 0),
    0,
  );

  const hasActiveFilters =
    search.trim() !== '' || statusFilter !== 'all' || sortBy !== 'A-Z';

  const resetSubjectForm = () => {
    formSessionRef.current += 1;
    savingRef.current = false;
    setFormOpen(false);
    setEditingId(null);
    setSubjectName('');
    setSubjectCode('');
    setSubjectDescription('');
    setNameError(null);
    setFormError(null);
    createSubject.reset();
    updateSubject.reset();
  };

  const closeForm = () => {
    // Backdrop, Close and Android Back all reach here, so guard them too.
    if (savingRef.current || isSavingSubject) return;
    resetSubjectForm();
  };

  const openCreate = () => {
    createSubject.reset();
    updateSubject.reset();
    formSessionRef.current += 1;
    setEditingId(null);
    setSubjectName('');
    setSubjectCode('');
    setSubjectDescription('');
    setNameError(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (id: number) => {
    const subject = subjects.find(s => s.subject_id === id);
    if (!subject) return;
    createSubject.reset();
    updateSubject.reset();
    formSessionRef.current += 1;
    setEditingId(id);
    setSubjectName(subject.name || '');
    setSubjectCode(subject.code || '');
    setSubjectDescription(subject.description || '');
    setNameError(null);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    const trimmedName = subjectName.trim();
    if (!trimmedName) {
      setNameError('Enter a subject name');
      return;
    }
    const payload = {
      name: trimmedName,
      code: subjectCode.trim() || undefined,
      description: subjectDescription.trim() || undefined,
    };
    const session = formSessionRef.current;
    savingRef.current = true;
    try {
      if (editingId != null) {
        await updateSubject.mutateAsync({id: editingId, payload});
      } else {
        await createSubject.mutateAsync(payload);
      }
      if (formSessionRef.current !== session) return;
      resetSubjectForm();
    } catch (err) {
      if (formSessionRef.current !== session) return;
      setFormError(apiErrorMessage(err));
    } finally {
      if (formSessionRef.current === session) {
        savingRef.current = false;
      }
    }
  };

  const handleToggle = async () => {
    if (!toggleTarget) return;
    setToggleError(null);
    try {
      if (toggleTarget.toActive) {
        await activateSubject.mutateAsync(toggleTarget.id);
      } else {
        await deactivateSubject.mutateAsync(toggleTarget.id);
      }
      setToggleTarget(null);
    } catch (err) {
      setToggleError(apiErrorMessage(err));
      setToggleTarget(null);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setSortBy('A-Z');
    setPage(1);
  };

  if (subjectsQuery.isLoading) {
    return (
      <View
        style={[styles.centered, {backgroundColor: colors.surface}]}
        testID="admin-subjects-loading">
        <SchoolersLoader label="Loading subjects..." />
      </View>
    );
  }

  if (subjectsQuery.isError) {
    return (
      <View
        style={[
          styles.centered,
          {backgroundColor: colors.surface, padding: spacing.space4},
        ]}>
        <SchoolersErrorState
          title="Could not load subjects"
          message={apiErrorMessage(subjectsQuery.error)}
          onRetry={() => void subjectsQuery.refetch()}
          retryLabel="Retry subjects"
          testID="admin-subjects-error"
        />
      </View>
    );
  }

  const toggleBusy = activateSubject.isPending || deactivateSubject.isPending;

  return (
    <ScrollView
      style={[styles.screen, {backgroundColor: colors.surface}]}
      contentContainerStyle={{
        padding: spacing.space4,
        paddingBottom: spacing.space8,
      }}
      keyboardShouldPersistTaps="handled"
      testID="admin-subjects-screen">
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text
            style={[
              styles.pageTitle,
              {color: colors.text, fontSize: typography.sizes.pageTitle},
            ]}>
            Subject Catalog
          </Text>
          <Text style={[styles.pageSubtitle, {color: colors.textMuted}]}>
            Manage subjects, codes, and descriptions.
          </Text>
        </View>
        <SchoolersButton
          testID="admin-subjects-add"
          label="Add Subject"
          variant="primary"
          size="compact"
          leftIcon={<Plus size={15} color={colors.white} />}
          onPress={openCreate}
        />
      </View>

      {/* Summary cards */}
      <View style={[styles.summaryRow, {gap: spacing.space2}]}>
        <View
          testID="admin-subjects-kpi-total"
          style={[
            styles.kpiCard,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.borderSoft,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>
            Total Subjects
          </Text>
          <Text style={[styles.kpiValue, {color: colors.text}]}>
            {totalSubjects}
          </Text>
        </View>
        <View
          testID="admin-subjects-kpi-active"
          style={[
            styles.kpiCard,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.borderSoft,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>Active</Text>
          <Text style={[styles.kpiValue, {color: colors.success}]}>
            {activeSubjects}
          </Text>
        </View>
        <View
          testID="admin-subjects-kpi-inactive"
          style={[
            styles.kpiCard,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.borderSoft,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>
            Inactive
          </Text>
          <Text style={[styles.kpiValue, {color: colors.warning}]}>
            {inactiveSubjects}
          </Text>
        </View>
        <View
          testID="admin-subjects-kpi-classes"
          style={[
            styles.kpiCard,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.borderSoft,
              borderRadius: radii.md,
              padding: spacing.space3,
            },
          ]}>
          <Text style={[styles.kpiLabel, {color: colors.textMuted}]}>
            Classes Assigned
          </Text>
          <Text style={[styles.kpiValue, {color: colors.primary}]}>
            {classesAssignedTotal}
          </Text>
        </View>
      </View>

      {/* Filters */}
      <SchoolersCard
        testID="admin-subjects-filters"
        style={styles.panel}
        title="Filters"
        subtitle={
          hasActiveFilters
            ? 'Filters applied'
            : 'Search and refine subjects.'
        }>
        <View style={{gap: spacing.space3}}>
          <SchoolersSearchBar
            testID="admin-subjects-search"
            value={search}
            onChangeText={value => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search by name or code"
          />
          <View style={[styles.filtersRow, {gap: spacing.space2}]}>
            <View style={styles.filterField}>
              <SchoolersDropdown
                label="Status"
                value={statusFilter}
                options={SUBJECT_STATUS_OPTIONS.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
                onChange={value => {
                  setStatusFilter(value as StatusFilter);
                  setPage(1);
                }}
                placeholder="All Status"
                testID="admin-subjects-status-filter"
              />
            </View>
            <View style={styles.filterField}>
              <SchoolersDropdown
                label="Sort By"
                value={sortBy}
                options={SUBJECT_SORT_OPTIONS.map(option => ({
                  value: option.value,
                  label: option.label,
                }))}
                onChange={value => {
                  setSortBy(value as SortFilter);
                  setPage(1);
                }}
                placeholder="Sort by"
                testID="admin-subjects-sort-filter"
              />
            </View>
          </View>
          <View style={[styles.filtersRow, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="admin-subjects-apply-filters"
              label="Apply Filters"
              variant="primary"
              size="compact"
              onPress={() => setPage(1)}
            />
            {hasActiveFilters ? (
              <SchoolersButton
                testID="admin-subjects-clear-filters"
                label="Clear Filters"
                variant="subtle"
                size="compact"
                onPress={clearFilters}
              />
            ) : null}
          </View>
        </View>
      </SchoolersCard>

      {/* Subject list */}
      <SchoolersCard
        testID="admin-subjects-list"
        style={styles.panel}
        title="Subject Directory"
        subtitle={`${filteredSubjects.length} subject${
          filteredSubjects.length === 1 ? '' : 's'
        } found`}
        headerRight={
          <SchoolersBadge
            label={String(filteredSubjects.length)}
            tone="primary"
            size="sm"
          />
        }>
        {toggleError ? (
          <FormBanner
            testID="admin-subjects-toggle-error"
            tone="error"
            message={toggleError}
          />
        ) : null}
        {!filteredSubjects.length ? (
          <SchoolersEmptyState
            testID="admin-subjects-empty"
            icon={<BookOpen size={26} color={colors.primary} />}
            title="No subjects found."
            description={
              subjects.length
                ? 'No subjects match the current filters.'
                : 'Add your first subject to get started.'
            }
            actionLabel="Add Subject"
            onAction={openCreate}
          />
        ) : (
          <>
            <View style={{gap: spacing.space2}}>
              {pageItems.map(subject => (
                <View
                  key={subject.subject_id}
                  testID={`admin-subjects-card-${subject.subject_id}`}
                  style={[
                    styles.subjectCard,
                    {
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space3,
                      backgroundColor: colors.card,
                    },
                  ]}>
                  <View style={styles.subjectTop}>
                    <View
                      style={[
                        styles.avatar,
                        {backgroundColor: colors.primaryLight},
                      ]}>
                      <Text style={[styles.avatarText, {color: colors.primary}]}>
                        {initials(subject.name)}
                      </Text>
                    </View>
                    <View style={styles.subjectInfo}>
                      <Text
                        style={[
                          styles.subjectName,
                          {color: colors.text},
                        ]}>
                        {subject.name}
                      </Text>
                      <Text
                        style={[
                          styles.subjectMeta,
                          {color: colors.textMuted},
                        ]}>
                        #{String(subject.subject_id).padStart(3, '0')}
                        {subject.code ? ` · ${subject.code}` : ''}
                        {' · '}
                        {subject.classes_assigned || 0} class
                        {(subject.classes_assigned || 0) === 1 ? '' : 'es'}
                      </Text>
                      {subject.description ? (
                        <Text
                          style={[
                            styles.subjectDescription,
                            {color: colors.textMuted},
                          ]}>
                          {subject.description}
                        </Text>
                      ) : null}
                    </View>
                    <SchoolersBadge
                      label={subject.is_active ? 'Active' : 'Inactive'}
                      tone={subject.is_active ? 'success' : 'warning'}
                      size="sm"
                    />
                  </View>
                  <View style={[styles.actionsRow, {gap: spacing.space2}]}>
                    <SchoolersButton
                      testID={`admin-subjects-edit-${subject.subject_id}`}
                      label="Edit"
                      variant="outline"
                      size="compact"
                      onPress={() => openEdit(subject.subject_id)}
                      style={styles.actionButton}
                    />
                    <SchoolersButton
                      testID={`admin-subjects-${
                        subject.is_active ? 'deactivate' : 'activate'
                      }-${subject.subject_id}`}
                      label={subject.is_active ? 'Deactivate' : 'Activate'}
                      variant={subject.is_active ? 'danger' : 'subtle'}
                      size="compact"
                      onPress={() =>
                        setToggleTarget({
                          id: subject.subject_id,
                          toActive: !subject.is_active,
                        })
                      }
                      style={styles.actionButton}
                    />
                  </View>
                </View>
              ))}
            </View>
            <SchoolersPagination
              testID="admin-subjects-pagination"
              page={currentPage}
              totalPages={totalPages}
              onChange={setPage}
              style={styles.pagination}
            />
          </>
        )}
      </SchoolersCard>

      {/* Create / edit sheet */}
      <SchoolersBottomSheet
        visible={formOpen}
        onClose={closeForm}
        title={editingId != null ? 'Edit Subject' : 'Add Subject'}
        subtitle={
          editingId != null
            ? "Update this subject's name, code, and description."
            : 'Create a new subject and optionally add a code and description.'
        }
        testID="admin-subjects-form-sheet"
        footer={
          <View style={[styles.sheetFooter, {gap: spacing.space2}]}>
            <SchoolersButton
              label="Cancel"
              variant="outline"
              onPress={closeForm}
              disabled={isSavingSubject}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="admin-subjects-form-save"
              label={
                isSavingSubject
                  ? 'Saving...'
                  : editingId != null
                    ? 'Save Changes'
                    : 'Add Subject'
              }
              variant="primary"
              onPress={() => void handleSave()}
              loading={isSavingSubject}
              style={styles.footerButton}
            />
          </View>
        }>
        {formOpen ? (
          <View style={{gap: spacing.space3}}>
            {formError ? (
              <FormBanner
                testID="admin-subjects-form-error"
                tone="error"
                message={formError}
              />
            ) : null}
            <SchoolersInput
              testID="admin-subjects-name-input"
              label="Subject name"
              required
              value={subjectName}
              onChangeText={value => {
                setSubjectName(value);
                if (nameError) setNameError(null);
              }}
              placeholder="e.g. Mathematics"
              error={nameError}
            />
            <SchoolersInput
              testID="admin-subjects-code-input"
              label="Subject code"
              value={subjectCode}
              onChangeText={setSubjectCode}
              placeholder="e.g. MATH"
              hint="Short subject identifier (max 20 chars)."
              maxLength={20}
            />
            <SchoolersInput
              testID="admin-subjects-description-input"
              label="Description"
              value={subjectDescription}
              onChangeText={setSubjectDescription}
              placeholder="Brief description about the subject..."
              hint="Free-text subject summary (max 200 chars)."
              maxLength={200}
              multiline
            />
          </View>
        ) : null}
      </SchoolersBottomSheet>

      {/* Activate / deactivate confirmation */}
      {toggleTarget ? (
        <SchoolersConfirmationDialog
          visible
          testID={
            toggleTarget.toActive
              ? 'admin-subjects-activate-confirm'
              : 'admin-subjects-deactivate-confirm'
          }
          title={toggleTarget.toActive ? 'Activate subject' : 'Deactivate subject'}
          message={
            toggleTarget.toActive
              ? 'Activate this subject so it becomes available for classes again?'
              : 'Deactivating this subject will hide it from class offerings. Marks and timetable history are preserved. Continue?'
          }
          confirmLabel={toggleTarget.toActive ? 'Activate' : 'Deactivate'}
          cancelLabel="Cancel"
          tone={toggleTarget.toActive ? 'primary' : 'danger'}
          loading={toggleBusy}
          onConfirm={() => void handleToggle()}
          onCancel={() => setToggleTarget(null)}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1},
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  headerText: {flex: 1},
  pageTitle: {fontWeight: '700'},
  pageSubtitle: {marginTop: 4, lineHeight: 19},
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  kpiCard: {
    borderWidth: 1,
    flexGrow: 1,
    flexBasis: 140,
  },
  kpiLabel: {fontSize: 12, fontWeight: '600'},
  kpiValue: {fontWeight: '700', fontSize: 26, marginTop: 4},
  panel: {marginBottom: 16},
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
  },
  filterField: {minWidth: 140, flex: 1},
  subjectCard: {borderWidth: 1},
  subjectTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {fontSize: 12, fontWeight: '700'},
  subjectInfo: {flex: 1, gap: 2},
  subjectName: {fontWeight: '700', fontSize: 14},
  subjectMeta: {fontSize: 12},
  subjectDescription: {fontSize: 12, marginTop: 2},
  actionsRow: {flexDirection: 'row', marginTop: 10},
  actionButton: {flex: 1},
  pagination: {marginTop: 8},
  sheetFooter: {flexDirection: 'row', alignItems: 'center'},
  footerButton: {flex: 1},
});

export default AdminSubjectsScreen;
