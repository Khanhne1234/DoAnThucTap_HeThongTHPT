import { useEffect, useState } from 'react';
import { BookOpen, BookOpenCheck, CalendarDays, ChartNoAxesCombined, ClipboardCheck, ClipboardList, Clock3, DoorOpen, FileCheck2, GraduationCap, MessageSquareText, School, ShieldCheck, UserRound, Users, Bell } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthProvider.jsx';
import AcademicFilters from '../catalogs/AcademicFilters.jsx';
import { useTeacherPermissions } from '../teachers/TeacherContext.jsx';
import { useProfilePermissions } from '../profiles/ProfileContext.jsx';
import { useClassPermissions } from '../classes/ClassContext.jsx';
import { authRequest } from '../../api/auth.js';
import TimetableSummary from '../timetable/TimetableSummary.jsx';
import { ScheduleRequestSummary } from '../schedule-requests/ScheduleRequestSummary.jsx';
import AttendanceSummary from '../attendance/AttendanceSummary.jsx';
import GradeWorkflowSummary from '../grades/GradeWorkflowSummary.jsx';
import './dashboard-pages.css';

const domainIcons = {
  students: Users,
  teachers: UserRound,
  classes: School,
  attendance: ClipboardCheck,
  approvals: FileCheck2,
  reports: ChartNoAxesCombined,
  timetable: CalendarDays,
  teachingSchedule: CalendarDays,
  teachingRegistration: ClipboardList,
  studentRecords: Users,
  grades: BookOpenCheck,
  remarks: MessageSquareText,
  studentSchedule: CalendarDays,
  studentClass: School,
  nextLesson: Clock3,
  studentResults: BookOpen,
  children: Users,
  childAttendance: ClipboardCheck,
  childResults: BookOpen,
  announcements: Bell,
  academics: GraduationCap,
  rooms: DoorOpen,
};

const roleViews = {
  MANAGEMENT: {
    metrics: ['students', 'teachers', 'attendance', 'pendingApprovals'],
    columns: ['code', 'content', 'owner', 'priority', 'status'],
    shortcuts: ['reports', 'approvals', 'attendance'],
  },
  ACADEMIC_AFFAIRS: {
    metrics: ['students', 'teachers', 'classes', 'incompleteRecords'],
    columns: ['code', 'content', 'owner', 'priority', 'status'],
    shortcuts: ['students', 'classes', 'timetable'],
  },
  SUBJECT_TEACHER: {
    metrics: ['todayTeaching', 'responsibleClasses', 'attendedClasses', 'gradebooks'],
    columns: ['period', 'subject', 'classroom', 'room', 'status'],
    shortcuts: ['teachingSchedule', 'attendance', 'grades'],
  },
  HOMEROOM_TEACHER: {
    metrics: ['todayTeaching', 'responsibleClasses', 'attendedClasses', 'gradebooks'],
    columns: ['period', 'subject', 'classroom', 'room', 'status'],
    shortcuts: ['teachingSchedule', 'studentRecords', 'attendance'],
  },
  STUDENT: {
    metrics: ['todayLessons', 'learningResults', 'attendance', 'notifications'],
    columns: ['period', 'subject', 'teacher', 'room', 'status'],
    shortcuts: ['studentSchedule', 'rooms', 'studentResults'],
  },
  GUARDIAN: {
    metrics: ['todayLessons', 'learningResults', 'attendance', 'notifications'],
    columns: ['period', 'subject', 'teacher', 'room', 'status'],
    shortcuts: ['studentSchedule', 'childResults', 'childAttendance'],
  },
};

const metricIcons = {
  todayLessons: CalendarDays,
  learningResults: BookOpen,
  attendance: ClipboardCheck,
  notifications: Bell,
  todayTeaching: CalendarDays,
  responsibleClasses: School,
  attendedClasses: ClipboardCheck,
  gradebooks: BookOpenCheck,
  students: Users,
  teachers: UserRound,
  classes: School,
  incompleteRecords: ClipboardList,
  pendingApprovals: FileCheck2,
};

