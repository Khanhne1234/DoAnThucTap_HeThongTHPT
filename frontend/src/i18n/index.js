import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import vi from './locales/vi.json';
import en from './locales/en.json';
import { vi as profilesVi, en as profilesEn } from '../features/profiles/translations.js';
import { vi as classesVi, en as classesEn } from '../features/classes/translations.js';
import { vi as timetableVi, en as timetableEn } from '../features/timetable/translations.js';
import { vi as scheduleVi, en as scheduleEn } from '../features/schedule-requests/translations.js';

let initialLanguage = 'vi';
try {
  const saved = localStorage.getItem('thpt.language');
  if (saved === 'en' || saved === 'vi') initialLanguage = saved;
} catch {
  // Language selection still works when storage is unavailable.
}

i18n.use(initReactI18next).init({
  resources: { vi: { translation: { ...vi, profiles: profilesVi, classes11: classesVi, timetable12: timetableVi, schedule13:scheduleVi } }, en: { translation: { ...en, profiles: profilesEn, classes11: classesEn, timetable12: timetableEn, schedule13:scheduleEn } } },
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
