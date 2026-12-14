import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import vi from './locales/vi.json';
import en from './locales/en.json';

let initialLanguage = 'vi';
try {
  const saved = localStorage.getItem('thpt.language');
  if (saved === 'en' || saved === 'vi') initialLanguage = saved;
} catch {
  // Language selection still works when storage is unavailable.
}

i18n.use(initReactI18next).init({
  resources: { vi: { translation: vi }, en: { translation: en } },
  lng: initialLanguage,
  fallbackLng: 'vi',
  interpolation: { escapeValue: false },
});

function applyLanguage(language) {
  document.documentElement.lang = language;
  try { localStorage.setItem('thpt.language', language); } catch { /* Storage is optional. */ }
}
applyLanguage(initialLanguage);
i18n.on('languageChanged', applyLanguage);
export default i18n;
