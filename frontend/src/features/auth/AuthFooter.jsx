import { useTranslation } from 'react-i18next';

export default function AuthFooter() {
  const { t } = useTranslation();
  return <footer className="auth-footer">© {new Date().getFullYear()} {t('common.system')}</footer>;
}
