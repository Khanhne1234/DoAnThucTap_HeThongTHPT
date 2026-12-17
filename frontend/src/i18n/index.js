import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import vi from './locales/vi.json';
import en from './locales/en.json';
import { vi as profilesVi, en as profilesEn } from '../features/profiles/translations.js';
import { vi as classesVi, en as classesEn } from '../features/classes/translations.js';
import { vi as timetableVi, en as timetableEn } from '../features/timetable/translations.js';
import { vi as scheduleVi, en as scheduleEn } from '../features/schedule-requests/translations.js';
import { vi as attendanceVi, en as attendanceEn } from '../features/attendance/translations.js';
import { vi as gradesVi, en as gradesEn, workflowVi, workflowEn } from '../features/grades/translations.js';
import { vi as grades18Vi, en as grades18En } from '../features/grades/summaryTranslations.js';
import { vi as grades19Vi, en as grades19En } from '../features/grades/workflowTranslations.js';
import { vi as grades20Vi, en as grades20En } from '../features/learning-results/translations.js';
import { vi as homeroomVi, en as homeroomEn } from '../features/homeroom/translations.js';
import { vi as reportsVi, en as reportsEn } from '../features/management-reports/translations.js';
import { vi as documentsVi, en as documentsEn } from '../features/documents/translations.js';

let initialLanguage = 'vi';
try {
  const saved = localStorage.getItem('thpt.language');
  if (saved === 'en' || saved === 'vi') initialLanguage = saved;
} catch {
  // Language selection still works when storage is unavailable.
}

i18n.use(initReactI18next).init({
  resources: {
    vi: { translation: { ...vi, profiles: profilesVi, classes11: classesVi, timetable12: timetableVi, schedule13: scheduleVi, attendance15: attendanceVi, grades16: gradesVi, grades17: workflowVi, grades18: grades18Vi, grades19: grades19Vi, grades20: grades20Vi, homeroom21: homeroomVi, reports22: reportsVi, docs23: documentsVi } },
    en: { translation: { ...en, profiles: profilesEn, classes11: classesEn, timetable12: timetableEn, schedule13: scheduleEn, attendance15: attendanceEn, grades16: gradesEn, grades17: workflowEn, grades18: grades18En, grades19: grades19En, grades20: grades20En, homeroom21: homeroomEn, reports22: reportsEn, docs23: documentsEn } },
  },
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
