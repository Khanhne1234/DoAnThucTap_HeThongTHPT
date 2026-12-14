import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === 'en' ? 'en' : 'vi';
  return (
    <div className="language-switcher">
      <span className={language === 'vi' ? 'vietnam-flag' : 'britain-flag'} aria-hidden="true">
        {language === 'vi' && '★'}
      </span>
      <span aria-hidden="true">{language === 'vi' ? 'Tiếng Việt' : 'English'}</span>
      <select aria-label={t('common.language')} value={language} onChange={event => i18n.changeLanguage(event.target.value)}>
        <option value="vi">{language === 'vi' ? '✓ ' : ''}Tiếng Việt</option>
        <option value="en">{language === 'en' ? '✓ ' : ''}English</option>
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </div>
  );
}
