import React, {useCallback, useMemo, useState} from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Eye} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersConfirmationDialog,
  SchoolersDropdown,
  SchoolersEmptyState as SES,
  SchoolersInput,
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {filterSubjects} from '@/features/academics/utils';
import {useSubjects, useCreateSubject, useUpdateSubject, useActivateSubject, useDeactivateSubject} from '@/features/academics/hooks';

export function AdminSubjectsScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<'A-Z' | 'Z-A'>('A-Z');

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
  const [formError, setFormError] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<number | null>(null);
  const [deactivatingId, setDeactivatingId] = useState<number | null>(null);

  const filteredSubjects = useMemo(
    () => filterSubjects(subjects, {search, status: statusFilter, sortBy}),
    [subjects, search, statusFilter, sortBy],
  );

  const totalSubjects = subjects.length;
  const activeSubjects = subjects.filter(s => s.is_active).length;
  const inactiveSubjects = subjects.filter(s => !s.is_active).length;

  const openForm = useCallback((editing: boolean, id?: number) => {
    setFormOpen(true);
    if (editing && id != null) {
      const subj = subjects.find(s => s.subject_id === id);
      if (subj) {
        setSubjectName(subj.name);
        setSubjectCode(subj.code || '');
        setSubjectDescription(subj.description || '');
        setEditingId(id);
      }
    } else {
      setEditingId(null);
      setSubjectName('');
      setSubjectCode('');
      setSubjectDescription('');
    }
  }, [subjects]);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditingId(null);
    setSubjectName('');
    setSubjectCode('');
    setSubjectDescription('');
    setFormError(null);
  }, []);

  const handleSave = async () => {
    if (!subjectName.trim()) return;
    if (editingId) {
      try {
        await updateSubject.mutateAsync({
          id: editingId,
          payload: {name: subjectName, code: subjectCode, description: subjectDescription},
        });
        closeForm();
      } catch (err) {
        setFormError(apiErrorMessage(err));
      }
    } else {
      try {
        await createSubject.mutateAsync({name: subjectName, code: subjectCode, description: subjectDescription});
        closeForm();
      } catch (err) {
        setFormError(apiErrorMessage(err));
      }
    }
  };

  const handleActivate = async () => {
    if (!activatingId) return;
    try {
      await activateSubject.mutateAsync(activatingId);
      setActivatingId(null);
      closeForm();
    } catch {
      // inline error
    }
  };

  const handleDeactivate = async () => {
    if (!deactivatingId) return;
    try {
      await deactivateSubject.mutateAsync(deactivatingId);
      setDeactivatingId(null);
      closeForm();
    } catch {
      // inline error
    }
  };

  const emptyStateMsg =
    subjects.length === 0
      ? 'Add your first subject to get started.'
      : 'No subjects match the current filters.';

  const footerBtns = (
    <View style={{flexDirection: 'row', justifyContent: 'flex-end', gap: 8}}>
      <SchoolersButton
        label="Cancel"
        variant="outline"
        onPress={closeForm}
        disabled={createSubject.isPending || updateSubject.isPending}
      />
      <SchoolersButton
        testID="admin-subjects-form-save"
        label={createSubject.isPending || updateSubject.isPending ? 'Saving...' : editingId ? 'Save Changes' : 'Add Subject'}
        variant="primary"
        onPress={handleSave}
        loading={createSubject.isPending || updateSubject.isPending}
      />
    </View>
  );

  const formBody = formOpen ? (
    <View style={{gap: spacing.space3}}>
      {(createSubject.isError || updateSubject.isError) && (
        <FormBanner
          testID="admin-subjects-form-error"
          tone="error"
          message={formError ?? apiErrorMessage(createSubject.error ?? updateSubject.error)}
        />
      )}
      <SchoolersInput
        testID="admin-subjects-name-input"
        label="Subject name"
        required
        value={subjectName}
        onChangeText={setSubjectName}
        placeholder="e.g. Mathematics"
        error={!subjectName.trim() ? 'Enter a subject name' : undefined}
      />
      <SchoolersInput
        label="Subject code"
        value={subjectCode}
        onChangeText={setSubjectCode}
        placeholder="e.g. MATH"
        error={createSubject.isError || updateSubject.isError ? 'Could not create subject' : undefined}
      />
      <View style={{marginTop: 8}}>
        <Text style={{color: colors.textMuted, fontSize: 12}}>Description</Text>
        <Text style={{color: colors.textMuted, fontSize: 12}}>Optional, max 200 chars</Text>
      </View>
    </View>
  ) : null;

  return (
    <ScrollView
      style={{flex: 1, backgroundColor: colors.surface}}
      contentContainerStyle={{padding: 16, paddingBottom: 32}}
      keyboardShouldPersistTaps="handled">
      <View style={{marginBottom: 16}}>
        <Text style={{fontWeight: '700', fontSize: typography.sizes.pageTitle, color: colors.text}}>
          Subject Catalog
        </Text>
        <Text style={{color: colors.textMuted, fontSize: typography.sizes.sm, marginTop: 4}}>
          Manage subjects, codes, and descriptions.
        </Text>
      </View>

      <View style={{flexDirection: 'row', gap: 8, marginBottom: 16}}>
        <SchoolersCard style={{flexGrow: 1, flexBasis: '30%'}}>
          <Text style={{fontWeight: '700', fontSize: 28, color: colors.text}}>Total Subjects</Text>
          <Text style={{fontSize: 28, color: colors.text}}>{totalSubjects}</Text>
        </SchoolersCard>
        <SchoolersCard style={{flexGrow: 1, flexBasis: '30%'}}>
          <Text style={{fontWeight: '700', fontSize: 28, color: colors.success}}>Active</Text>
          <Text style={{fontSize: 28, color: colors.success}}>{activeSubjects}</Text>
        </SchoolersCard>
        <SchoolersCard style={{flexGrow: 1, flexBasis: '30%'}}>
          <Text style={{fontWeight: '700', fontSize: 28, color: colors.warning}}>Inactive</Text>
          <Text style={{fontSize: 28, color: colors.warning}}>{inactiveSubjects}</Text>
        </SchoolersCard>
      </View>

      <SchoolersCard style={{marginBottom: 16}} title="Filters" subtitle="Search and refine subjects.">
        <View style={{gap: spacing.space3}}>
          <SchoolersSearchBar
            testID="admin-subjects-search"
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or code"
          />
          <View style={{flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: spacing.space2}}>
            <SchoolersDropdown
              label="Status"
              value={statusFilter}
              options={[
                {value: 'all', label: 'All Status'},
                {value: 'active', label: 'Active'},
                {value: 'inactive', label: 'Inactive'},
              ]}
              onChange={value => setStatusFilter(value as 'all' | 'active' | 'inactive')}
              placeholder="All Status"
              testID="admin-subjects-status-filter"
            />
            <SchoolersDropdown
              label="Sort By"
              value={sortBy}
              options={[
                {value: 'A-Z', label: 'Subject (A – Z)'},
                {value: 'Z-A', label: 'Subject (Z – A)'},
              ]}
              onChange={value => setSortBy(value as 'A-Z' | 'Z-A')}
              placeholder="Sort by"
              testID="admin-subjects-sort-filter"
            />
          </View>
        </View>
      </SchoolersCard>

      <SchoolersCard testID="admin-subjects-list" style={{marginBottom: 16}} title="Subject Directory" subtitle={filteredSubjects.length + ' subject' + (filteredSubjects.length !== 1 ? 's' : '') + ' found'}>
        {!filteredSubjects.length ? (
          <SES
            icon={<Eye size={26} color={colors.primary}/>}
            title="No subjects found."
            description={emptyStateMsg}
            actionLabel="+ Add Subject"
            onAction={() => { openForm(false); }}
          />
        ) : (
          <>
            <View style={{gap: spacing.space2}}>
              {filteredSubjects.map(subj => (
                <TouchableOpacity
                  key={subj.subject_id}
                  testID={`admin-subjects-card-${subj.subject_id}`}
                  style={{borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 10, padding: 12, backgroundColor: colors.white}}
                  onPress={() => { openForm(true, subj.subject_id); }}>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                    <View style={{width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight}}>
                      <Text style={{fontSize: 12, fontWeight: '700', color: colors.primary}}>{subj.name.substring(0, 2)}</Text>
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={{fontWeight: '600', color: colors.text, fontSize: 14}}>{subj.name}</Text>
                      <Text style={{color: colors.textMuted, fontSize: 12}}>{subj.code || ''}{subj.description ? ': ' + subj.description : ''}</Text>
                    </View>
                    <SchoolersBadge
                      label={subj.is_active ? 'Active' : 'Inactive'}
                      tone={subj.is_active ? 'success' : 'warning'}
                      size="sm"
                    />
                    <TouchableOpacity style={{padding: 4}} onPress={() => { openForm(true, subj.subject_id); }}>
                      <Text style={{fontSize: 12, color: colors.primary}}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
            {filteredSubjects.length > 0 && (
              <SchoolersPagination testID="admin-subjects-pagination" page={1} totalPages={1} onChange={() => {}} />
            )}
          </>
        )}

        {activatingId != null && (
          <SchoolersConfirmationDialog
            visible
            title="Activate Subject"
            message="Are you sure you want to activate this subject?"
            confirmLabel="Activate"
            cancelLabel="Cancel"
            tone="primary"
            loading={false}
            onConfirm={handleActivate}
            onCancel={() => setActivatingId(null)}
            testID="admin-subjects-activate-confirm"
          />
        )}
        {deactivatingId != null && (
          <SchoolersConfirmationDialog
            visible
            title="Deactivate Subject"
            message="Are you sure you want to deactivate this subject? This will remove it from active class assignments."
            confirmLabel="Deactivate"
            cancelLabel="Cancel"
            tone="danger"
            loading={false}
            onConfirm={handleDeactivate}
            onCancel={() => setDeactivatingId(null)}
            testID="admin-subjects-deactivate-confirm"
          />
        )}
      </SchoolersCard>

      <SchoolersBottomSheet
        visible={formOpen}
        onClose={closeForm}
        title={editingId ? 'Edit Subject' : 'Add Subject'}
        subtitle={editingId ? 'Update this subject\'s name, code, and description.' : 'Create a new subject and optionally add a code and description.'}
        testID="admin-subjects-form-sheet"
      >
        {formBody}
        {formOpen ? footerBtns : null}
      </SchoolersBottomSheet>
    </ScrollView>
  );
}

export default AdminSubjectsScreen;