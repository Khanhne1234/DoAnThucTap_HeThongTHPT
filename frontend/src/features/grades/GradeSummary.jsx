import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { Modal } from '../classes/Classes.jsx';
import { useClassPermissions } from '../classes/ClassContext.jsx';
import { GradebookFilters } from './GradebookTools.jsx';
import GradeConfiguration from './GradeConfiguration.jsx';
import '../catalogs/catalogs.css';
import './gradebooks.css';

function useRequest(path) {
  const [result, setResult] = useState({});
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    authRequest(path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setResult({ path, revision, value });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, revision, error });
    });
    return () => controller.abort();
  }, [path, revision]);
  return { ...(result.path === path && result.revision === revision ? result : {}), retry: () => setRevision(n => n + 1) };
}

const keyOf = book => [book.semester_id, book.class_id, book.subject_id].join('/');

function labelValue(t, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (value === 'pass' || value === 'fail') return t('grades18.' + value);
  return value;
}

function MissingList({ missing }) {
  const { t, i18n } = useTranslation();
  if (!missing?.length) return null;
  return <ul className="grade-summary-missing">
    {missing.map((entry, index) => {
      const code = typeof entry === 'string' ? entry : entry.code;
      const key = 'grades18.missing_' + code;
      return <li key={code + '-' + index}>{i18n.exists(key) ? t(key, entry) : t('grades18.notAvailable')}</li>;
    })}
  </ul>;
}

function Result({ result }) {
  const { t } = useTranslation();
  if (!result) return <span>—</span>;
  if (result.status === 'complete') return <div><strong className="grade-summary-value">{labelValue(t, result.value)}</strong>
    {result.warnings?.includes('component_precision') && <p className="grade-summary-incomplete">{t('grades18.component_precision')}</p>}</div>;
  if (result.status === 'unconfigured') return <div className="grade-summary-muted">{t('grades18.configurationMissing')}
    <MissingList missing={result.missing} /></div>;
  return <div className="grade-summary-incomplete">{t('grades18.missing')}<MissingList missing={result.missing} /></div>;
}

function Learning({ result, showCriteria = false }) {
  const { t, i18n } = useTranslation();
  if (!result) return <span className="grade-summary-muted">{t('grades18.noLearningScope')}</span>;
  return <div>
    <Result result={{ ...result, value: result.level ? t('grades18.' + result.level) : result.value }} />
    {result.reasons?.length > 0 && <ul className="grade-summary-missing">
      {result.reasons.map((code, index) => {
        const key = 'grades18.reason_' + code;
        return <li key={code + '-' + index}>{i18n.exists(key) ? t(key) : t('grades18.unknownReason')}</li>;
      })}
    </ul>}
    {result.missing_subjects?.length > 0 && <ul className="grade-summary-missing">
      {result.missing_subjects.map(subject => <li key={subject.subject_id}>
        <strong>{subject.subject_name}</strong><MissingList missing={subject.missing} />
      </li>)}
    </ul>}
    {showCriteria && result.criteria && <section className="grade-summary-detail-section">
      <h4>{t('grades18.criteriaTitle')}</h4><dl className="grade-summary-scores">
        {Object.entries(result.criteria).map(([key, count]) => <div key={key}>
          <dt>{t('grades18.' + key)}</dt><dd>{count}</dd>
        </div>)}
      </dl>
    </section>}
  </div>;
}

