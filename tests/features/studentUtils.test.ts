import type {StudentRead} from '@/features/students/types';
import {
  EMPTY_STUDENT_DRAFT,
  attendanceDetailTone,
  attendanceLabel,
  attendanceTone,
  buildStudentCreatePayload,
  buildStudentUpdatePayload,
  filterStudents,
  formatStudentDate,
  isNewStudentDraftDirty,
  isNotFutureDate,
  isValidAadhaar,
  isValidEmail,
  isValidPhone,
  normalizeAadhaar,
  sortStudents,
  statusLabel,
  statusTone,
  studentDocumentFilename,
  studentToDraft,
  validateStudentDraft,
} from '@/features/students/utils';

function makeStudent(overrides: Partial<StudentRead> = {}): StudentRead {
  return {
    student_id: 1,
    school_id: 1,
    class_id: 10,
    class_name: 'Grade 6 - A',
    admission_no: 'ADM-001',
    roll_number: 'R-1',
    name: 'Asha Rao',
    date_of_birth: '2014-05-01',
    gender: 'Female',
    photo_url: null,
    aadhaar_number: '123456789012',
    birth_certificate_number: 'BC-1',
    documents: ['/api/v1/uploads/doc1.pdf'],
    present_today: true,
    attendance_status: 'present',
    parent_id: 3,
    parent_name: 'Ravi Rao',
    parent_phone: '9999999999',
    parent_email: 'ravi@example.com',
    parent_address: '12 Main Road',
    parent_emergency_number: '8888888888',
    is_active: true,
    ...overrides,
  };
}

describe('student validation helpers', () => {
  it('validates phone numbers with 10 to 15 digits', () => {
    expect(isValidPhone('')).toBe(true);
    expect(isValidPhone('98xxxx0000')).toBe(false);
    expect(isValidPhone('9876543210')).toBe(true);
    expect(isValidPhone('+1 (987) 654-3210')).toBe(true);
    expect(isValidPhone('12345')).toBe(false);
    expect(isValidPhone('1234567890123456')).toBe(false);
  });

  it('validates emails like the web form', () => {
    expect(isValidEmail('')).toBe(true);
    expect(isValidEmail('parent@example.com')).toBe(true);
    expect(isValidEmail('parent@example')).toBe(false);
    expect(isValidEmail('a,b@example.com')).toBe(false);
    expect(isValidEmail('a@@example.com')).toBe(false);
    expect(isValidEmail('a b@example.com')).toBe(false);
  });

  it('validates and normalizes Aadhaar numbers', () => {
    expect(isValidAadhaar('')).toBe(true);
    expect(isValidAadhaar('1234 5678 9012')).toBe(true);
    expect(isValidAadhaar('1234-5678-9012')).toBe(true);
    expect(isValidAadhaar('1234 5678 901')).toBe(false);
    expect(isValidAadhaar('1234 5678 901A')).toBe(false);
    expect(isValidAadhaar('----')).toBe(false);
    expect(normalizeAadhaar('1234-5678 9012')).toBe('123456789012');
  });

  it('rejects future and impossible dates but accepts today and past dates', () => {
    expect(isNotFutureDate('')).toBe(true);
    expect(isNotFutureDate('2014-05-01')).toBe(true);
    expect(isNotFutureDate('2999-01-01')).toBe(false);
    expect(isNotFutureDate('2026-02-31')).toBe(false);
    expect(isNotFutureDate('01-05-2014')).toBe(false);
  });

  it('applies the add-form validation messages', () => {
    const errors = validateStudentDraft({
      ...EMPTY_STUDENT_DRAFT,
      name: ' ',
      parentEmail: 'bad',
      parentPhone: '123',
      parentEmergencyNumber: '123',
      aadhaarNumber: '123',
    });
    expect(errors).toEqual({
      name: 'Full name is required',
      classId: 'Please select a class',
      parentEmail: 'Enter a valid email address',
      parentPhone: 'Phone must have 10 to 15 digits',
      parentEmergencyNumber: 'Emergency number must have 10 to 15 digits',
      aadhaarNumber: 'Aadhaar must be exactly 12 digits',
    });
    expect(
      validateStudentDraft({
        ...EMPTY_STUDENT_DRAFT,
        name: 'A',
        classId: '10',
        dateOfBirth: '2999-01-01',
      }),
    ).toEqual({
      name: 'Name must be at least 2 characters',
      dateOfBirth: 'Date of birth cannot be in the future',
    });
  });

  it('only validates Aadhaar on edit when the input changed', () => {
    const legacy = makeStudent({aadhaar_number: '12345'});
    const draft = studentToDraft(legacy);
    expect(validateStudentDraft(draft, legacy)).toEqual({});

    expect(
      validateStudentDraft({...draft, aadhaarNumber: '----'}, legacy),
    ).toEqual({aadhaarNumber: 'Aadhaar must be exactly 12 digits'});

    expect(
      validateStudentDraft({...draft, aadhaarNumber: ''}, legacy),
    ).toEqual({});
  });
});

