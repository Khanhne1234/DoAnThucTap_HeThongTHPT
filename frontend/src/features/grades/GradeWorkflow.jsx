import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { Modal } from '../classes/Classes.jsx';
import '../catalogs/catalogs.css';
import './gradebooks.css';
import './workflow.css';

const base = '/api/grade-workflows';
const pathFor = item => '/grade-workflows/' + item.semester_id + '/' + item.class_id;

function useWorkflow(path) {
  const [value, setValue] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setValue(await authRequest(path));
      setError(null);
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { value, error, loading, reload };
}

function State({ state }) {
  const { t, i18n } = useTranslation();
  const key = 'grades19.' + state;
  return <span className={'grade-workflow-status grade-workflow-status-' + state}>
    {i18n.exists(key) ? t(key) : state || '—'}
  </span>;
}

function ErrorMessage({ error, reload }) {
  const { t } = useTranslation();
  if (!error) return null;
  const conflict = error.status === 409;
  const key = error.code === 'GRADE_WORKFLOW_STATE' ? 'invalidState'
    : error.code === 'GRADE_WORKFLOW_SOURCE_CHANGED' ? 'sourceChanged'
      : error.code === 'GRADE_WORKFLOW_INCOMPLETE' ? 'blocked'
        : error.code === 'GRADE_WORKFLOW_REASON' ? 'missingReason'
          : conflict ? 'conflict' : error.status === 403 || error.status === 404 ? 'forbidden' : 'error';
  return <div role="alert" className="catalog-alert catalog-alert-error">
    {t('grades19.' + key)}
    {reload && <button type="button" className="catalog-button catalog-button-secondary ms-2" onClick={reload}>
      {t(conflict ? 'grades19.reload' : 'grades19.retry')}
    </button>}
  </div>;
}

function Missing({ codes }) {
  const { t, i18n } = useTranslation();
  if (!codes?.length) return <span>—</span>;
  return <ul className="grade-workflow-missing">{codes.map((entry, index) => {
    const code = typeof entry === 'string' ? entry : entry.code;
    const key = 'grades19.missing_' + code;
    return <li key={code + '-' + index}>
      {typeof entry === 'object' && entry.student_name && <strong>{entry.student_name}{entry.subject_name ? ' · ' + entry.subject_name : ''}: </strong>}
      {t(i18n.exists(key) ? key : 'grades19.missing_default')}
      {typeof entry === 'object' && entry.count > 1 && ' (' + entry.count + ')'}
    </li>;
  })}</ul>;
}

function Counts({ data }) {
  const { t } = useTranslation();
  return <div className="grade-summary-statistics">
    {['total', 'ready', 'incomplete'].map(key => <div key={key}>
      <span>{t('grades19.' + key)}</span><strong>{data?.[key] ?? '—'}</strong>
    </div>)}
  </div>;
}

