import {
  formatBytes,
  formatCalendarDate,
  formatDateTime,
  plainText,
  titleCase,
} from '@/shared/format';
import {
  categoryLabel,
  compactParams,
  priorityLabel,
  priorityTone,
  PRIORITY_FILTER_OPTIONS,
  READ_STATUS_FILTER_OPTIONS,
  SORT_FILTER_OPTIONS,
} from '@/shared/communication';

describe('shared format helpers', () => {
  it('formats date-only values as local calendar days', () => {
    expect(formatCalendarDate('2026-03-15')).toBe('15 Mar 2026');
    expect(formatCalendarDate('2026-12-01')).toBe('1 Dec 2026');
    expect(formatCalendarDate(null)).toBe('');
    expect(formatCalendarDate('')).toBe('');
    expect(formatCalendarDate('not-a-date')).toBe('');
  });

  it('formats datetimes with a 12-hour clock', () => {
    expect(formatDateTime('2026-03-15T10:30:00')).toBe('15 Mar 2026, 10:30 AM');
    expect(formatDateTime('2026-03-15T13:05:00')).toBe('15 Mar 2026, 1:05 PM');
    expect(formatDateTime('2026-03-15T00:00:00')).toBe('15 Mar 2026, 12:00 AM');
    expect(formatDateTime('2026-03-15T12:00:00')).toBe('15 Mar 2026, 12:00 PM');
    expect(formatDateTime(undefined)).toBe('');
  });

  it('strips HTML for list previews', () => {
    expect(plainText('<p>Hello <b>world</b></p>\n  again')).toBe(
      'Hello world again',
    );
    expect(plainText(null)).toBe('');
    expect(plainText(undefined)).toBe('');
  });

  it('turns snake_case into Title Case', () => {
    expect(titleCase('date_of_birth')).toBe('Date Of Birth');
    expect(titleCase('  urgent ')).toBe('Urgent');
    expect(titleCase('')).toBe('');
    expect(titleCase(null)).toBe('');
  });

  it('formats byte counts', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(null)).toBe('0 B');
  });
});

describe('shared communication helpers', () => {
  it('labels categories with a safe fallback', () => {
    expect(categoryLabel('academic')).toBe('Academic');
    expect(categoryLabel('marks')).toBe('Marks');
    expect(categoryLabel('announcement')).toBe('Announcement');
    expect(categoryLabel('')).toBe('General');
    expect(categoryLabel(null)).toBe('General');
    expect(categoryLabel('special_drive')).toBe('Special Drive');
  });

  it('maps priority tone and label', () => {
    expect(priorityTone('urgent')).toBe('danger');
    expect(priorityTone('important')).toBe('info');
    expect(priorityTone('normal')).toBe('neutral');
    expect(priorityTone(null)).toBe('neutral');
    expect(priorityLabel('urgent')).toBe('Urgent');
    expect(priorityLabel(null)).toBe('Normal');
  });

  it('exposes the backend-accepted filter choices', () => {
    expect(PRIORITY_FILTER_OPTIONS.map(option => option.value)).toEqual([
      'normal',
      'important',
      'urgent',
    ]);
    expect(SORT_FILTER_OPTIONS.map(option => option.value)).toEqual([
      'newest',
      'oldest',
    ]);
    expect(READ_STATUS_FILTER_OPTIONS.map(option => option.value)).toEqual([
      'unread',
      'read',
    ]);
  });

  it('drops empty values before building query params', () => {
    expect(
      compactParams({
        search: '',
        category: null,
        priority: undefined,
        sort: 'newest',
        page: 1,
        read_status: 'unread',
      }),
    ).toEqual({sort: 'newest', page: 1, read_status: 'unread'});
  });
});
