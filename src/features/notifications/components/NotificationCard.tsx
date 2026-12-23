import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {
  SchoolersBadge,
  SchoolersButton,
  SchoolersCard,
  useTheme,
} from '@/design-system';
import {priorityLabel, priorityTone} from '@/shared/communication';
import {plainText} from '@/shared/format';
import type {NotificationRecordBase} from '../types';

export interface NotificationCardProps {
  record: NotificationRecordBase;
  /** Category/module/time/child line displayed under the message. */
  meta: string;
  onOpen: () => void;
  onMarkRead?: () => void;
  markReadBusy?: boolean;
  testID?: string;
}

function statusTone(record: NotificationRecordBase) {
  if (record.read_at) {
    return 'neutral' as const;
  }
  if (record.priority === 'urgent') {
    return 'danger' as const;
  }
  if (record.priority === 'important') {
    return 'info' as const;
  }
  return 'primary' as const;
}

/** Shared inbox card for parent and teacher notification lists. */
export function NotificationCard({
  record,
  meta,
  onOpen,
  onMarkRead,
  markReadBusy = false,
  testID,
}: NotificationCardProps): React.JSX.Element {
  const {colors, spacing, typography} = useTheme();
  const unread = !record.read_at;
  const showPriority = record.priority !== 'normal';
  const cardTestID = testID ?? `notification-card-${record.notification_id}`;

  return (
    <SchoolersCard
      style={[
        {marginBottom: spacing.space3},
        unread
          ? {borderLeftWidth: 3, borderLeftColor: colors.focus}
          : null,
      ]}>
      <Pressable
        testID={cardTestID}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`Open notification: ${record.title}`}>
        <View style={styles.titleRow}>
          <Text
            style={{
              flex: 1,
              color: colors.text,
              fontSize: typography.sizes.md,
              fontWeight: typography.weights.bold,
              marginRight: spacing.space2,
            }}>
            {record.title}
          </Text>
          <View style={styles.badges}>
            {showPriority ? (
              <SchoolersBadge
                label={priorityLabel(record.priority)}
                tone={priorityTone(record.priority)}
                size="sm"
                style={{marginRight: 6}}
              />
            ) : null}
            <SchoolersBadge
              label={unread ? 'Unread' : 'Read'}
              tone={statusTone(record)}
              size="sm"
            />
          </View>
        </View>
        <Text
          numberOfLines={2}
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.sm,
            lineHeight: typography.sizes.sm * typography.lineHeights.body,
            marginTop: spacing.space1,
          }}>
          {plainText(record.message) || 'No message'}
        </Text>
        <Text
          style={{
            color: colors.textSubtle,
            fontSize: typography.sizes.meta,
            marginTop: spacing.space2,
          }}>
          {meta}
        </Text>
      </Pressable>
      <View style={[styles.actions, {marginTop: spacing.space2}]}>
        <SchoolersButton
          testID={`notification-view-${record.notification_id}`}
          label="View"
          variant="ghost"
          size="compact"
          onPress={onOpen}
          style={{marginRight: 8}}
        />
        {unread && onMarkRead ? (
          <SchoolersButton
            testID={`notification-mark-read-${record.notification_id}`}
            label="Mark read"
            variant="outline"
            size="compact"
            onPress={onMarkRead}
            loading={markReadBusy}
            disabled={markReadBusy}
            accessibilityLabel={`Mark ${record.title} as read`}
          />
        ) : null}
      </View>
    </SchoolersCard>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
});