function Details({ data, student, onClose }) {
  const { t } = useTranslation();
  const values = student.semester?.components || {};
  const slots = ['regular-1', 'regular-2', 'regular-3', 'regular-4', 'midterm-1', 'final-1'];
  return <Modal title={t('grades18.details') + ' · ' + student.full_name} onClose={onClose}>
    <div className="gradebook-history">
      {['numeric', 'qualitative'].includes(data.mode) && <>
        <h3>{t(data.mode === 'qualitative' ? 'grades18.assessments' : 'grades18.scores')}</h3>
        <dl className="grade-summary-scores">
          {slots.map(slot => {
            const [category, sequence] = slot.split('-');
            const labels = { regular: 'gradeRegular', midterm: 'gradeMidterm', final: 'gradeFinal' };
            if (!labels[category]) return null;
            return <div key={slot}><dt>{t('grades18.' + labels[category], { number: sequence })}</dt>
              <dd>{values[slot] === null || values[slot] === undefined ? t('grades18.noScore') : labelValue(t, values[slot])}</dd></div>;
          })}
        </dl>
        {data.required_regular !== null && data.required_regular !== undefined &&
          <p>{t('grades18.scoreRequirements', { count: data.required_regular })}</p>}
      </>}
      {['semester', 'annual'].map(period => <section key={period} className="grade-summary-detail-section">
        <h3>{t('grades18.' + period)}</h3>
        <Result result={student[period]} />
        {student[period]?.formula && <p><strong>{t('grades18.calculation')}:</strong> {student[period].formula}</p>}
      </section>)}
      {student.learning && <section className="grade-summary-detail-section">
        <h3>{t('grades18.semesterLearning')}</h3><Learning result={student.learning} showCriteria />
      </section>}
      {student.annual_learning && <section className="grade-summary-detail-section">
        <h3>{t('grades18.annualLearning')}</h3><Learning result={student.annual_learning} showCriteria />
      </section>}
      <p className="gradebook-note">{t('grades18.formulaNote')}</p>
    </div>
    <div className="catalog-dialog-actions"><button type="button" className="catalog-button catalog-button-secondary"
      onClick={onClose}>{t('grades18.close')}</button></div>
  </Modal>;
}

function Statistics({ stats }) {
  const { t } = useTranslation();
  if (!stats) return <p>{t('grades18.noData')}</p>;
  return <section className="catalog-panel gradebook-panel">
    <h2>{t('grades18.statsTitle')}</h2>
    <div className="grade-summary-statistics">
      {['total', 'complete', 'incomplete', 'unconfigured'].filter(key => stats[key] !== undefined).map(key => <div key={key}>
        <span>{t('grades18.' + ({ complete: 'completeCount', incomplete: 'incompleteCount', unconfigured: 'unconfiguredCount' }[key] || key))}</span>
        <strong>{stats[key]}</strong>
      </div>)}
    </div>
    {stats.levels && <div className="grade-summary-levels">
      <h3>{t('grades18.semesterLearning')}</h3>
      {Object.entries(stats.levels).map(([level, count]) => <span key={level}>{t('grades18.' + level)}: <strong>{count}</strong></span>)}
      {stats.learning_incomplete !== undefined && <span>{t('grades18.incompleteCount')}: <strong>{stats.learning_incomplete}</strong></span>}
    </div>}
    {stats.annual_levels && <div className="grade-summary-levels">
      <h3>{t('grades18.annualLearning')}</h3>
      {Object.entries(stats.annual_levels).map(([level, count]) => <span key={level}>{t('grades18.' + level)}: <strong>{count}</strong></span>)}
      {stats.annual_learning_incomplete !== undefined &&
        <span>{t('grades18.incompleteCount')}: <strong>{stats.annual_learning_incomplete}</strong></span>}
    </div>}
  </section>;
}

