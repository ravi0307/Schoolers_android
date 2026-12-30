import React, {useEffect, useMemo, useState} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Pencil,
  Phone,
  User as UserIcon,
  XCircle,
} from 'lucide-react-native';
import {
  SchoolersAvatar,
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  SchoolersLoader,
  useTheme,
} from '@/design-system';
import {FormBanner} from '@/shared/components/FormBanner';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import type {StaffAttendanceRecord} from '@/features/attendance/types';
import type {NormalizedStaff} from '../types';
import {
  formatStaffDateReadable,
  formatStaffDateShort,
  sortStaffHistoryDesc,
  staffAttendanceTone,
  staffEmploymentStatus,
  staffIdLabel,
  staffRoleLabel,
  staffRoleTone,
  summarizeStaffHistory,
} from '../utils';

type StaffDetailTab = 'profile' | 'attendance' | 'documents';

const TABS: Array<{
  id: StaffDetailTab;
  label: string;
  Icon: typeof UserIcon;
}> = [
  {id: 'profile', label: 'Profile', Icon: UserIcon},
  {id: 'attendance', label: 'Attendance', Icon: Clock},
  {id: 'documents', label: 'Documents', Icon: FileText},
];

export interface StaffViewSheetProps {
  visible: boolean;
  staff: NormalizedStaff | null;
  staffId: number | null;
  history: StaffAttendanceRecord[];
  historyLoading: boolean;
  historyError?: string | null;
  appliedDate: string;
  currentStatus: string;
  saving: boolean;
  canEdit: boolean;
  onClose: () => void;
  onEdit: (staff: NormalizedStaff) => void;
  onMark: (status: 'Present' | 'Absent') => void;
}

interface DetailSectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function DetailSection({
  icon,
  title,
  children,
}: DetailSectionProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  return (
    <View
      style={[
        styles.sectionCard,
        {
          borderColor: colors.borderSoft,
          borderRadius: radii.md,
          padding: spacing.space3,
        },
      ]}>
      <View style={[styles.sectionHeader, {gap: spacing.space2}]}>
        <View
          style={[
            styles.sectionIconWrap,
            {
              backgroundColor: colors.primaryLight,
              borderRadius: radii.full,
            },
          ]}>
          {icon}
        </View>
        <Text
          style={{
            color: colors.text,
            fontSize: typography.sizes.sm,
            fontWeight: typography.weights.bold,
          }}>
          {title}
        </Text>
      </View>
      <InfoList>{children}</InfoList>
    </View>
  );
}

