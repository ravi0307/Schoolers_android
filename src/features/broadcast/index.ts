/**
 * Admin Broadcast module: school announcement feed, summaries, filters, tabs,
 * details sheet and create/edit/delete flows mirroring the web AdminBroadcast
 * page.
 */

export {AdminBroadcastScreen} from './screens/AdminBroadcastScreen';
export {TeacherBroadcastsScreen} from './screens/TeacherBroadcastsScreen';
export type {
  TeacherBroadcastsNavigation,
  TeacherBroadcastsRoute,
  TeacherBroadcastsScreenProps,
} from './screens/TeacherBroadcastsScreen';
export {TeacherBroadcastFormSheet} from './components/TeacherBroadcastFormSheet';
export type {TeacherBroadcastFormSheetProps} from './components/TeacherBroadcastFormSheet';
export {TeacherBroadcastViewSheet} from './components/TeacherBroadcastViewSheet';
export type {TeacherBroadcastViewSheetProps} from './components/TeacherBroadcastViewSheet';
export {BroadcastCategoryIcon} from './components/BroadcastCategoryIcon';

export type {
  BroadcastActor,
  BroadcastAttachment,
  BroadcastCreatePayload,
  BroadcastDirection,
  BroadcastDraft,
  BroadcastDraftErrors,
  BroadcastFilters,
  BroadcastRead,
  BroadcastScope,
  BroadcastSort,
  BroadcastUpdatePayload,
  TeacherBroadcastClass,
  TeacherBroadcastDraft,
  TeacherBroadcastDraftErrors,
  TeacherBroadcastFilters,
  TeacherBroadcastFormAction,
  TeacherBroadcastIconName,
  TeacherBroadcastKpiKey,
  TeacherBroadcastSort,
  TeacherBroadcastSortDir,
  TeacherBroadcastSortKey,
  TeacherBroadcastTab,
  TeacherBroadcastsParams,
  TransportRoute,
} from './types';

export {
  broadcastKeys,
  useBroadcastFeed,
  useBroadcastRoutes,
  useCreateBroadcast,
  useUpdateBroadcast,
  useDeleteBroadcast,
} from './hooks';

export {
  ALLOWED_BROADCAST_SCOPES,
  BROADCAST_AUDIENCE_FILTER_OPTIONS,
  BROADCAST_DIRECTION_FILTER_OPTIONS,
  BROADCAST_SORT_OPTIONS,
  DEFAULT_BROADCAST_PAGE_SIZE,
  EMPTY_BROADCAST_DRAFT,
  EMPTY_BROADCAST_FILTERS,
  allowedBroadcastScopes,
  audienceOptionLabel,
  broadcastAudienceOptions,
  broadcastPreview,
  broadcastRoleName,
  broadcastScopeLabel,
  broadcastSenderName,
  broadcastTitle,
  broadcastToDraft,
  buildBroadcastCreatePayload,
  buildBroadcastUpdatePayload,
  canManageBroadcast,
  filterBroadcasts,
  formatBroadcastDate,
  isBroadcastDraftDirty,
  isOwnBroadcast,
  recentBroadcastCount,
  richTextToPlainText,
  splitBroadcastsByAuthor,
  validateBroadcastDateRange,
  validateBroadcastDraft,
} from './utils';

export * from './teacherUtils';
