import {
  CHANNEL_ORDER,
  PREFERENCE_CATEGORIES,
  UNREPORTED_CHANNEL_REASON,
  channelAvailabilityFor,
  channelAvailabilitySummary,
  channelLabel,
  draftFromPreferences,
  indexPreferenceEntries,
  isPreferencesDirty,
  optionalPreferenceUpdates,
  preferenceEntryState,
  preferenceKey,
  resetPreferenceDraft,
} from '@/features/notifications/utils';
import type {
  ChannelAvailability,
  PreferenceEntry,
} from '@/features/notifications/types';

function makeEntry(
  overrides: Partial<PreferenceEntry> = {},
): PreferenceEntry {
  return {
    category: 'attendance',
    channel: 'email',
    enabled: true,
    available: true,
    reason: null,
    mandatory: false,
    ...overrides,
  };
}

describe('parent notification preference utils', () => {
  it('exposes the backend channel order, labels and preference categories', () => {
    expect(CHANNEL_ORDER).toEqual(['in_app', 'email', 'sms', 'push']);
    expect(PREFERENCE_CATEGORIES).toEqual([
      'attendance',
      'transport',
      'academics',
      'leave',
      'announcement',
      'gallery',
      'events',
      'fees',
      'general',
    ]);
    expect(channelLabel('in_app')).toBe('In-App');
    expect(channelLabel('email')).toBe('Email');
    expect(channelLabel('sms')).toBe('SMS');
    expect(channelLabel('push')).toBe('Push');
    expect(channelLabel('whatsapp')).toBe('Whatsapp');
    expect(channelLabel(null)).toBe('Channel');
  });

  it('builds drafts, indexes entries by category and channel, and filters updates', () => {
    const mandatory = makeEntry({
      category: 'attendance',
      channel: 'in_app',
      enabled: true,
      mandatory: true,
    });
    const email = makeEntry({
      category: 'attendance',
      channel: 'email',
      enabled: true,
    });
    const unavailable = makeEntry({
      category: 'attendance',
      channel: 'sms',
      enabled: false,
      available: false,
      reason: 'SMS provider not configured',
    });
    const preferences = [mandatory, email, unavailable];
    const entries = indexPreferenceEntries(preferences);

    expect(preferenceKey('attendance', 'email')).toBe('attendance:email');
    expect([...entries.keys()]).toEqual([
      'attendance:in_app',
      'attendance:email',
      'attendance:sms',
    ]);
    expect(draftFromPreferences(preferences)).toEqual({
      'attendance:in_app': true,
      'attendance:email': true,
      'attendance:sms': false,
    });
    expect(draftFromPreferences(null)).toEqual({});

    const draft = draftFromPreferences(preferences);
    expect(isPreferencesDirty(draft, entries)).toBe(false);
    expect(isPreferencesDirty(null, entries)).toBe(false);
    expect(
      isPreferencesDirty({...draft, 'attendance:email': false}, entries),
    ).toBe(true);
    // Mandatory and unavailable rows are never considered dirty.
    expect(
      isPreferencesDirty(
        {
          ...draft,
          'attendance:in_app': false,
          'attendance:sms': true,
        },
        entries,
      ),
    ).toBe(false);

    expect(
      optionalPreferenceUpdates(entries, {
        ...draft,
        'attendance:email': false,
        'attendance:in_app': false,
        'attendance:sms': true,
      }),
    ).toEqual([{category: 'attendance', channel: 'email', enabled: false}]);

    expect(resetPreferenceDraft(entries)).toEqual({
      'attendance:in_app': true,
      'attendance:email': true,
      'attendance:sms': false,
    });
  });

  it('summarises available and unavailable channels with web parity wording', () => {
    expect(channelAvailabilitySummary(undefined)).toEqual({
      hasChannelInfo: false,
      title: 'Checking available channels',
      description: 'Loading delivery channel availability.',
      availableChannels: [],
      unavailableChannels: [],
    });

    const channels: Record<string, ChannelAvailability> = {
      in_app: {available: true},
      email: {available: true},
      sms: {available: false, reason: 'SMS provider not configured'},
      push: {available: false, reason: 'Push provider not configured'},
    };
    expect(channelAvailabilitySummary(channels)).toEqual({
      hasChannelInfo: true,
      title: '2 channels currently available',
      description:
        'In-App and Email are active. SMS and Push are not connected and stay switched off until the school enables a provider.',
      availableChannels: ['in_app', 'email'],
      unavailableChannels: ['sms', 'push'],
    });

    expect(
      channelAvailabilitySummary({
        in_app: {available: true},
        email: {available: false, reason: 'Email not configured'},
      }),
    ).toEqual({
      hasChannelInfo: true,
      title: '1 channel currently available',
      description:
        'In-App is active. Email is not connected and stays switched off until the school enables a provider.',
      availableChannels: ['in_app'],
      unavailableChannels: ['email'],
    });

    expect(channelAvailabilitySummary({})).toEqual({
      hasChannelInfo: true,
      title: '0 channels currently available',
      description: 'No delivery channel is configured for this school yet.',
      availableChannels: [],
      unavailableChannels: [],
    });
  });

  it('falls back for unreported channel availability', () => {
    const channels = {email: {available: true}};
    expect(channelAvailabilityFor(channels, 'email')).toEqual({available: true});
    expect(channelAvailabilityFor(channels, 'sms')).toEqual({
      available: false,
      reason: UNREPORTED_CHANNEL_REASON,
    });
    expect(channelAvailabilityFor(undefined, 'push')).toEqual({
      available: false,
      reason: UNREPORTED_CHANNEL_REASON,
    });
  });

  it('derives locked, checked, label and hint state for each toggle', () => {
    const mandatory = makeEntry({
      channel: 'in_app',
      mandatory: true,
      enabled: true,
    });
    const email = makeEntry({channel: 'email', enabled: true});
    const sms = makeEntry({
      channel: 'sms',
      available: false,
      enabled: false,
      reason: 'SMS provider not configured',
    });
    const push = makeEntry({
      channel: 'push',
      available: false,
      enabled: false,
      reason: null,
    });

    expect(preferenceEntryState(mandatory, {})).toEqual({
      key: 'attendance:in_app',
      checked: true,
      locked: true,
      label: 'Always on',
      hint: 'Required for all notifications',
    });
    expect(preferenceEntryState(email, {'attendance:email': true})).toEqual({
      key: 'attendance:email',
      checked: true,
      locked: false,
      label: 'On',
      hint: null,
    });
    expect(preferenceEntryState(email, {'attendance:email': false})).toEqual({
      key: 'attendance:email',
      checked: false,
      locked: false,
      label: 'Off',
      hint: null,
    });
    expect(preferenceEntryState(sms, {'attendance:sms': true})).toEqual({
      key: 'attendance:sms',
      checked: false,
      locked: true,
      label: 'Unavailable',
      hint: 'SMS provider not configured',
    });
    expect(preferenceEntryState(push, {'attendance:push': true})).toEqual({
      key: 'attendance:push',
      checked: false,
      locked: true,
      label: 'Unavailable',
      hint: 'This channel is unavailable',
    });
  });
});
