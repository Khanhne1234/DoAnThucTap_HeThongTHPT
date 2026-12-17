import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { roomText } from '../../features/rooms/translations.js';

export default function Breadcrumb() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const security = pathname.startsWith('/account/security');
  const attendance = pathname === '/attendance' ? 'attendance15.title' : pathname.startsWith('/attendance/lessons/') ? 'attendance15.register' : null;
  const gradebook = pathname === '/gradebook' || pathname.startsWith('/gradebook/') ? 'grades16.title' : null;
  const gradeWorkflow = pathname === '/grade-workflows' || pathname.startsWith('/grade-workflows/') ? 'grades19.title' : null;
  const learningResults = pathname === '/learning-results' ? 'grades20.title' : null;
  const homeroom = pathname === '/homeroom-tracking' ? 'homeroom21.title' : null;
  const report = pathname === '/management-reports' ? 'reports22.title' : null;
  const documents = pathname === '/documents' ? 'docs23.title' : pathname === '/leave-requests' ? 'docs23.leaveTitle' : null;
  const timetable = pathname === '/timetables' ? 'timetable12.title' : pathname === '/lesson-periods' ? 'timetable12.periods' : null;
  const schedule = pathname === '/schedule-requests/review' ? 'schedule13.reviewTitle' : pathname === '/schedule-requests/approval' ? 'schedule13.approvalTitle' : pathname.startsWith('/schedule-requests/') ? 'schedule13.detail' : pathname === '/schedule-requests' ? 'schedule13.title' : null;
  const resource = pathname.match(/^\/catalog\/(academic-years|subjects|rooms)$/)?.[1];
  const roomUsage = /^\/catalog\/rooms\/[1-9][0-9]*\/usage$/.test(pathname);
  const teachers = pathname === '/teachers' || pathname.startsWith('/teachers/');
  const profiles = pathname.startsWith('/students') ? (pathname === '/students/me' ? 'profiles.studentSelf' : 'profiles.students') : pathname === '/guardians/me/students' ? 'profiles.children' : pathname.startsWith('/guardians') ? (pathname === '/guardians/me' ? 'profiles.guardianSelf' : 'profiles.guardians') : null;
  const classes = pathname.startsWith('/classes') ? 'classes11.title' : pathname.startsWith('/grade-levels') ? 'classes11.grade' : pathname.startsWith('/enrollments') ? 'classes11.enroll' : pathname.startsWith('/teaching-assignments') ? 'classes11.assignments' : pathname.startsWith('/my-classes') ? 'classes11.myClasses' : null;
  return <nav className="dashboard-breadcrumb" aria-label={t('dashboardNav.breadcrumb')}>
    <Link to="/dashboard">{t('dashboardNav.dashboard')}</Link><span aria-hidden="true">›</span>
    <strong aria-current="page">{roomUsage ? roomText(i18n, 'title') : t(documents || report || homeroom || learningResults || gradeWorkflow || gradebook || attendance || schedule || timetable || classes || profiles || (teachers ? (pathname === '/teachers/me' ? 'teachers.myProfile' : 'teachers.title') : resource ? 'catalog.resource.' + resource : security ? 'dashboardNav.security' : 'dashboard.overview'))}</strong>
  </nav>;
}
