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
import * as academicsApi from '@/features/academics/api';
import type {SchoolClass} from '@/features/academics/types';
import * as api from '@/features/students/api';
import {AdminStudentsScreen} from '@/features/students/screens/AdminStudentsScreen';
import type {
  StudentRead,
  StudentsSummary,
} from '@/features/students/types';

function makeClass(overrides: Partial<SchoolClass> = {}): SchoolClass {
  return {
    class_id: 10,
    school_id: 1,
    name: 'Grade 6 - A',
    class_teacher_staff_id: null,
    class_teacher_id: null,
    student_count: 1,
    ...overrides,
  };
}

function makeStudent(overrides: Partial<StudentRead> = {}): StudentRead {
  return {
    student_id: 1,
    school_id: 1,
    class_id: 10,
    class_name: 'Grade 6 - A',
    admission_no: 'ADM-001',
    roll_number: 'R-1',
    name: 'Asha Rao',
    date_of_birth: '2014-05-01',
    gender: 'Female',
    photo_url: null,
    aadhaar_number: '123456789012',
    birth_certificate_number: 'BC-1',
    documents: ['/api/v1/uploads/birth.pdf'],
    present_today: true,
    attendance_status: 'present',
    parent_id: 3,
    parent_name: 'Ravi Rao',
    parent_phone: '9876543210',
    parent_email: 'ravi@example.com',
    parent_address: '12 Main Road',
    parent_emergency_number: '8888888888',
    is_active: true,
    admission_date: '2020-06-01',
    ...overrides,
  };
}

