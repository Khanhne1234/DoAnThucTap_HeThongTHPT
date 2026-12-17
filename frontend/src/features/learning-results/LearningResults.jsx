import { useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import ForbiddenPage from '../dashboard/ForbiddenPage.jsx';
import '../catalogs/catalogs.css';
import './learning-results.css';

// Include identity as well as path: never render a response from another session,
// child, or semester, including during the render before the effect cleanup runs.
function usePortalData(path, identity, revision) {
  const [response, setResponse] = useState(null);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    authRequest(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setResponse({ path, identity, revision, data });
    }).catch(error => {
      if (!controller.signal.aborted) setResponse({ path, identity, revision, error });
    });
    return () => controller.abort();
  }, [path, identity, revision]);
  if (!path) return { data: null, error: null, loading: false };
  if (!response || response.path !== path || response.identity !== identity || response.revision !== revision) return { data: null, error: null, loading: true };
  return { data: response.data, error: response.error, loading: false };
}

const periodKey = period => `${period.semester_id}:${period.class_id}:${period.snapshot_id ?? ''}`;

function formatDate(value, language) {
  if (!value) return '—';
  const text = String(value);
  // API timestamps without an offset are local school time.
  const normalized = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(text) ? text.replace(' ', 'T') + '+07:00' : text;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? text : new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'vi-VN', { dateStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' }).format(date);
}

function displayValue(value, t) {
  if (value === null || value === undefined || value === '') return '—';
  const normalized = String(value).toLowerCase();
  const key = { pass: 'pass', fail: 'fail', excellent: 'excellent', good: 'good', satisfactory: 'satisfactory', unsatisfactory: 'unsatisfactory' }[normalized];
  return key ? t('grades20.' + key) : String(value);
}

function LoadError({ retry }) {
  const { t } = useTranslation();
  return <div className="catalog-alert-error" role="alert"><p>{t('grades20.loadError')}</p><button type="button" className="catalog-button catalog-button-secondary" onClick={retry}>{t('grades20.retry')}</button></div>;
}

export default function LearningResults() {
  const { user } = useAuth();
  const { selectedRole } = useOutletContext();
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [revision, setRevision] = useState(0);
  const roles = user.roles.map(role => role.code);
  const guardian = selectedRole === 'GUARDIAN' || (!selectedRole && !roles.includes('STUDENT') && roles.includes('GUARDIAN'));
  const allowed = guardian ? roles.includes('GUARDIAN') : roles.includes('STUDENT');
  const identity = String(user.id) + ':' + (guardian ? 'guardian' : 'student');
  const childrenRequest = usePortalData(allowed && guardian ? '/api/learning-results/children' : null, identity, revision);
  const children = childrenRequest.data?.items || [];
  const childId = guardian ? (params.get('student_id') || children[0]?.id || '') : '';
  const base = guardian ? (childId ? '/api/learning-results/children/' + encodeURIComponent(childId) : null) : '/api/learning-results/me';
  const periodsRequest = usePortalData(allowed && base && (!guardian || childrenRequest.data) ? base + '/periods' : null, identity, revision);
  const periods = periodsRequest.data?.items || [];
  const defaultPeriod = periods.find(period => period.status === 'published') || periods[0];
  const selectedYear = params.get('year') && periods.some(period => String(period.academic_year_id) === params.get('year')) ? params.get('year') : String(defaultPeriod?.academic_year_id ?? '');
  const yearPeriods = periods.filter(period => String(period.academic_year_id) === selectedYear);
  const selectedPeriod = yearPeriods.find(period => periodKey(period) === params.get('period')) || yearPeriods.find(period => period.status === 'published') || yearPeriods[0];
  const detailPath = selectedPeriod?.status === 'published' && selectedPeriod.snapshot_id ? base + '/snapshots/' + encodeURIComponent(selectedPeriod.snapshot_id) : null;
  const detailRequest = usePortalData(allowed ? detailPath : null, identity, revision);
  const years = [...new Map(periods.map(period => [String(period.academic_year_id), period.year_name])).entries()];
  const change = updates => {
    const next = new URLSearchParams(params);
    Object.entries(updates).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key));
    setParams(next);
  };
  const retry = () => setRevision(value => value + 1);
  if (!allowed) return <ForbiddenPage />;
  const loading = childrenRequest.loading || periodsRequest.loading || detailRequest.loading;
  const error = childrenRequest.error || periodsRequest.error || detailRequest.error;
  const noChildren = guardian && childrenRequest.data && children.length === 0 && !params.get('student_id');
  const childKnown = children.some(child => String(child.id) === String(childId));
  return <div className="catalog-page learning-results-page">
    <header className="catalog-page-heading"><div><h1>{t('grades20.title')}</h1><p>{t('grades20.intro')}</p></div></header>
    <section className="catalog-panel learning-results-panel">
      {guardian && childrenRequest.data && children.length > 0 && <div className="learning-results-filters">
        <div className="catalog-field"><label htmlFor="learning-child">{t('grades20.child')}</label>
          <select id="learning-child" value={String(childId)} onChange={event => setParams({ student_id: event.target.value })}>
            {!childKnown && <option value={String(childId)}>{t('grades20.invalidChild')}</option>}
            {children.map(child => <option key={child.id} value={child.id}>{child.full_name} · {child.code}</option>)}
          </select></div>
      </div>}
      {noChildren && <p role="status">{t('grades20.noChildren')}</p>}
      {error && <LoadError retry={retry} />}
      {loading && <p role="status">{t('grades20.loading')}</p>}
      {!error && periodsRequest.data && <>
        {periods.length ? <div className="learning-results-filters">
          <div className="catalog-field"><label htmlFor="learning-year">{t('grades20.year')}</label>
            <select id="learning-year" value={selectedYear} onChange={event => change({ year: event.target.value, period: '' })}>
              {years.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select></div>
          <div className="catalog-field"><label htmlFor="learning-semester">{t('grades20.semester')}</label>
            <select id="learning-semester" value={selectedPeriod ? periodKey(selectedPeriod) : ''} onChange={event => change({ year: selectedYear, period: event.target.value })}>
              {yearPeriods.map(period => <option key={periodKey(period)} value={periodKey(period)}>{period.semester_name || period.semester_number} · {period.class_name} · {t('grades20.' + (period.status === 'published' ? 'published' : 'notPublished'))}</option>)}
            </select></div>
        </div> : <p role="status">{t('grades20.noPeriods')}</p>}
        {selectedPeriod?.status !== 'published' && selectedPeriod && <p className="learning-results-empty" role="status">{t('grades20.unpublished')}</p>}
      </>}
      {!error && detailRequest.data && <div className="learning-results-detail" data-testid="learning-result-detail">
        <div className="learning-results-student"><strong>{detailRequest.data.student.full_name}</strong><span>{detailRequest.data.student.code}</span></div>
        <dl className="learning-results-metadata">
          <div><dt>{t('grades20.class')}</dt><dd>{detailRequest.data.period.class_name}</dd></div>
          <div><dt>{t('grades20.publishedAt')}</dt><dd>{formatDate(detailRequest.data.period.published_at, i18n.language)}</dd></div>
          <div><dt>{t('grades20.learning')}</dt><dd>{displayValue(detailRequest.data.learning?.level, t)}</dd></div>
        </dl>
        <h2>{t('grades20.subjects')}</h2>
        <table className="learning-results-table"><thead><tr><th scope="col">{t('grades20.subject')}</th><th scope="col">{t('grades20.result')}</th></tr></thead>
          <tbody>{(detailRequest.data.subjects || []).map(subject => <tr key={subject.subject_id}><th scope="row">{subject.subject_name}</th><td>{displayValue(subject.value, t)}</td></tr>)}</tbody>
        </table>
      </div>}
    </section>
  </div>;
}
