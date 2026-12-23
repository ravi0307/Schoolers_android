import React, {useEffect, useMemo, useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {
  Megaphone,
  Paperclip,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react-native';
import {apiErrorMessage} from '@/core/api/client';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersCard,
  SchoolersEmptyState,
  SchoolersFilterSheet,
  SchoolersLoader,
  SchoolersPagination,
  SchoolersSearchBar,
  useTheme,
  type FilterValues,
} from '@/design-system';
import {FormBanner, type FormBannerTone} from '@/shared/components/FormBanner';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import {categoryLabel, priorityLabel, priorityTone} from '@/shared/communication';
import {formatBytes, formatDateTime, plainText} from '@/shared/format';
import {useAcknowledgeAnnouncement, useParentAnnouncementDetail, useParentAnnouncements} from '../hooks';
import {
  ANNOUNCEMENT_FILTER_SECTIONS,
  EMPTY_ANNOUNCEMENT_FILTERS,
  PAGE_SIZE,
  acknowledgementLabel,
  announcementFilterValues,
  applyAnnouncementFilterValues,
  audienceLabel,
  buildAnnouncementParams,
  expiresLabel,
  publishedLabel,
} from '../utils';
import type {AnnouncementFilters} from '../types';

interface Notice {
  tone: FormBannerTone;
  message: string;
}

/**
 * Parent announcements list with search, server-side filtering, pagination
 * and a detail sheet that records acknowledgements.
 */
export function ParentAnnouncementsScreen(): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const [filters, setFilters] = useState<AnnouncementFilters>(
    EMPTY_ANNOUNCEMENT_FILTERS,
  );
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [detailNotice, setDetailNotice] = useState<Notice | null>(null);

  const params = useMemo(
    () => buildAnnouncementParams(filters, page, PAGE_SIZE),
    [filters, page],
  );
  const announcementsQuery = useParentAnnouncements(params);
  const detailQuery = useParentAnnouncementDetail(openId);
  const acknowledgeMutation = useAcknowledgeAnnouncement();

  const result = announcementsQuery.data;
  const items = result?.items ?? [];
  const detail = detailQuery.data;
  const listError = announcementsQuery.error
    ? apiErrorMessage(announcementsQuery.error)
    : null;
  const detailError = detailQuery.error
    ? apiErrorMessage(detailQuery.error)
    : null;
  const acknowledging = acknowledgeMutation.isPending;
  const needsAcknowledgement =
    Boolean(detail?.acknowledgement_required) && !detail?.acknowledged_at;

  useEffect(() => {
    if (!result) {
      return;
    }
    const maxPage = Math.max(1, result.total_pages || 1);
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [result, page]);

  const updateFilter = (key: keyof AnnouncementFilters, value: string) => {
    setPage(1);
    setFilters(current => ({...current, [key]: value}));
  };

  const commitSearch = () => {
    updateFilter('search', searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    updateFilter('search', '');
  };

  const resetFilters = () => {
    setSearchInput('');
    setPage(1);
    setFilters(EMPTY_ANNOUNCEMENT_FILTERS);
  };

  const handleApplyFilters = (values: FilterValues) => {
    setPage(1);
    setFilters(current => applyAnnouncementFilterValues(values, current));
  };

  const openDetail = (broadcastId: number) => {
    setDetailNotice(null);
    setOpenId(broadcastId);
  };

  const closeDetail = () => {
    setOpenId(null);
    setDetailNotice(null);
  };

  const handleAcknowledge = async () => {
    if (openId === null || acknowledging) {
      return;
    }
    setDetailNotice(null);
    try {
      await acknowledgeMutation.mutateAsync(openId);
      setDetailNotice({tone: 'success', message: 'Acknowledgement recorded'});
      setNotice({tone: 'success', message: 'Acknowledgement recorded'});
    } catch (err) {
      setDetailNotice({tone: 'error', message: apiErrorMessage(err)});
    }
  };

  const detailSubtitle = detail
    ? `School announcement · ${categoryLabel(detail.category)} · ${detail.publisher}`
    : 'School announcement';

  const detailFooter = (
    <View style={styles.footerRow}>
      <SchoolersButton
        testID="announcement-detail-close-button"
        label="Close"
        variant="outline"
        onPress={closeDetail}
        style={styles.footerButton}
      />
      {needsAcknowledgement ? (
        <SchoolersButton
          testID="announcement-acknowledge-button"
          label={acknowledging ? 'Acknowledging…' : 'Acknowledge'}
          onPress={() => {
            void handleAcknowledge();
          }}
          loading={acknowledging}
          style={styles.footerButton}
        />
      ) : null}
    </View>
  );

  return (
    <View testID="parent-announcements-screen" style={[styles.root, {backgroundColor: colors.surface}]}>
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
            School Announcements
          </Text>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: typography.sizes.sm,
              marginTop: spacing.space1,
            }}>
            Official updates, circulars and important information from your school.
          </Text>
        </View>

        <SchoolersSearchBar
          testID="announcements-search-input"
          value={searchInput}
          onChangeText={setSearchInput}
          onSubmit={commitSearch}
          onClear={handleClearSearch}
          placeholder="Search announcements"
          containerStyle={{marginBottom: spacing.space2}}
        />
        <View style={[styles.filterActions, {marginBottom: spacing.space4}]}>
          <SchoolersButton
            testID="announcements-filters-button"
            label="Filters"
            variant="outline"
            size="compact"
            leftIcon={<SlidersHorizontal size={15} color={colors.primary} />}
            onPress={() => setFilterOpen(true)}
            style={styles.actionButton}
          />
          <SchoolersButton
            testID="announcements-reset-button"
            label="Reset"
            variant="subtle"
            size="compact"
            leftIcon={<RotateCcw size={15} color={colors.primary} />}
            onPress={resetFilters}
            style={styles.actionButton}
          />
        </View>

        {notice ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="announcements-notice-banner"
              message={notice.message}
              tone={notice.tone}
            />
          </View>
        ) : null}

        {listError ? (
          <View style={{marginBottom: spacing.space3}}>
            <FormBanner
              testID="announcements-error-banner"
              message={listError}
              tone="error"
            />
          </View>
        ) : null}

        {announcementsQuery.isLoading ? (
          <SchoolersLoader label="Loading announcements" testID="announcements-loader" />
        ) : items.length === 0 ? (
          <SchoolersEmptyState
            testID="announcements-empty-state"
            icon={<Megaphone size={26} color={colors.primary} />}
            title="No announcements match these filters."
            description="Try adjusting your search or filters."
            actionLabel={announcementsQuery.error ? 'Try Again' : undefined}
            onAction={
              announcementsQuery.error
                ? () => {
                    void announcementsQuery.refetch();
                  }
                : undefined
            }
          />
        ) : (
          <View>
            {items.map(item => {
              const meta = [
                categoryLabel(item.category),
                item.publisher,
                formatDateTime(item.published_at),
                item.child_name,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <SchoolersCard
                  key={item.broadcast_id}
                  testID={`announcement-card-${item.broadcast_id}`}
                  onPress={() => openDetail(item.broadcast_id)}
                  style={{marginBottom: spacing.space3}}>
                  <View style={styles.titleRow}>
                    <Text
                      style={{
                        flex: 1,
                        color: colors.text,
                        fontSize: typography.sizes.md,
                        fontWeight: typography.weights.bold,
                        marginRight: spacing.space2,
                      }}>
                      {item.title}
                    </Text>
                    <SchoolersBadge
                      label={priorityLabel(item.priority)}
                      tone={priorityTone(item.priority)}
                      size="sm"
                    />
                  </View>
                  <Text
                    numberOfLines={2}
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.sm,
                      lineHeight: typography.sizes.sm * typography.lineHeights.body,
                      marginTop: spacing.space1,
                    }}>
                    {plainText(item.description)}
                  </Text>
                  <Text
                    style={{
                      color: colors.textSubtle,
                      fontSize: typography.sizes.meta,
                      marginTop: spacing.space2,
                    }}>
                    {meta}
                  </Text>
                  {item.attachment_indicator ||
                  item.acknowledgement_required ? (
                    <View style={styles.badgeRow}>
                      {item.attachment_indicator ? (
                        <View
                          accessible
                          accessibilityLabel="Has attachments"
                          style={[styles.attachmentFlag, {marginRight: spacing.space2}]}>
                          <Paperclip size={13} color={colors.textMuted} />
                        </View>
                      ) : null}
                      {item.acknowledgement_required ? (
                        <SchoolersBadge
                          label={item.acknowledged_at ? 'Acknowledged' : 'Action needed'}
                          tone={item.acknowledged_at ? 'success' : 'warning'}
                          size="sm"
                        />
                      ) : null}
                    </View>
                  ) : null}
                </SchoolersCard>
              );
            })}
            <SchoolersPagination
              testID="announcements-pagination"
              page={page}
              totalPages={Math.max(1, result?.total_pages ?? 1)}
              onChange={setPage}
            />
          </View>
        )}
      </ScrollView>

      <SchoolersFilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Announcement filters"
        sections={ANNOUNCEMENT_FILTER_SECTIONS}
        value={announcementFilterValues(filters)}
        onApply={handleApplyFilters}
        onReset={resetFilters}
        testID="announcements-filter-sheet"
      />

      <SchoolersBottomSheet
        visible={openId !== null}
        onClose={closeDetail}
        title={detail?.title || 'Announcement'}
        subtitle={detailSubtitle}
        footer={detailFooter}
        testID="announcement-detail-sheet">
        {detailQuery.isLoading ? (
          <SchoolersLoader label="Loading announcement" />
        ) : detailError ? (
          <FormBanner
            testID="announcement-detail-error"
            message={detailError}
            tone="error"
          />
        ) : detail ? (
          <View>
            {detailNotice ? (
              <View style={{marginBottom: spacing.space3}}>
                <FormBanner
                  testID="announcement-detail-notice"
                  message={detailNotice.message}
                  tone={detailNotice.tone}
                />
              </View>
            ) : null}
            <View style={styles.badgeRow}>
              <SchoolersBadge
                label={priorityLabel(detail.priority)}
                tone={priorityTone(detail.priority)}
                size="sm"
                style={{marginRight: spacing.space2}}
              />
              <SchoolersBadge
                label={categoryLabel(detail.category)}
                tone="info"
                size="sm"
                style={{marginRight: spacing.space2}}
              />
              {detail.child_name ? (
                <SchoolersBadge
                  label={detail.child_name}
                  tone="primary"
                  size="sm"
                />
              ) : null}
            </View>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                lineHeight: typography.sizes.sm * typography.lineHeights.body,
                marginTop: spacing.space3,
                marginBottom: spacing.space4,
              }}>
              {plainText(detail.description)}
            </Text>

            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
                marginBottom: spacing.space1,
              }}>
              Details
            </Text>
            <InfoList>
              <InfoRow label="Published" value={publishedLabel(detail.published_at)} />
              <InfoRow label="Expires" value={expiresLabel(detail.expires_at)} />
              <InfoRow label="Audience" value={audienceLabel(detail)} />
              <InfoRow
                label="Acknowledgement"
                value={acknowledgementLabel(detail)}
              />
            </InfoList>

            {detail.attachments.length > 0 ? (
              <View style={{marginTop: spacing.space4}}>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.sm,
                    fontWeight: typography.weights.bold,
                    marginBottom: spacing.space2,
                  }}>
                  Attachments
                </Text>
                {detail.attachments.map(attachment => (
                  <View
                    key={attachment.attachment_id}
                    testID={`announcement-attachment-${attachment.attachment_id}`}
                    style={[
                      styles.attachmentRow,
                      {borderColor: colors.borderSoft, borderRadius: 10, padding: spacing.space3},
                    ]}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {attachment.original_name}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                        marginTop: 2,
                      }}>
                      {formatBytes(attachment.size_bytes)} · {attachment.content_type}
                    </Text>
                  </View>
                ))}
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.meta,
                    lineHeight: typography.sizes.meta * typography.lineHeights.body,
                    marginTop: spacing.space2,
                  }}>
                  Attachment downloads are not available in the Android app yet.
                </Text>
              </View>
            ) : null}
          </View>
        ) : (
          <SchoolersEmptyState
            title="This announcement is no longer available."
          />
        )}
      </SchoolersBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  filterActions: {
    flexDirection: 'row',
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 10,
  },
  attachmentFlag: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  footerButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  attachmentRow: {
    borderWidth: 1,
    marginBottom: 8,
  },
});
