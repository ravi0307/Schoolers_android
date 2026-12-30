/**
 * Admin Broadcast module: school announcement feed, summaries, filters, tabs,
 * details sheet and create/edit/delete flows mirroring the web AdminBroadcast
 * page.
 */

export {AdminBroadcastScreen} from './screens/AdminBroadcastScreen';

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
