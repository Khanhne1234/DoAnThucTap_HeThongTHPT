import {
  LayoutDashboard, BarChart3, UsersRound, GraduationCap, School, BookOpenCheck,
  ClipboardCheck, Bell, UserRound, CalendarDays, DoorOpen, CalendarClock,
  ListChecks, BookOpen, ChartNoAxesCombined, HeartHandshake, Award,
  ClipboardList, LibraryBig, NotebookPen, UserRoundCheck, Settings,
} from 'lucide-react';

const management = ['MANAGEMENT'];
const academic = ['ACADEMIC_AFFAIRS'];
const subject = ['SUBJECT_TEACHER'];
const homeroom = ['HOMEROOM_TEACHER'];
const student = ['STUDENT'];
const guardian = ['GUARDIAN'];
const staff = [...management, ...academic, ...subject, ...homeroom];
const everyone = [...staff, ...student, ...guardian];

// These are navigation hints only; future APIs must enforce action and data scope.
export const navigation = [
  { group: 'overviewGroup', items: [
    { key: 'dashboard', icon: LayoutDashboard, roles: everyone, to: '/dashboard' },
    { key: 'notifications', icon: Bell, roles: everyone },
  ] },
  { group: 'schoolGroup', items: [
    { key: 'students', icon: UsersRound, roles: [...management, ...academic, ...subject, ...homeroom], to: '/students', permission: ['STUDENTS_READ','STUDENTS_SCOPED'] },
    { key: 'teachers', icon: GraduationCap, roles: [...management, ...academic], to: '/teachers', permission: 'TEACHERS_READ' },
    { key: 'guardians', icon: HeartHandshake, roles: [...management, ...academic], to: '/guardians', permission: 'GUARDIANS_READ' },
    { key: 'schoolYear', icon: CalendarDays, roles: everyone, to: '/catalog/academic-years', permission: 'CATALOG_READ' },
    { key: 'gradeLevels11', icon: School, roles: [...management, ...academic], to: '/grade-levels', permission: 'CLASSES_READ' },
    { key: 'classes', icon: School, roles: [...management, ...academic], to: '/classes', permission: 'CLASSES_READ' },
    { key: 'classPlacement', icon: UserRoundCheck, roles: academic, to: '/enrollments', permission: 'CLASSES_WRITE' },
    { key: 'subjects', icon: LibraryBig, roles: everyone, to: '/catalog/subjects', permission: 'CATALOG_READ' },
    { key: 'rooms', icon: DoorOpen, roles: everyone, to: '/catalog/rooms', permission: 'CATALOG_READ' },
    { key: 'myClasses', icon: School, roles: [...subject, ...homeroom], to: '/my-classes', permission: 'CLASSES_SCOPED' },
    { key: 'homeroomTracking', icon: School, roles: [...management, ...academic, ...subject, ...homeroom], to: '/homeroom-tracking' },
    { key: 'assignments11', icon: BookOpen, roles: [...management, ...academic, ...subject, ...homeroom], to: '/teaching-assignments', permission: ['CLASSES_READ','CLASSES_SCOPED'] },
    { key: 'childProfiles', icon: UsersRound, roles: guardian, to: '/guardians/me/students', permission: 'GUARDIANS_SELF' },
    { key: 'approval', icon: ClipboardCheck, roles: management, to: '/schedule-requests/approval', permission: 'SCHEDULE_REQUEST_APPROVE' },
    { key: 'scheduleReview13', icon: ClipboardCheck, roles: academic, to: '/schedule-requests/review', permission: ['SCHEDULE_REQUEST_REVIEW','SCHEDULE_REQUEST_PUBLISH'] },
    { key: 'reports', icon: BarChart3, roles: management, to: '/management-reports' },
    { key: 'reportsAcademic', icon: BarChart3, roles: academic },
    { key: 'documents23', icon: LibraryBig, roles: everyone, to: '/documents' },
    { key: 'leaveRequests23', icon: ClipboardList, roles: [...academic, ...student, ...guardian], to: '/leave-requests' },
  ] },
  { group: 'learningGroup', items: [
    { key: 'teachingSchedule', icon: CalendarClock, roles: [...subject, ...homeroom], to: '/timetables', permission: 'CLASSES_SCOPED' },
    { key: 'scheduleRegistration', icon: CalendarDays, roles: subject, to: '/schedule-requests', permission: 'SCHEDULE_REQUEST_OWN' },
    { key: 'studySchedule', icon: CalendarDays, roles: [...student, ...guardian], to: '/timetables', permission: 'CLASSES_SELF' },
    { key: 'timetable', icon: CalendarClock, roles: [...management, ...academic], to: '/timetables', permission: 'CLASSES_READ' },
    { key: 'lessonPeriods12', icon: CalendarClock, roles: [...management, ...academic], to: '/lesson-periods', permission: 'CLASSES_READ' },
    { key: 'attendance', icon: ListChecks, roles: everyone, to: '/attendance' },
    { key: 'grades', icon: NotebookPen, roles: staff, to: '/gradebook' },
    { key: 'results', icon: BookOpenCheck, roles: [...management, ...academic, ...homeroom] },
    { key: 'publishedResults', icon: BookOpenCheck, roles: [...student, ...guardian], to: '/learning-results' },
    { key: 'gradeClosure', icon: ClipboardList, roles: [...academic, ...management], to: '/grade-workflows' },
    { key: 'comments', icon: BookOpen, roles: guardian },
    { key: 'learningStats', icon: ChartNoAxesCombined, roles: [...subject, ...homeroom] },
    { key: 'rewards', icon: Award, roles: [...student, ...guardian] },
  ] },
  { group: 'accountGroup', items: [
    { key: 'myTeacherProfile', icon: UserRound, roles: [...subject, ...homeroom], to: '/teachers/me', permission: 'TEACHERS_SELF' },
    { key: 'myStudentProfile', icon: UserRound, roles: student, to: '/students/me', permission: 'STUDENTS_SELF' },
    { key: 'myGuardianProfile', icon: UserRound, roles: guardian, to: '/guardians/me', permission: 'GUARDIANS_SELF' },
    { key: 'profile', icon: UserRound, roles: everyone },
    { key: 'settings', icon: Settings, roles: everyone, to: '/account/security' },
  ] },
];

export function navigationFor(roleCodes, selectedRole, permissions = []) {
  const visibleRoles = selectedRole && roleCodes.includes(selectedRole) ? [selectedRole] : roleCodes;
  return navigation
    .map(group => ({ ...group, items: group.items.filter(item =>
      !(item.key === 'reportsAcademic' && visibleRoles.includes('MANAGEMENT')) && item.roles.some(role => visibleRoles.includes(role)) && (!item.permission || (Array.isArray(item.permission) ? item.permission.some(p => permissions.includes(p)) : permissions.includes(item.permission)))) }))
    .filter(group => group.items.length);
}
