import { Suspense, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useMatch, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../features/auth/AuthProvider.jsx';
import Sidebar from '../components/navigation/Sidebar.jsx';
import MobileSidebar from '../components/navigation/MobileSidebar.jsx';
import Header from '../components/navigation/Header.jsx';
import MobileBottomNav from '../components/navigation/MobileBottomNav.jsx';
import '../styles/dashboard.css';

export default function AppLayout() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(null);
  const role = useMatch('/dashboard/view/:role')?.params.role;
  const roleCodes = user.roles.map(item => item.code);
  const selectedRole = roleCodes.includes(role) ? role : null;
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('thpt.sidebar.collapsed') === 'true'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    // Leave in-page filters, anchors and browser history restoration alone.
    if (!hash && navigationType !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash, navigationType]);
  function toggle() {
    setCollapsed(current => {
      try { localStorage.setItem('thpt.sidebar.collapsed', String(!current)); } catch { /* Optional preference. */ }
      return !current;
    });
  }
  return <div className={'dashboard-shell' + (collapsed ? ' sidebar-collapsed' : '')}>
    <a className="dashboard-skip" href="#dashboard-main">{t('dashboardNav.skipToContent')}</a>
    <div className="dashboard-desktop-sidebar"><Sidebar roleCodes={roleCodes} selectedRole={selectedRole} collapsed={collapsed} /></div>
    <MobileSidebar open={mobileOpen} onClose={closeMobile} roleCodes={roleCodes} selectedRole={selectedRole} />
    <div className="dashboard-workspace">
      <Header user={user} selectedRole={selectedRole} onOpenMenu={() => {
        if (window.matchMedia('(max-width: 991px)').matches) setMobileOpen(true);
        else toggle();
      }} />
      <main id="dashboard-main" className="dashboard-main" tabIndex="-1">
        <Suspense fallback={<p role="status">{t('common.loading')}</p>}>
          <Outlet context={{ selectedRole, activeRole: selectedRole, roleCodes }} />
        </Suspense>
      </main>
      <MobileBottomNav roleCodes={roleCodes} selectedRole={selectedRole} />
    </div>
  </div>;
}
