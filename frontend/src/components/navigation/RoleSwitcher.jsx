import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

export default function RoleSwitcher({ roles, selectedRole }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  if (roles.length < 2) return null;
  return <label className="role-switcher">
    <span>{t('dashboardNav.roleView')}</span>
    <select value={selectedRole || 'all'} onChange={event => {
      const value = event.target.value;
      if (value !== 'all' && !roles.some(role => role.code === value)) return;
      // This changes only the view. It never grants roles or changes the session.
      navigate(value === 'all' ? '/dashboard' : '/dashboard/view/' + encodeURIComponent(value));
    }}>
      <option value="all">{t('dashboardNav.allRoles')}</option>
      {roles.map(role => <option key={role.code} value={role.code}>{t('roles.' + role.code, { defaultValue: role.name })}</option>)}
    </select>
  </label>;
}
