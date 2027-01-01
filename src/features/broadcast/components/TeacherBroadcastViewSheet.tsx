import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {
  CalendarDays,
  CircleCheck,
  Clock3,
  Eye,
  FileText,
  Send,
  Trash2,
  UsersRound,
} from 'lucide-react-native';
import {
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import type {
  BroadcastActor,
  BroadcastAttachment,
  BroadcastRead,
  TeacherBroadcastClass,
} from '../types';
import {
  TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE,
  TEACHER_BROADCAST_DELIVERY_NOTE,
  TEACHER_BROADCAST_EMPTY_MESSAGE,
  TEACHER_BROADCAST_RECIPIENT_NOTE,
  isOwnBroadcastDraft,
  teacherBroadcastCategoryIcon,
  teacherBroadcastCategoryLabel,
  teacherBroadcastDateParts,
  teacherBroadcastFileSize,
  teacherBroadcastPlainMessage,
  teacherBroadcastScopeLabel,
  teacherBroadcastStatusLabel,
  teacherBroadcastStatusTone,
  teacherBroadcastTitle,
  teacherClassLabel,
} from '../teacherUtils';
import {broadcastSenderName} from '../utils';
import {BroadcastCategoryIcon} from './BroadcastCategoryIcon';

export interface TeacherBroadcastViewSheetProps {
  visible: boolean;
  broadcast: BroadcastRead | null;
  classes: ReadonlyArray<TeacherBroadcastClass>;
  user?: BroadcastActor | null;
  onClose: () => void;
  onDeleteDraft: (broadcast: BroadcastRead) => void;
  onContinueEditing: (broadcast: BroadcastRead) => void;
}

export function TeacherBroadcastViewSheet({
  visible,
  broadcast,
  classes,
  user,
  onClose,
  onDeleteDraft,
  onContinueEditing,
}: TeacherBroadcastViewSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();

  const message = broadcast
    ? teacherBroadcastPlainMessage(broadcast.message) ||
      TEACHER_BROADCAST_EMPTY_MESSAGE
    : '';
  const created = teacherBroadcastDateParts(broadcast?.created_at);
  const published = teacherBroadcastDateParts(broadcast?.published_at);
  const files: BroadcastAttachment[] = broadcast?.attachments ?? [];
  const selectedClasses =
    broadcast?.scope === 'class'
      ? teacherClassLabel(broadcast.class_id, classes)
      : '—';
  const isOwnDraft = broadcast ? isOwnBroadcastDraft(broadcast, user) : false;

  const metaCard = (
    testID: string,
    label: string,
    value: string,
    detail?: string,
  ) => (
    <View
      testID={testID}
      style={[
        styles.metaCard,
        {
          backgroundColor: colors.surfaceRaised,
          borderColor: colors.borderSoft,
          borderRadius: radii.md,
          padding: spacing.space3,
        },
      ]}>
      <Text
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.meta,
          fontWeight: typography.weights.semibold,
        }}>
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.sm,
          fontWeight: typography.weights.bold,
          marginTop: spacing.space1,
        }}>
        {value}
      </Text>
      {detail ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            marginTop: 2,
          }}>
          {detail}
        </Text>
      ) : null}
    </View>
  );

  const infoCard = (
    testID: string,
    label: string,
    value: string,
    detail?: string,
  ) => (
    <View
      testID={testID}
      style={[
        styles.infoCard,
        {
          borderColor: colors.borderSoft,
          borderRadius: radii.md,
          padding: spacing.space3,
        },
      ]}>
      <UsersRound size={17} color={colors.textMuted} />
      <Text
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.meta,
          marginTop: spacing.space1,
        }}>
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.sm,
          fontWeight: typography.weights.bold,
          marginTop: 2,
        }}>
        {value}
      </Text>
      {detail ? (
        <Text
          style={{
            color: colors.textMuted,
            fontSize: typography.sizes.meta,
            marginTop: 2,
          }}>
          {detail}
        </Text>
      ) : null}
    </View>
  );

  const deliveryCard = (
    testID: string,
    label: string,
    icon: React.ReactNode,
  ) => (
    <View
      testID={testID}
      style={[
        styles.deliveryCard,
        {
          borderColor: colors.borderSoft,
          borderRadius: radii.md,
          padding: spacing.space3,
        },
      ]}>
      {icon}
      <Text
        style={{
          color: colors.textMuted,
          fontSize: typography.sizes.meta,
          marginTop: spacing.space1,
          flex: 1,
        }}>
        {label}
      </Text>
      <Text
        style={{
          color: colors.text,
          fontSize: typography.sizes.md,
          fontWeight: typography.weights.bold,
        }}>
        —
      </Text>
    </View>
  );

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Broadcast Details"
      testID="teacher-broadcast-details-sheet"
      footer={
        isOwnDraft && broadcast ? (
          <View style={[styles.footerRow, {gap: spacing.space2}]}>
            <SchoolersButton
              testID="teacher-broadcast-details-delete"
              label="Delete draft"
              variant="danger"
              size="compact"
              leftIcon={<Trash2 size={14} color={colors.white} />}
              onPress={() => onDeleteDraft(broadcast)}
              style={styles.footerButton}
            />
            <SchoolersButton
              testID="teacher-broadcast-details-edit"
              label="Continue editing"
              variant="primary"
              size="compact"
              onPress={() => onContinueEditing(broadcast)}
              style={styles.footerButton}
            />
          </View>
        ) : (
          <SchoolersButton
            testID="teacher-broadcast-details-close"
            label="Close"
            variant="outline"
            onPress={onClose}
            fullWidth
          />
        )
      }>
      {broadcast ? (
        <View style={{gap: spacing.space4}}>
          <View style={[styles.heroRow, {gap: spacing.space3}]}>
            <View
              style={[
                styles.heroIcon,
                {
                  backgroundColor: colors.primaryLight,
                  borderRadius: radii.lg,
                },
              ]}>
              <BroadcastCategoryIcon
                name={teacherBroadcastCategoryIcon(broadcast.category)}
                size={26}
                color={colors.primary}
              />
            </View>
            <View style={styles.heroCopy}>
              <Text
                testID="teacher-broadcast-details-title"
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.cardTitle,
                  fontWeight: typography.weights.bold,
                }}>
                {teacherBroadcastTitle(broadcast)}
              </Text>
              <View
                style={[
                  styles.tagsRow,
                  {gap: spacing.space2, marginTop: spacing.space2},
                ]}>
                <SchoolersBadge
                  testID="teacher-broadcast-details-status"
                  label={teacherBroadcastStatusLabel(
                    broadcast.publication_status,
                  )}
                  tone={teacherBroadcastStatusTone(
                    broadcast.publication_status,
                  )}
                  size="sm"
                />
                <SchoolersBadge
                  testID="teacher-broadcast-details-category"
                  label={teacherBroadcastCategoryLabel(broadcast.category)}
                  tone="primary"
                  size="sm"
                />
              </View>
              {broadcast.published_at ? (
                <View
                  style={[
                    styles.publishedStamp,
                    {gap: spacing.space1, marginTop: spacing.space2},
                  ]}>
                  <CalendarDays size={14} color={colors.textMuted} />
                  <Text
                    testID="teacher-broadcast-details-published-on"
                    style={{
                      color: colors.textMuted,
                      fontSize: typography.sizes.meta,
                    }}>
                    Published on {published.date}
                  </Text>
                </View>
              ) : null}
            </View>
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
            <Text
              testID="teacher-broadcast-details-message"
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                lineHeight: typography.sizes.sm * typography.lineHeights.body,
                marginTop: spacing.space2,
              }}>
              {message}
            </Text>
          </View>

          <View style={[styles.metaGrid, {gap: spacing.space2}]}>
            {metaCard(
              'teacher-broadcast-details-sender',
              'Sender',
              broadcastSenderName(broadcast),
              broadcast.role_name?.trim() || undefined,
            )}
            {metaCard(
              'teacher-broadcast-details-created',
              'Created On',
              created.date,
              created.time || 'Time unavailable',
            )}
            {metaCard(
              'teacher-broadcast-details-published',
              'Published On',
              published.date,
              broadcast.published_at
                ? published.time || 'Time unavailable'
                : 'Not published',
            )}
          </View>

          {files.length > 0 ? (
            <View style={{gap: spacing.space2}}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                }}>
                Attachments ({files.length})
              </Text>
              {files.map(file => (
                <View
                  key={file.attachment_id}
                  testID={`teacher-broadcast-details-attachment-${file.attachment_id}`}
                  style={[
                    styles.attachmentRow,
                    {
                      backgroundColor: colors.surfaceRaised,
                      borderColor: colors.borderSoft,
                      borderRadius: radii.md,
                      padding: spacing.space2,
                      gap: spacing.space2,
                    },
                  ]}>
                  <FileText size={17} color={colors.primary} />
                  <View style={styles.attachmentCopy}>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: typography.sizes.sm,
                        fontWeight: typography.weights.semibold,
                      }}>
                      {file.original_name}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      {teacherBroadcastFileSize(file.size_bytes)}
                    </Text>
                  </View>
                </View>
              ))}
              <Text
                testID="teacher-broadcast-details-attachment-note"
                style={{
                  color: colors.textMuted,
                  fontSize: typography.sizes.meta,
                  lineHeight:
                    typography.sizes.meta * typography.lineHeights.body,
                }}>
                {TEACHER_BROADCAST_ATTACHMENT_DOWNLOAD_NOTE}
              </Text>
            </View>
          ) : null}

          <View style={{gap: spacing.space2}}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.sm,
                fontWeight: typography.weights.bold,
              }}>
              Audience Information
            </Text>
            <View style={[styles.metaGrid, {gap: spacing.space2}]}>
              {infoCard(
                'teacher-broadcast-details-recipient-type',
                'Recipient type',
                teacherBroadcastScopeLabel(broadcast.scope),
              )}
              {infoCard(
                'teacher-broadcast-details-selected-classes',
                'Selected classes',
                selectedClasses,
              )}
              {infoCard(
                'teacher-broadcast-details-total-recipients',
                'Total recipients',
                '—',
                'Not tracked',
              )}
            </View>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                lineHeight:
                  typography.sizes.meta * typography.lineHeights.body,
              }}>
              {TEACHER_BROADCAST_RECIPIENT_NOTE}
            </Text>
          </View>

          <View style={{gap: spacing.space2}}>
            <View
              style={[styles.sectionHead, {justifyContent: 'space-between'}]}>
              <Text
                style={{
                  color: colors.text,
                  fontSize: typography.sizes.sm,
                  fontWeight: typography.weights.bold,
                }}>
                Delivery Information
              </Text>
              <SchoolersBadge
                testID="teacher-broadcast-details-delivery-tag"
                label="Not tracked"
                tone="neutral"
                size="sm"
              />
            </View>
            <View style={[styles.metaGrid, {gap: spacing.space2}]}>
              {deliveryCard(
                'teacher-broadcast-details-delivery-created',
                'Notifications created',
                <Send size={17} color={colors.primary} />,
              )}
              {deliveryCard(
                'teacher-broadcast-details-delivery-delivered',
                'Delivered',
                <CircleCheck size={17} color={colors.success} />,
              )}
              {deliveryCard(
                'teacher-broadcast-details-delivery-read',
                'Read',
                <Eye size={17} color={colors.primary} />,
              )}
              {deliveryCard(
                'teacher-broadcast-details-delivery-unread',
                'Unread',
                <Clock3 size={17} color={colors.warning} />,
              )}
            </View>
            <Text
              testID="teacher-broadcast-details-delivery-note"
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
                lineHeight:
                  typography.sizes.meta * typography.lineHeights.body,
              }}>
              {TEACHER_BROADCAST_DELIVERY_NOTE}
            </Text>
          </View>
        </View>
      ) : null}
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  footerRow: {flexDirection: 'row', alignItems: 'center'},
  footerButton: {flex: 1},
  heroRow: {flexDirection: 'row', alignItems: 'flex-start'},
  heroIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCopy: {flex: 1},
  tagsRow: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap'},
  publishedStamp: {flexDirection: 'row', alignItems: 'center'},
  messageCard: {borderWidth: 1},
  metaGrid: {flexDirection: 'row', flexWrap: 'wrap'},
  metaCard: {flexGrow: 1, flexBasis: 140, borderWidth: 1},
  infoCard: {flexGrow: 1, flexBasis: 140, borderWidth: 1},
  deliveryCard: {flexGrow: 1, flexBasis: 140, borderWidth: 1},
  attachmentRow: {flexDirection: 'row', alignItems: 'center', borderWidth: 1},
  attachmentCopy: {flex: 1},
  sectionHead: {flexDirection: 'row', alignItems: 'center'},
});
