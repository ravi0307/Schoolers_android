/**
 * Parent Communication Overview — native mirror of
 * `schoolers_frontend/src/pages/parent/ParentCommunicationOverview.jsx`.
 *
 * Shows the selected child's communication summary, server-filtered feed,
 * upcoming events, important notices and delivery-channel availability.
 * Backend RBAC and school isolation remain authoritative; the client only
 * reads and marks the authenticated parent's own notifications.
 */

import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCheck,
  Mail,
  Megaphone,
  SlidersHorizontal,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersDropdown,
  SchoolersEmptyState,
  SchoolersLoader,
  SchoolersSearchBar,
  useTheme,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {categoryLabel} from '@/shared/communication';
import {formatDateTime} from '@/shared/format';
import {useParentNotificationPreferences} from '@/features/notifications/hooks';
import {
  useCommunicationChildren,
  useMarkAllCommunicationRead,
  useParentCommunicationFeed,
  useParentCommunicationSummary,
  useParentEvents,
} from '../hooks';
import type {
  CommunicationChild,
  CommunicationItem,
  FeedTabKey,
  UpcomingEvent,
} from '../types';
import {
  CHANNEL_CARDS,
  FEED_TABS,
  SUMMARY_CARDS,
  buildCommunicationFeedParams,
  buildCommunicationSummaryParams,
  buildImportantNoticesParams,
  buildUpcomingEventsParams,
  channelCardView,
  communicationItemDescription,
  communicationItemMeta,
  communicationItemScreen,
  communicationItemTone,
  communicationMarkAllMessage,
  eventBadgeLabel,
  eventDescription,
  formatDateRange,
  summaryCardValue,
  type ChannelCardDefinition,
  type CommunicationScreenTarget,
  type SummaryCardDefinition,
  type SummaryCardTone,
} from '../utils';

interface Notice {
  tone: FormBannerTone;
  message: string;
}

export interface CommunicationNavigation {
  navigate: (screen: CommunicationScreenTarget) => void;
}

export interface ParentCommunicationOverviewScreenProps {
  navigation?: CommunicationNavigation;
}

const EMPTY_CHILDREN: CommunicationChild[] = [];

const SUMMARY_TONES: Record<
  SummaryCardTone,
  {background: string; foreground: string}
> = {
  blue: {background: '#d7e8f0', foreground: '#104863'},
  green: {background: '#d9f2e5', foreground: '#0f5132'},
  amber: {background: '#fffbeb', foreground: '#805100'},
  purple: {background: '#ece5fb', foreground: '#5222dc'},
};

function ChannelIcon({
  channel,
  color,
}: {
  channel: ChannelCardDefinition;
  color: string;
}): React.JSX.Element {
  if (channel.key === 'email') {
    return <Mail size={18} color={color} />;
  }
  return <Bell size={18} color={color} />;
}