export default function DashboardHome({ activeRole = null }) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { canRead: canReadTeachers } = useTeacherPermissions();
  const profilePermissions = useProfilePermissions();
  const classPermissions = useClassPermissions();
  const [teacherCount, setTeacherCount] = useState(null);
  const [studentStats, setStudentStats] = useState(null);
  const [schoolProfile, setSchoolProfile] = useState(null);
  const [children, setChildren] = useState([]);
  const [homerooms, setHomerooms] = useState(null);
  const [classStats, setClassStats] = useState(null);
  const [classTeachers, setClassTeachers] = useState(null);
  const [teachingClasses, setTeachingClasses] = useState(null);
  const [todaySchedule, setTodaySchedule] = useState(null);
  const [attendanceTotals, setAttendanceTotals] = useState(null);
  const layout = useOutletContext();
  const roles = user.roles.map(role => role.code);
  // The selected role only changes the view; it cannot grant privileges.
  const selectedRole = activeRole ?? layout?.activeRole;
  const visibleRoles = selectedRole && roles.includes(selectedRole) ? [selectedRole] : roles;
  const primaryRole = visibleRoles.find(role => roleViews[role]);
  useEffect(() => { const ctrl=new AbortController();setClassStats(null);setTeachingClasses(null);
    if(classPermissions.read && ['MANAGEMENT','ACADEMIC_AFFAIRS'].includes(primaryRole)) authRequest('/api/classes/statistics',{signal:ctrl.signal}).then(setClassStats).catch(()=>{});
    if(classPermissions.scoped && primaryRole==='SUBJECT_TEACHER') authRequest('/api/teachers/me/classes',{signal:ctrl.signal}).then(d=>setTeachingClasses(d.items||[])).catch(()=>{});
    return()=>ctrl.abort();
  },[classPermissions.read,classPermissions.scoped,primaryRole]);
  useEffect(()=>{const ctrl=new AbortController();setClassTeachers(null);if(primaryRole==='STUDENT'&&schoolProfile?.class_id)authRequest('/api/classes/'+schoolProfile.class_id+'/teachers',{signal:ctrl.signal}).then(d=>setClassTeachers(d.items||[])).catch(()=>{});return()=>ctrl.abort();},[primaryRole,schoolProfile?.class_id]);
  useEffect(() => {
    if (!canReadTeachers || !['MANAGEMENT', 'ACADEMIC_AFFAIRS'].includes(primaryRole)) { setTeacherCount(null); return; }
    const controller = new AbortController();
    authRequest('/api/teachers/statistics', { signal: controller.signal }).then(data => setTeacherCount(data.total)).catch(() => { if (!controller.signal.aborted) setTeacherCount(null); });
    return () => controller.abort();
  }, [canReadTeachers, primaryRole]);
  useEffect(() => {
    const ctrl = new AbortController(); setStudentStats(null); setSchoolProfile(null); setChildren([]); setHomerooms(null);
    if (profilePermissions.studentRead && ['MANAGEMENT','ACADEMIC_AFFAIRS'].includes(primaryRole)) {
      authRequest('/api/students/statistics', { signal: ctrl.signal }).then(setStudentStats).catch(() => {});
    }
    if (profilePermissions.studentSelf && primaryRole === 'STUDENT') {
      authRequest('/api/students/me', { signal: ctrl.signal }).then(data => setSchoolProfile(data.item)).catch(() => {});
    }
    if (profilePermissions.guardianSelf && primaryRole === 'GUARDIAN') {
      authRequest('/api/guardians/me', { signal: ctrl.signal }).then(data => setSchoolProfile(data.item)).catch(() => {});
      authRequest('/api/guardians/me/students', { signal: ctrl.signal }).then(data => setChildren(data.items || [])).catch(() => {});
    }
    if (profilePermissions.studentScoped && primaryRole === 'HOMEROOM_TEACHER') {
      authRequest('/api/profiles/homeroom-classes', { signal: ctrl.signal }).then(data => setHomerooms(data.items || [])).catch(() => {});
    }
    return () => ctrl.abort();
  }, [profilePermissions.studentRead, profilePermissions.studentSelf, profilePermissions.guardianSelf, profilePermissions.studentScoped, primaryRole]);
  const view = roleViews[primaryRole];
  const shortcuts = [...new Set(visibleRoles.flatMap(role => roleViews[role]?.shortcuts || []))].slice(0, 3);

  return (
    <div className="dashboard-page dashboard-v1">
      <header className="dashboard-v1-intro">
        <div>
          <h1>{['MANAGEMENT', 'ACADEMIC_AFFAIRS', 'GUARDIAN'].includes(primaryRole)
            ? t('dashboardV1.heading.' + primaryRole) : t('dashboard.greeting', { name: schoolProfile?.full_name || user.name })}</h1>
          <p>{primaryRole ? t('dashboardV1.intro.' + primaryRole) : t('dashboard.intro')}</p>
        </div>
        <AcademicFilters />
      </header>

      <section className="dashboard-v1-banner" aria-labelledby="dashboard-welcome-heading">
        <div>
          <p className="dashboard-v1-banner-role">
            {primaryRole ? t('roles.' + primaryRole) : t('dashboard.noRoles')}
          </p>
          <h2 id="dashboard-welcome-heading">
            {primaryRole ? t('dashboardV1.bannerTitle.' + primaryRole) : t('dashboard.noRoles')}
          </h2>
          <p>{t('dashboardV1.bannerDescription')}</p>
        </div>
        <span className="dashboard-v1-banner-status">{t('dashboardV1.unavailable')}</span>
      </section>

      {schoolProfile && <section className="catalog-panel dashboard-profile-panel"><div className="dashboard-profile-heading"><div><h2>{t(primaryRole === 'STUDENT' ? 'profiles.studentSelf' : 'profiles.guardianSelf')}</h2><p><strong>{schoolProfile.full_name}</strong> · {schoolProfile.code}{schoolProfile.class_name ? ' · ' + schoolProfile.class_name : ''}{schoolProfile.year_name ? ' · ' + schoolProfile.year_name : ''}{schoolProfile.homeroom_teacher ? ' · ' + schoolProfile.homeroom_teacher : ''}</p></div><Link className="dashboard-profile-link" to={primaryRole === 'STUDENT' ? '/students/me' : '/guardians/me'}>{t('profiles.openProfile')} <span aria-hidden="true">›</span></Link></div>
        {primaryRole==='STUDENT'&&classTeachers&&<div className="dashboard-profile-children"><h3>{t('classes11.teaching')}</h3>{classTeachers.length?<ul>{classTeachers.map(a=><li key={a.id}><span>{a.subject_name} · {a.teacher_name}</span></li>)}</ul>:<p>{t('classes11.empty')}</p>}</div>}
        {primaryRole === 'GUARDIAN' && <div className="dashboard-profile-children"><div className="dashboard-profile-heading"><h3>{t('profiles.linkedChildren')}</h3><Link className="dashboard-profile-link" to="/guardians/me/students">{t('profiles.children')} <span aria-hidden="true">›</span></Link></div>{children.length ? <ul>{children.map(child => <li key={child.id}><Link to={'/students/' + child.id}>{child.full_name}</Link><span>{child.code}{child.class_name ? ' · ' + child.class_name : ''}</span></li>)}</ul> : <p>{t('profiles.noChildren')}</p>}</div>}
      </section>}
      {homerooms && <section className="catalog-panel dashboard-profile-panel"><div className="dashboard-profile-heading"><h2>{t('profiles.myClass')}</h2><Link className="dashboard-profile-link" to="/homeroom-tracking">{t('classes11.view')}</Link></div>{homerooms.length ? <ul className="dashboard-homerooms">{homerooms.map(c => <li key={c.id}><Link to={'/homeroom-tracking?class_id='+c.id}>{c.name}</Link><span>{t('profiles.classCount',{total:c.student_count})}</span></li>)}</ul> : <p>{t('profiles.empty')}</p>}</section>}
      {teachingClasses&&<section className="catalog-panel dashboard-profile-panel"><div className="dashboard-profile-heading"><h2>{t('classes11.myClasses')}</h2><Link className="dashboard-profile-link" to="/my-classes">{t('classes11.view')}</Link></div>{teachingClasses.length?<ul className="dashboard-homerooms">{teachingClasses.map(c=><li key={c.id}><Link to={'/classes/'+c.id}>{c.name||c.code}</Link><span>{t('profiles.classCount',{total:c.student_count})}</span></li>)}</ul>:<p>{t('classes11.empty')}</p>}</section>}
      {primaryRole && <section className="catalog-panel dashboard-profile-panel"><div className="dashboard-profile-heading"><h2>{t('docs23.title')}</h2><Link className="dashboard-profile-link" to="/documents">{t('docs23.open')} <span aria-hidden="true">›</span></Link></div>{['STUDENT','GUARDIAN'].includes(primaryRole)&&<div className="class-actions"><Link to="/leave-requests">{t('docs23.leaveLink')}</Link> · <Link to="/leave-requests?view=sent">{t('docs23.sentLink')}</Link></div>}{primaryRole==='ACADEMIC_AFFAIRS'&&<div className="class-actions"><Link to="/documents">{t('docs23.manage')}</Link> · <Link to="/leave-requests">{t('docs23.inbox')}</Link></div>}</section>}

      {view && <>
        <section className="dashboard-v1-metrics" aria-label={t('dashboard.overview')}>
          {view.metrics.map((metric, index) => {
            const Icon = metricIcons[metric];
            const attendanceMetric = ['attendance', 'attendedClasses'].includes(metric);
            const countAvailable = (attendanceMetric && attendanceTotals !== null) || (['todayLessons','todayTeaching'].includes(metric) && todaySchedule !== null) || (metric === 'teachers' && teacherCount !== null) || (metric === 'students' && studentStats !== null) || (metric === 'classes' && classStats !== null) || (metric === 'responsibleClasses' && (homerooms !== null || teachingClasses !== null));
            const value = attendanceMetric ? attendanceTotals?.lessons_recorded : ['todayLessons','todayTeaching'].includes(metric) ? todaySchedule?.length : metric === 'teachers' ? teacherCount : metric === 'classes' ? classStats?.total : metric === 'responsibleClasses' ? (homerooms||teachingClasses)?.length : studentStats?.total;
            return <article className="dashboard-v1-metric" key={metric}>
              <div className={'dashboard-v1-metric-icon metric-tone-' + index}>
                <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="dashboard-v1-metric-body">
                <h2>{t(attendanceMetric ? 'attendance15.recorded' : 'dashboardV1.metrics.' + metric)}</h2>
                <strong aria-label={countAvailable ? undefined : t('dashboardV1.unavailable')}>{countAvailable ? value : '—'}</strong>
              </div>
              <p>{t(countAvailable ? 'profiles.live' : 'dashboardV1.unavailable')}</p>
            </article>;
          })}
        </section>
        {classStats && <section className="catalog-panel dashboard-profile-panel"><div className="dashboard-profile-heading"><h2>{t('classes11.title')}</h2><Link className="dashboard-profile-link" to="/classes">{t('classes11.view')}</Link></div><p>{t('classes11.total')}: {classStats.total} · {t('classes11.active')}: {classStats.active} · {t('classes11.enrolled')}: {classStats.enrolled} · {t('classes11.unassigned')}: {classStats.eligible_unassigned} · {t('classes11.withoutHomeroom')}: {classStats.without_homeroom}</p>{classPermissions.write&&<div className="class-actions"><Link to="/enrollments">{t('classes11.enroll')}</Link> · <Link to="/teaching-assignments">{t('classes11.assignments')}</Link></div>}</section>}
        {studentStats && <section className="catalog-panel teacher-detail-section" style={{marginBottom:'24px'}}><h2>{t('profiles.statusSummary')}</h2><p>{t('profiles.options.active')}: {studentStats.active ?? 0} · {t('profiles.options.reserved')}: {studentStats.reserved ?? 0} · {t('profiles.other')}: {Number(studentStats.transferred || 0) + Number(studentStats.graduated || 0) + Number(studentStats.inactive || 0)}</p></section>}

        <TimetableSummary role={primaryRole} children={children} onSummary={setTodaySchedule} />
        <AttendanceSummary role={primaryRole} children={children} onTotals={setAttendanceTotals} />
        <ScheduleRequestSummary role={primaryRole} />
        <GradeWorkflowSummary role={primaryRole} />
        <div className="dashboard-v1-columns">
          {['MANAGEMENT','ACADEMIC_AFFAIRS'].includes(primaryRole) && <section className="dashboard-v1-panel dashboard-v1-table-panel" aria-labelledby="dashboard-table-title">
            <div className="dashboard-v1-panel-heading">
              <h2 id="dashboard-table-title">{t('dashboardV1.tableTitle.' + primaryRole)}</h2>
              <p>{t('dashboardV1.tableSubtitle')}</p>
            </div>
            <div className="dashboard-v1-table-scroll">
              <table>
                <thead><tr>{view.columns.map(column =>
                  <th key={column} scope="col">{t('dashboardV1.headers.' + column)}</th>
                )}</tr></thead>
                <tbody><tr><td className="dashboard-v1-empty" colSpan={view.columns.length}>{t('dashboardV1.detailsComingSoon')}</td></tr></tbody>
              </table>
            </div>
          </section>}
          <section className="dashboard-v1-panel dashboard-v1-notifications" aria-labelledby="dashboard-notification-title">
            <div className="dashboard-v1-panel-heading">
              <h2 id="dashboard-notification-title">{t('dashboardV1.notificationTitle')}</h2>
              <p>{t('dashboardV1.notificationSubtitle')}</p>
            </div>
            <div className="dashboard-v1-notification-empty">
              <Bell size={22} strokeWidth={1.5} aria-hidden="true" />
              <p>{t('dashboardV1.detailsComingSoon')}</p>
            </div>
          </section>
        </div>
      </>}

      <section className="dashboard-security-callout" aria-labelledby="dashboard-security-title">
        <div className="dashboard-v1-security-info">
          <span className="dashboard-v1-security-icon"><ShieldCheck size={20} strokeWidth={1.5} aria-hidden="true" /></span>
          <div>
            <h2 id="dashboard-security-title">{t('dashboardV1.securityTitle')}</h2>
            <p>{t('dashboardV1.securityDescription')}</p>
          </div>
        </div>
        <Link to="/account/security">{t('dashboardV1.securityAction')} <span aria-hidden="true">›</span></Link>
      </section>

      {shortcuts.length > 0 && <section className="dashboard-v1-quick" aria-labelledby="dashboard-quick-title">
        <h2 id="dashboard-quick-title">{t('dashboardV1.quickAccess')}</h2>
        <div className="dashboard-v1-quick-grid">
          {shortcuts.map(domain => {
            const Icon = domainIcons[domain];
            const schedule = ['timetable','teachingSchedule','studentSchedule'].includes(domain);
            const attendance = ['attendance','childAttendance'].includes(domain);
            const destination = schedule ? '/timetables' : attendance ? '/attendance' : domain === 'reports' && primaryRole === 'MANAGEMENT' ? '/management-reports' : domain === 'grades' ? '/gradebook' : ['studentResults', 'childResults'].includes(domain) ? '/learning-results' : null;
            const contents = <>
              <span className="dashboard-v1-quick-icon"><Icon size={20} strokeWidth={1.5} aria-hidden="true" /></span>
              <div><h3>{t(domain === 'grades' ? 'grades16.title' : 'dashboard.domains.' + domain)}</h3><p>{t(destination ? 'profiles.live' : 'dashboardV1.unavailable')}</p></div>
            </>;
            return destination ? <Link to={destination} className="dashboard-v1-quick-item" key={domain}>{contents}</Link> : <div className="dashboard-v1-quick-item" key={domain}>{contents}</div>;
          })}
        </div>
      </section>}
    </div>
  );
}
