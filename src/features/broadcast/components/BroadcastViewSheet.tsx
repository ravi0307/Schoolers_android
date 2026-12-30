import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Megaphone, Users} from 'lucide-react-native';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import type {BroadcastRead} from '../types';
import {
  broadcastPreview,
  broadcastRoleName,
  broadcastScopeLabel,
  broadcastSenderName,
  formatBroadcastDate,
} from '../utils';

export interface BroadcastViewSheetProps {
  visible: boolean;
  broadcast: BroadcastRead | null;
  classNames: ReadonlyMap<string, string>;
  routeNames: ReadonlyMap<string, string>;
  onClose: () => void;
}

export function BroadcastViewSheet({
  visible,
  broadcast,
  classNames,
  routeNames,
  onClose,
}: BroadcastViewSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const message = broadcast ? broadcastPreview(broadcast) : '';
  const scope = broadcast
    ? broadcastScopeLabel(broadcast, classNames, routeNames)
    : '';

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Broadcast Details"
      subtitle={
        broadcast ? formatBroadcastDate(broadcast.created_at) : undefined
      }
      testID="admin-broadcast-details-sheet"
      footer={
        <SchoolersButton
          testID="admin-broadcast-details-close"
          label="Close"
          variant="outline"
          onPress={onClose}
          fullWidth
        />
      }>
      {broadcast ? (
        <View style={{gap: spacing.space4}}>
          <View style={[styles.senderRow, {gap: spacing.space2}]}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              {broadcastSenderName(broadcast)}
            </Text>
            <SchoolersBadge
              label={broadcastRoleName(broadcast)}
              tone="neutral"
              size="sm"
            />
          </View>

          <View style={[styles.audienceRow, {gap: spacing.space2}]}>
            <Users size={16} color={colors.textMuted} />
            <Text
              testID="admin-broadcast-details-audience"
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                flex: 1,
              }}>
              {scope}
            </Text>
          </View>

          <View
            style={[
              styles.messageCard,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderSoft,
                borderRadius: radii.md,
                padding: spacing.space3,
              },
            ]}>
            <View style={[styles.messageTitleRow, {gap: spacing.space2}]}>
              <Megaphone size={15} color={colors.primary} />
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  fontWeight: typography.weights.semibold,
                  textTransform: 'uppercase',
                  letterSpacing: typography.letterSpacing.label,
                }}>
                Message
              </Text>
            </View>
            <Text
              testID="admin-broadcast-details-message"
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                lineHeight: typography.sizes.sm * typography.lineHeights.body,
                marginTop: spacing.space2,
              }}>
              {message || 'No message'}
            </Text>
          </View>
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  senderRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
  audienceRow: {flexDirection: 'row', alignItems: 'center'},
  messageCard: {borderWidth: 1},
  messageTitleRow: {flexDirection: 'row', alignItems: 'center'},
});