export function ParentCommunicationOverviewScreen({
  navigation,
}: ParentCommunicationOverviewScreenProps = {}): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();

  const [studentId, setStudentId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<FeedTabKey>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);

  const childrenQuery = useCommunicationChildren();
  const children = childrenQuery.data ?? EMPTY_CHILDREN;

  useEffect(() => {
    if (!children.length) {
      return;
    }
    if (
      studentId !== null &&
      children.some(child => child.student_id === studentId)
    ) {
      return;
    }
    setStudentId(children[0].student_id);
  }, [children, studentId]);

  const selectedStudentId = useMemo(() => {
    if (
      studentId !== null &&
      children.some(child => child.student_id === studentId)
    ) {
      return studentId;
    }
    return children[0]?.student_id ?? null;
  }, [children, studentId]);

  const selectedChild =
    children.find(child => child.student_id === selectedStudentId) ?? null;

  const childOptions = useMemo(
    () =>
      children.map(child => ({
        value: String(child.student_id),
        label: child.class_name
          ? `${child.name} · ${child.class_name}`
          : child.name,
      })),
    [children],
  );

  // Queries wait for the child list so the first request is already scoped to
  // the default child instead of fetching school-wide then refetching.
  const queriesEnabled = !childrenQuery.isLoading;

  const summaryParams = useMemo(
    () => buildCommunicationSummaryParams(selectedStudentId),
    [selectedStudentId],
  );
  const feedParams = useMemo(
    () =>
      buildCommunicationFeedParams(
        activeTab,
        search,
        selectedStudentId,
      ),
    [activeTab, search, selectedStudentId],
  );
  const eventsParams = useMemo(
    () => buildUpcomingEventsParams(selectedStudentId),
    [selectedStudentId],
  );
  const importantParams = useMemo(
    () => buildImportantNoticesParams(selectedStudentId),
    [selectedStudentId],
  );

  const summaryQuery = useParentCommunicationSummary(
    summaryParams,
    queriesEnabled,
  );
  const feedQuery = useParentCommunicationFeed(feedParams, queriesEnabled);
  const eventsQuery = useParentEvents(eventsParams, queriesEnabled);
  const importantQuery = useParentCommunicationFeed(
    importantParams,
    queriesEnabled,
  );
  const preferencesQuery = useParentNotificationPreferences();
  const markAllMutation = useMarkAllCommunicationRead();

  const summary = summaryQuery.data;
  const feedItems = feedQuery.data?.items ?? [];
  const eventItems = eventsQuery.data?.items ?? [];
  const importantItems = importantQuery.data?.items ?? [];
  const channels = preferencesQuery.data?.channels;

  const summaryError = summaryQuery.error
    ? apiErrorMessage(summaryQuery.error)
    : null;
  const feedError = feedQuery.error ? apiErrorMessage(feedQuery.error) : null;
  const eventsError = eventsQuery.error
    ? apiErrorMessage(eventsQuery.error)
    : null;
  const importantError = importantQuery.error
    ? apiErrorMessage(importantQuery.error)
    : null;
  const preferencesError = preferencesQuery.error
    ? apiErrorMessage(preferencesQuery.error)
    : null;
  const childrenError = childrenQuery.error
    ? apiErrorMessage(childrenQuery.error)
    : null;

  const marking = markAllMutation.isPending;
  // Track the child ID at mutation start to suppress stale responses
  const markAllChildRef = useRef<number | null>(null);

  const navigateTo = (screen: CommunicationScreenTarget) => {
    navigation?.navigate(screen);
  };

  const handleMarkAllRead = async () => {
    if (marking) {
      return;
    }
    // Require a valid selected child; backend is authoritative for school isolation
    if (selectedStudentId === null) {
      return;
    }
    setNotice(null);
    // Capture child identity to suppress stale success/error if child switches
    markAllChildRef.current = selectedStudentId;
    try {
      const outcome = await markAllMutation.mutateAsync(summaryParams);
      // Suppress notice if the selected child changed during the mutation
      if (markAllChildRef.current !== selectedStudentId) {
        return;
      }
      setNotice({
        tone: 'success',
        message: communicationMarkAllMessage(outcome?.updated ?? 0),
      });
    } catch (err) {
      // Suppress error notice if the selected child changed during the mutation
      if (markAllChildRef.current !== selectedStudentId) {
        return;
      }
      setNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  const commitSearch = () => {
    setSearch(searchInput.trim());
  };

  const clearSearch = () => {
    setSearchInput('');
    setSearch('');
  };

  const renderSummaryCard = (card: SummaryCardDefinition) => {
    const tone = SUMMARY_TONES[card.tone];
    const value = summaryCardValue(summary, card.key);
    const content = (
      <>
        <View style={styles.summaryCardTop}>
          <View
            style={[
              styles.statIcon,
              {backgroundColor: tone.background, borderRadius: 10},
            ]}>
            {card.tone === 'blue' ? (
              <Megaphone size={18} color={tone.foreground} />
            ) : card.tone === 'green' ? (
              <Bell size={18} color={tone.foreground} />
            ) : card.tone === 'amber' ? (
              <AlertCircle size={18} color={tone.foreground} />
            ) : (
              <CalendarDays size={18} color={tone.foreground} />
            )}
          </View>
          <ArrowRight size={16} color={colors.textSubtle} />
        </View>
        <Text
          style={{
            color: colors.text,
            fontSize: typography.sizes.xl,
            fontWeight: typography.weights.extrabold,
            marginTop: spacing.space2,
          }}>
          {value}
        </Text>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            marginTop: spacing.space1,
          }}>
          {card.label}
        </Text>
      </>
    );
    return (
      <SchoolersCard
        key={card.key}
        testID={`communication-summary-${card.key}`}
        onPress={
          card.screen
            ? () => {
                navigateTo(card.screen as CommunicationScreenTarget);
              }
            : undefined
        }
        style={styles.summaryCard}>
        {content}
      </SchoolersCard>
    );
  };

  const renderFeedItem = (item: CommunicationItem) => {
    const meta = communicationItemMeta(item);
    return (
      <SchoolersCard
        key={`${item.type}-${item.id}`}
        testID={`communication-feed-item-${item.type}-${item.id}`}
        onPress={() => navigateTo(communicationItemScreen(item))}
        style={{marginBottom: spacing.space3}}>
        <View style={styles.itemRow}>
          <View
            style={[
              styles.itemIcon,
              {backgroundColor: colors.primaryLight, borderRadius: 10},
            ]}>
            {item.type === 'notification' ? (
              <Bell size={18} color={colors.primary} />
            ) : (
              <Megaphone size={18} color={colors.primary} />
            )}
          </View>
          <View style={styles.itemBody}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
              }}>
              {item.title}
            </Text>
            <View style={styles.badgeRow}>
              <SchoolersBadge
                label={categoryLabel(item.category)}
                tone={communicationItemTone(item)}
                size="sm"
              />
              {!item.read ? (
                <SchoolersBadge label="Unread" tone="info" size="sm" />
              ) : null}
            </View>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                lineHeight:
                  typography.sizes.sm * typography.lineHeights.body,
                marginTop: spacing.space2,
              }}>
              {communicationItemDescription(item)}
            </Text>
            <Text
              style={{
                color: colors.textSubtle,
                fontSize: typography.sizes.meta,
                marginTop: spacing.space2,
              }}>
              {meta}
            </Text>
            <View style={styles.viewDetailsRow}>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                }}>
                View details
              </Text>
              <ArrowRight size={14} color={colors.primary} />
            </View>
          </View>
        </View>
      </SchoolersCard>
    );
  };

  const renderImportantItem = (item: CommunicationItem) => (
    <SchoolersCard
      key={`${item.type}-${item.id}`}
      testID={`communication-important-item-${item.type}-${item.id}`}
      onPress={() => navigateTo(communicationItemScreen(item))}
      style={{marginBottom: spacing.space3}}>
      <View style={styles.itemRow}>
        <View
          style={[
            styles.itemIcon,
            {backgroundColor: '#fffbeb', borderRadius: 10},
          ]}>
          <AlertCircle size={18} color="#805100" />
        </View>
        <View style={styles.itemBody}>
          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.md,
              fontWeight: typography.weights.bold,
            }}>
            {item.title}
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              lineHeight: typography.sizes.sm * typography.lineHeights.body,
              marginTop: spacing.space1,
            }}>
            {communicationItemDescription(item)}
          </Text>
          <Text
            style={{
              color: colors.textSubtle,
              fontSize: typography.sizes.meta,
              marginTop: spacing.space2,
            }}>
            {formatDateTime(item.created_at)}
          </Text>
        </View>
      </View>
    </SchoolersCard>
  );

  const renderEvent = (event: UpcomingEvent) => {
    const description = eventDescription(event);
    return (
      <SchoolersCard
        key={`${event.source}-${event.id}`}
        testID={`communication-event-${event.source}-${event.id}`}
        style={{marginBottom: spacing.space3}}>
        <View style={styles.itemRow}>
          <View
            style={[
              styles.itemIcon,
              {backgroundColor: colors.primaryLight, borderRadius: 10},
            ]}>
            <CalendarDays size={18} color={colors.primary} />
          </View>
          <View style={styles.itemBody}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.md,
                fontWeight: typography.weights.bold,
              }}>
              {event.title}
            </Text>
            <Text
              style={{
                color: colors.textSubtle,
                fontSize: typography.sizes.meta,
                marginTop: spacing.space1,
              }}>
              {formatDateRange(event.start_date, event.end_date)}
            </Text>
            {description ? (
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.sm,
                  lineHeight:
                    typography.sizes.sm * typography.lineHeights.body,
                  marginTop: spacing.space1,
                }}>
                {description}
              </Text>
            ) : null}
            <View style={[styles.badgeRow, {marginTop: spacing.space2}]}>
              <SchoolersBadge
                label={eventBadgeLabel(event)}
                tone="info"
                size="sm"
              />
            </View>
          </View>
        </View>
      </SchoolersCard>
    );
  };

  return (
    <View
      testID="parent-communication-screen"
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
            Communication
          </Text>
          <Text
            testID="communication-subtitle"
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              lineHeight: typography.sizes.sm * typography.lineHeights.body,
              marginTop: spacing.space1,
            }}>
            Stay connected with your child's school and never miss an
            important update.
          </Text>

          <View style={{marginTop: spacing.space3}}>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                marginBottom: spacing.space1,
              }}>
              Child
            </Text>
            <SchoolersDropdown
              testID="communication-child-dropdown"
              value={
                selectedStudentId !== null ? String(selectedStudentId) : ''
              }
              options={childOptions}
              onChange={value => {
                setStudentId(Number(value));
                setNotice(null);
              }}
              placeholder="Select child"
              disabled={!children.length}
            />
            {selectedChild ? (
              <Text
                testID="communication-selected-child"
                style={{
                  color: colors.textSubtle,
                  fontSize: typography.sizes.meta,
                  marginTop: spacing.space1,
                }}>
                {selectedChild.class_name
                  ? `${selectedChild.name} · ${selectedChild.class_name}`
                  : selectedChild.name}
              </Text>
            ) : null}
          </View>

          <View style={[styles.headerActions, {marginTop: spacing.space3}]}>
            <SchoolersButton
              testID="communication-preferences-button"
              label="Preferences"
              variant="outline"
              size="compact"
              leftIcon={
                <SlidersHorizontal size={15} color={colors.primary} />
              }
              onPress={() => navigateTo('ParentNotificationPreferences')}
              style={styles.headerButton}
            />
            <SchoolersButton
              testID="communication-mark-all-button"
              label="Mark all as read"
              variant="outline"
              size="compact"
              leftIcon={<CheckCheck size={15} color={colors.primary} />}
              onPress={() => {
                void handleMarkAllRead();
              }}
              loading={marking}
              disabled={marking || selectedStudentId === null}
              style={styles.headerButton}
            />
          </View>
        </View>

        {childrenError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="communication-children-error"
              message={childrenError}
              tone="error"
            />
          </View>
        ) : null}

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="communication-notice-banner"
              message={notice.message}
              tone={notice.tone}
            />
          </View>
        ) : null}

        {summaryError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="communication-summary-error"
              message={summaryError}
              tone="error"
            />
          </View>
        ) : null}

        {summaryQuery.isPending ? (
          <SchoolersLoader
            testID="communication-summary-loading"
            label="Loading communication summary"
            style={{marginBottom: spacing.space3}}
          />
        ) : (
          <View
            testID="communication-summary-grid"
            style={[styles.summaryGrid, {marginBottom: spacing.space4}]}>
            {SUMMARY_CARDS.map(renderSummaryCard)}
          </View>
        )}

        <SchoolersCard
          testID="communication-feed-card"
          style={{marginBottom: spacing.space4}}>
          <View style={styles.sectionHead}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
                flex: 1,
              }}>
              Communication feed
            </Text>
            <Pressable
              testID="communication-all-announcements"
              accessibilityRole="button"
              accessibilityLabel="All announcements"
              onPress={() => navigateTo('Announcements')}
              style={styles.sectionLink}>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                }}>
                All announcements
              </Text>
              <ArrowRight size={15} color={colors.primary} />
            </Pressable>
          </View>

          <View
            testID="communication-feed-tabs"
            accessibilityRole="tablist"
            style={[styles.tabs, {marginBottom: spacing.space3}]}>
            {FEED_TABS.map(tab => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  testID={`communication-tab-${tab.key}`}
                  accessibilityRole="tab"
                  accessibilityState={{selected: active}}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.tab,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.neutral100,
                      borderColor: active ? colors.primary : colors.borderSoft,
                      borderRadius: 999,
                    },
                  ]}>
                  <Text
                    style={{
                      color: active ? colors.white : colors.textMuted,
                      fontSize: typography.sizes.meta,
                      fontWeight: typography.weights.semibold,
                    }}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <SchoolersSearchBar
            testID="communication-search-input"
            value={searchInput}
            onChangeText={setSearchInput}
            onSubmit={commitSearch}
            onClear={clearSearch}
            placeholder="Search announcements and notifications"
            containerStyle={{marginBottom: spacing.space3}}
          />

          {feedError ? (
            <FormBanner
              testID="communication-feed-error"
              message={feedError}
              tone="error"
            />
          ) : feedQuery.isPending ? (
            <SchoolersLoader
              testID="communication-feed-loading"
              label="Loading communication feed"
            />
          ) : feedItems.length === 0 ? (
            <SchoolersEmptyState
              testID="communication-feed-empty"
              icon={<Megaphone size={26} color={colors.primary} />}
              title="Nothing has been shared with you yet."
            />
          ) : (
            <View testID="communication-feed-list">
              {feedItems.map(renderFeedItem)}
            </View>
          )}
        </SchoolersCard>

        <SchoolersCard
          testID="communication-events-card"
          style={{marginBottom: spacing.space4}}>
          <View style={[styles.sectionHead, {marginBottom: spacing.space3}]}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
              }}>
              Upcoming events
            </Text>
          </View>
          {eventsError ? (
            <FormBanner
              testID="communication-events-error"
              message={eventsError}
              tone="error"
            />
          ) : eventsQuery.isPending ? (
            <SchoolersLoader
              testID="communication-events-loading"
              label="Loading upcoming events"
            />
          ) : eventItems.length === 0 ? (
            <SchoolersEmptyState
              testID="communication-events-empty"
              icon={<CalendarDays size={26} color={colors.primary} />}
              title="No upcoming events have been published."
            />
          ) : (
            <View testID="communication-events-list">
              {eventItems.map(renderEvent)}
            </View>
          )}
        </SchoolersCard>

        <SchoolersCard
          testID="communication-important-card"
          style={{marginBottom: spacing.space4}}>
          <View style={[styles.sectionHead, {marginBottom: spacing.space3}]}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
              }}>
              Important notices
            </Text>
          </View>
          {importantError ? (
            <FormBanner
              testID="communication-important-error"
              message={importantError}
              tone="error"
            />
          ) : importantQuery.isPending ? (
            <SchoolersLoader
              testID="communication-important-loading"
              label="Loading important notices"
            />
          ) : importantItems.length === 0 ? (
            <SchoolersEmptyState
              testID="communication-important-empty"
              icon={<AlertCircle size={26} color={colors.primary} />}
              title="No important notices right now."
            />
          ) : (
            <View testID="communication-important-list">
              {importantItems.map(renderImportantItem)}
            </View>
          )}
        </SchoolersCard>

        <SchoolersCard testID="communication-channels-card">
          <View style={[styles.sectionHead, {marginBottom: spacing.space3}]}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
                flex: 1,
              }}>
              Delivery channels
            </Text>
            <Pressable
              testID="communication-manage-channels"
              accessibilityRole="button"
              accessibilityLabel="Manage delivery channels"
              onPress={() => navigateTo('ParentNotificationPreferences')}
              style={styles.sectionLink}>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                }}>
                Manage
              </Text>
              <ArrowRight size={15} color={colors.primary} />
            </Pressable>
          </View>
          {preferencesError ? (
            <FormBanner
              testID="communication-preferences-error"
              message={preferencesError}
              tone="error"
            />
          ) : (
            <View testID="communication-channels-list">
              {CHANNEL_CARDS.map(channel => {
              const view = channelCardView(channel, channels);
              return (
                <View
                  key={channel.key}
                  testID={`communication-channel-${channel.key}`}
                  style={[
                    styles.channelRow,
                    {
                      borderColor: colors.borderSoft,
                      borderRadius: 10,
                      padding: spacing.space3,
                      marginBottom: spacing.space2,
                    },
                  ]}>
                  <View
                    style={[
                      styles.itemIcon,
                      {backgroundColor: colors.primaryLight, borderRadius: 10},
                    ]}>
                    <ChannelIcon channel={channel} color={colors.primary} />
                  </View>
                  <View style={styles.itemBody}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {view.title}
                    </Text>
                    <Text
                      testID={`communication-channel-${channel.key}-detail`}
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        marginTop: 2,
                      }}>
                      {view.detail}
                    </Text>
                  </View>
                  <SchoolersBadge
                    testID={`communication-channel-${channel.key}-status`}
                    label={view.statusLabel}
                    tone={view.tone}
                    size="sm"
                  />
                </View>
              );
            })}
            </View>
          )}
        </SchoolersCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    flex: 1,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  summaryCard: {
    flexBasis: '47%',
    flexGrow: 1,
  },
  summaryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tab: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  itemIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  itemBody: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
});
