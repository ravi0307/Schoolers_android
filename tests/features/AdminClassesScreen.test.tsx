import React from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react-native';
import * as api from '@/features/academics/api';
import {AdminClassesScreen} from '@/features/academics/screens/AdminClassesScreen';
import type {
  ClassSubject,
  SchoolClass,
  StudentRead,
  TeacherRead,
} from '@/features/academics/types';

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 1,
    school_id: 1,
    name: 'Grade 6 - A',
    class_teacher_staff_id: 10,
    class_teacher_id: 100,
    student_count: 24,
    ...overrides,
  };
}

function makeTeacher(overrides: Partial<TeacherRead> = {}): TeacherRead {
  return {
    teacher_id: 1,
    staff_id: 10,
    school_id: 1,
    name: 'Neha Shah',
    role: 'Teacher',
    role_title: 'Class Teacher',
    person_type: 'staff',
    is_active: true,
    ...overrides,
  };
}

function makeStudent(overrides: Partial<StudentRead> = {}): StudentRead {
  return {
    student_id: 7,
    school_id: 1,
    class_id: 1,
    class_name: 'Grade 6 - A',
    admission_no: 'ADM-007',
    roll_number: '7',
    name: 'Asha Rao',
    date_of_birth: '2014-05-01',
    gender: 'Female',
    photo_url: null,
    present_today: true,
    attendance_status: 'Present',
    parent_name: 'Ravi Rao',
    parent_phone: '9999999999',
    ...overrides,
  };
}