export default function GradeSummary() {
  const { semesterId, classId, subjectId } = useParams();
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const classPermissions = useClassPermissions();
  const [studentId, setStudentId] = useState(null);
  const [configuring, setConfiguring] = useState(false);
  const [configSaved, setConfigSaved] = useState(false);
  const key = [semesterId, classId, subjectId].map(encodeURIComponent).join('/');
  const date = params.get('as_of');
  const query = date ? '?as_of=' + encodeURIComponent(date) : '';
  const response = useRequest('/api/gradebooks/' + key + '/summary' + query);
  const contexts = useRequest('/api/gradebooks');
  const data = response.value;
  const student = data?.students?.find(item => item.id === studentId);
  const denied = [403, 404].includes(response.error?.status);

  return <div className="catalog-page gradebook-page grade-summary-page">
    <header className="catalog-page-heading">
      <div><h1>{t('grades18.title')}</h1>{data && <p>
        {data.book.class_name} · {data.book.subject_name} · {data.book.year_name} · {data.book.semester_name || t('grades16.semester', { number: data.book.semester_number })}
      </p>}</div>
      {data && <div className="gradebook-audit-actions">
        <Link className="catalog-button catalog-button-secondary" to={'/grade-workflows/' + semesterId + '/' + classId}>
          {t('grades19.fromSummary')}</Link>
        {classPermissions.write && <button type="button" className="catalog-button catalog-button-secondary"
          onClick={() => setConfiguring(true)}>{t('grades18.configure')}</button>}
        <Link className="catalog-button catalog-button-secondary"
          to={data.book.can_view_roster ? '/gradebook/' + key + query : '/gradebook'}>
          {t(data.book.can_view_roster ? 'grades18.backBook' : 'grades18.backList')}</Link>
      </div>}
    </header>
    {response.error ? <section className="catalog-panel gradebook-panel">
      <p role="alert" className="catalog-alert catalog-alert-error">{t(denied ? 'grades18.forbidden' : 'grades18.error')}</p>
      <button type="button" className="catalog-button catalog-button-secondary" onClick={response.retry}>{t('grades18.retry')}</button>
    </section> : !data ? <p role="status">{t('common.loading')}</p> : <>
      {configSaved && <p role="status" className="catalog-alert catalog-alert-success">{t('grades18.configSaved')}</p>}
      {contexts.value && <section className="catalog-panel gradebook-panel">
        <GradebookFilters items={contexts.value.items} selection={data.book}
          onChange={book => navigate('/gradebook/' + keyOf(book) + '/summary')} />
      </section>}
      {contexts.error && <p role="alert" className="catalog-alert catalog-alert-error">{t('grades18.error')}</p>}
      <section className="catalog-panel gradebook-panel grade-summary-intro">
        <div><strong className="grade-summary-provisional">{t('grades18.provisional')}</strong>
          <p className="gradebook-note">{t('grades18.internal')}</p>
          <p><strong>{t('grades18.subjectMode')}:</strong> {t('grades18.' + data.mode)}</p>
          <p><strong>{t('grades18.viewedOn')}:</strong> {data.as_of}</p>
          <p className="gradebook-note">{t('grades18.asOfHint')}</p></div>
        <div><strong>{t('grades18.rankUnavailable')}</strong><p className="gradebook-note">{t('grades18.rankHint')}</p></div>
      </section>
      {data.book.can_view_roster ? <section className="catalog-panel gradebook-panel">
        {data.students.length === 0 ? <p role="status">{t('grades18.noStudents')}</p> :
          <div className="catalog-table-wrap grade-summary-table-wrap" tabIndex={0} role="region" aria-label={t('grades18.title')}>
            <table className="gradebook-index-table grade-summary-table">
              <thead><tr><th scope="col">{t('grades18.student')}</th><th scope="col">{t('grades18.semester')}</th>
                <th scope="col">{t('grades18.annual')}</th><th scope="col">{t('grades18.semesterLearning')}</th>
                <th scope="col">{t('grades18.annualLearning')}</th>
                <th scope="col">{t('grades18.details')}</th></tr></thead>
              <tbody>{data.students.map(item => <tr key={item.id}>
                <th scope="row">{item.full_name}<small>{item.code}{!item.enrolled && ' · ' + t('grades18.previousEnrollment')}</small></th>
                <td><Result result={item.semester} /></td><td><Result result={item.annual} /></td>
                <td><Learning result={item.learning} /></td>
                <td><Learning result={item.annual_learning} /></td>
                <td><button type="button" className="catalog-button catalog-button-secondary"
                  aria-label={t('grades18.viewDetails') + ' · ' + item.full_name} onClick={() => setStudentId(item.id)}>{t('grades18.viewDetails')}</button></td>
              </tr>)}</tbody>
            </table>
          </div>}
      </section> : <Statistics stats={data.statistics} />}
      {student && <Details data={data} student={student} onClose={() => setStudentId(null)} />}
      {configuring && <GradeConfiguration classId={classId} onClose={() => setConfiguring(false)}
        onSaved={() => { setConfiguring(false); setConfigSaved(true); response.retry(); }} />}
    </>}
  </div>;
}

