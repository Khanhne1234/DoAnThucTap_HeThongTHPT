import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../features/auth/AuthProvider.jsx';
import { authErrorKey } from '../../api/auth.js';

export default function UserMenu({ user, selectedRole }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const roles = selectedRole ? user.roles.filter(role => role.code === selectedRole) : user.roles;
  async function signOut() {
    if (busy || !window.dispatchEvent(new Event('auth:beforeLogout', { cancelable: true }))) return;
    setBusy(true);
    setError('');
    try { await logout(); navigate('/login', { replace: true }); }
    catch (failure) { setError(authErrorKey(failure)); setBusy(false); }
  }
  function close(event) {
    const hash = event.currentTarget.hash;
    event.currentTarget.closest('details')?.removeAttribute('open');
    if (hash) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }));
  }
  return <div className="user-menu-wrap">
    <details className="user-menu" onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.open = false; }}>
      <summary aria-label={t('dashboardNav.accountMenu')}>
        <span className="user-avatar" aria-hidden="true"><UserRound size={19} strokeWidth={1.5} /></span>
        <span className="user-menu-identity"><strong>{user.name}</strong><small>{roles.map(role => t('roles.' + role.code, {defaultValue: role.name})).join(' · ')}</small></span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="user-menu-popover">
        <div className="user-menu-header"><strong>{user.name}</strong><small>{user.username}</small></div>
        <Link to="/account/security" onClick={close}><ShieldCheck size={17} />{t('dashboardNav.security')}</Link>
        <Link to="/account/security#google-account-heading" onClick={close}><ShieldCheck size={17} />{t('dashboardNav.google')}</Link>
        <Link to="/account/security#security-heading" onClick={close}><ShieldCheck size={17} />{t('dashboardNav.twoFactor')}</Link>
        <div className="user-menu-unavailable" title={t('dashboardNav.developing')}><UserRound size={17} />{t('dashboardNav.profile')} <small>{t('dashboardNav.developing')}</small></div>
        {error && <p role="alert">{t(error)}</p>}
        <button type="button" onClick={signOut} disabled={busy}><LogOut size={17} />{t(busy ? 'common.signingOut' : 'common.logout')}</button>
      </div>
    </details>
  </div>;
}
