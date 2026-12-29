import React from 'react';
import {Text} from 'react-native';
import {fireEvent, render, waitFor} from '@testing-library/react-native';
import {
  SchoolersAppHeader,
  SchoolersAvatar,
  SchoolersBadge,
  SchoolersBottomNavigation,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersConfirmationDialog,
  SchoolersDatePicker,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersFilterSheet,
  SchoolersInput,
  SchoolersLoader,
  SchoolersNavigationDrawer,
  SchoolersPagination,
  SchoolersSearchBar,
  formatDateValue,
  getInitials,
  parseDateValue,
} from '@/design-system';

describe('SchoolersButton', () => {
  it('renders its label and handles presses', async () => {
    const onPress = jest.fn();
    const {getByText, getByTestId} = await render(
      <SchoolersButton
        testID="save-button"
        label="Save"
        onPress={onPress}
        fullWidth
        leftIcon={<Text>+</Text>}
        rightIcon={<Text>→</Text>}
      />,
    );

    expect(getByText('Save')).toBeTruthy();
    await fireEvent.press(getByTestId('save-button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not press when disabled and exposes busy/disabled state while loading', async () => {
    const onPress = jest.fn();
    const {getByTestId, rerender, queryByText} = await render(
      <SchoolersButton
        testID="save-button"
        label="Save"
        disabled
        onPress={onPress}
      />,
    );

    expect(getByTestId('save-button').props.accessibilityState.disabled).toBe(
      true,
    );
    await fireEvent.press(getByTestId('save-button'));
    expect(onPress).not.toHaveBeenCalled();

    await rerender(
      <SchoolersButton
        testID="save-button"
        label="Saving…"
        loading
        onPress={onPress}
      />,
    );
    expect(getByTestId('save-button').props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    expect(queryByText('Saving…')).toBeTruthy();
  });
});

describe('SchoolersInput', () => {
  it('renders a label, required marker, value and change handler', async () => {
    const onChangeText = jest.fn();
    const {getByTestId, getByText} = await render(
      <SchoolersInput
        testID="username-input"
        label="Username"
        required
        value=""
        onChangeText={onChangeText}
        placeholder="e.g. admin1"
      />,
    );

    expect(getByText(/Username/)).toBeTruthy();
    expect(getByTestId('username-input').props.placeholder).toBe('e.g. admin1');
    await fireEvent.changeText(getByTestId('username-input'), 'admin1');
    expect(onChangeText).toHaveBeenCalledWith('admin1');
  });

  it('shows the error message instead of the hint when invalid', async () => {
    const {getByText, queryByText} = await render(
      <SchoolersInput
        testID="email-input"
        label="Email"
        error="Email is required"
        hint="We never share your email"
      />,
    );

    expect(getByText('Email is required')).toBeTruthy();
    expect(queryByText('We never share your email')).toBeNull();
  });

  it('shows the hint when there is no error', async () => {
    const {getByText} = await render(
      <SchoolersInput
        testID="email-input"
        label="Email"
        hint="We never share your email"
        error={null}
      />,
    );

    expect(getByText('We never share your email')).toBeTruthy();
  });

  it('tracks focus and blur', async () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const {getByTestId} = await render(
      <SchoolersInput
        testID="focus-input"
        label="Name"
        onFocus={onFocus}
        onBlur={onBlur}
      />,
    );

    await fireEvent(getByTestId('focus-input'), 'focus');
    await fireEvent(getByTestId('focus-input'), 'blur');
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe('SchoolersDropdown', () => {
  const options = [
    {label: 'One', value: '1'},
    {label: 'Two', value: '2'},
  ];

  it('shows the selected option and lets the user pick another', async () => {
    const onChange = jest.fn();
    const {getByTestId, getByText, findByText} = await render(
      <SchoolersDropdown
        testID="class-dropdown"
        label="Class"
        options={options}
        value="1"
        onChange={onChange}
      />,
    );

    expect(getByText('One')).toBeTruthy();
    expect(getByTestId('class-dropdown').props.accessibilityValue).toEqual({
      text: 'One',
    });

    await fireEvent.press(getByTestId('class-dropdown'));
    expect(await findByText('Two')).toBeTruthy();

    await fireEvent.press(getByText('Two'));
    expect(onChange).toHaveBeenCalledWith('2');
    await waitFor(() => {
      expect(() => getByTestId('class-dropdown').props.accessibilityState.expanded).not.toThrow();
    });
  });

  it('disables the trigger when there are no options', async () => {
    const onChange = jest.fn();
    const {getByTestId, getByText} = await render(
      <SchoolersDropdown
        testID="empty-dropdown"
        options={[]}
        onChange={onChange}
        error="No classes available"
      />,
    );

    expect(getByTestId('empty-dropdown').props.accessibilityState.disabled).toBe(
      true,
    );
    expect(getByText('No classes available')).toBeTruthy();
    await fireEvent.press(getByTestId('empty-dropdown'));
    expect(getByTestId('empty-dropdown').props.accessibilityState.expanded).toBe(
      false,
    );
  });
});

describe('SchoolersCard', () => {
  it('renders title, subtitle, children and header action', async () => {
    const {getByText} = await render(
      <SchoolersCard
        title="Classes"
        subtitle="Grade 1 to 10"
        headerRight={<Text>Action</Text>}
      >
        <Text>Card body</Text>
      </SchoolersCard>,
    );

    expect(getByText('Classes')).toBeTruthy();
    expect(getByText('Grade 1 to 10')).toBeTruthy();
    expect(getByText('Action')).toBeTruthy();
    expect(getByText('Card body')).toBeTruthy();
  });

  it('is pressable when onPress is supplied', async () => {
    const onPress = jest.fn();
    const {getByTestId} = await render(
      <SchoolersCard testID="pressable-card" title="Card" onPress={onPress} />,
    );

    await fireEvent.press(getByTestId('pressable-card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('SchoolersBadge', () => {
  it.each<['neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info']>([
    ['neutral'],
    ['primary'],
    ['success'],
    ['warning'],
    ['danger'],
    ['info'],
  ])('renders the %s tone with its label and icon', async tone => {
    const {getByText, getByTestId} = await render(
      <SchoolersBadge
        testID="badge"
        label="Enabled"
        tone={tone}
        size="sm"
        icon={<Text>!</Text>}
      />,
    );

    expect(getByTestId('badge')).toBeTruthy();
    expect(getByText('Enabled')).toBeTruthy();
    expect(getByText('!')).toBeTruthy();
  });
});

describe('SchoolersAvatar', () => {
  it('computes initials from names', () => {
    expect(getInitials('Ravi Kumar')).toBe('RK');
    expect(getInitials('  anita  ')).toBe('AN');
    expect(getInitials('A B C')).toBe('AC');
    expect(getInitials('')).toBe('?');
    expect(getInitials(null)).toBe('?');
  });

  it('renders initials when there is no image', async () => {
    const {getByText, getByLabelText} = await render(
      <SchoolersAvatar name="Ravi Kumar" testID="avatar" />,
    );

    expect(getByText('RK')).toBeTruthy();
    expect(getByLabelText('Ravi Kumar avatar')).toBeTruthy();
  });

  it('falls back to initials when the image fails to load', async () => {
    const {getByTestId, getByText} = await render(
      <SchoolersAvatar
        testID="avatar"
        uri="https://cdn.example.com/logo.png"
        name="Green Valley"
      />,
    );

    expect(getByTestId('avatar').props.source).toEqual({
      uri: 'https://cdn.example.com/logo.png',
    });

    await fireEvent(getByTestId('avatar'), 'error');

    await waitFor(() => {
      expect(getByText('GV')).toBeTruthy();
    });
  });
});

describe('SchoolersDatePicker', () => {
  it('formats and parses date values in local time', () => {
    expect(formatDateValue(new Date(2026, 2, 5))).toBe('2026-03-05');
    expect(formatDateValue(new Date(2026, 11, 31))).toBe('2026-12-31');

    const parsed = parseDateValue('2026-03-05');
    expect(parsed).not.toBeNull();
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(2);
    expect(parsed?.getDate()).toBe(5);

    expect(parseDateValue('2026-02-30')).toBeNull();
    expect(parseDateValue('2026-13-01')).toBeNull();
    expect(parseDateValue('05/03/2026')).toBeNull();
    expect(parseDateValue(null)).toBeNull();
  });

  it('opens the calendar, selects a date and can clear it', async () => {
    const onChange = jest.fn();
    const {getByTestId, getByLabelText, getByText} = await render(
      <SchoolersDatePicker
        testID="date-picker"
        label="Date of birth"
        value="2026-03-15"
        onChange={onChange}
      />,
    );

    expect(getByText('15 Mar 2026')).toBeTruthy();

    await fireEvent.press(getByTestId('date-picker'));
    expect(getByText('March 2026')).toBeTruthy();

    await fireEvent.press(getByLabelText('10 March 2026'));
    expect(onChange).toHaveBeenCalledWith('2026-03-10');

    // Reopen and clear.
    await fireEvent.press(getByTestId('date-picker'));
    await fireEvent.press(getByLabelText('Clear date'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('disables dates outside the allowed range', async () => {
    const onChange = jest.fn();
    const {getByTestId, getByLabelText} = await render(
      <SchoolersDatePicker
        testID="date-picker"
        value="2026-03-15"
        minDate="2026-03-10"
        maxDate="2026-03-20"
        onChange={onChange}
      />,
    );

    await fireEvent.press(getByTestId('date-picker'));

    expect(getByLabelText('9 March 2026').props.accessibilityState.disabled).toBe(
      true,
    );
    expect(getByLabelText('15 March 2026').props.accessibilityState.selected).toBe(
      true,
    );

    await fireEvent.press(getByLabelText('9 March 2026'));
    expect(onChange).not.toHaveBeenCalled();

    await fireEvent.press(getByLabelText('12 March 2026'));
    expect(onChange).toHaveBeenCalledWith('2026-03-12');
  });

  it('can navigate months and pick today', async () => {
    const onChange = jest.fn();
    const now = new Date();
    const {getByTestId, getByLabelText, getByText} = await render(
      <SchoolersDatePicker
        testID="date-picker"
        value="2026-03-15"
        onChange={onChange}
      />,
    );

    await fireEvent.press(getByTestId('date-picker'));
    await fireEvent.press(getByLabelText('Next month'));
    expect(getByText('April 2026')).toBeTruthy();
    await fireEvent.press(getByLabelText('Previous month'));
    expect(getByText('March 2026')).toBeTruthy();

    await fireEvent.press(getByLabelText('Select today'));
    expect(onChange).toHaveBeenCalledWith(formatDateValue(now));
  });
});

describe('SchoolersBottomSheet', () => {
  it('renders title, body and footer and closes via backdrop', async () => {
    const onClose = jest.fn();
    const {getByText, getByLabelText} = await render(
      <SchoolersBottomSheet
        visible
        onClose={onClose}
        title="Filters"
        subtitle="Refine results"
        footer={<Text>Footer</Text>}
      >
        <Text>Sheet body</Text>
      </SchoolersBottomSheet>,
    );

    expect(getByText('Filters')).toBeTruthy();
    expect(getByText('Refine results')).toBeTruthy();
    expect(getByText('Sheet body')).toBeTruthy();
    expect(getByText('Footer')).toBeTruthy();

    // The sheet is modal, so the backdrop is hidden from accessibility queries.
    await fireEvent.press(
      getByLabelText('Close sheet', {includeHiddenElements: true}),
    );
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders nothing when hidden', async () => {
    const {queryByText} = await render(
      <SchoolersBottomSheet visible={false} onClose={jest.fn()} title="Hidden">
        <Text>Sheet body</Text>
      </SchoolersBottomSheet>,
    );

    expect(queryByText('Hidden')).toBeNull();
    expect(queryByText('Sheet body')).toBeNull();
  });
});

describe('SchoolersConfirmationDialog', () => {
  it('confirms and cancels', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const {getByText, getByLabelText} = await render(
      <SchoolersConfirmationDialog
        visible
        tone="danger"
        title="Delete class?"
        message="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(getByText('Delete class?')).toBeTruthy();
    expect(getByText('This cannot be undone.')).toBeTruthy();

    await fireEvent.press(getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(getByLabelText('Delete')).toBeTruthy();

    await fireEvent.press(getByText('Keep'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('disables both actions while loading', async () => {
    const {getByLabelText} = await render(
      <SchoolersConfirmationDialog
        visible
        title="Delete?"
        loading
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(getByLabelText('Delete').props.accessibilityState.disabled).toBe(true);
    expect(getByLabelText('Cancel').props.accessibilityState.disabled).toBe(true);
  });

  it('renders an inline error inside the dialog', async () => {
    const {getByTestId} = await render(
      <SchoolersConfirmationDialog
        visible
        title="Delete?"
        error="Could not remove"
        errorTestID="dialog-error"
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(getByTestId('dialog-error')).toBeTruthy();
  });
});

describe('SchoolersLoader', () => {
  it('renders a progressbar with its label', async () => {
    const {getByTestId, getByText} = await render(
      <SchoolersLoader testID="loader" label="Loading students…" />,
    );

    expect(getByTestId('loader').props.accessibilityRole).toBe('progressbar');
    expect(getByTestId('loader').props.accessibilityLabel).toBe(
      'Loading students…',
    );
    expect(getByText('Loading students…')).toBeTruthy();
  });

  it('defaults its accessibility label to Loading', async () => {
    const {getByTestId} = await render(<SchoolersLoader testID="loader" />);
    expect(getByTestId('loader').props.accessibilityLabel).toBe('Loading');
  });
});

describe('SchoolersEmptyState', () => {
  it('renders title, description and an optional action', async () => {
    const onAction = jest.fn();
    const {getByText} = await render(
      <SchoolersEmptyState
        testID="empty"
        title="No students yet"
        description="Add a student to get started."
        actionLabel="Add Student"
        onAction={onAction}
      />,
    );

    expect(getByText('No students yet')).toBeTruthy();
    expect(getByText('Add a student to get started.')).toBeTruthy();
    await fireEvent.press(getByText('Add Student'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('omits the action when no handler is given', async () => {
    const {queryByText, getByText} = await render(
      <SchoolersEmptyState title="Nothing here" actionLabel="Retry" />,
    );
    expect(getByText('Nothing here')).toBeTruthy();
    expect(queryByText('Retry')).toBeNull();
  });
});

describe('SchoolersErrorState', () => {
  it('renders its message and retries', async () => {
    const onRetry = jest.fn();
    const {getByText} = await render(
      <SchoolersErrorState
        testID="error-state"
        message="Could not load classes."
        retryLabel="Reload"
        onRetry={onRetry}
      />,
    );

    expect(getByText('Something went wrong')).toBeTruthy();
    expect(getByText('Could not load classes.')).toBeTruthy();
    await fireEvent.press(getByText('Reload'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses the default retry label', async () => {
    const {getByText} = await render(
      <SchoolersErrorState title="Offline" onRetry={jest.fn()} />,
    );
    expect(getByText('Offline')).toBeTruthy();
    expect(getByText('Try Again')).toBeTruthy();
  });
});

describe('SchoolersSearchBar', () => {
  it('types into the input and clears it', async () => {
    const onChangeText = jest.fn();
    const onClear = jest.fn();
    const {getByTestId, getByLabelText} = await render(
      <SchoolersSearchBar
        testID="search-input"
        value="anita"
        onChangeText={onChangeText}
        onClear={onClear}
        placeholder="Search students"
      />,
    );

    expect(getByTestId('search-input').props.placeholder).toBe('Search students');
    await fireEvent.changeText(getByTestId('search-input'), 'anita k');
    expect(onChangeText).toHaveBeenCalledWith('anita k');

    await fireEvent.press(getByLabelText('Clear search'));
    expect(onChangeText).toHaveBeenLastCalledWith('');
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('hides the clear button when empty', async () => {
    const {queryByLabelText} = await render(
      <SchoolersSearchBar value="" onChangeText={jest.fn()} />,
    );
    expect(queryByLabelText('Clear search')).toBeNull();
  });
});

describe('SchoolersFilterSheet', () => {
  const sections = [
    {
      key: 'status',
      title: 'Status',
      options: [
        {label: 'Active', value: 'active'},
        {label: 'Inactive', value: 'inactive'},
      ],
    },
    {
      key: 'tags',
      title: 'Tags',
      multiple: true,
      options: [
        {label: 'Urgent', value: 'urgent'},
        {label: 'Review', value: 'review'},
      ],
    },
  ];

  it('applies draft selections and closes the sheet', async () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    const {getByText} = await render(
      <SchoolersFilterSheet
        visible
        onClose={onClose}
        sections={sections}
        value={{status: ['active'], tags: []}}
        onApply={onApply}
      />,
    );

    await fireEvent.press(getByText('Inactive'));
    await fireEvent.press(getByText('Urgent'));
    await fireEvent.press(getByText('Review'));
    await fireEvent.press(getByText('Apply Filters'));

    expect(onApply).toHaveBeenCalledWith({
      status: ['inactive'],
      tags: ['urgent', 'review'],
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('resets every section and reports the reset', async () => {
    const onApply = jest.fn();
    const onReset = jest.fn();
    const {getByText} = await render(
      <SchoolersFilterSheet
        visible
        onClose={jest.fn()}
        sections={sections}
        value={{status: ['active'], tags: ['urgent']}}
        onApply={onApply}
        onReset={onReset}
        resetLabel="Clear All"
      />,
    );

    await fireEvent.press(getByText('Clear All'));
    expect(onReset).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText('Apply Filters'));
    expect(onApply).toHaveBeenCalledWith({status: [], tags: []});
  });
});

describe('SchoolersPagination', () => {
  it('renders nothing for a single page', async () => {
    const {queryByTestId} = await render(
      <SchoolersPagination testID="pager" page={1} totalPages={1} onChange={jest.fn()} />,
    );
    expect(queryByTestId('pager')).toBeNull();
  });

  it('moves to the previous and next page', async () => {
    const onChange = jest.fn();
    const {getByText, getByLabelText} = await render(
      <SchoolersPagination testID="pager" page={2} totalPages={3} onChange={onChange} />,
    );

    expect(getByText('Page 2 of 3')).toBeTruthy();
    await fireEvent.press(getByLabelText('Previous page'));
    expect(onChange).toHaveBeenCalledWith(1);
    await fireEvent.press(getByLabelText('Next page'));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('disables out-of-range controls', async () => {
    const onChange = jest.fn();
    const {getByLabelText} = await render(
      <SchoolersPagination page={1} totalPages={2} onChange={onChange} />,
    );

    expect(getByLabelText('Previous page').props.accessibilityState.disabled).toBe(
      true,
    );
    await fireEvent.press(getByLabelText('Previous page'));
    expect(onChange).not.toHaveBeenCalled();

    await fireEvent.press(getByLabelText('Next page'));
    expect(onChange).toHaveBeenCalledWith(2);
  });
});

describe('SchoolersAppHeader', () => {
  it('shows title, subtitle and menu trigger', async () => {
    const onMenuPress = jest.fn();
    const {getByText, getByLabelText, getByTestId} = await render(
      <SchoolersAppHeader
        testID="header"
        title="Dashboard"
        subtitle="Green Valley School"
        onMenuPress={onMenuPress}
        rightAction={<Text>Bell</Text>}
      />,
    );

    expect(getByTestId('header')).toBeTruthy();
    expect(getByText('Dashboard')).toBeTruthy();
    expect(getByText('Green Valley School')).toBeTruthy();
    expect(getByText('Bell')).toBeTruthy();

    await fireEvent.press(getByLabelText('Open navigation menu'));
    expect(onMenuPress).toHaveBeenCalledTimes(1);
  });

  it('hides the menu trigger when no handler is supplied', async () => {
    const {queryByLabelText, getByText} = await render(
      <SchoolersAppHeader title="Dashboard" />,
    );
    expect(getByText('Dashboard')).toBeTruthy();
    expect(queryByLabelText('Open navigation menu')).toBeNull();
  });
});

describe('SchoolersNavigationDrawer', () => {
  const identity = {
    schoolName: 'Green Valley School',
    displayName: 'Ms. Sharma',
    roleLabel: 'Teacher',
    username: 'teacher1',
  };

  it('shows identity, items and triggers item and sign-out handlers', async () => {
    const onClose = jest.fn();
    const onSignOut = jest.fn();
    const homePress = jest.fn();
    const examsPress = jest.fn();
    const {getByText, getByLabelText} = await render(
      <SchoolersNavigationDrawer
        visible
        onClose={onClose}
        identity={identity}
        items={[
          {key: 'home', label: 'Dashboard', active: true, onPress: homePress},
          {
            key: 'exams',
            label: 'Examinations',
            badge: '3',
            onPress: examsPress,
          },
        ]}
        onSignOut={onSignOut}
      />,
    );

    expect(getByText('Green Valley School')).toBeTruthy();
    expect(getByText('Ms. Sharma')).toBeTruthy();
    expect(getByText('Teacher')).toBeTruthy();
    expect(getByText('Dashboard')).toBeTruthy();
    expect(getByText('Examinations')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();

    await fireEvent.press(getByText('Examinations'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(examsPress).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText('Dashboard'));
    expect(homePress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(2);

    await fireEvent.press(getByLabelText('Sign out'));
    expect(onSignOut).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText('Close navigation menu'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('falls back to Schoolers and the username when identity fields are blank', async () => {
    const {getByText} = await render(
      <SchoolersNavigationDrawer
        visible
        onClose={jest.fn()}
        identity={{roleLabel: 'Pilot', username: 'pilot1'}}
        items={[]}
        onSignOut={jest.fn()}
      />,
    );

    expect(getByText('Schoolers')).toBeTruthy();
    expect(getByText('pilot1')).toBeTruthy();
  });

  it('shows a busy sign-out state', async () => {
    const onSignOut = jest.fn();
    const {getByText, getByLabelText} = await render(
      <SchoolersNavigationDrawer
        visible
        onClose={jest.fn()}
        identity={identity}
        items={[]}
        onSignOut={onSignOut}
        signingOut
      />,
    );

    expect(getByText('Signing out…')).toBeTruthy();
    expect(getByLabelText('Sign out').props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    await fireEvent.press(getByLabelText('Sign out'));
    expect(onSignOut).not.toHaveBeenCalled();
  });
});

describe('SchoolersBottomNavigation', () => {
  const items = [
    {key: 'home', label: 'Home', icon: <Text>H</Text>, badge: '2'},
    {key: 'alerts', label: 'Alerts', icon: <Text>A</Text>},
  ];

  it('marks the active tab and reports changes', async () => {
    const onChange = jest.fn();
    const {getByLabelText, getByText} = await render(
      <SchoolersBottomNavigation
        testID="bottom-nav"
        items={items}
        activeKey="home"
        onChange={onChange}
      />,
    );

    expect(getByText('Home')).toBeTruthy();
    expect(getByText('2')).toBeTruthy();
    expect(getByLabelText('Home').props.accessibilityState.selected).toBe(true);
    expect(getByLabelText('Alerts').props.accessibilityState.selected).toBe(
      false,
    );

    await fireEvent.press(getByLabelText('Alerts'));
    expect(onChange).toHaveBeenCalledWith('alerts');
  });
});
