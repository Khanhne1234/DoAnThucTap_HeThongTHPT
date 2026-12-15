import { ChevronLeft, ChevronRight } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { navigationFor } from '../../config/navigation.js';
import { useCatalogPermissions } from '../../features/catalogs/CatalogContext.jsx';
import { useTeacherPermissions } from '../../features/teachers/TeacherContext.jsx';
import { useProfilePermissions } from '../../features/profiles/ProfileContext.jsx';
import { useClassPermissions } from '../../features/classes/ClassContext.jsx';
import { useScheduleRequestPermissions } from '../../features/schedule-requests/ScheduleRequestContext.jsx';

export default function Sidebar({ roleCodes, selectedRole, collapsed, onToggle, onNavigate, mobile = false }) {
  const { t } = useTranslation();
  const { permissions } = useCatalogPermissions();
  const teacherPermissions = useTeacherPermissions();
  const profilePermissions = useProfilePermissions();
  const classPermissions = useClassPermissions();
  const schedulePermissions = useScheduleRequestPermissions();
  return <aside className={`school-sidebar${collapsed && !mobile ? ' is-collapsed' : ''}`} aria-label={t('dashboardNav.navigation')}>
    <div className="sidebar-brand">
      <img src="/branding/school-logo.png" alt={t('common.logo')} />
      {(!collapsed || mobile) && <div><strong>{t('dashboardNav.school')}</strong><span>{t('dashboardNav.brand')}</span></div>}
      {!mobile && <button className="sidebar-collapse" type="button" onClick={onToggle}
        title={t(collapsed ? 'dashboardNav.expand' : 'dashboardNav.collapse')}
        aria-label={t(collapsed ? 'dashboardNav.expand' : 'dashboardNav.collapse')}>
        {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
      </button>}
    </div>
    <nav className="sidebar-scroll" aria-label={t('dashboardNav.navigation')}>
      {navigationFor(roleCodes, selectedRole, [...permissions, ...teacherPermissions.permissions, ...profilePermissions.permissions, ...classPermissions.permissions, ...schedulePermissions.permissions]).map(group => <section className="sidebar-group" key={group.group}>
        {(!collapsed || mobile) && <h2>{t('dashboardNav.' + group.group)}</h2>}
        {group.items.map(item => {
          const Icon = item.icon;
          const name = item.key === 'myStudentProfile' ? t('profiles.studentSelf') : item.key === 'myGuardianProfile' ? t('profiles.guardianSelf') : item.key === 'assignments11' ? t('classes11.assignments') : item.key === 'gradeLevels11' ? t('classes11.grade') : item.key === 'lessonPeriods12' ? t('timetable12.periods') : item.key === 'scheduleReview13' ? t('schedule13.reviewTitle') : t('dashboardNav.' + item.key);
          const body = <><Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            {(!collapsed || mobile) && <span>{name}</span>}</>;
          const destination = item.key === 'dashboard' && selectedRole ? '/dashboard/view/' + selectedRole : item.to;
          return destination ? <NavLink key={item.key} end={item.key === 'dashboard' || item.key === 'myGuardianProfile'} to={destination} onClick={onNavigate}
            title={name} className={({isActive}) => 'sidebar-item' + (isActive ? ' is-active' : '')}>{body}</NavLink> :
            <div className="sidebar-item is-disabled" key={item.key} aria-disabled="true"
              title={name + ' — ' + t('dashboardNav.developing')}>
              {body}<span className="visually-hidden">{t('dashboardNav.developing')}</span>
            </div>;
        })}
      </section>)}
    </nav>
  </aside>;
}
