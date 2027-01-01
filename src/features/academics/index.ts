/**
 * Admin academic setup module: Classes + Subjects + Holidays.
 * Re-exported so navigation and tests import from one stable surface.
 */

export {AdminClassesScreen} from './screens/AdminClassesScreen';
export {AdminSubjectsScreen} from './screens/AdminSubjectsScreen';
export {AdminHolidaysScreen} from './screens/AdminHolidaysScreen';

export type {
  SchoolClass,
  ClassCreatePayload,
  ClassUpdatePayload,
  Subject,
  SubjectCreatePayload,
  SubjectUpdatePayload,
  Holiday,
  HolidayGroup,
  HolidayConflicts,
  HolidayCreatePayload,
  HolidayUpdatePayload,
  ClassSubject,
  StudentsPage,
  StudentRead,
  TeacherRead,
  AcademicYear,
  AcademicPeriod,
  ExaminationType,
  GradeLevel,
} from './types';

export {useClasses, useCreateClass, useUpdateClass, useDeleteClass} from './hooks';
export {useSubjects, useCreateSubject, useUpdateSubject, useActivateSubject, useDeactivateSubject} from './hooks';
export {useHolidays, useAcademicYears, useHolidayConflicts, useCreateHoliday, useUpdateHoliday, useDeleteHoliday} from './hooks';
export {useAcademicPeriods, useExaminationTypes, useGradeLevels} from './hooks';
export {useClassOfferings, usePaginatedStudents, useTeachers} from './hooks';

export {groupHolidayRows, formatHolidaySpan, formatHolidayLength, formatHolidayRangeWithDays, holidayStatus, countdownLabel, summarizeHolidays, holidayDateMap, buildMonthGrid, shiftMonth, academicsTodayIso, filterClasses, filterSubjects, HOLIDAY_CATEGORIES, CLASS_STUDENT_COUNT_OPTIONS, CLASS_SORT_OPTIONS, SUBJECT_STATUS_OPTIONS, SUBJECT_SORT_OPTIONS} from './utils';
