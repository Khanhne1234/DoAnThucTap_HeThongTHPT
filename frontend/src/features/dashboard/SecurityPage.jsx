import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthProvider.jsx';
import SecurityPanel from '../auth/SecurityPanel.jsx';
import GoogleAccountPanel from '../auth/GoogleAccountPanel.jsx';
import './dashboard-pages.css';

export default function SecurityPage() {
  const { user } = useAuth();
  const { t } = useTranslation();

  return <div className="dashboard-page dashboard-security-page">
    <header className="dashboard-page-header">
      <h1>{t('dashboard.securityTitle')}</h1>
      <p>{t('dashboard.securityIntro')}</p>
      <p className="dashboard-username">{t('auth.username')}: <strong>{user.username}</strong></p>
    </header>
    <SecurityPanel />
    <GoogleAccountPanel />
  </div>;
}
