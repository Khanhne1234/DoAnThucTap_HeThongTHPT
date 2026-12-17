import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';

export const statuses = ['present', 'late', 'excused_absence', 'unexcused_absence'];
export const schoolDay = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

export function useAttendanceData(path) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    authRequest(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResult({ path, data, error: null });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, data: null, error });
    });
    return () => controller.abort();
  }, [path]);

  return path && result?.path === path ? result : { data: null, error: null };
}

export function reportPath(role, child) {
  if (role === 'GUARDIAN') return child ? '/api/guardians/me/students/' + encodeURIComponent(child) + '/attendance' : null;
  if (role === 'STUDENT') return '/api/students/me/attendance';
  return '/api/attendance/report';
}

export function errorKey(error) {
  if (error?.status === 409) return 'conflict';
  if (error?.status === 403 || error?.status === 404) return 'forbidden';
  if (error?.status === 422) return 'invalid';
  return 'error';
}

export function LessonTime({ lesson }) {
  const { i18n } = useTranslation();
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' })
    .format(new Date(lesson.lesson_date + 'T12:00:00Z'));
  return <span>{date} · {lesson.start_time.slice(0, 5)}–{lesson.end_time.slice(0, 5)}</span>;
}

export function SummaryCounts({ totals, compact = false }) {
  const { t, i18n } = useTranslation();
  const lessonKeys = [
    ['lessons_recorded', 'recorded'],
    ['lessons_unrecorded', 'unrecorded'],
    ['lessons_partial', 'partial'],
    ['lessons_archived', 'archived'],
  ];
  const keys = compact ? lessonKeys.slice(0, 2) : lessonKeys;
  return <>
    <dl className="attendance-counts">{keys.map(([key, label]) => (
      <div key={key}><dt>{t('attendance15.' + label)}</dt><dd>{totals[key]}</dd></div>
    ))}</dl>
    {!compact && <>
      <dl className="attendance-counts">{[...statuses, 'entries_recorded', 'unrecorded'].map(key => (
        <div key={key}><dt>{t('attendance15.' + (key === 'entries_recorded' ? 'recordedEntries' : key === 'unrecorded' ? 'missingEntries' : key))}</dt><dd>{totals[key]}</dd></div>
      ))}</dl>
      <p><strong>{t('attendance15.rate')}: </strong>{totals.rate === null ? t('attendance15.noRate')
        : new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 1 }).format(totals.rate / 100)}</p>
      <p className="attendance-help">{t('attendance15.rateHelp')}</p>
    </>}
  </>;
}
