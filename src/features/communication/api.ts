import {apiClient} from '@/core/api/client';
import type {QueryParams} from '@/shared/communication';
import type {
  CommunicationChild,
  CommunicationFeed,
  CommunicationSummary,
  EventList,
} from './types';

/**
 * Parent communication dashboard endpoints. Every call is scoped by the
 * authenticated parent; child selection is an optional `student_id` filter
 * and the backend remains authoritative for access.
 */

export async function getParentCommunicationFeed(
  params: QueryParams,
): Promise<CommunicationFeed> {
  const {data} = await apiClient.get<CommunicationFeed>(
    '/parent/communication',
    {params},
  );
  return data;
}

export async function getParentCommunicationSummary(
  params: QueryParams,
): Promise<CommunicationSummary> {
  const {data} = await apiClient.get<CommunicationSummary>(
    '/parent/communication/summary',
    {params},
  );
  return data;
}

export async function getParentEvents(params: QueryParams): Promise<EventList> {
  const {data} = await apiClient.get<EventList>('/parent/events', {params});
  return data;
}

export async function getCommunicationChildren(): Promise<
  CommunicationChild[]
> {
  const {data} = await apiClient.get<CommunicationChild[]>(
    '/parents/me/children',
  );
  return data;
}