export function GradeWorkflowIndex() {
  const { t } = useTranslation();
  const { value, error, loading, reload } = useWorkflow(base);
  const [semester, setSemester] = useState('');
  const [classId, setClassId] = useState('');
  const items = value?.items || [];
  const terms = [...new Map(items.map(item => [String(item.semester_id), item])).entries()];
  const classes = [...new Map(items.filter(item => !semester || String(item.semester_id) === semester)
    .map(item => [String(item.class_id), item])).entries()];
  const shown = items.filter(item => (!semester || String(item.semester_id) === semester)
    && (!classId || String(item.class_id) === classId));
  return <div className="catalog-page gradebook-page">
    <header className="catalog-page-heading"><div><h1>{t('grades19.title')}</h1><p>{t('grades19.subtitle')}</p></div></header>
    <ErrorMessage error={error} reload={reload} />
    {loading && !value ? <p role="status">{t('grades19.loading')}</p> : value && <>
      <section className="catalog-panel gradebook-panel">
        <div className="gradebook-filters">
          <div className="catalog-field"><label htmlFor="workflow-semester">{t('grades19.semester')}</label>
            <select id="workflow-semester" value={semester} onChange={event => { setSemester(event.target.value); setClassId(''); }}>
              <option value="">{t('grades19.all')}</option>
              {terms.map(([id, item]) => <option key={id} value={id}>{item.year_name} · {item.semester_name || item.semester_number}</option>)}
            </select></div>
          <div className="catalog-field"><label htmlFor="workflow-class">{t('grades19.class')}</label>
            <select id="workflow-class" value={classId} onChange={event => setClassId(event.target.value)}>
              <option value="">{t('grades19.all')}</option>
              {classes.map(([id, item]) => <option key={id} value={id}>{item.class_name}</option>)}
            </select></div>
        </div>
      </section>
      <section className="catalog-panel gradebook-panel">
        {!shown.length ? <p role="status">{t('grades19.empty')}</p> :
          <div className="catalog-table-wrap"><table className="gradebook-index-table">
            <thead><tr>{['class', 'year', 'semester', 'state', 'version', 'open'].map(key =>
              <th scope="col" key={key}>{t('grades19.' + key)}</th>)}</tr></thead>
            <tbody>{shown.map(item => <tr key={item.semester_id + ':' + item.class_id}>
              <th scope="row">{item.class_name}</th><td>{item.year_name}</td><td>{item.semester_name || item.semester_number}</td>
              <td><State state={item.status} /></td><td>{item.version}</td>
              <td><Link className="catalog-button catalog-button-secondary" to={pathFor(item)}>{t('grades19.open')}</Link></td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </>}
  </div>;
}

function StudentResults({ students }) {
  const { t } = useTranslation();
  const label = value => ['pass', 'fail'].includes(value) ? t('grades18.' + value) : value ?? '—';
  if (!students?.length) return null;
  return <div className="catalog-table-wrap"><table className="gradebook-index-table">
    <thead><tr><th scope="col">{t('grades19.student')}</th><th scope="col">{t('grades19.subject')}</th>
      <th scope="col">{t('grades18.semester')}</th><th scope="col">{t('grades18.semesterLearning')}</th></tr></thead>
    <tbody>{students.flatMap(student => {
      const subjects = student.subjects?.length ? student.subjects : [{ subject_id: 'empty', subject_name: '—' }];
      return subjects.map((subject, index) => <tr key={student.student_id + ':' + subject.subject_id}>
        {index === 0 && <th scope="row" rowSpan={subjects.length}>{student.student_name}
          <small className="d-block">{student.student_code}</small></th>}
        <td>{subject.subject_name}</td>
        <td>{label(subject.result?.value)}
          {(subject.result?.formula || Object.keys(subject.result?.components || {}).length > 0 || subject.comment) &&
            <details><summary>{t('grades18.details')}</summary>
              {subject.result?.formula && <p>{t('grades18.calculation')}: {subject.result.formula}</p>}
              {Object.entries(subject.result?.components || {}).map(([slot, value]) => {
                const [category, sequence] = slot.split('-');
                return <div key={slot}>{t('grades16.' + category, { number: sequence })}: {label(value)}</div>;
              })}
              {subject.comment && <p className="gradebook-text">{t('grades17.comment')}: {subject.comment}</p>}
            </details>}
        </td>
        {index === 0 && <td rowSpan={subjects.length}>{student.learning?.level ? t('grades18.' + student.learning.level) : '—'}</td>}
      </tr>);
    })}</tbody>
  </table></div>;
}

function Snapshot({ snapshot }) {
  const { t } = useTranslation();
  if (!snapshot) return <p>{t('grades19.snapshotEmpty')}</p>;
  return <div>
    <p><strong>{t('grades19.version')}:</strong> {snapshot.revision}</p>
    <h3>{t('grades19.snapshotSummary')}</h3><Counts data={snapshot.summary} />
    {snapshot.warnings?.length > 0 && <div className="grade-workflow-warning"><strong>{t('grades19.warnings')}</strong>
      <Missing codes={snapshot.warnings} /></div>}
    {snapshot.students?.length > 0 && <><h3>{t('grades19.snapshotStudents')}</h3><StudentResults students={snapshot.students} /></>}
  </div>;
}

function CheckResults({ result, canMark, saving, onPlans }) {
  const { t } = useTranslation();
  const [plans, setPlans] = useState({});
  useEffect(() => {
    setPlans(Object.fromEntries((result.students || []).map(student => [student.student_id, student.plan || 'unknown'])));
  }, [result]);
  return <section className="catalog-panel gradebook-panel" aria-labelledby="workflow-check-title">
    <h2 id="workflow-check-title">{t('grades19.checks')}</h2><Counts data={result} />
    {result.warnings?.length > 0 && <div className="grade-workflow-warning"><strong>{t('grades19.warnings')}</strong>
      <Missing codes={result.warnings} /></div>}
    {result.issues?.length > 0 ? <><h3>{t('grades19.issues')}</h3>
      <div className="catalog-table-wrap"><table className="gradebook-index-table">
        <thead><tr><th scope="col">{t('grades19.student')}</th><th scope="col">{t('grades19.subject')}</th>
          <th scope="col">{t('grades19.reasons')}</th></tr></thead>
        <tbody>{result.issues.map((issue, index) => <tr key={issue.student_id + ':' + issue.subject_id + ':' + index}>
          <th scope="row">{issue.student_name || '—'}</th><td>{issue.subject_name || '—'}</td><td><Missing codes={issue.missing} /></td>
        </tr>)}</tbody>
      </table></div>
    </> : <p>{result.total ? t('grades19.noIssues') : t('grades19.noStudents')}</p>}
    {canMark && result.students?.length > 0 && <div className="grade-workflow-plans">
      <h3>{t('grades19.individual')}</h3><p>{t('grades19.planHint')}</p>
      <div className="catalog-table-wrap"><table className="gradebook-index-table"><thead><tr>
        <th scope="col">{t('grades19.student')}</th><th scope="col">{t('grades19.selectPlan')}</th></tr></thead>
        <tbody>{result.students.map(student => <tr key={student.student_id}>
          <th scope="row">{student.student_name}</th><td>
            <select aria-label={student.student_name + ' · ' + t('grades19.selectPlan')}
              value={plans[student.student_id] || 'unknown'} disabled={saving}
              onChange={event => setPlans(current => ({ ...current, [student.student_id]: event.target.value }))}>
              {['unknown', 'standard', 'individual'].map(plan => <option key={plan} value={plan}>{t('grades19.plan_' + plan)}</option>)}
            </select>
          </td></tr>)}</tbody>
      </table></div>
      <button type="button" className="catalog-button catalog-button-secondary mt-3" disabled={saving
        || !result.students.some(student => plans[student.student_id] !== (student.plan || 'unknown'))}
        onClick={() => onPlans(result.students.filter(student => plans[student.student_id] !== (student.plan || 'unknown'))
          .map(student => ({ student_id: student.student_id, plan: plans[student.student_id] })))}>
        {t('grades19.savePlan')}
      </button>
    </div>}
  </section>;
}

function History({ items, onView, canViewSnapshots }) {
  const { t } = useTranslation();
  return <section className="catalog-panel gradebook-panel">
    <h2>{t('grades19.history')}</h2>
    {!items?.length ? <p>{t('grades19.noHistory')}</p> : <div className="catalog-table-wrap">
      <table className="gradebook-index-table"><thead><tr>
        {['action','from','to','version','actor','time','reason','details'].map(key =>
          <th scope="col" key={key}>{t('grades19.' + key)}</th>)}</tr></thead>
        <tbody>{items.map((item, index) => <tr key={item.id || index}>
          <td>{t('grades19.' + item.action, { defaultValue: item.action })}</td>
          <td><State state={item.from_status} /></td><td><State state={item.to_status} /></td>
          <td>{item.version}</td><td>{item.actor || '—'}</td><td>{item.recorded_at}</td>
          <td className="gradebook-text">{item.reason || '—'}</td>
          <td>{canViewSnapshots && item.snapshot_id && <button type="button" className="catalog-button catalog-button-secondary"
            onClick={() => onView(item.snapshot_id)}>{t('grades19.viewVersion')}</button>}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}

export function GradeWorkflowDetail() {
  const { semesterId, classId } = useParams();
  const { t } = useTranslation();
  const endpoint = base + '/' + encodeURIComponent(semesterId) + '/' + encodeURIComponent(classId);
  const { value, error, loading, reload } = useWorkflow(endpoint);
  const [check, setCheck] = useState(null);
  const [working, setWorking] = useState(false);
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);

  async function refresh() {
    setCheck(null);
    setFailure(null);
    await reload();
  }
  async function runCheck() {
    setWorking(true); setFailure(null); setNotice('');
    try { setCheck(await authRequest(endpoint + '/check')); }
    catch (err) { setFailure(err); }
    finally { setWorking(false); }
  }
  async function savePlans(students) {
    setWorking(true); setFailure(null); setNotice('');
    try {
      await authRequest(endpoint + '/individual-plans', { method: 'PUT', body: { version: value.version, students } });
      setNotice('planSaved'); await refresh();
    } catch (err) { setFailure(err); }
    finally { setWorking(false); }
  }
  async function perform() {
    if (action === 'return' && !reason.trim()) return;
    setWorking(true); setFailure(null); setNotice('');
    try {
      const body = { version: value.version };
      if (action === 'return') body.reason = reason.trim();
      await authRequest(endpoint + '/' + action, { method: 'POST', body });
      setAction(null); setReason(''); setNotice('actionSuccess'); await refresh();
    } catch (err) {
      setAction(null);
      setFailure(err);
      if (err.code === 'GRADE_WORKFLOW_INCOMPLETE') {
        if (err.details?.preflight) setCheck(err.details.preflight);
        else if (permissions.submit) {
          try { setCheck(await authRequest(endpoint + '/check')); } catch { /* Keep the original failure visible. */ }
        }
      }
    } finally { setWorking(false); }
  }
  async function viewSnapshot(id) {
    setWorking(true); setFailure(null);
    try { setSelectedSnapshot(await authRequest(endpoint + '/snapshots/' + encodeURIComponent(id))); }
    catch (err) { setFailure(err); }
    finally { setWorking(false); }
  }
  const scope = value?.scope;
  const permissions = value?.permissions || {};
  const editable = value && ['draft', 'returned'].includes(value.status);
  const awaiting = value?.status === 'pending';
  const canViewSnapshots = permissions.submit || permissions.approve || permissions.publish;
  const busy = working || loading;
  return <div className="catalog-page gradebook-page grade-workflow-page">
    <header className="catalog-page-heading"><div><h1>{t('grades19.title')}</h1>
      {scope && <p>{scope.class_name} · {scope.year_name} · {scope.semester_name || scope.semester_number}</p>}</div>
      <Link className="catalog-button catalog-button-secondary" to="/grade-workflows">{t('grades19.back')}</Link>
    </header>
    <ErrorMessage error={error || failure} reload={refresh} />
    {notice && <p role="status" className="catalog-alert catalog-alert-success">{t('grades19.' + notice)}</p>}
    {loading && !value ? <p role="status">{t('grades19.loading')}</p> : value && <>
      <section className="catalog-panel gradebook-panel">
        <div className="grade-workflow-top"><div><strong>{t('grades19.state')}: </strong><State state={value.status} />
          <span className="ms-3"><strong>{t('grades19.version')}:</strong> {value.version}</span></div>
          <div className="grade-workflow-actions">
            {permissions.submit && editable && <button type="button" className="catalog-button catalog-button-secondary"
              disabled={busy} onClick={runCheck}>{t(working ? 'grades19.checking' : 'grades19.check')}</button>}
            {permissions.submit && editable && <button type="button" className="catalog-button catalog-button-primary"
              disabled={busy || !check || check.incomplete > 0 || !check.total || check.global_issues?.length > 0} onClick={() => setAction('submit')}>
              {t('grades19.submit')}</button>}
            {permissions.approve && awaiting && <button type="button" className="catalog-button catalog-button-primary"
              disabled={busy} onClick={() => setAction('approve')}>{t('grades19.approve')}</button>}
            {permissions.return && awaiting && <button type="button" className="catalog-button catalog-button-secondary"
              disabled={busy} onClick={() => setAction('return')}>{t('grades19.return')}</button>}
            {permissions.publish && value.status === 'approved' && <button type="button" className="catalog-button catalog-button-primary"
              disabled={busy} onClick={() => setAction('publish')}>{t('grades19.publish')}</button>}
          </div>
        </div>
        {permissions.submit && editable && <p className="gradebook-note">{t('grades19.checkHint')}</p>}
      </section>
      {check && <CheckResults result={check} canMark={permissions.mark_individual && editable} saving={working} onPlans={savePlans} />}
      <section className="catalog-panel gradebook-panel"><h2>{t('grades19.snapshot')}</h2><Snapshot snapshot={value.current_snapshot} /></section>
      <History items={value.history} onView={viewSnapshot} canViewSnapshots={canViewSnapshots} />
    </>}
    {action && <Modal title={t('grades19.' + action)} onClose={() => { if (!working) setAction(null); }}>
      <div className="gradebook-history">
        <p>{t('grades19.' + action + 'Confirm')}</p>
        {action === 'return' && <div className="catalog-field"><label htmlFor="workflow-return-reason">{t('grades19.returnReason')}</label>
          <textarea id="workflow-return-reason" className="form-control" rows="4" maxLength={1000}
            value={reason} onChange={event => setReason(event.target.value)} placeholder={t('grades19.returnReasonHint')} /></div>}
      </div>
      <div className="catalog-dialog-actions">
        <button type="button" className="catalog-button catalog-button-secondary" disabled={working} onClick={() => setAction(null)}>{t('grades19.cancel')}</button>
        <button type="button" className="catalog-button catalog-button-primary" disabled={working || (action === 'return' && !reason.trim())}
          onClick={perform}>{t(working ? 'grades19.saving' : 'grades19.confirm')}</button>
      </div>
    </Modal>}
    {selectedSnapshot && <Modal title={t('grades19.details')} onClose={() => setSelectedSnapshot(null)}>
      <div className="gradebook-history"><Snapshot snapshot={selectedSnapshot} /></div>
      <div className="catalog-dialog-actions"><button type="button" className="catalog-button catalog-button-secondary"
        onClick={() => setSelectedSnapshot(null)}>{t('grades19.close')}</button></div>
    </Modal>}
  </div>;
}
