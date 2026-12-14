import { BookOpen, BookOpenCheck, CalendarDays, ChartNoAxesCombined, ClipboardCheck, ClipboardList, Clock3, DoorOpen, FileCheck2, GraduationCap, MessageSquareText, School, ShieldCheck, UserRound, Users, Bell } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthProvider.jsx';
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
    shortcuts: ['teachingRegistration', 'attendance', 'grades'],
  },
  HOMEROOM_TEACHER: {
    metrics: ['todayTeaching', 'responsibleClasses', 'attendedClasses', 'gradebooks'],
    columns: ['period', 'subject', 'classroom', 'room', 'status'],
    shortcuts: ['studentRecords', 'attendance', 'remarks'],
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
  const layout = useOutletContext();
  const roles = user.roles.map(role => role.code);
  // The selected role only changes the view; it cannot grant privileges.
  const selectedRole = activeRole ?? layout?.activeRole;
  const visibleRoles = selectedRole && roles.includes(selectedRole) ? [selectedRole] : roles;
  const primaryRole = visibleRoles.find(role => roleViews[role]);
  const view = roleViews[primaryRole];
  const shortcuts = [...new Set(visibleRoles.flatMap(role => roleViews[role]?.shortcuts || []))].slice(0, 3);

  return (
    <div className="dashboard-page dashboard-v1">
      <header className="dashboard-v1-intro">
        <div>
          <h1>{['MANAGEMENT', 'ACADEMIC_AFFAIRS', 'GUARDIAN'].includes(primaryRole)
            ? t('dashboardV1.heading.' + primaryRole) : t('dashboard.greeting', { name: user.name })}</h1>
          <p>{primaryRole ? t('dashboardV1.intro.' + primaryRole) : t('dashboard.intro')}</p>
        </div>
        <div className="dashboard-v1-filters">
          <label>
            <span>{t('dashboardV1.schoolYear')}</span>
            <select disabled aria-label={t('dashboardV1.schoolYear')}>
              <option>{t('dashboardV1.unavailable')}</option>
            </select>
          </label>
          <label>
            <span>{t('dashboardV1.semester')}</span>
            <select disabled aria-label={t('dashboardV1.semester')}>
              <option>{t('dashboardV1.unavailable')}</option>
            </select>
          </label>
        </div>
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

      {view && <>
        <section className="dashboard-v1-metrics" aria-label={t('dashboard.overview')}>
          {view.metrics.map((metric, index) => {
            const Icon = metricIcons[metric];
            return <article className="dashboard-v1-metric" key={metric}>
              <div className={'dashboard-v1-metric-icon metric-tone-' + index}>
                <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="dashboard-v1-metric-body">
                <h2>{t('dashboardV1.metrics.' + metric)}</h2>
                <strong aria-label={t('dashboardV1.unavailable')}>—</strong>
              </div>
              <p>{t('dashboardV1.unavailable')}</p>
            </article>;
          })}
        </section>

        <div className="dashboard-v1-columns">
          <section className="dashboard-v1-panel dashboard-v1-table-panel" aria-labelledby="dashboard-table-title">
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
          </section>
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
            return <div className="dashboard-v1-quick-item" key={domain}>
              <span className="dashboard-v1-quick-icon"><Icon size={20} strokeWidth={1.5} aria-hidden="true" /></span>
              <div><h3>{t('dashboard.domains.' + domain)}</h3><p>{t('dashboardV1.unavailable')}</p></div>
            </div>;
          })}
        </div>
      </section>}
    </div>
  );
}