export function StaffViewSheet({
  visible,
  staff,
  staffId,
  history,
  historyLoading,
  historyError,
  appliedDate,
  currentStatus,
  saving,
  canEdit,
  onClose,
  onEdit,
  onMark,
}: StaffViewSheetProps): React.JSX.Element {
  const {colors, radii, spacing, typography} = useTheme();
  const [activeTab, setActiveTab] = useState<StaffDetailTab>('profile');

  useEffect(() => {
    setActiveTab('profile');
  }, [staffId]);

  const historySummary = useMemo(
    () => summarizeStaffHistory(history),
    [history],
  );
  const sortedHistory = useMemo(
    () => sortStaffHistoryDesc(history),
    [history],
  );

  const roleLabel = staff ? staffRoleLabel(staff) : '';
  const employment = staffEmploymentStatus(staff?.is_active);
  const iconColor = colors.primary;

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Staff Details"
      testID="admin-staff-details-sheet"
      footer={
        <SchoolersButton
          testID="admin-staff-details-close"
          label="Close"
          variant="outline"
          onPress={onClose}
          fullWidth
        />
      }>
      <View style={{gap: spacing.space4}}>
        <View style={[styles.identityRow, {gap: spacing.space3}]}>
          <SchoolersAvatar
            name={staff?.name}
            size={64}
            testID="admin-staff-details-avatar"
          />
          <View style={styles.identityText}>
            <Text
              style={{
                color: colors.text,
                fontSize: typography.sizes.cardTitle,
                fontWeight: typography.weights.bold,
              }}>
              {staff ? staff.name : 'Loading…'}
            </Text>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.meta,
              }}>
              {staffIdLabel(staffId)}
            </Text>
            {staff ? (
              <View style={[styles.badgeRow, {gap: spacing.space1}]}>
                <SchoolersBadge
                  label={roleLabel}
                  tone={staffRoleTone(roleLabel)}
                  size="sm"
                />
                <SchoolersBadge
                  label={employment.label}
                  tone={employment.tone}
                  size="sm"
                />
              </View>
            ) : null}
          </View>
          {canEdit ? (
            <SchoolersButton
              testID="admin-staff-details-edit"
              label="Edit"
              variant="outline"
              size="compact"
              leftIcon={<Pencil size={14} color={colors.primary} />}
              onPress={() => {
                if (staff) onEdit(staff);
              }}
            />
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{gap: spacing.space2}}>
          {TABS.map(tab => {
            const selected = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                testID={`admin-staff-details-tab-${tab.id}`}
                accessibilityRole="tab"
                accessibilityState={{selected}}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  styles.tab,
                  {
                    borderColor: selected ? colors.primary : colors.borderSoft,
                    borderRadius: radii.md,
                    backgroundColor: selected
                      ? colors.primaryLight
                      : colors.surfaceRaised,
                    paddingHorizontal: spacing.space3,
                    paddingVertical: spacing.space2,
                  },
                ]}>
                <tab.Icon
                  size={14}
                  color={selected ? colors.primary : colors.textMuted}
                />
                <Text
                  style={{
                    color: selected ? colors.primary : colors.textMuted,
                    fontSize: typography.sizes.sm,
                    fontWeight: typography.weights.semibold,
                  }}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {historyLoading ? (
          <View testID="admin-staff-details-loading">
            <SchoolersLoader label="Loading staff details..." />
          </View>
        ) : (
          <View style={{gap: spacing.space3}}>
            {historyError ? (
              <FormBanner
                testID="admin-staff-details-history-error"
                tone="error"
                message={historyError}
              />
            ) : null}

            {activeTab === 'profile' ? (
              <View style={{gap: spacing.space3}}>
                <DetailSection
                  icon={<UserIcon size={14} color={iconColor} />}
                  title="Personal Information">
                  <InfoRow label="Full Name" value={staff?.name} />
                  <InfoRow
                    label="Date of Birth"
                    value={formatStaffDateShort(staff?.date_of_birth)}
                  />
                  <InfoRow label="Gender" value={staff?.gender} />
                  <InfoRow label="Marital Status" value={staff?.marital_status} />
                  <InfoRow label="Aadhaar Number" value={staff?.aadhaar_number} />
                </DetailSection>

                <DetailSection
                  icon={<Briefcase size={14} color={iconColor} />}
                  title="Employment Information">
                  <InfoRow label="Staff ID" value={staffIdLabel(staffId)} />
                  <InfoRow
                    label="Role / Designation"
                    value={staff ? staffRoleLabel(staff) : ''}
                  />
                  <InfoRow
                    label="Joining Date"
                    value={formatStaffDateShort(staff?.date_of_joining)}
                  />
                  <InfoRow label="Employment Status">
                    <SchoolersBadge
                      label={employment.label}
                      tone={employment.tone}
                      size="sm"
                    />
                  </InfoRow>
                  {staff?.driving_license ? (
                    <InfoRow
                      label="Driving License"
                      value={staff.driving_license}
                    />
                  ) : null}
                </DetailSection>

                <DetailSection
                  icon={<Phone size={14} color={iconColor} />}
                  title="Contact Information">
                  <InfoRow label="Phone Number" value={staff?.phone} />
                  <InfoRow label="Email Address" value={staff?.email} />
                </DetailSection>

                <DetailSection
                  icon={<MapPin size={14} color={iconColor} />}
                  title="Address Information">
                  <InfoRow
                    label="Present Address"
                    value={staff?.present_address}
                  />
                  <InfoRow
                    label="Permanent Address"
                    value={staff?.permanent_address}
                  />
                </DetailSection>

                <DetailSection
                  icon={<AlertCircle size={14} color={iconColor} />}
                  title="Emergency Contact">
                  <InfoRow
                    label="Phone Number"
                    value={staff?.emergency_contact}
                  />
                </DetailSection>
              </View>
            ) : null}

            {activeTab === 'attendance' ? (
              <View style={{gap: spacing.space3}}>
                <View style={[styles.statsRow, {gap: spacing.space2}]}>
                  <View
                    testID="admin-staff-attendance-stat-present"
                    style={[
                      styles.statBox,
                      {
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.statValue,
                        {color: colors.success},
                      ]}>
                      {historySummary.presentDays}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      Present
                    </Text>
                  </View>
                  <View
                    testID="admin-staff-attendance-stat-absent"
                    style={[
                      styles.statBox,
                      {
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <Text
                      style={[styles.statValue, {color: colors.danger}]}>
                      {historySummary.absentDays}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      Absent
                    </Text>
                  </View>
                  <View
                    testID="admin-staff-attendance-stat-recorded"
                    style={[
                      styles.statBox,
                      {
                        borderColor: colors.borderSoft,
                        borderRadius: radii.md,
                        padding: spacing.space3,
                      },
                    ]}>
                    <Text style={[styles.statValue, {color: colors.text}]}>
                      {historySummary.recordedDays}
                    </Text>
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.meta,
                      }}>
                      Days recorded
                    </Text>
                  </View>
                </View>

                <DetailSection
                  icon={<Clock size={14} color={iconColor} />}
                  title="Current Status">
                  <InfoRow
                    label="Attendance Date"
                    value={formatStaffDateReadable(appliedDate)}
                  />
                  <InfoRow label="Status">
                    <SchoolersBadge
                      label={currentStatus}
                      tone={staffAttendanceTone(currentStatus)}
                      size="sm"
                    />
                  </InfoRow>
                </DetailSection>

                <View style={[styles.markRow, {gap: spacing.space2}]}>
                  <SchoolersButton
                    testID="admin-staff-details-mark-present"
                    label="Mark Present"
                    variant="outline"
                    size="compact"
                    leftIcon={
                      <CheckCircle2 size={15} color={colors.success} />
                    }
                    onPress={() => onMark('Present')}
                    disabled={saving}
                    style={styles.footerButton}
                  />
                  <SchoolersButton
                    testID="admin-staff-details-mark-absent"
                    label="Mark Absent"
                    variant="outline"
                    size="compact"
                    leftIcon={<XCircle size={15} color={colors.danger} />}
                    onPress={() => onMark('Absent')}
                    disabled={saving}
                    style={styles.footerButton}
                  />
                </View>

                <DetailSection
                  icon={<Calendar size={14} color={iconColor} />}
                  title="Last 30 Days">
                  {sortedHistory.length > 0 ? (
                    sortedHistory.map(row => (
                      <View
                        key={
                          row.attendance_id ||
                          `${row.staff_id}-${row.date}`
                        }
                        style={[
                          styles.historyRow,
                          {
                            borderBottomColor: colors.borderSoft,
                            paddingVertical: spacing.space2,
                          },
                        ]}>
                        <Text
                          style={{
                            color: colors.text,
                            fontSize: typography.sizes.sm,
                            flex: 1,
                            paddingRight: spacing.space2,
                          }}>
                          {formatStaffDateReadable(row.date)}
                        </Text>
                        <SchoolersBadge
                          label={row.status}
                          tone={staffAttendanceTone(row.status)}
                          size="sm"
                        />
                      </View>
                    ))
                  ) : (
                    <Text
                      style={{
                        color: colors.textMuted,
                        fontSize: typography.sizes.sm,
                        paddingVertical: spacing.space3,
                      }}>
                      No attendance recorded in the last 30 days.
                    </Text>
                  )}
                </DetailSection>
              </View>
            ) : null}

            {activeTab === 'documents' ? (
              <View
                testID="admin-staff-documents-empty"
                style={[
                  styles.documentsEmpty,
                  {
                    borderColor: colors.borderSoft,
                    borderRadius: radii.md,
                    padding: spacing.space5,
                  },
                ]}>
                <View
                  style={[
                    styles.sectionIconWrap,
                    {
                      backgroundColor: colors.primaryLight,
                      borderRadius: radii.full,
                    },
                  ]}>
                  <FileText size={22} color={colors.primary} />
                </View>
                <Text
                  style={{
                    color: colors.text,
                    fontSize: typography.sizes.cardTitle,
                    fontWeight: typography.weights.bold,
                    marginTop: spacing.space3,
                    textAlign: 'center',
                  }}>
                  No documents on file
                </Text>
                <Text
                  style={{
                    color: colors.textMuted,
                    fontSize: typography.sizes.sm,
                    marginTop: spacing.space1,
                    textAlign: 'center',
                  }}>
                  Documents uploaded for this staff member will appear here.
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  identityText: {
    flex: 1,
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  tab: {
    borderWidth: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sectionCard: {
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  sectionIconWrap: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
  },
  statBox: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
  },
  markRow: {
    flexDirection: 'row',
  },
  footerButton: {
    flex: 1,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  documentsEmpty: {
    borderWidth: 1,
    alignItems: 'center',
  },
});