describe('student payload helpers', () => {
  it('detects whether a new-student draft has content', () => {
    expect(isNewStudentDraftDirty(EMPTY_STUDENT_DRAFT)).toBe(false);
    expect(
      isNewStudentDraftDirty({...EMPTY_STUDENT_DRAFT, name: 'Asha'}),
    ).toBe(true);
    expect(
      isNewStudentDraftDirty({...EMPTY_STUDENT_DRAFT, documents: ['a.pdf']}),
    ).toBe(true);
  });

  it('builds the create payload with trimmed names and normalized Aadhaar', () => {
    expect(
      buildStudentCreatePayload({
        ...EMPTY_STUDENT_DRAFT,
        name: '  Asha Rao  ',
        classId: '10',
        gender: 'Female',
        aadhaarNumber: '1234-5678 9012',
        parentName: 'Ravi Rao',
        parentPhone: '9876543210',
      }),
    ).toEqual({
      name: 'Asha Rao',
      class_id: 10,
      date_of_birth: null,
      gender: 'Female',
      photo_url: null,
      aadhaar_number: '123456789012',
      birth_certificate_number: null,
      documents: null,
      parent_name: 'Ravi Rao',
      parent_phone: '9876543210',
      parent_email: null,
      parent_address: null,
      parent_emergency_number: null,
    });
  });

  it('trims optional text fields and sends null for whitespace-only values', () => {
    expect(
      buildStudentCreatePayload({
        ...EMPTY_STUDENT_DRAFT,
        name: 'Asha Rao',
        classId: '10',
        birthCertificateNumber: '  BC-2  ',
        parentName: '  Ravi Rao ',
        parentPhone: ' 9876543210 ',
        parentEmail: ' ravi@example.com ',
        parentAddress: ' 12 Main Road ',
        parentEmergencyNumber: ' 8888888888 ',
      }),
    ).toMatchObject({
      birth_certificate_number: 'BC-2',
      parent_name: 'Ravi Rao',
      parent_phone: '9876543210',
      parent_email: 'ravi@example.com',
      parent_address: '12 Main Road',
      parent_emergency_number: '8888888888',
    });

    expect(
      buildStudentCreatePayload({
        ...EMPTY_STUDENT_DRAFT,
        name: 'Asha Rao',
        classId: '10',
        birthCertificateNumber: '   ',
        parentName: '   ',
        parentAddress: ' \t ',
      }),
    ).toMatchObject({
      birth_certificate_number: null,
      parent_name: null,
      parent_address: null,
    });
  });

  it('compares trimmed optional text on edit without patching untouched legacy spacing', () => {
    const student = makeStudent({
      birth_certificate_number: ' BC-1 ',
      parent_name: ' Ravi Rao ',
      parent_phone: ' 9999999999 ',
      parent_email: ' ravi@example.com ',
      parent_address: ' 12 Main Road ',
      parent_emergency_number: ' 8888888888 ',
    });
    const draft = studentToDraft(student);
    expect(buildStudentUpdatePayload(student, draft)).toEqual({});
    expect(
      buildStudentUpdatePayload(student, {
        ...draft,
        parentName: '  Ravi Rao  ',
        parentAddress: ' 12 Main Road ',
      }),
    ).toEqual({});

    expect(
      buildStudentUpdatePayload(student, {
        ...draft,
        birthCertificateNumber: ' BC-2 ',
        parentName: '   ',
        parentPhone: ' 9123456789 ',
      }),
    ).toEqual({
      birth_certificate_number: 'BC-2',
      parent_name: null,
      parent_phone: '9123456789',
    });
  });

  it('builds a PATCH payload with only changed fields', () => {
    const student = makeStudent({
      aadhaar_number: '12345',
      documents: ['/a.pdf'],
    });
    const draft = studentToDraft(student);
    expect(buildStudentUpdatePayload(student, draft)).toEqual({});

    const changed = buildStudentUpdatePayload(student, {
      ...draft,
      name: '  Asha K Rao ',
      classId: '11',
      gender: '',
      parentPhone: '9123456789',
    });
    expect(changed).toEqual({
      name: 'Asha K Rao',
      class_id: 11,
      gender: null,
      parent_phone: '9123456789',
    });
    expect(changed.aadhaar_number).toBeUndefined();
    expect(changed.documents).toBeUndefined();
  });

  it('normalizes changed Aadhaar and allows clearing optional fields', () => {
    const student = makeStudent();
    const draft = studentToDraft(student);
    expect(
      buildStudentUpdatePayload(student, {
        ...draft,
        aadhaarNumber: '1111 2222 3333',
        birthCertificateNumber: '',
        parentEmail: '',
        documents: [],
      }),
    ).toEqual({
      aadhaar_number: '111122223333',
      birth_certificate_number: null,
      documents: null,
      parent_email: null,
    });
  });
});

