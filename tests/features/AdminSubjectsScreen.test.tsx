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
import {AdminSubjectsScreen} from '@/features/academics/screens/AdminSubjectsScreen';
import type {Subject} from '@/features/academics/types';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    subject_id: 1,
    school_id: 1,
    name: 'Mathematics',
    code: 'MATH',
    description: 'Core mathematics',
    is_active: true,
    classes_assigned: 2,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(res => {
    resolve = res;
  });
  return {promise, resolve};
}

const clients: QueryClient[] = [];

async function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  });
  clients.push(queryClient);
  const utils = await render(
    <QueryClientProvider client={queryClient}>
      <AdminSubjectsScreen />
    </QueryClientProvider>,
  );
  return {queryClient, ...utils};
}

describe('AdminSubjectsScreen', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
    clients.splice(0).forEach(client => client.clear());
  });

  it('shows loading state while fetching subjects', async () => {
    jest
      .spyOn(api, 'listSubjects')
      .mockImplementation(() => new Promise(() => {}));

    const {getByTestId} = await renderScreen();

    expect(getByTestId('admin-subjects-loading')).toBeTruthy();
  });

  it('shows error state and retries loading', async () => {
    jest
      .spyOn(api, 'listSubjects')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce([makeSubject()]);

    const {findByTestId, findByText} = await renderScreen();

    const error = await findByTestId('admin-subjects-error');
    expect(within(error).getByText('Could not load subjects')).toBeTruthy();
    expect(within(error).getByText('Network down')).toBeTruthy();

    await fireEvent.press(within(error).getByText('Retry subjects'));

    expect(await findByText('Mathematics')).toBeTruthy();
  });

  it('renders empty state when no subjects exist', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([]);

    const {findByTestId, getByTestId} = await renderScreen();

    expect(await findByTestId('admin-subjects-empty')).toBeTruthy();
    expect(
      within(getByTestId('admin-subjects-kpi-total')).getByText('0'),
    ).toBeTruthy();
  });

  it('renders summaries, subjects and opens the edit form', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([
      makeSubject({subject_id: 1, name: 'Mathematics', classes_assigned: 2}),
      makeSubject({
        subject_id: 2,
        name: 'Science',
        code: 'SCI',
        is_active: false,
        classes_assigned: 1,
      }),
    ]);

    const {findByTestId, getByTestId} = await renderScreen();

    expect(await findByTestId('admin-subjects-card-1')).toBeTruthy();
    expect(getByTestId('admin-subjects-card-2')).toBeTruthy();

    expect(
      within(getByTestId('admin-subjects-kpi-total')).getByText('2'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-subjects-kpi-active')).getByText('1'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-subjects-kpi-inactive')).getByText('1'),
    ).toBeTruthy();
    expect(
      within(getByTestId('admin-subjects-kpi-classes')).getByText('3'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-subjects-edit-1'));
    const sheet = within(await findByTestId('admin-subjects-form-sheet'));
    expect(sheet.getByDisplayValue('Mathematics')).toBeTruthy();
    expect(sheet.getByDisplayValue('MATH')).toBeTruthy();
    expect(sheet.getByDisplayValue('Core mathematics')).toBeTruthy();
  });

  it('filters subjects and clears filters', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([
      makeSubject({subject_id: 1, name: 'Mathematics', code: 'MATH'}),
      makeSubject({subject_id: 2, name: 'Science', code: 'SCI', is_active: false}),
    ]);

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('admin-subjects-card-1');

    await fireEvent.changeText(getByTestId('admin-subjects-search'), 'sci');
    await waitFor(() => {
      expect(queryByTestId('admin-subjects-card-1')).toBeNull();
    });
    expect(getByTestId('admin-subjects-card-2')).toBeTruthy();
    expect(getByTestId('admin-subjects-clear-filters')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-subjects-clear-filters'));
    await waitFor(() => {
      expect(getByTestId('admin-subjects-card-1')).toBeTruthy();
    });
    expect(queryByTestId('admin-subjects-clear-filters')).toBeNull();
  });

  it('creates a subject with trimmed fields and closes the form', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([]);
    const createSpy = jest
      .spyOn(api, 'createSubject')
      .mockResolvedValue(makeSubject({subject_id: 9}));

    const {queryClient, findByTestId, getByTestId, queryByTestId} =
      await renderScreen();
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
    await fireEvent.press(await findByTestId('admin-subjects-add'));

    expect(await findByTestId('admin-subjects-form-sheet')).toBeTruthy();

    await fireEvent.press(getByTestId('admin-subjects-form-save'));
    await waitFor(() => {
      expect(getByTestId('admin-subjects-name-input')).toBeTruthy();
    });
    expect(createSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId('admin-subjects-name-input'),
      '  Physics  ',
    );
    await fireEvent.changeText(getByTestId('admin-subjects-code-input'), 'PHY');
    await fireEvent.changeText(
      getByTestId('admin-subjects-description-input'),
      '  Motion and energy  ',
    );
    await fireEvent.press(getByTestId('admin-subjects-form-save'));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: 'Physics',
        code: 'PHY',
        description: 'Motion and energy',
      });
    });
    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['timetable', 'subjects'],
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['academics', 'class-offerings'],
      });
    });
    await waitFor(() => {
      expect(queryByTestId('admin-subjects-form-sheet')).toBeNull();
    });
  });

  it('shows an API error when saving fails and keeps the form open', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([]);
    jest
      .spyOn(api, 'createSubject')
      .mockRejectedValue(new Error('Subject code already exists'));

    const {findByTestId, getByTestId} = await renderScreen();
    await fireEvent.press(await findByTestId('admin-subjects-add'));
    await fireEvent.changeText(
      getByTestId('admin-subjects-name-input'),
      'Physics',
    );
    await fireEvent.press(getByTestId('admin-subjects-form-save'));

    const banner = await findByTestId('admin-subjects-form-error');
    expect(within(banner).getByText('Subject code already exists')).toBeTruthy();
    expect(getByTestId('admin-subjects-form-sheet')).toBeTruthy();
  });

  it('updates a subject', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([makeSubject()]);
    const updateSpy = jest
      .spyOn(api, 'updateSubject')
      .mockResolvedValue(makeSubject({name: 'Advanced Mathematics'}));

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-subjects-card-1');

    await fireEvent.press(getByTestId('admin-subjects-edit-1'));
    await findByTestId('admin-subjects-form-sheet');
    await fireEvent.changeText(
      getByTestId('admin-subjects-name-input'),
      'Advanced Mathematics',
    );
    await fireEvent.press(getByTestId('admin-subjects-form-save'));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(1, {
        name: 'Advanced Mathematics',
        code: 'MATH',
        description: 'Core mathematics',
      });
    });
  });

  it('deactivates an active subject after confirmation', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([makeSubject({is_active: true})]);
    const deactivateSpy = jest
      .spyOn(api, 'deactivateSubject')
      .mockResolvedValue(makeSubject({is_active: false}));

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-subjects-card-1');

    await fireEvent.press(getByTestId('admin-subjects-deactivate-1'));
    const dialog = await findByTestId('admin-subjects-deactivate-confirm');
    expect(within(dialog).getByText('Deactivate subject')).toBeTruthy();
    await fireEvent.press(within(dialog).getByText('Deactivate'));

    await waitFor(() => {
      expect(deactivateSpy).toHaveBeenCalledWith(1);
    });
  });

  it('activates an inactive subject after confirmation', async () => {
    jest
      .spyOn(api, 'listSubjects')
      .mockResolvedValue([makeSubject({is_active: false})]);
    const activateSpy = jest
      .spyOn(api, 'activateSubject')
      .mockResolvedValue(makeSubject({is_active: true}));

    const {findByTestId, getByTestId} = await renderScreen();
    await findByTestId('admin-subjects-card-1');

    await fireEvent.press(getByTestId('admin-subjects-activate-1'));
    const dialog = await findByTestId('admin-subjects-activate-confirm');
    expect(within(dialog).getByText('Activate subject')).toBeTruthy();
    await fireEvent.press(within(dialog).getByText('Activate'));

    await waitFor(() => {
      expect(activateSpy).toHaveBeenCalledWith(1);
    });
  });

  it('paginates the subject list ten per page', async () => {
    const subjects = Array.from({length: 12}, (_, index) =>
      makeSubject({
        subject_id: index + 1,
        name: `Subject ${String(index + 1).padStart(2, '0')}`,
        code: `S${String(index + 1).padStart(2, '0')}`,
      }),
    );
    jest.spyOn(api, 'listSubjects').mockResolvedValue(subjects);

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('admin-subjects-card-1');

    expect(getByTestId('admin-subjects-card-10')).toBeTruthy();
    expect(queryByTestId('admin-subjects-card-11')).toBeNull();
    expect(getByTestId('admin-subjects-pagination')).toBeTruthy();

    await fireEvent.press(
      within(getByTestId('admin-subjects-pagination')).getByLabelText('Next page'),
    );

    await waitFor(() => {
      expect(getByTestId('admin-subjects-card-11')).toBeTruthy();
    });
    expect(getByTestId('admin-subjects-card-12')).toBeTruthy();
    expect(queryByTestId('admin-subjects-card-1')).toBeNull();
  });

  it('clears the previous toggle error after a successful retry', async () => {
    jest
      .spyOn(api, 'listSubjects')
      .mockResolvedValue([makeSubject({is_active: true})]);
    const deactivateSpy = jest
      .spyOn(api, 'deactivateSubject')
      .mockRejectedValueOnce(new Error('Could not update subject'))
      .mockResolvedValueOnce(makeSubject({is_active: false}));

    const {findByTestId, getByTestId, queryByTestId} = await renderScreen();
    await findByTestId('admin-subjects-card-1');

    await fireEvent.press(getByTestId('admin-subjects-deactivate-1'));
    let dialog = await findByTestId('admin-subjects-deactivate-confirm');
    await fireEvent.press(within(dialog).getByText('Deactivate'));
    const banner = await findByTestId('admin-subjects-toggle-error');
    expect(
      within(banner).getByText('Could not update subject'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('admin-subjects-deactivate-1'));
    dialog = await findByTestId('admin-subjects-deactivate-confirm');
    await fireEvent.press(within(dialog).getByText('Deactivate'));
    await waitFor(() => {
      expect(deactivateSpy).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(queryByTestId('admin-subjects-toggle-error')).toBeNull();
    });
  });

  it('blocks dismissing the form while a subject save is pending', async () => {
    jest.spyOn(api, 'listSubjects').mockResolvedValue([]);
    const pending = deferred<Subject>();
    jest.spyOn(api, 'createSubject').mockReturnValue(pending.promise);

    const {findByTestId, getByTestId, getByLabelText, queryByTestId} =
      await renderScreen();
    await fireEvent.press(await findByTestId('admin-subjects-add'));
    await fireEvent.changeText(
      getByTestId('admin-subjects-name-input'),
      'Physics',
    );
    await fireEvent.press(getByTestId('admin-subjects-form-save'));
    await waitFor(() => {
      expect(api.createSubject).toHaveBeenCalled();
    });

    await fireEvent.press(getByLabelText('Close'));
    expect(getByTestId('admin-subjects-form-sheet')).toBeTruthy();

    await act(async () => {
      pending.resolve(makeSubject({subject_id: 9, name: 'Physics'}));
    });
    await waitFor(() => {
      expect(queryByTestId('admin-subjects-form-sheet')).toBeNull();
    });
  });
});
