import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { reportPath, SummaryCounts, useAttendanceData } from './AttendanceShared.jsx';
import '../catalogs/catalogs.css';
import './attendance.css';

export default function AttendanceSummary({ role, children = [], onTotals }) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState('');
  const child = children.find(item => String(item.id) === selected) || children[0];
  const path = reportPath(role, child?.id);
  const self = role === 'GUARDIAN' || role === 'STUDENT';
  const scope = role === 'SUBJECT_TEACHER' ? 'own' : role === 'HOMEROOM_TEACHER' ? 'homeroom' : '';
  const query = new URLSearchParams();
  if (child && role === 'GUARDIAN') query.set('student_id', child.id);
  if (scope) query.set('scope', scope);
  const { data, error } = useAttendanceData(role && path ? path + (self ? '' : '?summary=1' + (scope ? '&scope=' + scope : '')) : null);
  useEffect(() => { onTotals(data?.totals ?? null); }, [data, onTotals]);
  if (!role || (role === 'GUARDIAN' && !child)) return null;
  return <section className="catalog-panel dashboard-profile-panel attendance-panel" aria-labelledby="attendance-dashboard-title">
    <div className="dashboard-profile-heading"><h2 id="attendance-dashboard-title">{t('attendance15.summary')}</h2>
      <Link to={'/attendance' + (query.size ? '?' + query.toString() : '')} className="dashboard-profile-link">{t('attendance15.details')} ›</Link></div>
    {role === 'GUARDIAN' && children.length > 1 && <div className="catalog-field">
      <label htmlFor="attendance-dashboard-child">{t('attendance15.child')}</label>
      <select id="attendance-dashboard-child" value={String(child.id)} onChange={event => setSelected(event.target.value)}>
        {children.map(item => <option key={item.id} value={item.id}>{item.full_name}</option>)}
      </select>
    </div>}
    {error ? <p role="alert">{t('attendance15.error')}</p>
      : !data ? <p role="status">{t('common.loading')}</p>
      : data.totals.lessons_recorded + data.totals.lessons_unrecorded === 0 ? <p>{t('attendance15.empty')}</p>
      : <SummaryCounts totals={data.totals} compact />}
  </section>;
}
