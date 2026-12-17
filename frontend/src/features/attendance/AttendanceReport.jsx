import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthProvider.jsx';
import { errorKey, LessonTime, reportPath, schoolDay, statuses, SummaryCounts, useAttendanceData } from './AttendanceShared.jsx';
import '../catalogs/catalogs.css';
import './attendance.css';

function ReportFilters({ global, semesters, filters, setFilters }) {
  const { t } = useTranslation();
  const change = key => event => setFilters(previous => ({ ...previous, [key]: event.target.value }));
  return <div className="attendance-filters">
    <div className="catalog-field"><label htmlFor="attendance-period">{t('attendance15.period')}</label>
      <select id="attendance-period" value={filters.period} onChange={change('period')}>
        {['week', 'range', 'semester'].map(mode => <option value={mode} key={mode}>{t('attendance15.' + mode)}</option>)}
      </select></div>
    {filters.period === 'week' && <div className="catalog-field"><label htmlFor="attendance-week">{t('attendance15.weekOf')}</label>
      <input id="attendance-week" type="date" value={filters.week} onChange={change('week')} /></div>}
    {filters.period === 'range' && ['from', 'to'].map(key => <div className="catalog-field" key={key}>
      <label htmlFor={'attendance-' + key}>{t('attendance15.' + key)}</label>
      <input id={'attendance-' + key} type="date" value={filters[key]} onChange={change(key)} /></div>)}
    {filters.period === 'semester' && <div className="catalog-field"><label htmlFor="attendance-semester">{t('attendance15.semester')}</label>
      <select id="attendance-semester" value={filters.semester} onChange={change('semester')}>
        <option value="">{t('attendance15.chooseSemester')}</option>
        {semesters.map(semester => <option key={semester.id} value={semester.id}>
          {semester.year_name || semester.academic_year_name || semester.starts_on.slice(0, 4)} · {t('attendance15.semester')} {semester.number}
        </option>)}
      </select></div>}
    {global && <div className="catalog-field"><label htmlFor="attendance-group">{t('attendance15.group')}</label>
      <select id="attendance-group" value={filters.group} onChange={change('group')}>
        <option value="class">{t('attendance15.byClass')}</option><option value="grade">{t('attendance15.byGrade')}</option>
      </select></div>}
  </div>;
}

function LessonTable({ items, personal }) {
  const { t } = useTranslation();
  return <div className="attendance-table-wrap"><table className="table attendance-table">
    <thead><tr>
      <th scope="col">{t('attendance15.lesson')}</th><th scope="col">{t('attendance15.period')}</th>
      <th scope="col">{t('attendance15.status')}</th>{!personal && <th scope="col">{t('attendance15.recordedEntries')}</th>}
    </tr></thead>
    <tbody>{items.map(item => {
      const recorded = statuses.reduce((sum, status) => sum + (item[status] ?? 0), 0);
      const status = item.status !== 'published' ? item.status : personal ? (item.result || 'unrecorded')
        : recorded ? (recorded < item.headcount ? 'partial' : 'recorded') : 'unrecorded';
      return <tr key={item.id}>
        <th scope="row">{item.can_open ? <Link to={'/attendance/lessons/' + item.id}>{item.subject_name}</Link> : item.subject_name}<small>{item.class_name}</small></th>
        <td><LessonTime lesson={item} /></td>
        <td><span className={'attendance-status is-' + status}>{t('attendance15.' + status)}</span>
          {personal && item.status !== 'published' && item.result && <small>{t('attendance15.' + item.result)}</small>}</td>
        {!personal && <td>{item.status === 'published' ? recorded + ' / ' + item.headcount : '—'}</td>}
      </tr>;
    })}</tbody>
  </table></div>;
}

