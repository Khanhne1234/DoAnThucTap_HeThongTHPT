import { House, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { navigationFor } from '../../config/navigation.js';
import { useCatalogPermissions } from '../../features/catalogs/CatalogContext.jsx';
import { useTeacherPermissions } from '../../features/teachers/TeacherContext.jsx';
import { useProfilePermissions } from '../../features/profiles/ProfileContext.jsx';
import { useClassPermissions } from '../../features/classes/ClassContext.jsx';
import { scrollCurrentPageToTop } from './scrollCurrentPage.js';

export default function MobileBottomNav({ roleCodes, selectedRole }) {
  const { t } = useTranslation();
  const { permissions } = useCatalogPermissions();
  const teacherPermissions = useTeacherPermissions();
  const profilePermissions = useProfilePermissions();
  const classPermissions = useClassPermissions();
  const home = selectedRole ? '/dashboard/view/' + selectedRole : '/dashboard';
  const allowed = navigationFor(roleCodes, selectedRole, [...permissions, ...teacherPermissions.permissions, ...profilePermissions.permissions, ...classPermissions.permissions]).flatMap(group => group.items);
  const find = keys => keys.map(key => allowed.find(item => item.key === key)).find(Boolean);
  const shortcuts = [
    find(['studySchedule', 'teachingSchedule', 'timetable']),
    find(['results', 'grades', 'reports']),
  ].filter(Boolean);
  return <nav className="mobile-bottom-nav" aria-label={t('dashboardNav.navigation')}
    style={{ gridTemplateColumns: `repeat(${shortcuts.length + 2}, minmax(0, 1fr))` }}>
    <NavLink to={home} end onClick={scrollCurrentPageToTop}><House size={19} strokeWidth={1.5} /><span>{t('dashboardNav.dashboard')}</span></NavLink>
    {shortcuts.map(item => {
      const Icon = item.icon;
      if (item.to) return <NavLink key={item.key} to={item.to} onClick={scrollCurrentPageToTop}><Icon size={19} strokeWidth={1.5} /><span>{t('dashboardNav.' + item.key)}</span></NavLink>;
      return <span key={item.key} className="mobile-bottom-disabled" aria-disabled="true" title={t('dashboardNav.developing')}>
        <Icon size={19} strokeWidth={1.5} /><span>{t('dashboardNav.' + item.key)}</span><span className="visually-hidden">{t('dashboardNav.developing')}</span>
      </span>;
    })}
    <NavLink to="/account/security" onClick={scrollCurrentPageToTop}><UserRound size={19} strokeWidth={1.5} /><span>{t('dashboardNav.settings')}</span></NavLink>
  </nav>;
}
