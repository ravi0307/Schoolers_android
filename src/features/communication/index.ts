/**
 * Parent Communication Overview module: native mirror of the web
 * `ParentCommunicationOverview.jsx` communication dashboard.
 */

export {ParentCommunicationOverviewScreen} from './screens/ParentCommunicationOverviewScreen';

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
} from './utils';