describe('student list helpers', () => {
  const classNameFor = (classId: number) =>
    classId === 10 ? 'Grade 6 - A' : 'Grade 7 - B';

  it('filters by status and gender', () => {
    const active = makeStudent({student_id: 1, gender: 'Female'});
    const inactive = makeStudent({
      student_id: 2,
      gender: 'Male',
      is_active: false,
    });
    const legacyActive = makeStudent({
      student_id: 3,
      gender: 'Female',
      is_active: undefined,
    });
    expect(filterStudents([active, inactive, legacyActive], {
      status: 'active',
      gender: '',
    }).map(s => s.student_id)).toEqual([1, 3]);
    expect(filterStudents([active, inactive, legacyActive], {
      status: 'inactive',
      gender: '',
    }).map(s => s.student_id)).toEqual([2]);
    expect(filterStudents([active, inactive, legacyActive], {
      status: 'all',
      gender: 'Female',
    }).map(s => s.student_id)).toEqual([1, 3]);
  });

  it('sorts by name, roll number, class, gender and status', () => {
    const students = [
      makeStudent({
        student_id: 1,
        name: 'Zara',
        roll_number: '2',
        class_id: 10,
        gender: 'Female',
        is_active: false,
      }),
      makeStudent({
        student_id: 2,
        name: 'asha',
        roll_number: '10',
        class_id: 20,
        gender: 'Male',
        is_active: true,
      }),
    ];
    expect(sortStudents(students, 'name', 'asc', classNameFor).map(s => s.student_id)).toEqual([2, 1]);
    expect(sortStudents(students, 'name', 'desc', classNameFor).map(s => s.student_id)).toEqual([1, 2]);
    expect(sortStudents(students, 'roll_number', 'asc', classNameFor).map(s => s.student_id)).toEqual([2, 1]);
    expect(sortStudents(students, 'class', 'desc', classNameFor).map(s => s.student_id)).toEqual([2, 1]);
    expect(sortStudents(students, 'gender', 'asc', classNameFor).map(s => s.student_id)).toEqual([1, 2]);
    expect(sortStudents(students, 'status', 'desc', classNameFor).map(s => s.student_id)).toEqual([2, 1]);
  });

  it('formats labels, tones, dates and document names', () => {
    expect(attendanceLabel('present')).toBe('Present');
    expect(attendanceLabel('absent')).toBe('Absent');
    expect(attendanceLabel(null)).toBe('Not Marked');
    expect(attendanceTone('present')).toBe('success');
    expect(attendanceTone('absent')).toBe('warning');
    expect(attendanceTone('other')).toBe('neutral');
    expect(attendanceDetailTone('absent')).toBe('danger');
    expect(statusLabel(undefined)).toBe('Active');
    expect(statusLabel(false)).toBe('Inactive');
    expect(statusTone(false)).toBe('neutral');
    expect(formatStudentDate('2014-05-01')).toBe('May 1, 2014');
    expect(formatStudentDate(null)).toBe('Not provided');
    expect(studentDocumentFilename('/api/v1/uploads/birth.pdf')).toBe(
      'birth.pdf',
    );
    expect(studentDocumentFilename('')).toBe('Document');
  });
});
