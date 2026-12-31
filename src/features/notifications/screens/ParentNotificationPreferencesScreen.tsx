/**
 * Parent Notification Preferences — native mirror of
 * `schoolers_frontend/src/pages/parent/ParentNotificationPreferences.jsx`.
 *
 * Parents choose which optional available channel delivers each notification
 * category. In-App is mandatory and unavailable channels stay locked off.
 * Backend RBAC and school isolation remain authoritative; the client only
 * edits the authenticated parent's own preferences.
 */

import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Check, Info, RotateCcw, Save} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersEmptyState,
  SchoolersErrorState,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {categoryLabel} from '@/shared/communication';
import {
  useParentNotificationPreferences,
  useUpdateParentNotificationPreferences,
} from '../hooks';
import type {
  DeliveryChannel,
  PreferenceDraft,
  PreferenceEntry,
  PreferencesResponse,
} from '../types';
import {
  CHANNEL_ORDER,
  PREFERENCE_CATEGORIES,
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
} from '../utils';

interface Notice {
  tone: FormBannerTone;
  message: string;
}

export function ParentNotificationPreferencesScreen(): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const preferencesQuery = useParentNotificationPreferences();
  const updateMutation = useUpdateParentNotificationPreferences();

  const [draft, setDraft] = useState<PreferenceDraft | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const baselineRef = useRef<PreferenceDraft | null>(null);

  const response = preferencesQuery.data;
  const preferences = response?.preferences;
  const channels = response?.channels;

  useEffect(() => {
    if (!preferences) {
      return;
    }
    const nextBaseline = draftFromPreferences(preferences);
    const previousBaseline = baselineRef.current;
    baselineRef.current = nextBaseline;
    if (!previousBaseline) {
      // First load initializes the editable draft.
      setDraft(nextBaseline);
      return;
    }
    // Later query refreshes update clean values without discarding unsaved
    // edits the parent made relative to the previous server snapshot.
    setDraft(current => {
      if (!current) {
        return nextBaseline;
      }
      const next = {...nextBaseline};
      for (const [key, value] of Object.entries(current)) {
        if (key in nextBaseline && previousBaseline[key] !== value) {
          next[key] = value;
        }
      }
      return next;
    });
  }, [preferences]);

  const entries = useMemo(
    () => indexPreferenceEntries(preferences),
    [preferences],
  );
  const dirty = useMemo(
    () => isPreferencesDirty(draft, entries),
    [draft, entries],
  );
  const channelSummary = useMemo(
    () => channelAvailabilitySummary(channels),
    [channels],
  );

  const saving = updateMutation.isPending;
  const queryError = preferencesQuery.error
    ? apiErrorMessage(preferencesQuery.error)
    : null;
  const initialError = !draft && !preferencesQuery.isLoading && Boolean(queryError);

  const replaceDraft = (
    nextPreferences?: readonly PreferenceEntry[] | null,
  ) => {
    const nextDraft = draftFromPreferences(nextPreferences);
    baselineRef.current = nextDraft;
    setDraft(nextDraft);
  };

  const storeUpdated = (updated: PreferencesResponse) => {
    if (updated?.preferences) {
      replaceDraft(updated.preferences);
    }
  };

  const togglePreference = (category: string, channel: DeliveryChannel) => {
    const entry = entries.get(preferenceKey(category, channel));
    if (!entry || entry.mandatory || !entry.available || saving) {
      return;
    }
    setNotice(null);
    setDraft(current => ({
      ...(current ?? {}),
      [preferenceKey(category, channel)]: !current?.[
        preferenceKey(category, channel)
      ],
    }));
  };

  const handleDiscard = () => {
    if (!dirty || saving) {
      return;
    }
    setNotice(null);
    replaceDraft(preferences);
  };

  const handleSave = async () => {
    if (!draft || saving) {
      return;
    }
    setNotice(null);
    try {
      const updated = await updateMutation.mutateAsync(
        optionalPreferenceUpdates(entries, draft),
      );
      storeUpdated(updated);
      setNotice({tone: 'success', message: 'Notification preferences saved'});
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  const handleResetDefaults = async () => {
    if (saving) {
      return;
    }
    setNotice(null);
    try {
      const defaults = resetPreferenceDraft(entries);
      const updated = await updateMutation.mutateAsync(
        optionalPreferenceUpdates(entries, defaults),
      );
      storeUpdated(updated);
      setNotice({tone: 'success', message: 'Preferences reset to default'});
    } catch (err) {
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  return (
    <View
      testID="parent-notification-preferences-screen"
      style={[styles.root, {backgroundColor: colors.surface}]}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={{
          padding: spacing.space4,
          paddingBottom: spacing.space8,
        }}
        keyboardShouldPersistTaps="handled">
        <View style={{marginBottom: spacing.space4}}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text,
              fontSize: typography.sizes.pageTitle,
              fontWeight: typography.weights.extrabold,
            }}>
            Notification Preferences
          </Text>
          <Text
            testID="parent-preferences-subtitle"
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              lineHeight: typography.sizes.sm * typography.lineHeights.body,
              marginTop: spacing.space1,
            }}>
            Choose how your school reaches you. Critical updates are always
            delivered in the app.
          </Text>
          <SchoolersButton
            testID="parent-preferences-save"
            label="Save preferences"
            variant="primary"
            leftIcon={<Save size={16} color={colors.white} />}
            onPress={() => {
              void handleSave();
            }}
            loading={saving}
            disabled={saving || !draft}
            fullWidth
            style={{marginTop: spacing.space3}}
          />
        </View>

        <SchoolersCard
          testID="parent-preferences-channel-notice"
          style={{
            backgroundColor: colors.warningSurface,
            borderColor: colors.warningBorder,
            marginBottom: spacing.space4,
          }}>
          <View style={styles.noticeRow}>
            <Info
              size={20}
              color={colors.warningText}
              style={styles.noticeIcon}
            />
            <View style={styles.noticeCopy}>
              <Text
                testID="parent-preferences-channel-summary"
                style={{
                  color: colors.warningText,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                }}>
                {channelSummary.title}
              </Text>
              <Text
                testID="parent-preferences-channel-description"
                style={{
                  color: colors.warningText,
                  fontSize: typography.sizes.sm,
                  lineHeight:
                    typography.sizes.sm * typography.lineHeights.normal,
                  marginTop: spacing.space1,
                }}>
                {channelSummary.description}
              </Text>
            </View>
          </View>
        </SchoolersCard>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="parent-preferences-notice-banner"
              message={notice.message}
              tone={notice.tone}
            />
          </View>
        ) : null}

        {queryError && !initialError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="parent-preferences-error-banner"
              message={queryError}
              tone="error"
            />
          </View>
        ) : null}

        {initialError ? (
          <SchoolersErrorState
            testID="parent-preferences-error-state"
            title="Could not load notification preferences"
            message={queryError ?? undefined}
            onRetry={() => {
              void preferencesQuery.refetch();
            }}
          />
        ) : preferencesQuery.isLoading || !draft ? (
          <SchoolersLoader
            testID="parent-preferences-loading"
            label="Loading notification preferences"
          />
        ) : (
          <SchoolersCard testID="parent-preferences-card">
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sectionTitle,
                fontWeight: typography.weights.bold,
              }}>
              Delivery channels
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                lineHeight: typography.sizes.sm * typography.lineHeights.normal,
                marginTop: spacing.space1,
              }}>
              In-App is mandatory for every category so important notices are
              never missed.
            </Text>

            <View
              style={{
                flexDirection: 'row',
                gap: spacing.space2,
                marginTop: spacing.space3,
                marginBottom: spacing.space4,
              }}>
              <SchoolersButton
                testID="parent-preferences-discard"
                label="Discard changes"
                variant="outline"
                size="compact"
                leftIcon={<RotateCcw size={15} color={colors.primary} />}
                onPress={handleDiscard}
                disabled={!dirty || saving}
                style={styles.cardAction}
              />
              <SchoolersButton
                testID="parent-preferences-reset"
                label="Reset to default"
                variant="outline"
                size="compact"
                onPress={() => {
                  void handleResetDefaults();
                }}
                disabled={saving}
                style={styles.cardAction}
              />
            </View>

            <View style={{marginBottom: spacing.space4}}>
              {CHANNEL_ORDER.map(channel => {
                const info = channelAvailabilityFor(channels, channel);
                return (
                  <View
                    key={channel}
                    testID={`parent-preferences-channel-${channel}`}
                    style={[
                      styles.channelNote,
                      {
                        backgroundColor: colors.surfaceRaised,
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                        marginBottom: spacing.space2,
                      },
                    ]}>
                    <View style={styles.channelNoteTop}>
                      <Text
                        style={{
                          color: colors.text,
                          fontSize: typography.sizes.sm,
                          fontWeight: typography.weights.bold,
                        }}>
                        {channelLabel(channel)}
                      </Text>
                      <SchoolersBadge
                        testID={`parent-preferences-channel-${channel}-status`}
                        label={info.available ? 'Available' : 'Unavailable'}
                        tone={info.available ? 'success' : 'neutral'}
                        size="sm"
                      />
                    </View>
                    {info.reason ? (
                      <Text
                        testID={`parent-preferences-channel-${channel}-reason`}
                        style={{
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                          lineHeight:
                            typography.sizes.meta *
                            typography.lineHeights.normal,
                          marginTop: spacing.space1,
                        }}>
                        {info.reason}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tableScroll}>
              <View>
                <View
                  style={[
                    styles.tableRow,
                    {
                      backgroundColor: colors.neutral50,
                      borderColor: colors.borderSoft,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.categoryCell,
                      styles.headerText,
                      {color: colors.textMuted, fontSize: typography.sizes.meta},
                    ]}>
                    Category
                  </Text>
                  {CHANNEL_ORDER.map(channel => (
                    <Text
                      key={channel}
                      style={[
                        styles.channelCell,
                        styles.headerText,
                        {
                          color: colors.textMuted,
                          fontSize: typography.sizes.meta,
                        },
                      ]}>
                      {channelLabel(channel)}
                    </Text>
                  ))}
                </View>

                {PREFERENCE_CATEGORIES.map(category => (
                  <View
                    key={category}
                    style={[styles.tableRow, {borderColor: colors.borderSoft}]}>
                    <Text
                      style={[
                        styles.categoryCell,
                        {
                          color: colors.text,
                          fontSize: typography.sizes.sm,
                          fontWeight: typography.weights.semibold,
                        },
                      ]}>
                      {categoryLabel(category)}
                    </Text>
                    {CHANNEL_ORDER.map(channel => {
                      const entry = entries.get(
                        preferenceKey(category, channel),
                      );
                      if (!entry) {
                        return (
                          <View key={channel} style={styles.channelCell}>
                            <Text style={{color: colors.textMuted}}>—</Text>
                          </View>
                        );
                      }
                      const state = preferenceEntryState(entry, draft);
                      const disabled = state.locked || saving;
                      return (
                        <Pressable
                          key={channel}
                          testID={`parent-preferences-toggle-${category}-${channel}`}
                          accessibilityRole="checkbox"
                          accessibilityLabel={`${channelLabel(
                            channel,
                          )} for ${categoryLabel(category)}`}
                          accessibilityHint={state.hint ?? undefined}
                          accessibilityState={{
                            checked: state.checked,
                            disabled,
                          }}
                          disabled={disabled}
                          onPress={() => togglePreference(category, channel)}
                          style={[
                            styles.channelCell,
                            styles.toggleCell,
                            {opacity: disabled ? 0.7 : 1},
                          ]}>
                          <View
                            style={[
                              styles.checkbox,
                              {
                                borderColor: state.checked
                                  ? colors.primary
                                  : colors.neutral500,
                                backgroundColor: state.checked
                                  ? colors.primary
                                  : 'transparent',
                              },
                            ]}>
                            {state.checked ? (
                              <Check size={11} color={colors.white} />
                            ) : null}
                          </View>
                          <Text
                            style={{
                              color: colors.textMuted,
                              fontSize: typography.sizes.meta,
                              marginLeft: spacing.space1,
                            }}>
                            {state.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>

            {preferences?.length === 0 ? (
              <SchoolersEmptyState
                testID="parent-preferences-empty-state"
                title="Preferences are not configured for this school yet."
                style={{marginTop: spacing.space4}}
              />
            ) : null}

            {dirty ? (
              <Text
                testID="parent-preferences-unsaved"
                style={{
                  color: colors.warningText,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.semibold,
                  marginTop: spacing.space3,
                }}>
                You have unsaved changes. Use Save preferences to keep them.
              </Text>
            ) : null}
          </SchoolersCard>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  noticeIcon: {
    marginRight: 10,
    marginTop: 1,
  },
  noticeCopy: {
    flex: 1,
  },
  cardAction: {
    flex: 1,
  },
  channelNote: {
    borderWidth: 1,
  },
  channelNoteTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tableScroll: {
    minWidth: 520,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  categoryCell: {
    width: 112,
    paddingVertical: 10,
    paddingRight: 8,
  },
  channelCell: {
    width: 96,
    paddingVertical: 10,
    paddingRight: 6,
  },
  headerText: {
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  toggleCell: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 16,
    height: 16,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
