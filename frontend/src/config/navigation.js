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
    { key: 'students', icon: UsersRound, roles: [...management, ...academic, ...subject, ...homeroom] },
    { key: 'teachers', icon: GraduationCap, roles: [...management, ...academic] },
    { key: 'guardians', icon: HeartHandshake, roles: academic },
    { key: 'schoolYear', icon: CalendarDays, roles: academic },
    { key: 'classes', icon: School, roles: [...management, ...academic] },
    { key: 'classPlacement', icon: UserRoundCheck, roles: academic },
    { key: 'subjects', icon: LibraryBig, roles: academic },
    { key: 'rooms', icon: DoorOpen, roles: [...academic, ...student, ...guardian] },
    { key: 'myClasses', icon: School, roles: homeroom },
    { key: 'childProfiles', icon: UsersRound, roles: guardian },
    { key: 'approval', icon: ClipboardCheck, roles: management },
    { key: 'reports', icon: BarChart3, roles: [...management, ...academic] },
  ] },
  { group: 'learningGroup', items: [
    { key: 'teachingSchedule', icon: CalendarClock, roles: [...subject, ...homeroom] },
    { key: 'scheduleRegistration', icon: CalendarDays, roles: subject },
    { key: 'studySchedule', icon: CalendarDays, roles: [...student, ...guardian] },
    { key: 'timetable', icon: CalendarClock, roles: [...academic, ...student, ...guardian] },
    { key: 'attendance', icon: ListChecks, roles: [...subject, ...homeroom, ...student, ...guardian] },
    { key: 'grades', icon: NotebookPen, roles: subject },
    { key: 'results', icon: BookOpenCheck, roles: [...management, ...academic, ...homeroom, ...student, ...guardian] },
    { key: 'gradeClosure', icon: ClipboardList, roles: academic },
    { key: 'comments', icon: BookOpen, roles: [...subject, ...homeroom, ...guardian] },
    { key: 'learningStats', icon: ChartNoAxesCombined, roles: [...subject, ...homeroom] },
    { key: 'rewards', icon: Award, roles: [...student, ...guardian] },
  ] },
  { group: 'accountGroup', items: [
    { key: 'profile', icon: UserRound, roles: everyone },
    { key: 'settings', icon: Settings, roles: everyone, to: '/account/security' },
  ] },
];

export function navigationFor(roleCodes, selectedRole) {
  const visibleRoles = selectedRole && roleCodes.includes(selectedRole) ? [selectedRole] : roleCodes;
  return navigation
    .map(group => ({ ...group, items: group.items.filter(item => item.roles.some(role => visibleRoles.includes(role))) }))
    .filter(group => group.items.length);
}