function makeOffering(overrides: Partial<ClassSubject> = {}): ClassSubject {
  return {
    class_id: 1,
    subject_id: 3,
    subject_name: 'Mathematics',
    is_required: true,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <AdminClassesScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('AdminClassesScreen', () => {
  beforeEach(() => {
    jest
      .spyOn(api, 'listTeachers')
      .mockResolvedValue([makeTeacher()]);
    jest.spyOn(api, 'listStudents').mockResolvedValue({
      students: [],
      total: 0,
      page: 1,
      page_size: 25,
    });
    jest.spyOn(api, 'listClassOfferings').mockResolvedValue([]);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('shows loading state while fetching classes', async () => {
    jest
      .spyOn(api, 'listClasses')
      .mockImplementation(() => new Promise(() => {}));

    const {getByTestId} = await renderScreen();

    expect(getByTestId('admin-classes-loading')).toBeTruthy();
  });

  it('shows error state and retries loading', async () => {
    jest
      .spyOn(api, 'listClasses')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([makeClass()]);

    const {findByTestId, findByText} = await renderScreen();

    const error = await findByTestId('admin-classes-error');
    expect(within(error).getByText('Could not load classes')).toBeTruthy();
    expect(within(error).getByText('Network down')).toBeTruthy();

    await fireEvent.press(within(error).getByText('Retry classes'));
    expect(await findByText('Grade 6 - A')).toBeTruthy();
  });

  it('renders empty state when no classes exist', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([]);

    const {findByTestId, getByTestId} = await renderScreen();

    expect(await findByTestId('admin-classes-empty')).toBeTruthy();
    expect(
      within(getByTestId('admin-classes-summary-total')).getAllByText('0')
        .length,
    ).toBeGreaterThan(0);
  });

  it('renders classes and summaries, and opens details tabs', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([
      makeClass({class_id: 1, student_count: 24}),
      makeClass({
        class_id: 2,
        name: 'Grade 7 - B',
        class_teacher_staff_id: null,
        class_teacher_id: null,
        student_count: 10,
      }),
    ]);
    jest.mocked(api.listStudents).mockResolvedValue({
      students: [makeStudent()],
      total: 1,
      page: 1,
      page_size: 25,
    });
    jest.mocked(api.listClassOfferings).mockResolvedValue([makeOffering()]);

    const {findByTestId, getByTestId} = await renderScreen();

    expect(await findByTestId('admin-classes-card-1')).toBeTruthy();
    expect(getByTestId('admin-classes-card-2')).toBeTruthy();

    expect(
      within(getByTestId('admin-classes-summary-total')).getAllByText('2')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-classes-summary-students')).getAllByText('34')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-classes-summary-with-teacher')).getAllByText(
        '1',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-classes-summary-without-teacher')).getAllByText(
        '1',
      ).length,
    ).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('admin-classes-view-1'));
    const sheet = within(await findByTestId('admin-classes-details-sheet'));
    expect(sheet.getByText('Class Details')).toBeTruthy();
    expect(sheet.getAllByText('Grade 6 - A').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('Neha Shah').length).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('admin-classes-drawer-tab-students'));
    expect(await findByTestId('admin-classes-drawer-student-7')).toBeTruthy();
    expect(sheet.getByText('Asha Rao')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-classes-drawer-tab-subjects'));
    expect(await findByTestId('admin-classes-drawer-subject-3')).toBeTruthy();
    expect(sheet.getByText('Mathematics')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-classes-drawer-tab-teacher'));
    expect(sheet.getAllByText('Class Teacher').length).toBeGreaterThan(0);
    expect(sheet.getByText('Neha Shah')).toBeTruthy();
  });

  it('filters classes by search and clears filters', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([
      makeClass({class_id: 1, name: 'Grade 6 - A'}),
      makeClass({class_id: 2, name: 'Grade 7 - B'}),
    ]);

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('admin-classes-card-1');

    await fireEvent.changeText(getByTestId('admin-classes-search'), 'grade 7');
    await waitFor(() => {
      expect(queryByTestId('admin-classes-card-1')).toBeNull();
    });
    expect(getByTestId('admin-classes-card-2')).toBeTruthy();
    expect(getByTestId('admin-classes-clear-filters')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-classes-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-classes-card-1')).toBeTruthy();
    });
    expect(queryByTestId('admin-classes-clear-filters')).toBeNull();
  });

  it('creates a class with a trimmed name', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([]);
    const createSpy = jest
      .spyOn(api, 'createClass')
      .mockResolvedValue(makeClass({class_id: 9, name: 'Grade 8 - C'}));

    const {queryClient, findByTestId, getByTestId, queryByTestId} =
      await renderScreen();
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
    await fireEvent.press(await findByTestId('admin-classes-add'));

    expect(await findByTestId('admin-classes-form-sheet')).toBeTruthy();
    await fireEvent.changeText(
      getByTestId('admin-classes-name-input'),
      '  Grade 8 - C  ',
    );
    await fireEvent.press(getByTestId('admin-classes-form-save'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: 'Grade 8 - C',
        class_teacher_staff_id: null,
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['timetable', 'classes'],
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['attendance', 'classes'],
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['students', 'directory'],
      });
    });
    await waitFor(() => {
      expect(queryByTestId('admin-classes-form-sheet')).toBeNull();
    });
  });

  it('requires a class name before creating', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([]);
    const createSpy = jest.spyOn(api, 'createClass');

    const {findByTestId, getByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-classes-add'));
    await fireEvent.press(getByTestId('admin-classes-form-save'));

    expect(createSpy).not.toHaveBeenCalled();
    expect(getByTestId('admin-classes-form-sheet')).toBeTruthy();
  });

  it('shows an API error when saving fails and keeps the form open', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([]);
    jest
      .spyOn(api, 'createClass')
      .mockRejectedValue(new Error('Class name must be unique'));

    const {findByTestId, getByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-classes-add'));
    await fireEvent.changeText(
      getByTestId('admin-classes-name-input'),
      'Grade 6 - A',
    );
    await fireEvent.press(getByTestId('admin-classes-form-save'));

    const banner = await findByTestId('admin-classes-form-error');
    expect(
      within(banner).getByText('Class name must be unique'),
    ).toBeTruthy();
    expect(getByTestId('admin-classes-form-sheet')).toBeTruthy();
  });

  it('edits a class', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([makeClass()]);
    const updateSpy = jest
      .spyOn(api, 'updateClass')
      .mockResolvedValue(makeClass({name: 'Grade 6 - Alpha'}));

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-classes-card-1');

    await fireEvent.press(getByTestId('admin-classes-edit-1'));
    await findByTestId('admin-classes-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-classes-name-input'),
      'Grade 6 - Alpha',
    );
    await fireEvent.press(getByTestId('admin-classes-form-save'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(1, {
        name: 'Grade 6 - Alpha',
        class_teacher_staff_id: 10,
      });
    });
  });

  it('removes a class after confirmation', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([makeClass()]);
    const deleteSpy = jest
      .spyOn(api, 'deleteClass')
      .mockResolvedValue(undefined);

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-classes-card-1');

    await fireEvent.press(getByTestId('admin-classes-remove-1'));
    const dialog = await findByTestId('admin-classes-remove-dialog');
    expect(within(dialog).getByText('Remove class')).toBeTruthy();
    await fireEvent.press(within(dialog).getByText('Remove'));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(1);
    });
  });

  it('shows class removal failures inside the open confirmation dialog', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([makeClass()]);
    jest
      .spyOn(api, 'deleteClass')
      .mockRejectedValue(new Error('Class has enrolments'));

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-classes-card-1');

    await fireEvent.press(getByTestId('admin-classes-remove-1'));
    const dialog = await findByTestId('admin-classes-remove-dialog');
    await fireEvent.press(within(dialog).getByText('Remove'));

    await waitFor(() => {
      expect(within(dialog).getByText('Class has enrolments')).toBeTruthy();
    });
    expect(getByTestId('admin-classes-remove-dialog')).toBeTruthy();
    expect(within(dialog).getByText('Cancel')).toBeTruthy();
  });

  it('clears a failed create error when starting an edit session', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([makeClass()]);
    jest
      .spyOn(api, 'createClass')
      .mockRejectedValue(new Error('Class name must be unique'));

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('admin-classes-card-1');

    await fireEvent.press(getByTestId('admin-classes-add'));
    await fireEvent.changeText(
      getByTestId('admin-classes-name-input'),
      'Grade 8 - C',
    );
    await fireEvent.press(getByTestId('admin-classes-form-save'));
    const banner = await findByTestId('admin-classes-form-error');
    expect(within(banner).getByText('Class name must be unique')).toBeTruthy();

    const sheet = within(getByTestId('admin-classes-form-sheet'));
    await fireEvent.press(sheet.getByText('Cancel'));
    await waitFor(() => {
      expect(queryByTestId('admin-classes-form-sheet')).toBeNull();
    });

    await fireEvent.press(getByTestId('admin-classes-edit-1'));
    await findByTestId('admin-classes-form-sheet');
    expect(queryByTestId('admin-classes-form-error')).toBeNull();
  });

  it('blocks dismissing the form while a class create is pending', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([]);
    const pending = deferred<SchoolClass>();
    jest.spyOn(api, 'createClass').mockReturnValue(pending.promise);

    const {findByTestId, getByTestId, getByLabelText, queryByTestId} =
      await renderScreen();
    await fireEvent.press(await findByTestId('admin-classes-add'));
    await fireEvent.changeText(
      getByTestId('admin-classes-name-input'),
      'Grade 8 - C',
    );
    await fireEvent.press(getByTestId('admin-classes-form-save'));
    await waitFor(() => {
      expect(api.createClass).toHaveBeenCalled();
    });

    await fireEvent.press(getByLabelText('Close'));
    expect(getByTestId('admin-classes-form-sheet')).toBeTruthy();

    await act(async () => {
      pending.resolve(makeClass({class_id: 9, name: 'Grade 8 - C'}));
    });
    await waitFor(() => {
      expect(queryByTestId('admin-classes-form-sheet')).toBeNull();
    });
  });

  it('blocks dismissing the form while a class update is pending', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([makeClass()]);
    const pending = deferred<SchoolClass>();
    jest.spyOn(api, 'updateClass').mockReturnValue(pending.promise);

    const {findByTestId, getByTestId, getByLabelText} = await renderScreen();
    await findByTestId('admin-classes-card-1');
    await fireEvent.press(getByTestId('admin-classes-edit-1'));
    await findByTestId('admin-classes-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-classes-name-input'),
      'Grade 6 - Alpha',
    );
    await fireEvent.press(getByTestId('admin-classes-form-save'));
    await waitFor(() => {
      expect(api.updateClass).toHaveBeenCalled();
    });

    await fireEvent.press(getByLabelText('Close'));
    expect(getByTestId('admin-classes-form-sheet')).toBeTruthy();

    await act(async () => {
      pending.resolve(makeClass({name: 'Grade 6 - Alpha'}));
    });
  });

  it('connects student pagination to the students query', async () => {
    jest.spyOn(api, 'listClasses').mockResolvedValue([makeClass()]);
    jest.mocked(api.listStudents).mockImplementation(async params => {
      const page = params.page ?? 1;
      return page === 1
        ? {
            students: [makeStudent({student_id: 7})],
            total: 26,
            page: 1,
            page_size: 25,
          }
        : {
            students: [makeStudent({student_id: 8, name: 'Bina Rao'})],
            total: 26,
            page: 2,
            page_size: 25,
          };
    });

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-classes-card-1');
    await fireEvent.press(getByTestId('admin-classes-view-1'));
    await findByTestId('admin-classes-details-sheet');
    await fireEvent.press(getByTestId('admin-classes-drawer-tab-students'));
    await findByTestId('admin-classes-drawer-student-7');

    const pagination = within(
      getByTestId('admin-classes-drawer-students-pagination'),
    );
    await fireEvent.press(pagination.getByLabelText('Next page'));

    await waitFor(() => {
      expect(api.listStudents).toHaveBeenCalledWith({
        class_id: 1,
        page: 2,
        page_size: 25,
      });
    });
    expect(await findByTestId('admin-classes-drawer-student-8')).toBeTruthy();
  });
});
