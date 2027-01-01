/**
 * Teacher Communication Overview — native mirror of
 * `schoolers_frontend/src/pages/teacher/TeacherCommunication.jsx`.
 *
 * Summarises the signed-in teacher's own broadcasts and notification inbox.
 * Broadcast actions navigate to the native Teacher Broadcasts screen with the
 * matching folder/action params; notification actions open the teacher inbox.
 */

import React, {useMemo} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Clock3,
  FileText,
  Flag,
  Info,
  Megaphone,
  Plus,
  Send,
  UsersRound,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {useAuthStore} from '@/core/auth/authStore';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  SchoolersEmptyState,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {formatDateTime} from '@/shared/format';
import {useBroadcastFeed} from '@/features/broadcast/hooks';
import {splitBroadcastsByAuthor} from '@/features/broadcast/utils';
import type {
  BroadcastRead,
  TeacherBroadcastsParams,
} from '@/features/broadcast/types';
import {
  useTeacherNotifications,
  useTeacherUnreadCount,
} from '@/features/notifications/hooks';
import type {TeacherNotificationRecord} from '@/features/notifications/types';
import {
  TEACHER_QUICK_ACTIONS,
  TEACHER_SUMMARY_CARDS,
  buildTeacherNotificationsParams,
  recentTeacherActivity,
  recentTeacherBroadcasts,
  teacherActivityCount,
  teacherActivityTone,
  teacherBroadcastAudienceLabel,
  teacherBroadcastDestination,
  teacherBroadcastStatusLabel,
  teacherBroadcastStatusTone,
  teacherCategoryIcon,
  teacherCompactDate,
  teacherDraftBroadcasts,
  teacherMessageSnippet,
  teacherPublishedBroadcasts,
  teacherQuickActionDestination,
  teacherQuickActionLabel,
  teacherSummaryDestination,
  teacherSummaryNote,
  teacherSummaryValue,
  type TeacherActivityTone,
  type TeacherCommunicationDestination,
  type TeacherIconName,
  type TeacherQuickActionTone,
  type TeacherSummaryCardDefinition,
  type TeacherSummaryTone,
} from '../utils';

export type TeacherCommunicationTarget = 'Notifications' | 'TeacherBroadcasts';

export interface TeacherCommunicationNavigation {
  navigate: (
    screen: TeacherCommunicationTarget,
    params?: TeacherBroadcastsParams,
  ) => void;
}

export interface TeacherCommunicationOverviewScreenProps {
  navigation?: TeacherCommunicationNavigation;
}

const EMPTY_BROADCASTS: BroadcastRead[] = [];
const EMPTY_NOTIFICATIONS: TeacherNotificationRecord[] = [];

type ToneName = TeacherSummaryTone | TeacherQuickActionTone | TeacherActivityTone;

const TONE_PALETTE: Record<ToneName, {background: string; foreground: string}> = {
  blue: {background: '#d7e8f0', foreground: '#104863'},
  green: {background: '#d9f2e5', foreground: '#0f5132'},
  amber: {background: '#fffbeb', foreground: '#805100'},
  purple: {background: '#ece5fb', foreground: '#5222dc'},
  red: {background: '#fde8e8', foreground: '#9b1c1c'},
};

function ToneIcon({
  name,
  color,
  size = 18,
}: {
  name: TeacherIconName;
  color: string;
  size?: number;
}): React.JSX.Element {
  switch (name) {
    case 'megaphone':
      return <Megaphone size={size} color={color} />;
    case 'check':
      return <CircleCheck size={size} color={color} />;
    case 'file':
      return <FileText size={size} color={color} />;
    case 'bell':
      return <Bell size={size} color={color} />;
    case 'chart':
      return <ChartNoAxesColumnIncreasing size={size} color={color} />;
    case 'send':
      return <Send size={size} color={color} />;
    case 'calendar':
      return <CalendarDays size={size} color={color} />;
    case 'users':
      return <UsersRound size={size} color={color} />;
    case 'flag':
      return <Flag size={size} color={color} />;
    case 'info':
      return <Info size={size} color={color} />;
  }
}

