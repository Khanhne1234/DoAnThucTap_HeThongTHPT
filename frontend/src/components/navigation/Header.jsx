import { Bell, Globe2, Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../LanguageSwitcher.jsx';
import Breadcrumb from './Breadcrumb.jsx';
import RoleSwitcher from './RoleSwitcher.jsx';
import UserMenu from './UserMenu.jsx';

export default function Header({ user, selectedRole, onOpenMenu }) {
  const { t } = useTranslation();
  return <header className="dashboard-header">
    <button type="button" className="dashboard-menu-button" onClick={onOpenMenu} aria-label={t('dashboardNav.openMenu')}><Menu size={21} /></button>
    <div className="dashboard-mobile-brand"><img src="/branding/school-logo.png" alt="" /><span><strong>{t('dashboardNav.school')}</strong><small>{t('dashboardNav.brand')}</small></span></div>
    <div className="dashboard-heading"><Breadcrumb /></div>
    <div className="dashboard-header-actions">
      <RoleSwitcher roles={user.roles} selectedRole={selectedRole} />
      <details className="dashboard-notifications" onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.open = false; }}>
        <summary aria-label={t('dashboardNav.notifications')}><Bell size={20} strokeWidth={1.5} aria-hidden="true" /></summary>
        <p role="status">{t('dashboardNav.noNotifications')}</p>
      </details>
      <div className="dashboard-language"><Globe2 size={18} strokeWidth={1.5} aria-hidden="true" /><LanguageSwitcher /></div>
      <UserMenu user={user} selectedRole={selectedRole} />
    </div>
  </header>;
}
