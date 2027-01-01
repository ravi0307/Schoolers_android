/**
 * Communication Overview modules: native mirrors of the web parent
 * `ParentCommunicationOverview.jsx` and teacher `TeacherCommunication.jsx`
 * communication dashboards.
 */

export {ParentCommunicationOverviewScreen} from './screens/ParentCommunicationOverviewScreen';
export {TeacherCommunicationOverviewScreen} from './screens/TeacherCommunicationOverviewScreen';
export type {
  TeacherCommunicationNavigation,
  TeacherCommunicationOverviewScreenProps,
  TeacherCommunicationTarget,
} from './screens/TeacherCommunicationOverviewScreen';

export type {
  CommunicationChild,
  CommunicationFeed,
  CommunicationItem,
  CommunicationItemType,
  CommunicationSummary,
  EventList,
  FeedTab,
  FeedTabKey,
  UpcomingEvent,
  UpcomingEventSource,
} from './types';

export {
  getCommunicationChildren,
  getParentCommunicationFeed,
  getParentCommunicationSummary,
  getParentEvents,
} from './api';

export {
  COMMUNICATION_QUERY_KEY,
  communicationKeys,
  parentNotificationKeys,
  parentNotificationPreferencesKeys,
} from './queryKeys';
export {
  useCommunicationChildren,
  useMarkAllCommunicationRead,
  useParentCommunicationFeed,
  useParentCommunicationSummary,
  useParentEvents,
} from './hooks';

export {
  CHANNEL_CARDS,
  EVENTS_LIMIT,
  FEED_PAGE_SIZE,
  FEED_TABS,
  IMPORTANT_PAGE_SIZE,
  SUMMARY_CARDS,
  buildCommunicationFeedParams,
  buildCommunicationSummaryParams,
  buildImportantNoticesParams,
  buildParentQuery,
  buildUpcomingEventsParams,
  channelCardView,
  communicationItemCategoryLabel,
  communicationItemDescription,
  communicationItemMeta,
  communicationItemScreen,
  communicationItemTone,
  communicationMarkAllMessage,
  eventBadgeLabel,
  eventDescription,
  formatDateRange,
  summaryCardValue,
  TEACHER_ACTIVITY_WINDOW_DAYS,
  TEACHER_BROADCAST_DEFERRED_MESSAGE,
  TEACHER_NOTIFICATIONS_PAGE_SIZE,
  TEACHER_QUICK_ACTIONS,
  TEACHER_RECENT_ACTIVITY_LIMIT,
  TEACHER_RECENT_BROADCASTS_LIMIT,
  TEACHER_RECENT_NOTIFICATIONS_LIMIT,
  TEACHER_SUMMARY_CARDS,
  buildTeacherNotificationsParams,
  recentTeacherActivity,
  recentTeacherBroadcasts,
  teacherActivityCount,
  teacherActivityNote,
  teacherActivityTone,
  teacherBroadcastAudienceLabel,
  teacherBroadcastStatusLabel,
  teacherBroadcastStatusTone,
  teacherCategoryIcon,
  teacherCompactDate,
  teacherDraftBroadcasts,
  teacherMessageSnippet,
  teacherPublishedBroadcasts,
  teacherQuickActionLabel,
  teacherSummaryNote,
  teacherSummaryValue,
} from './utils';
export type {
  ChannelAvailabilityLike,
  ChannelCardDefinition,
  ChannelCardKey,
  ChannelCardView,
  CommunicationScreenTarget,
  SummaryCardDefinition,
  SummaryCardKey,
  SummaryCardTone,
  TeacherActivityEntry,
  TeacherActivityTone,
  TeacherIconName,
  TeacherQuickActionDefinition,
  TeacherQuickActionKey,
  TeacherQuickActionTone,
  TeacherSummaryCardDefinition,
  TeacherSummaryCardKey,
  TeacherSummaryMetrics,
  TeacherSummaryTarget,
  TeacherSummaryTone,
} from './utils';