export function TeacherCommunicationOverviewScreen({
  navigation,
}: TeacherCommunicationOverviewScreenProps = {}): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const user = useAuthStore(state => state.user);

  const broadcastsQuery = useBroadcastFeed();
  const notificationParams = useMemo(
    () => buildTeacherNotificationsParams(),
    [],
  );
  const notificationsQuery = useTeacherNotifications(notificationParams);
  const unreadCountQuery = useTeacherUnreadCount();

  const allBroadcasts = broadcastsQuery.data ?? EMPTY_BROADCASTS;
  const notifications =
    notificationsQuery.data?.items ?? EMPTY_NOTIFICATIONS;
  const notificationTotal = notificationsQuery.data?.total ?? null;
  const unreadCount = unreadCountQuery.data?.count ?? null;

  const myBroadcasts = useMemo(
    () => splitBroadcastsByAuthor(allBroadcasts, user).posted,
    [allBroadcasts, user],
  );
  const published = useMemo(
    () => teacherPublishedBroadcasts(myBroadcasts),
    [myBroadcasts],
  );
  const drafts = useMemo(
    () => teacherDraftBroadcasts(myBroadcasts),
    [myBroadcasts],
  );
  const recentBroadcasts = useMemo(
    () => recentTeacherBroadcasts(myBroadcasts),
    [myBroadcasts],
  );
  const activityCount = useMemo(
    () => teacherActivityCount(myBroadcasts, notifications),
    [myBroadcasts, notifications],
  );
  const recentActivity = useMemo(
    () => recentTeacherActivity(myBroadcasts, notifications),
    [myBroadcasts, notifications],
  );

  const broadcastsLoading = broadcastsQuery.isPending;
  const notificationsLoading = notificationsQuery.isPending;
  const unreadCountLoading = unreadCountQuery.isPending;

  // A section is unavailable only when its request failed and no cached data
  // exists; a background refetch failure keeps cached data visible.
  const broadcastsUnavailable =
    broadcastsQuery.isError && broadcastsQuery.data === undefined;
  const notificationsUnavailable =
    notificationsQuery.isError && notificationsQuery.data === undefined;
  const unreadCountUnavailable =
    unreadCountQuery.isError && unreadCountQuery.data === undefined;

  const broadcastsError = broadcastsQuery.error
    ? apiErrorMessage(broadcastsQuery.error)
    : null;
  const notificationsError = notificationsQuery.error
    ? apiErrorMessage(notificationsQuery.error)
    : null;
  const unreadCountError = unreadCountQuery.error
    ? apiErrorMessage(unreadCountQuery.error)
    : null;
  const loadError =
    broadcastsError ?? notificationsError ?? unreadCountError;

  const navigateTo = (destination: TeacherCommunicationDestination) => {
    if (destination.screen === 'TeacherBroadcasts') {
      if (destination.params) {
        navigation?.navigate('TeacherBroadcasts', destination.params);
      } else {
        navigation?.navigate('TeacherBroadcasts');
      }
      return;
    }
    navigation?.navigate('Notifications');
  };

  const navigateToNotifications = () => {
    navigateTo({screen: 'Notifications'});
  };

  const summaryMetricValues = useMemo(
    () => ({
      totalBroadcasts: myBroadcasts.length,
      publishedBroadcasts: published.length,
      draftBroadcasts: drafts.length,
      notificationsTotal: notificationTotal,
      unreadNotifications: unreadCount,
      activityCount,
      broadcastsLoading,
      notificationsLoading,
      broadcastsUnavailable,
      notificationsUnavailable,
      unreadCountLoading,
      unreadCountUnavailable,
    }),
    [
      activityCount,
      broadcastsLoading,
      broadcastsUnavailable,
      drafts.length,
      myBroadcasts.length,
      notificationTotal,
      notificationsLoading,
      notificationsUnavailable,
      published.length,
      unreadCount,
      unreadCountLoading,
      unreadCountUnavailable,
    ],
  );

  const renderSummaryCard = (card: TeacherSummaryCardDefinition) => {
    const tone = TONE_PALETTE[card.tone];
    const value = teacherSummaryValue(card.key, summaryMetricValues);
    const note = teacherSummaryNote(card, notifications.length);
    return (
      <SchoolersCard
        key={card.key}
        testID={`teacher-summary-${card.key}`}
        onPress={() => navigateTo(teacherSummaryDestination(card.key))}
        style={styles.summaryCard}>
        <View style={styles.summaryCardTop}>
          <View
            style={[
              styles.statIcon,
              {backgroundColor: tone.background, borderRadius: 10},
            ]}>
            <ToneIcon name={card.icon} color={tone.foreground} />
          </View>
          <ArrowRight size={16} color={colors.textSubtle} />
        </View>
        <Text
          testID={`teacher-summary-${card.key}-value`}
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
            color: colors.text,
            fontSize: typography.sizes.sm,
            fontWeight: typography.weights.semibold,
            marginTop: spacing.space1,
          }}>
          {card.label}
        </Text>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            marginTop: 2,
          }}>
          {note}
        </Text>
      </SchoolersCard>
    );
  };

  const renderBroadcastRow = (broadcast: BroadcastRead) => (
    <Pressable
      key={broadcast.broadcast_id}
      testID={`teacher-broadcast-row-${broadcast.broadcast_id}`}
      accessibilityRole="button"
      accessibilityLabel={`Open ${broadcast.title || 'Untitled broadcast'}`}
      onPress={() =>
        navigateTo(teacherBroadcastDestination(broadcast.broadcast_id))
      }
      style={({pressed}) => [
        styles.listRow,
        {
          borderColor: colors.borderSoft,
          borderRadius: 10,
          padding: spacing.space3,
          marginBottom: spacing.space2,
          opacity: pressed ? 0.88 : 1,
        },
      ]}>
      <View style={styles.itemRow}>
        <View
          style={[
            styles.itemIcon,
            {
              backgroundColor: TONE_PALETTE.blue.background,
              borderRadius: 10,
            },
          ]}>
          <Megaphone size={18} color={TONE_PALETTE.blue.foreground} />
        </View>
        <View style={styles.itemBody}>
          <View style={styles.rowTop}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
                flex: 1,
                marginRight: spacing.space2,
              }}>
              {broadcast.title || 'Untitled broadcast'}
            </Text>
            <SchoolersBadge
              testID={`teacher-broadcast-status-${broadcast.broadcast_id}`}
              label={teacherBroadcastStatusLabel(broadcast.publication_status)}
              tone={teacherBroadcastStatusTone(broadcast.publication_status)}
              size="sm"
            />
          </View>
          <View style={styles.metaRow}>
            <UsersRound size={14} color={colors.textSubtle} />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              {teacherBroadcastAudienceLabel(broadcast)}
            </Text>
          </View>
          <Text
            style={{
              color: colors.textSubtle,
              fontSize: typography.sizes.meta,
              marginTop: 4,
            }}>
            {formatDateTime(broadcast.created_at) || '—'}
          </Text>
        </View>
      </View>
    </Pressable>
  );

  const renderNotificationRow = (item: TeacherNotificationRecord) => {
    const unread = !item.read_at;
    const tone = TONE_PALETTE[teacherActivityTone(item.category)];
    const icon = teacherCategoryIcon(item.category);
    return (
      <Pressable
        key={item.notification_id}
        testID={`teacher-notification-row-${item.notification_id}`}
        accessibilityRole="button"
        accessibilityLabel={item.title}
        onPress={navigateToNotifications}
        style={({pressed}) => [
          styles.listRow,
          {
            borderColor: colors.borderSoft,
            borderRadius: 10,
            padding: spacing.space3,
            marginBottom: spacing.space2,
            opacity: pressed ? 0.88 : 1,
          },
        ]}>
        <View style={styles.itemRow}>
          <View
            style={[
              styles.itemIcon,
              {backgroundColor: tone.background, borderRadius: 10},
            ]}>
            <ToneIcon name={icon} color={tone.foreground} />
          </View>
          <View style={styles.itemBody}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              {item.title}
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                lineHeight:
                  typography.sizes.sm * typography.lineHeights.body,
                marginTop: 2,
              }}>
              {teacherMessageSnippet(item.message, 75)}
            </Text>
            <View style={styles.notificationMeta}>
              <Text
                style={{
                  color: colors.textSubtle,
                  fontSize: typography.sizes.meta,
                }}>
                {teacherCompactDate(item.created_at)}
              </Text>
              {unread ? (
                <View
                  testID={`teacher-notification-unread-${item.notification_id}`}
                  accessibilityLabel="Unread"
                  style={[
                    styles.unreadDot,
                    {backgroundColor: colors.primary},
                  ]}
                />
              ) : null}
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View
      testID="teacher-communication-screen"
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
            Communication &amp; Notifications
          </Text>
          <Text
            testID="teacher-communication-subtitle"
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              lineHeight: typography.sizes.sm * typography.lineHeights.body,
              marginTop: spacing.space1,
            }}>
            Manage announcements, broadcasts and stay updated with school
            notifications.
          </Text>

          <View style={[styles.headerActions, {marginTop: spacing.space3}]}>
            <SchoolersButton
              testID="teacher-header-create-broadcast"
              label="Create Broadcast"
              variant="primary"
              size="compact"
              leftIcon={<Plus size={15} color={colors.white} />}
              onPress={() =>
                navigateTo({
                  screen: 'TeacherBroadcasts',
                  params: {create: true},
                })
              }
              style={styles.headerButton}
            />
            <SchoolersButton
              testID="teacher-header-sent-broadcasts"
              label="Sent Broadcasts"
              variant="outline"
              size="compact"
              leftIcon={<Send size={15} color={colors.primary} />}
              onPress={() =>
                navigateTo({
                  screen: 'TeacherBroadcasts',
                  params: {tab: 'sent'},
                })
              }
              style={styles.headerButton}
            />
            <SchoolersButton
              testID="teacher-header-notifications"
              label="Notifications"
              variant="outline"
              size="compact"
              leftIcon={<Bell size={15} color={colors.primary} />}
              onPress={navigateToNotifications}
              style={styles.headerButton}
            />
            <SchoolersButton
              testID="teacher-header-drafts"
              label="Drafts"
              variant="outline"
              size="compact"
              leftIcon={<FileText size={15} color={colors.primary} />}
              onPress={() =>
                navigateTo({
                  screen: 'TeacherBroadcasts',
                  params: {tab: 'drafts'},
                })
              }
              style={styles.headerButton}
            />
          </View>
        </View>

        {loadError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="teacher-communication-error-banner"
              message={loadError}
              tone="error"
            />
          </View>
        ) : null}

        <View
          testID="teacher-summary-grid"
          style={[styles.summaryGrid, {marginBottom: spacing.space4}]}>
          {TEACHER_SUMMARY_CARDS.map(renderSummaryCard)}
        </View>

        <SchoolersCard
          testID="teacher-recent-broadcasts-card"
          style={{marginBottom: spacing.space4}}>
          <View style={styles.sectionHead}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
                flex: 1,
              }}>
              Recent Broadcasts
            </Text>
            <Pressable
              testID="teacher-recent-broadcasts-view-all"
              accessibilityRole="button"
              accessibilityLabel="View all broadcasts"
              onPress={() =>
                navigateTo({
                  screen: 'TeacherBroadcasts',
                  params: {tab: 'sent'},
                })
              }
              style={styles.sectionLink}>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                }}>
                View All
              </Text>
              <ArrowRight size={15} color={colors.primary} />
            </Pressable>
          </View>
          {broadcastsUnavailable ? (
            <FormBanner
              testID="teacher-recent-broadcasts-error"
              message="Recent broadcasts unavailable"
              tone="error"
            />
          ) : broadcastsLoading ? (
            <SchoolersLoader
              testID="teacher-recent-broadcasts-loading"
              label="Loading recent broadcasts"
            />
          ) : recentBroadcasts.length === 0 ? (
            <SchoolersEmptyState
              testID="teacher-recent-broadcasts-empty"
              icon={<Megaphone size={24} color={colors.primary} />}
              title="No broadcasts yet"
              description="Create an announcement for a class you teach or your school, when authorized."
            />
          ) : (
            <View testID="teacher-recent-broadcasts-list">
              {recentBroadcasts.map(renderBroadcastRow)}
            </View>
          )}
        </SchoolersCard>

        <SchoolersCard
          testID="teacher-recent-notifications-card"
          style={{marginBottom: spacing.space4}}>
          <View style={styles.sectionHead}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
                flex: 1,
              }}>
              Recent Notifications
            </Text>
            <Pressable
              testID="teacher-recent-notifications-view-all"
              accessibilityRole="button"
              accessibilityLabel="View all notifications"
              onPress={navigateToNotifications}
              style={styles.sectionLink}>
              <Text
                style={{
                  color: colors.primary,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                }}>
                View All
              </Text>
              <ArrowRight size={15} color={colors.primary} />
            </Pressable>
          </View>
          {notificationsUnavailable ? (
            <FormBanner
              testID="teacher-recent-notifications-error"
              message="Recent notifications unavailable"
              tone="error"
            />
          ) : notificationsLoading ? (
            <SchoolersLoader
              testID="teacher-recent-notifications-loading"
              label="Loading recent notifications"
            />
          ) : notifications.length === 0 ? (
            <SchoolersEmptyState
              testID="teacher-recent-notifications-empty"
              icon={<Bell size={24} color={colors.primary} />}
              title="You're all caught up"
              description="New notices for your teacher account will appear here."
            />
          ) : (
            <View testID="teacher-recent-notifications-list">
              {notifications
                .slice(0, 5)
                .map(renderNotificationRow)}
            </View>
          )}
        </SchoolersCard>

        <SchoolersCard
          testID="teacher-quick-actions-card"
          style={{marginBottom: spacing.space4}}>
          <View style={styles.sectionHead}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
              }}>
              Quick Actions
            </Text>
          </View>
          <View style={styles.quickGrid}>
            {TEACHER_QUICK_ACTIONS.map(action => {
              const tone = TONE_PALETTE[action.tone];
              const label = teacherQuickActionLabel(action.key, {
                unreadCount,
                draftCount: broadcastsUnavailable ? null : drafts.length,
              });
              return (
                <Pressable
                  key={action.key}
                  testID={`teacher-quick-action-${action.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={() =>
                    navigateTo(teacherQuickActionDestination(action.key))
                  }
                  style={({pressed}) => [
                    styles.quickCard,
                    {
                      borderColor: colors.borderSoft,
                      backgroundColor: tone.background,
                      borderRadius: 10,
                      padding: spacing.space3,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}>
                  <ToneIcon
                    name={action.icon}
                    color={tone.foreground}
                    size={24}
                  />
                  <Text
                    style={{
                      color: tone.foreground,
                      fontSize: typography.sizes.sm,
                      fontWeight: typography.weights.bold,
                      marginTop: spacing.space2,
                    }}>
                    {label}
                  </Text>
                  <View style={styles.quickArrow}>
                    <ArrowRight size={15} color={tone.foreground} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        </SchoolersCard>

        <SchoolersCard testID="teacher-recent-activity-card">
          <View style={styles.sectionHead}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
              }}>
              Recent Communication Activity
            </Text>
          </View>
          {broadcastsUnavailable || notificationsUnavailable ? (
            <FormBanner
              testID="teacher-recent-activity-error"
              message="Recent activity unavailable"
              tone="error"
            />
          ) : broadcastsLoading || notificationsLoading ? (
            <SchoolersLoader
              testID="teacher-recent-activity-loading"
              label="Loading recent activity"
            />
          ) : recentActivity.length === 0 ? (
            <SchoolersEmptyState
              testID="teacher-recent-activity-empty"
              icon={<Clock3 size={24} color={colors.primary} />}
              title="No recent activity"
              description="Your broadcasts and notifications will appear here."
            />
          ) : (
            <View testID="teacher-recent-activity-list">
              {recentActivity.map(entry => {
                const tone = TONE_PALETTE[entry.tone];
                return (
                  <Pressable
                    key={entry.id}
                    testID={`teacher-activity-${entry.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${entry.title}: ${entry.subject}`}
                    onPress={() =>
                      navigateTo(
                        entry.kind === 'notification'
                          ? {screen: 'Notifications'}
                          : teacherBroadcastDestination(entry.sourceId),
                      )
                    }
                    style={({pressed}) => [
                      styles.listRow,
                      {
                        borderColor: colors.borderSoft,
                        borderRadius: 10,
                        padding: spacing.space3,
                        marginBottom: spacing.space2,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}>
                    <View style={styles.itemRow}>
                      <View
                        style={[
                          styles.itemIcon,
                          {
                            backgroundColor: tone.background,
                            borderRadius: 10,
                          },
                        ]}>
                        <ToneIcon
                          name={entry.icon}
                          color={tone.foreground}
                          size={20}
                        />
                      </View>
                      <View style={styles.itemBody}>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            fontWeight: typography.weights.bold,
                          }}>
                          {entry.title}
                        </Text>
                        <Text
                          style={{
                            color: colors.textMuted,
                            fontSize: typography.sizes.sm,
                            marginTop: 2,
                          }}>
                          {entry.subject}
                        </Text>
                        <Text
                          style={{
                            color: colors.textSubtle,
                            fontSize: typography.sizes.meta,
                            marginTop: 4,
                          }}>
                          {teacherCompactDate(entry.date)}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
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
    flexWrap: 'wrap',
    gap: 8,
  },
  headerButton: {
    flexBasis: '47%',
    flexGrow: 1,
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
  listRow: {
    borderWidth: 1,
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
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  notificationMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickCard: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: 1,
  },
  quickArrow: {
    alignSelf: 'flex-end',
    marginTop: 8,
  },
});
