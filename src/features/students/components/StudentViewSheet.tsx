import React, {useEffect, useState} from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Pencil} from 'lucide-react-native';
import {resolveMediaUrl} from '@/core/api/client';
import {
  SchoolersAvatar,
  SchoolersBadge,
  SchoolersBottomSheet,
  SchoolersButton,
  useTheme,
} from '@/design-system';
import {InfoList, InfoRow} from '@/shared/components/InfoList';
import type {StudentRead} from '../types';
import {
  attendanceDetailTone,
  attendanceLabel,
  formatStudentDate,
  statusLabel,
  statusTone,
  studentDocumentFilename,
} from '../utils';

type StudentDetailTab = 'overview' | 'parent' | 'documents' | 'academic';

const TABS: Array<{id: StudentDetailTab; label: string}> = [
  {id: 'overview', label: 'Overview'},
  {id: 'parent', label: 'Parent / Guardian'},
  {id: 'documents', label: 'Documents'},
  {id: 'academic', label: 'Academic'},
];

export interface StudentViewSheetProps {
  visible: boolean;
  student: StudentRead | null;
  onClose: () => void;
  onEdit: (student: StudentRead) => void;
}

function openUrl(url: string): void {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return;
  void Linking.openURL(resolved).catch(() => undefined);
}