function makeSummary(
  overrides: Partial<StudentsSummary> = {},
): StudentsSummary {
  return {
    total_students: 1,
    active_students: 1,
    present_today: 1,
    absent_today: 0,
    not_marked_today: 0,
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
      <AdminStudentsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

function mockStudents(students: StudentRead[], summary = makeSummary()) {
  jest.spyOn(api, 'listAllStudents').mockResolvedValue(students);
  jest.spyOn(api, 'getStudentsSummary').mockResolvedValue(summary);
}

describe('AdminStudentsScreen', () => {
  beforeEach(() => {
    jest.spyOn(academicsApi, 'listClasses').mockResolvedValue([makeClass()]);
  });

  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('shows loading state while fetching students', async () => {
    jest
      .spyOn(api, 'listAllStudents')
      .mockImplementation(() => new Promise(() => {}));
    jest.spyOn(api, 'getStudentsSummary').mockResolvedValue(makeSummary());

    const {getByTestId} = await renderScreen();

    expect(getByTestId('admin-students-loading')).toBeTruthy();
  });

  it('shows error state and retries loading', async () => {
    jest
      .spyOn(api, 'listAllStudents')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([makeStudent()]);
    jest.spyOn(api, 'getStudentsSummary').mockResolvedValue(makeSummary());

    const {findByTestId, findByText} = await renderScreen();

    const error = await findByTestId('admin-students-error');
    expect(within(error).getByText('Could not load students')).toBeTruthy();
    expect(within(error).getByText('Network down')).toBeTruthy();

    await fireEvent.press(within(error).getByText('Retry students'));
    expect(await findByText('Asha Rao')).toBeTruthy();
  });

  it('renders empty state and summary values', async () => {
    mockStudents([], makeSummary({
      total_students: 0,
      active_students: 0,
      present_today: 0,
      absent_today: 0,
    }));

    const {findByTestId, getByTestId} = await renderScreen();

    expect(await findByTestId('admin-students-empty')).toBeTruthy();
    expect(
      within(getByTestId('admin-students-summary-total')).getAllByText('0')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-students-summary-active')).getAllByText('0')
        .length,
    ).toBeGreaterThan(0);
  });

  it('renders summaries and student cards with details tabs', async () => {
    mockStudents(
      [
        makeStudent({
          student_id: 1,
          attendance_status: 'present',
          photo_url: null,
        }),
        makeStudent({
          student_id: 2,
          name: 'Bina Rao',
          admission_no: 'ADM-002',
          roll_number: 'R-2',
          gender: 'Female',
          attendance_status: null,
          is_active: false,
        }),
      ],
      makeSummary({
        total_students: 2,
        active_students: 1,
        present_today: 1,
        absent_today: 0,
      }),
    );

    const {findByTestId, getByTestId} = await renderScreen();

    expect(await findByTestId('admin-students-card-1')).toBeTruthy();
    expect(getByTestId('admin-students-card-2')).toBeTruthy();
    expect(
      within(getByTestId('admin-students-summary-total')).getAllByText('2')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-students-summary-active')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(getByTestId('admin-students-summary-present')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('admin-students-view-1'));
    const sheet = within(await findByTestId('admin-students-details-sheet'));
    expect(sheet.getAllByText('Asha Rao').length).toBeGreaterThan(0);
    expect(sheet.getAllByText('ADM-001').length).toBeGreaterThan(0);
    expect(sheet.getByText('May 1, 2014')).toBeTruthy();
    expect(sheet.getByText('June 1, 2020')).toBeTruthy();
    expect(sheet.getByText('Marked Present')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-students-details-tab-parent'));
    expect(sheet.getByText('Parent / Guardian Details')).toBeTruthy();
    expect(sheet.getByText('Ravi Rao')).toBeTruthy();
    expect(sheet.getByText('12 Main Road')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-students-details-tab-documents'));
    expect(sheet.getByText('Student Photograph')).toBeTruthy();
    expect(sheet.getByText('BC-1')).toBeTruthy();
    expect(sheet.getByText('birth.pdf')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-students-details-tab-academic'));
    expect(sheet.getByText('Enrollment Status')).toBeTruthy();
    expect(sheet.getByText('No examination results available.')).toBeTruthy();
  });

  it('applies server-side search and class filters and clears them', async () => {
    jest.spyOn(academicsApi, 'listClasses').mockResolvedValue([
      makeClass({class_id: 10, name: 'Grade 6 - A'}),
      makeClass({class_id: 20, name: 'Grade 7 - B'}),
    ]);
    mockStudents([makeStudent()]);

    const {findByTestId, findByText, getByTestId, queryByTestId} =
      await renderScreen();
    await findByTestId('admin-students-card-1');

    await fireEvent.changeText(
      getByTestId('admin-students-search'),
      '  Asha  ',
    );
    await fireEvent.press(getByTestId('admin-students-class-filter'));
    await fireEvent.press(await findByText('Grade 7 - B'));
    await fireEvent.press(getByTestId('admin-students-apply-filters'));

    await waitFor(() => {
      expect(api.listAllStudents).toHaveBeenCalledWith(
        expect.objectContaining({
          search: 'Asha',
          class_id: 20,
          include_inactive: true,
        }),
      );
    });

    await fireEvent.press(getByTestId('admin-students-clear-filters'));
    await waitFor(() => {
      expect(api.listAllStudents).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: undefined,
          class_id: undefined,
          attendance_date: undefined,
          include_inactive: true,
        }),
      );
    });
    expect(getByTestId('admin-students-card-1')).toBeTruthy();
    expect(queryByTestId('admin-students-empty')).toBeNull();
  });

  it('filters loaded students by status client-side', async () => {
    mockStudents([
      makeStudent({student_id: 1, name: 'Asha Rao', is_active: true}),
      makeStudent({student_id: 2, name: 'Bina Rao', is_active: true}),
    ]);

    const {findByTestId, getByTestId, queryByTestId, getAllByText} =
      await renderScreen();
    await findByTestId('admin-students-card-1');

    await fireEvent.press(getByTestId('admin-students-status-filter'));
    const inactiveOption = getAllByText('Inactive').at(-1);
    expect(inactiveOption).toBeTruthy();
    await fireEvent.press(inactiveOption!);
    await fireEvent.press(getByTestId('admin-students-apply-filters'));

    await waitFor(() => {
      expect(queryByTestId('admin-students-card-1')).toBeNull();
    });
    expect(queryByTestId('admin-students-card-2')).toBeNull();

    await fireEvent.press(getByTestId('admin-students-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-students-card-1')).toBeTruthy();
    });
  });

  it('paginates locally and changes page size', async () => {
    const students = Array.from({length: 12}, (_, index) =>
      makeStudent({
        student_id: index + 1,
        name: `Student ${String(index + 1).padStart(2, '0')}`,
        admission_no: `ADM-${index + 1}`,
      }),
    );
    mockStudents(students, makeSummary({total_students: 12}));

    const {findByTestId, findByText, getByTestId, queryByTestId} =
      await renderScreen();
    await findByTestId('admin-students-card-1');

    expect(getByTestId('admin-students-card-10')).toBeTruthy();
    expect(queryByTestId('admin-students-card-11')).toBeNull();
    expect(getByTestId('admin-students-pagination')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-students-pagination')).getByLabelText(
        'Next page',
      ),
    );
    await waitFor(() => {
      expect(getByTestId('admin-students-card-11')).toBeTruthy();
    });
    expect(getByTestId('admin-students-card-12')).toBeTruthy();
    expect(queryByTestId('admin-students-card-1')).toBeNull();

    await fireEvent.press(getByTestId('admin-students-page-size'));
    await fireEvent.press(await findByText('20 per page'));
    await waitFor(() => {
      expect(getByTestId('admin-students-card-1')).toBeTruthy();
      expect(getByTestId('admin-students-card-12')).toBeTruthy();
    });
  });

  it('validates required fields before creating a student', async () => {
    mockStudents([], makeSummary({total_students: 0}));
    const createSpy = jest.spyOn(api, 'createStudent');

    const {findByTestId, getByTestId, findByText} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-students-add'));

    expect(await findByTestId('admin-students-form-sheet')).toBeTruthy();
    expect(getByTestId('admin-students-form-upload-note')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-students-form-save'));

    expect(await findByText('Full name is required')).toBeTruthy();
    expect(getByTestId('admin-students-form-sheet')).toBeTruthy();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('creates a student with trimmed fields and refreshes consumer caches', async () => {
    mockStudents([], makeSummary({total_students: 0}));
    const created = makeStudent({student_id: 9, roll_number: 'SCH001-0009'});
    const createSpy = jest.spyOn(api, 'createStudent').mockResolvedValue(created);

    const {queryClient, findByTestId, findByText, getByTestId, queryByTestId} =
      await renderScreen();
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
    await fireEvent.press(await findByTestId('admin-students-add'));
    await findByTestId('admin-students-form-sheet');

    await fireEvent.changeText(
      getByTestId('admin-students-name-input'),
      '  Asha Rao  ',
    );
    await fireEvent.press(getByTestId('admin-students-class-input'));
    await fireEvent.press(await findByText('Grade 6 - A'));
    await fireEvent.press(getByTestId('admin-students-form-save'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Asha Rao',
        class_id: 10,
        date_of_birth: null,
        gender: null,
        parent_name: null,
      }),
    );
    await waitFor(() => {
      expect(queryByTestId('admin-students-form-sheet')).toBeNull();
    });
    expect(await findByTestId('admin-students-notice')).toBeTruthy();
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['students'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['academics', 'students'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['academics', 'classes'],
    });
  });

  it('shows validation errors and API failures in the add form', async () => {
    mockStudents([], makeSummary({total_students: 0}));
    jest
      .spyOn(api, 'createStudent')
      .mockRejectedValue(new Error('Parent phone already exists'));

    const {findByTestId, getByTestId, findByText} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-students-add'));
    await findByTestId('admin-students-form-sheet');

    await fireEvent.changeText(
      getByTestId('admin-students-name-input'),
      'Asha Rao',
    );
    await fireEvent.changeText(
      getByTestId('admin-students-parent-email-input'),
      'not-an-email',
    );
    await fireEvent.press(getByTestId('admin-students-form-save'));
    expect(await findByText('Enter a valid email address')).toBeTruthy();

    await fireEvent.changeText(
      getByTestId('admin-students-parent-email-input'),
      'parent@example.com',
    );
    await fireEvent.press(getByTestId('admin-students-class-input'));
    await fireEvent.press(await findByText('Grade 6 - A'));
    await fireEvent.press(getByTestId('admin-students-form-save'));

    const banner = await findByTestId('admin-students-form-error');
    expect(
      within(banner).getByText('Parent phone already exists'),
    ).toBeTruthy();
    expect(getByTestId('admin-students-form-sheet')).toBeTruthy();
  });

  it('confirms before discarding a dirty add form', async () => {
    mockStudents([], makeSummary({total_students: 0}));

    const {findByTestId, getByTestId, getByLabelText, queryByTestId} =
      await renderScreen();
    await fireEvent.press(await findByTestId('admin-students-add'));
    await findByTestId('admin-students-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-students-name-input'),
      'Asha Rao',
    );

    await fireEvent.press(getByLabelText('Close'));
    const dialog = await findByTestId('admin-students-discard-dialog');
    expect(
      within(dialog).getByText('Discard this new student?'),
    ).toBeTruthy();
    await fireEvent.press(within(dialog).getByText('Keep editing'));
    await waitFor(() => {
      expect(queryByTestId('admin-students-discard-dialog')).toBeNull();
    });
    expect(getByTestId('admin-students-form-sheet')).toBeTruthy();

    await fireEvent.press(getByLabelText('Close'));
    await fireEvent.press(
      within(await findByTestId('admin-students-discard-dialog')).getByText(
        'Discard',
      ),
    );
    await waitFor(() => {
      expect(queryByTestId('admin-students-form-sheet')).toBeNull();
    });
  });

  it('blocks dismissing the form while a student create is pending', async () => {
    mockStudents([], makeSummary({total_students: 0}));
    const pending = deferred<StudentRead>();
    jest.spyOn(api, 'createStudent').mockReturnValue(pending.promise);

    const {findByTestId, getByTestId, findByText, getByLabelText, queryByTestId} =
      await renderScreen();
    await fireEvent.press(await findByTestId('admin-students-add'));
    await findByTestId('admin-students-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-students-name-input'),
      'Asha Rao',
    );
    await fireEvent.press(getByTestId('admin-students-class-input'));
    await fireEvent.press(await findByText('Grade 6 - A'));
    await fireEvent.press(getByTestId('admin-students-form-save'));
    await waitFor(() => {
      expect(api.createStudent).toHaveBeenCalled();
    });

    await fireEvent.press(getByLabelText('Close'));
    expect(getByTestId('admin-students-form-sheet')).toBeTruthy();
    expect(queryByTestId('admin-students-discard-dialog')).toBeNull();

    await act(async () => {
      pending.resolve(makeStudent({student_id: 9}));
    });
    await waitFor(() => {
      expect(queryByTestId('admin-students-form-sheet')).toBeNull();
    });
  });

  it('edits a student with a PATCH containing only changed fields', async () => {
    const student = makeStudent({aadhaar_number: '12345'});
    mockStudents([student]);
    const updateSpy = jest
      .spyOn(api, 'updateStudent')
      .mockResolvedValue({...student, name: 'Asha K Rao', parent_email: null});

    const {findByTestId, getByTestId, queryByTestId, findByText} =
      await renderScreen();
    await findByTestId('admin-students-card-1');
    await fireEvent.press(getByTestId('admin-students-edit-1'));
    const sheet = within(await findByTestId('admin-students-form-sheet'));
    expect(sheet.getByDisplayValue('Asha Rao')).toBeTruthy();
    expect(sheet.getByDisplayValue('12345')).toBeTruthy();

    await fireEvent.changeText(
      getByTestId('admin-students-name-input'),
      'Asha K Rao',
    );
    await fireEvent.changeText(
      getByTestId('admin-students-parent-email-input'),
      '',
    );
    await fireEvent.press(getByTestId('admin-students-form-save'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(1, {
        name: 'Asha K Rao',
        parent_email: null,
      });
    });
    await waitFor(() => {
      expect(queryByTestId('admin-students-form-sheet')).toBeNull();
    });
    expect(
      within(await findByTestId('admin-students-notice')).getByText(
        'Student updated successfully',
      ),
    ).toBeTruthy();
    expect(await findByText('Student Management')).toBeTruthy();
  });

  it('confirms before discarding edit changes and supports edit from view', async () => {
    mockStudents([makeStudent()]);
    const updateSpy = jest.spyOn(api, 'updateStudent');

    const {findByTestId, getByTestId, getByLabelText, queryByTestId} =
      await renderScreen();
    await findByTestId('admin-students-card-1');

    await fireEvent.press(getByTestId('admin-students-view-1'));
    await findByTestId('admin-students-details-sheet');
    await fireEvent.press(getByTestId('admin-students-details-edit'));
    await waitFor(() => {
      expect(queryByTestId('admin-students-details-sheet')).toBeNull();
    });
    const sheet = within(await findByTestId('admin-students-form-sheet'));
    await fireEvent.changeText(
      getByTestId('admin-students-name-input'),
      'Changed Name',
    );
    expect(sheet.getByDisplayValue('Changed Name')).toBeTruthy();
    await fireEvent.press(getByLabelText('Close'));
    const dialog = within(await findByTestId('admin-students-discard-dialog'));
    expect(dialog.getByText('Discard unsaved changes?')).toBeTruthy();
    await fireEvent.press(dialog.getByText('Discard changes'));
    await waitFor(() => {
      expect(queryByTestId('admin-students-form-sheet')).toBeNull();
    });
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('falls back to loaded students when the summary request fails', async () => {
    jest.spyOn(api, 'listAllStudents').mockResolvedValue([makeStudent()]);
    jest
      .spyOn(api, 'getStudentsSummary')
      .mockRejectedValue(new Error('Summary unavailable'));

    const {findByTestId, getByTestId} = await renderScreen();

    await findByTestId('admin-students-card-1');
    expect(
      within(getByTestId('admin-students-summary-total')).getAllByText('1')
        .length,
    ).toBeGreaterThan(0);
  });

  it('keeps summary cards loading until the summary request settles', async () => {
    const summaryDeferred = deferred<StudentsSummary>();
    jest.spyOn(api, 'listAllStudents').mockResolvedValue([makeStudent()]);
    jest
      .spyOn(api, 'getStudentsSummary')
      .mockReturnValue(summaryDeferred.promise);

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-students-card-1');

    for (const testID of [
      'admin-students-summary-total',
      'admin-students-summary-active',
      'admin-students-summary-present',
      'admin-students-summary-absent',
    ]) {
      expect(
        within(getByTestId(testID)).getAllByText('–').length,
      ).toBeGreaterThan(0);
    }

    await act(async () => {
      summaryDeferred.resolve(
        makeSummary({
          total_students: 1,
          active_students: 1,
          present_today: 1,
          absent_today: 0,
        }),
      );
    });
    await waitFor(() => {
      expect(
        within(getByTestId('admin-students-summary-total')).getAllByText('1')
          .length,
      ).toBeGreaterThan(0);
    });
  });

  it('shows class-list errors with retry and refreshes classes', async () => {
    jest
      .spyOn(academicsApi, 'listClasses')
      .mockRejectedValueOnce(new Error('Classes unavailable'))
      .mockResolvedValue([makeClass()]);
    mockStudents([makeStudent()]);

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('admin-students-card-1');

    const banner = await findByTestId('admin-students-classes-error');
    expect(
      within(banner).getByText('Could not load classes: Classes unavailable'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-students-classes-retry'));
    await waitFor(() => {
      expect(queryByTestId('admin-students-classes-error')).toBeNull();
    });
    expect(academicsApi.listClasses).toHaveBeenCalledTimes(2);

    await fireEvent.press(getByTestId('admin-students-refresh'));
    await waitFor(() => {
      expect(academicsApi.listClasses).toHaveBeenCalledTimes(3);
    });
  });

  it('distinguishes a filtered empty result from an empty school', async () => {
    mockStudents(
      [],
      makeSummary({
        total_students: 0,
        active_students: 0,
        present_today: 0,
        absent_today: 0,
      }),
    );

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-students-empty');
    expect(
      within(getByTestId('admin-students-empty')).getByText('No students yet.'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-students-empty')).getByText(
        'Add your first student to get started.',
      ),
    ).toBeTruthy();

    await fireEvent.changeText(getByTestId('admin-students-search'), 'missing');
    await fireEvent.press(getByTestId('admin-students-apply-filters'));

    await waitFor(() => {
      expect(api.listAllStudents).toHaveBeenLastCalledWith(
        expect.objectContaining({search: 'missing'}),
      );
      expect(
        within(getByTestId('admin-students-empty')).getByText(
          'No students match.',
        ),
      ).toBeTruthy();
    });
    expect(
      within(getByTestId('admin-students-empty')).getByText(
        'No students match the current filters.',
      ),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-students-clear-filters'));
    await waitFor(() => {
      expect(
        within(getByTestId('admin-students-empty')).getByText(
          'No students yet.',
        ),
      ).toBeTruthy();
    });
  });
});
