import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './dashboard-pages.css';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return <section className="dashboard-error" aria-labelledby="not-found-heading">
    <FileQuestion size={28} strokeWidth={1.5} aria-hidden="true" />
    <h1 id="not-found-heading">{t('dashboard.notFoundTitle')}</h1>
    <p>{t('dashboard.notFoundDescription')}</p>
    <Link to="/dashboard">{t('dashboard.returnHome')}</Link>
  </section>;
}
