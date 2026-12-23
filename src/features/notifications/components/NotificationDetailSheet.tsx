import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersEmptyState,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {
  FormBanner,
  type FormBannerTone,
} from '@/shared/components/FormBanner';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import {
  categoryLabel,
  priorityLabel,
  priorityTone,
} from '@/shared/communication';
import {formatDateTime, plainText} from '@/shared/format';
import type {NotificationRecordBase} from '../types';

export interface DetailRow {
  label: string;
  value: string;
}

export interface NotificationDetailSheetProps<T extends NotificationRecordBase> {
  visible: boolean;
  onClose: () => void;
  record: T | null | undefined;
  loading?: boolean;
  error?: string | null;
  busy?: boolean;
  onToggleRead?: () => void;
  sourceContext?: DetailRow[];
  renderMeta?: (record: T) => DetailRow[];
  note?: string;
  notice?: {tone: FormBannerTone; message: string} | null;
  emptyText?: string;
  testID?: string;
}

/** Shared notification detail sheet for the parent and teacher inboxes. */
export function NotificationDetailSheet<T extends NotificationRecordBase>({
  visible,
  onClose,
  record,
  loading = false,
  error = null,
  busy = false,
  onToggleRead,
  sourceContext = [],
  renderMeta,
  note,
  notice = null,
  emptyText = 'This notification is no longer available.',
  testID = 'notification-detail-sheet',
}: NotificationDetailSheetProps<T>): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const metaRows = record && renderMeta ? renderMeta(record) : [];

  const footer = (
    <View style={styles.footerRow}>
      <SchoolersButton
        testID="notification-detail-close-button"
        label="Close"
        variant="outline"
        onPress={onClose}
        disabled={busy}
        style={styles.footerButton}
      />
      {record && onToggleRead ? (
        <SchoolersButton
          testID="notification-detail-toggle-button"
          label={record.read_at ? 'Mark unread' : 'Mark as read'}
          onPress={onToggleRead}
          loading={busy}
          disabled={busy}
          style={styles.footerButton}
        />
      ) : null}
    </View>
  );

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title={record?.title || 'Notification'}
      subtitle={
        record
          ? `Notification · ${formatDateTime(record.created_at)}`
          : 'Notification'
      }
      footer={footer}
      testID={testID}>
      {loading ? (
        <SchoolersLoader label="Loading notification" />
      ) : error ? (
        <FormBanner
          testID="notification-detail-error"
          message={error}
          tone="error"
        />
      ) : record ? (
        <View>
          {notice ? (
            <View style={{marginBottom: spacing.space3}}>
              <FormBanner
                testID="notification-detail-notice"
                message={notice.message}
                tone={notice.tone}
              />
            </View>
          ) : null}
          <View style={styles.badgeRow}>
            <SchoolersBadge
              label={priorityLabel(record.priority)}
              tone={priorityTone(record.priority)}
              size="sm"
              style={{marginRight: spacing.space2}}
            />
            <SchoolersBadge
              label={categoryLabel(record.category)}
              tone="info"
              size="sm"
              style={{marginRight: spacing.space2}}
            />
            <SchoolersBadge
              label={record.read_at ? 'Read' : 'Unread'}
              tone={record.read_at ? 'neutral' : 'primary'}
              size="sm"
            />
          </View>

          <Text
            style={{
              color: colors.text,
              fontSize: typography.sizes.sm,
              lineHeight: typography.sizes.sm * typography.lineHeights.body,
              marginTop: spacing.space3,
              marginBottom: spacing.space4,
            }}>
            {plainText(record.message)}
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
            <InfoRow
              label="Received"
              value={formatDateTime(record.created_at)}
            />
            <InfoRow
              label="Status"
              value={
                record.read_at
                  ? `Read ${formatDateTime(record.read_at)}`
                  : 'Unread'
              }
            />
            <InfoRow label="Source" value={record.source_module} />
            {record.source_type ? (
              <InfoRow label="Event" value={record.source_type} />
            ) : null}
            {metaRows.map(row => (
              <InfoRow key={row.label} label={row.label} value={row.value} />
            ))}
          </InfoList>

          {sourceContext.length > 0 ? (
            <View style={{marginTop: spacing.space4}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                  marginBottom: spacing.space1,
                }}>
                Source details
              </Text>
              <InfoList>
                {sourceContext.map(row => (
                  <InfoRow key={row.label} label={row.label} value={row.value} />
                ))}
              </InfoList>
            </View>
          ) : null}

          {note ? (
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                lineHeight: typography.sizes.meta * typography.lineHeights.body,
                marginTop: spacing.space4,
              }}>
              {note}
            </Text>
          ) : null}
        </View>
      ) : (
        <SchoolersEmptyState title={emptyText} />
      )}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  footerRow: {
    flexDirection: 'row',
    paddingBottom: 4,
  },
  footerButton: {
    flex: 1,
    marginHorizontal: 4,
  },
});