export default function AttendanceReport() {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const roles = user.roles.map(role => role.code);
  const global = roles.includes('MANAGEMENT') || roles.includes('ACADEMIC_AFFAIRS');
  const teacher = roles.includes('SUBJECT_TEACHER') || roles.includes('HOMEROOM_TEACHER');
  const personal = !global && !teacher;
  const guardian = personal && roles.includes('GUARDIAN');
  const role = guardian ? 'GUARDIAN' : personal ? 'STUDENT' : 'STAFF';
  const { data: childData, error: childError } = useAttendanceData(guardian ? '/api/guardians/me/students' : null);
  const { data: semesterData, error: semesterError } = useAttendanceData('/api/semesters?per_page=100');
  const children = childData?.items ?? [];
  const child = params.get('student_id') ?? children[0]?.id;
  const [filters, setFilters] = useState(() => ({ period: 'week', week: schoolDay(), from: schoolDay(), to: schoolDay(), semester: '', group: 'class' }));
  const [selection, setSelection] = useState(null);
  const query = new URLSearchParams();
  if (filters.period === 'week' && filters.week) query.set('week', filters.week);
  if (filters.period === 'range' && filters.from && filters.to) {
    query.set('from', filters.from);
    query.set('to', filters.to);
  }
  if (filters.period === 'semester' && filters.semester) query.set('semester_id', filters.semester);
  const ready = query.size > 0;
  if (global) query.set('group', filters.group);
  if (!global && teacher && params.get('scope') === 'homeroom' && roles.includes('HOMEROOM_TEACHER')) query.set('scope', 'homeroom');
  if (!global && teacher && params.get('scope') === 'own' && roles.includes('SUBJECT_TEACHER')) query.set('scope', 'own');
  const group = selection?.group === filters.group ? selection : null;
  const endpoint = reportPath(role, child);
  const { data, error } = useAttendanceData(ready && endpoint ? endpoint + '?' + query.toString() : null);
  const chosen = data?.groups.find(item => item.id === group?.id);
  const displayed = chosen ? data.items.filter(item => item[group.field] === group.id) : data?.items;
  const options = (semesterData?.items || []).slice().sort((a, b) => b.starts_on.localeCompare(a.starts_on));

  return <div className="catalog-page attendance-page">
    <header className="catalog-page-heading"><div><h1>{t('attendance15.title')}</h1>
      {teacher && !global && <p>{t('attendance15.permission')}</p>}</div>
      {!personal && <Link className="catalog-button catalog-button-secondary" to="/timetables">{t('attendance15.timetable')}</Link>}
    </header>
    <section className="catalog-panel attendance-panel">
      {guardian && children.length > 0 && <div className="attendance-filters">
        <div className="catalog-field"><label htmlFor="attendance-child">{t('attendance15.child')}</label>
          <select id="attendance-child" value={String(child ?? '')} onChange={event => setParams({ student_id: event.target.value })}>
            {!children.some(item => String(item.id) === String(child)) && <option value={String(child)} disabled>—</option>}
            {children.map(item => <option key={item.id} value={item.id}>{item.full_name}</option>)}
          </select></div>
      </div>}
      <ReportFilters global={global} semesters={options} filters={filters} setFilters={setFilters} />
      {filters.period === 'semester' && semesterError && <p role="alert">{t('attendance15.error')}</p>}
      {filters.period === 'semester' && !semesterData && !semesterError && <p role="status">{t('common.loading')}</p>}
    </section>
    {error || childError ? <p role="alert" className="catalog-alert catalog-alert-error">{t('attendance15.' + errorKey(error || childError))}</p>
      : guardian && childData && !child ? <p role="status">{t('attendance15.noChild')}</p>
      : ready && !data ? <p role="status">{t('common.loading')}</p> : null}
    {data && <>
      <section className="catalog-panel attendance-panel">
        <h2>{t('attendance15.totals')}</h2>
        <p className="attendance-help">{data.from} — {data.to}</p>
        {chosen && <h3>{filters.group === 'grade' ? t('attendance15.grade', { grade: chosen.label }) : chosen.label}</h3>}
        <SummaryCounts totals={chosen ?? data.totals} />
      </section>
      {data.groups.length > 0 && <section className="catalog-panel attendance-panel">
        <h2>{t('attendance15.' + (filters.group === 'class' ? 'byClass' : 'byGrade'))}</h2>
        <div className="attendance-table-wrap"><table className="table attendance-table">
          <thead><tr>{[filters.group === 'class' ? 'byClass' : 'byGrade', 'recorded', 'unrecorded', 'partial', 'rate'].map(key =>
            <th key={key} scope="col">{t('attendance15.' + key)}</th>)}</tr></thead>
          <tbody>{[...data.groups].sort((a, b) => a.label.localeCompare(b.label, i18n.language, { numeric: true })).map(item =>
            <tr key={item.id}><th scope="row"><button className="attendance-group" type="button" aria-pressed={chosen?.id === item.id}
              onClick={() => setSelection(chosen?.id === item.id ? null : { id: item.id, group: filters.group, field: filters.group === 'class' ? 'class_id' : 'grade' })}>
              {filters.group === 'grade' ? t('attendance15.grade', { grade: item.label }) : item.label}</button></th>
              <td>{item.lessons_recorded}</td><td>{item.lessons_unrecorded}</td><td>{item.lessons_partial}</td>
              <td>{item.rate === null ? '—' : new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 1 }).format(item.rate / 100)}</td></tr>)}</tbody>
        </table></div>
      </section>}
      <section className="catalog-panel attendance-panel">
        <h2>{t('attendance15.lessons')}</h2>
        {data.truncated && <p role="status">{t('attendance15.truncated')}</p>}
        {displayed.length > 0 ? <LessonTable items={displayed} personal={personal} /> : <p role="status">{t('attendance15.empty')}</p>}
      </section>
    </>}
  </div>;
}
