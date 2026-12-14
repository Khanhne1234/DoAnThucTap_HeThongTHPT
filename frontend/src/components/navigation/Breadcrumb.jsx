import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function Breadcrumb() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const security = pathname.startsWith('/account/security');
  return <nav className="dashboard-breadcrumb" aria-label={t('dashboardNav.breadcrumb')}>
    <Link to="/dashboard">{t('dashboardNav.dashboard')}</Link><span aria-hidden="true">›</span>
    <strong aria-current="page">{t(security ? 'dashboardNav.security' : 'dashboard.overview')}</strong>
  </nav>;
}