export function StudentViewSheet({
  visible,
  student,
  onClose,
  onEdit,
}: StudentViewSheetProps): React.JSX.Element | null {
  const {colors, spacing, typography, radii} = useTheme();
  const [activeTab, setActiveTab] = useState<StudentDetailTab>('overview');

  useEffect(() => {
    setActiveTab('overview');
  }, [student?.student_id]);

  if (!student) {
    return null;
  }

  const isActive = student.is_active !== false;
  const photoUri = resolveMediaUrl(student.photo_url) || null;
  const documents = Array.isArray(student.documents)
    ? student.documents
    : [];

  const renderInfoValue = (label: string, value: string) => (
    <InfoRow label={label} value={value} />
  );

  return (
    <SchoolersBottomSheet
      visible={visible}
      onClose={onClose}
      title="Student Details"
      testID="admin-students-details-sheet"
      footer={
        <SchoolersButton
          testID="admin-students-details-close"
          label="Close"
          variant="outline"
          onPress={onClose}
          fullWidth
        />
      }>
      <View style={{gap: spacing.space4}}>
        <View style={styles.metaRow}>
          <SchoolersAvatar
            uri={photoUri}
            name={student.name}
            size={64}
            testID="admin-students-details-avatar"
          />
          <View style={styles.metaText}>
            <View style={styles.nameRow}>
              <Text
                style={[
                  styles.studentName,
                  {color: colors.text, fontSize: typography.sizes.cardTitle},
                ]}>
                {student.name}
              </Text>
              <SchoolersBadge
                label={statusLabel(isActive)}
                tone={statusTone(isActive)}
                size="sm"
              />
            </View>
            <Text
              style={[
                styles.metaLine,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Admission No: {student.admission_no}
            </Text>
            <Text
              style={[
                styles.metaLine,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Roll No: {student.roll_number || '—'}
            </Text>
            <Text
              style={[
                styles.metaLine,
                {color: colors.textMuted, fontSize: typography.sizes.meta},
              ]}>
              Class: {student.class_name || 'Unassigned'}
            </Text>
          </View>
        </View>

        <SchoolersButton
          testID="admin-students-details-edit"
          label="Edit Student"
          variant="outline"
          size="compact"
          leftIcon={<Pencil size={14} color={colors.primary} />}
          onPress={() => onEdit(student)}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{gap: spacing.space2}}>
          {TABS.map(tab => {
            const selected = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                testID={`admin-students-details-tab-${tab.id}`}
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

        {activeTab === 'overview' ? (
          <View style={{gap: spacing.space4}}>
            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Personal Information
              </Text>
              <InfoList>
                {renderInfoValue('Full Name', student.name)}
                {renderInfoValue(
                  'Date of Birth',
                  formatStudentDate(student.date_of_birth),
                )}
                {renderInfoValue('Gender', student.gender || 'Not provided')}
                {renderInfoValue('Admission Number', student.admission_no)}
                {renderInfoValue(
                  'Roll Number',
                  student.roll_number || 'Not provided',
                )}
                {renderInfoValue('Class', student.class_name || 'Unassigned')}
                {renderInfoValue(
                  'Aadhaar Number',
                  student.aadhaar_number || 'Not provided',
                )}
              </InfoList>
            </View>

            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Admission Information
              </Text>
              <InfoList>
                {renderInfoValue('Admission Number', student.admission_no)}
                {renderInfoValue(
                  'Roll Number',
                  student.roll_number || 'Not provided',
                )}
                {renderInfoValue('Class', student.class_name || 'Unassigned')}
                {renderInfoValue(
                  'Date of Admission',
                  formatStudentDate(student.admission_date),
                )}
              </InfoList>
            </View>

            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Contact & Address
              </Text>
              <InfoList>
                {renderInfoValue(
                  'Parent / Guardian',
                  student.parent_name || 'Not provided',
                )}
                {renderInfoValue(
                  'Phone',
                  student.parent_phone || 'Not provided',
                )}
                {renderInfoValue(
                  'Email',
                  student.parent_email || 'Not provided',
                )}
                {renderInfoValue(
                  'Emergency Contact',
                  student.parent_emergency_number || 'Not provided',
                )}
                {renderInfoValue(
                  'Address',
                  student.parent_address || 'Not provided',
                )}
              </InfoList>
            </View>

            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Attendance
              </Text>
              <InfoList>
                <InfoRow label="Status">
                  <SchoolersBadge
                    label={attendanceLabel(student.attendance_status)}
                    tone={attendanceDetailTone(student.attendance_status)}
                    size="sm"
                  />
                </InfoRow>
                {renderInfoValue(
                  'Marked Present',
                  student.attendance_status === 'present' ? 'Yes' : 'No',
                )}
              </InfoList>
            </View>
          </View>
        ) : null}

        {activeTab === 'parent' ? (
          <View>
            <Text
              style={[
                styles.sectionTitle,
                {color: colors.text, fontSize: typography.sizes.sm},
              ]}>
              Parent / Guardian Details
            </Text>
            <InfoList>
              {renderInfoValue(
                'Parent Name',
                student.parent_name || 'Not provided',
              )}
              {renderInfoValue('Phone', student.parent_phone || 'Not provided')}
              {renderInfoValue('Email', student.parent_email || 'Not provided')}
              {renderInfoValue(
                'Address',
                student.parent_address || 'Not provided',
              )}
              {renderInfoValue(
                'Emergency Number',
                student.parent_emergency_number || 'Not provided',
              )}
            </InfoList>
          </View>
        ) : null}

        {activeTab === 'documents' ? (
          <View style={{gap: spacing.space4}}>
            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Student Photograph
              </Text>
              <View style={styles.photoRow}>
                <SchoolersAvatar uri={photoUri} name={student.name} size={72} />
                {photoUri ? (
                  <SchoolersButton
                    testID="admin-students-document-photo-open"
                    label="Open photo"
                    variant="outline"
                    size="compact"
                    onPress={() => openUrl(student.photo_url || '')}
                  />
                ) : (
                  <Text style={{color: colors.textSubtle}}>Not provided</Text>
                )}
              </View>
            </View>

            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Birth Certificate
              </Text>
              <Text style={{color: colors.text, fontSize: typography.sizes.sm}}>
                {student.birth_certificate_number || 'Not provided'}
              </Text>
            </View>

            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Uploaded Documents
              </Text>
              {documents.length ? (
                <View style={{gap: spacing.space2}}>
                  {documents.map((doc, index) => (
                    <View
                      key={`${doc}-${index}`}
                      testID={`admin-students-document-${index}`}
                      style={[
                        styles.docRow,
                        {
                          borderColor: colors.borderSoft,
                          borderRadius: radii.md,
                          padding: spacing.space2,
                        },
                      ]}>
                      <Text
                        numberOfLines={1}
                        style={{
                          flex: 1,
                          color: colors.text,
                          fontSize: typography.sizes.sm,
                        }}>
                        {studentDocumentFilename(doc)}
                      </Text>
                      <SchoolersButton
                        testID={`admin-students-document-open-${index}`}
                        label="Open"
                        variant="outline"
                        size="compact"
                        onPress={() => openUrl(doc)}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={{color: colors.textSubtle}}>
                  No documents uploaded
                </Text>
              )}
            </View>
          </View>
        ) : null}

        {activeTab === 'academic' ? (
          <View style={{gap: spacing.space3}}>
            <View>
              <Text
                style={[
                  styles.sectionTitle,
                  {color: colors.text, fontSize: typography.sizes.sm},
                ]}>
                Academic Information
              </Text>
              <InfoList>
                {renderInfoValue(
                  'Class',
                  student.class_name || 'Unassigned',
                )}
                {renderInfoValue(
                  'Enrollment Status',
                  statusLabel(student.is_active),
                )}
              </InfoList>
            </View>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: typography.sizes.sm,
                textAlign: 'center',
                paddingVertical: spacing.space3,
              }}>
              No examination results available.
            </Text>
          </View>
        ) : null}
      </View>
    </SchoolersBottomSheet>
  );
}

const styles = StyleSheet.create({
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  metaText: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  studentName: {
    fontWeight: '700',
  },
  metaLine: {
    lineHeight: 17,
  },
  tab: {
    borderWidth: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 8,
  },
});
