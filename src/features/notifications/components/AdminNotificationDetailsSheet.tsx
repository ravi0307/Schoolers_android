import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Banknote, Bell, Mail, Rocket} from 'lucide-react-native';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import type {AdminNotificationRecord} from '../types';
import {
  adminNotificationCategory,
  adminNotificationReadStatus,
  adminNotificationSender,
  adminNotificationTimestamp,
  adminNotificationTitle,
  formatAdminNotificationDate,
} from '../utils';

export interface AdminNotificationDetailsSheetProps {
  visible: boolean;
  notification: AdminNotificationRecord | null;
  onClose: () => void;
}

function categoryIcon(
  category: string,
  size: number,
  color: string,
): React.ReactNode {
  switch (category) {
    case 'Dues':
      return <Banknote size={size} color={color} />;
    case 'Activation':
      return <Rocket size={size} color={color} />;
    case 'General':
      return <Bell size={size} color={color} />;
    default:
      return <Mail size={size} color={color} />;
  }
}

/** Admin notification details bottom sheet, mirroring web `NotificationDetail`. */
export function AdminNotificationDetailsSheet({
  visible,
  notification,
  onClose,
}: AdminNotificationDetailsSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const category = notification
    ? adminNotificationCategory(notification)
    : 'General';
  const isRead = notification
    ? adminNotificationReadStatus(notification) === 'Read'
    : false;

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Notification Details"
      subtitle="View details regarding this announcement or notification."
      testID="admin-notification-details"
      footer={
        <SchoolersButton
          testID="admin-notification-details-close"
          label="Close"
          variant="outline"
          onPress={onClose}
          fullWidth
        />
      }>
      {notification ? (
        <View style={{gap: spacing.space4}}>
          <View style={[styles.headingRow, {gap: spacing.space2}]}>
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: colors.primaryLight,
                  borderRadius: radii.full,
                },
              ]}>
              {categoryIcon(category, 22, colors.primary)}
            </View>
            <View style={styles.headingText}>
              <Text
                testID="admin-notification-details-title"
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.md,
                  fontWeight: typography.weights.bold,
                }}>
                {adminNotificationTitle(notification)}
              </Text>
              <View
                style={[
                  styles.badgeRow,
                  {gap: spacing.space2, marginTop: spacing.space1},
                ]}>
                <SchoolersBadge label={category} tone="info" size="sm" />
                <SchoolersBadge
                  label={isRead ? 'Read' : 'Unread'}
                  tone={isRead ? 'neutral' : 'primary'}
                  size="sm"
                />
              </View>
            </View>
          </View>

          <InfoList>
            <InfoRow label="Message" value={notification.message || '—'} />
            <InfoRow label="Category" value={category} />
            <InfoRow
              label="Sender"
              value={adminNotificationSender(notification)}
            />
            <InfoRow
              label="Created"
              value={formatAdminNotificationDate(
                adminNotificationTimestamp(notification),
              )}
            />
            <InfoRow label="Status">
              <SchoolersBadge
                testID="admin-notification-details-status"
                label={isRead ? 'Read' : 'Unread'}
                tone={isRead ? 'neutral' : 'primary'}
                size="sm"
              />
            </InfoRow>
          </InfoList>
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  headingRow: {flexDirection: 'row', alignItems: 'flex-start'},
  iconWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingText: {flex: 1},
  badgeRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
});
