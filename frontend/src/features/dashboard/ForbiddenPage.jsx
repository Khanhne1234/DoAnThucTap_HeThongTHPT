import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './dashboard-pages.css';

export default function ForbiddenPage() {
  const { t } = useTranslation();
  return <section className="dashboard-error" aria-labelledby="forbidden-heading">
    <ShieldAlert size={28} strokeWidth={1.5} aria-hidden="true" />
    <h1 id="forbidden-heading">{t('dashboard.forbiddenTitle')}</h1>
    <p>{t('dashboard.forbiddenDescription')}</p>
    <Link to="/dashboard">{t('dashboard.returnHome')}</Link>
  </section>;
}
