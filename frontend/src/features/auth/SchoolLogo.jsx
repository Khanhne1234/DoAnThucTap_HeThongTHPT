import { useState } from 'react';
import { Image } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function SchoolLogo() {
  const [missing, setMissing] = useState(false);
  const { t } = useTranslation();
  return (
    <div className="school-logo">
      {!missing ? <img src="/branding/school-logo.png" alt={t('common.logo')} onError={() => setMissing(true)} /> :
        <span className="school-logo-placeholder" role="img" aria-label={t('common.logoPlaceholder')}>
          <Image size={20} strokeWidth={1.5} aria-hidden="true" />
          <span>{t('common.logo')}</span>
        </span>}
    </div>
  );
}
