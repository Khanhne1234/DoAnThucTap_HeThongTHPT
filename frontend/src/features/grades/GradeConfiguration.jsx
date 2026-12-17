import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { Modal } from '../classes/Classes.jsx';

function formFrom(data) {
  const rules = new Map(data.rules.map(rule => [rule.subject_id, rule]));
  return Object.fromEntries(data.subjects.map(subject => {
    const rule = rules.get(subject.id);
    return [subject.id, { mode: rule?.mode || '', annual_periods: rule?.annual_periods == null ? '' : String(rule.annual_periods) }];
  }));
}

function ConfigurationHistory({ classId, onClose }) {
  const { t } = useTranslation();
  const [history, setHistory] = useState(null);
  const [error, setError] = useState(false);
  const [before, setBefore] = useState(null);
  const [older, setOlder] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    authRequest('/api/gradebooks/config/' + classId + '/history' + (before === null ? '' : '?before=' + before),
      { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setHistory(value);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [classId, before]);
  const items = [...older, ...(history?.items || [])];
  const describe = config => <div>
    <p>{t(config.complete ? 'grades18.configScopeComplete' : 'grades18.configScopeNotConfirmed')}</p>
    <ul>{config.rules.map(rule => <li key={rule.subject_id}>{rule.subject_name}: {t('grades18.' + rule.mode)}
      {rule.annual_periods !== null && ' · ' + t('grades18.configPeriodsShort', { count: rule.annual_periods })}</li>)}</ul>
  </div>;
  return <>
    <div className="gradebook-history">
      {error && <p role="alert" className="catalog-alert catalog-alert-error">{t('grades18.configFailed')}</p>}
      {!history && !error && <p role="status">{t('common.loading')}</p>}
      {history && !items.length && <p>{t('grades18.configNoHistory')}</p>}
      {items.length > 0 && <div className="catalog-table-wrap"><table className="gradebook-index-table">
        <thead><tr><th scope="col">{t('grades16.actor')}</th><th scope="col">{t('grades16.time')}</th>
          <th scope="col">{t('grades18.configPrevious')}</th><th scope="col">{t('grades18.configNext')}</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}><td>{item.actor}</td><td>{item.recorded_at}</td>
          <td>{describe(item.old_config)}</td><td>{describe(item.new_config)}</td></tr>)}</tbody>
      </table></div>}
      {history?.more && <button type="button" className="catalog-button catalog-button-secondary mt-3" onClick={() => {
        setOlder(items); setHistory(null); setBefore(items.at(-1).id);
      }}>{t('grades16.older')}</button>}
    </div>
    <div className="catalog-dialog-actions"><button type="button" className="catalog-button catalog-button-secondary"
      onClick={onClose}>{t('grades18.close')}</button></div>
  </>;
}

export default function GradeConfiguration({ classId, onClose, onSaved }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({});
  const [complete, setComplete] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState(false);
  const [errors, setErrors] = useState({});
  const initial = data ? formFrom(data) : {};
  const changed = data ? data.subjects.filter(subject => JSON.stringify(form[subject.id]) !== JSON.stringify(initial[subject.id])) : [];
  const dirty = data && (changed.length > 0 || complete !== Boolean(data.complete));
  const conflict = error?.code === 'GRADE_CONFIG_CONFLICT';
  useEffect(() => {
    const controller = new AbortController();
    authRequest('/api/gradebooks/config/' + classId, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setData(result);
      setForm(formFrom(result));
      setComplete(Boolean(result.complete));
      setError(null);
      setErrors({});
    }).catch(failure => { if (!controller.signal.aborted) setError(failure); });
    return () => controller.abort();
  }, [classId, revision]);
  useEffect(() => {
    if (!dirty) return undefined;
    const beforeUnload = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  function close() {
    if (!saving && (!dirty || window.confirm(t('grades18.configDiscard')))) onClose();
  }

  function change(id, patch) {
    setForm(current => ({ ...current, [id]: { ...current[id], ...patch } }));
    setErrors(current => ({ ...current, [id]: false }));
    setError(null);
  }

  async function save(event) {
    event.preventDefault();
    const failures = {};
    const rules = changed.filter(subject => form[subject.id].mode).map(subject => {
      const entry = form[subject.id];
      const periods = Number(entry.annual_periods);
      if (entry.mode === 'numeric' && (!Number.isInteger(periods) || periods < 35 || periods > 999)) failures[subject.id] = true;
      return { subject_id: subject.id, mode: entry.mode, annual_periods: entry.mode === 'numeric' ? periods : null };
    });
    const removeSubjects = changed.filter(subject => initial[subject.id]?.mode && !form[subject.id].mode).map(subject => subject.id);
    if (Object.keys(failures).length) { setErrors(failures); return; }
    setSaving(true);
    try {
      await authRequest('/api/gradebooks/config/' + classId, {
        method: 'PUT', body: { version: data.version, complete, rules, remove_subject_ids: removeSubjects },
      });
      onSaved();
    } catch (failure) {
      setError(failure);
    } finally {
      setSaving(false);
    }
  }

  return <Modal title={t(history ? 'grades18.configHistory' : 'grades18.configTitle')} onClose={history ? () => setHistory(false) : close}>
    {!history && !data && !error && <div className="gradebook-history"><p role="status">{t('common.loading')}</p></div>}
    {!history && error && <div className="gradebook-history"><p role="alert" className="catalog-alert catalog-alert-error">
      {t(error.code === 'GRADE_WORKFLOW_LOCKED' ? 'grades19.workflowLocked' : conflict ? 'grades18.configConflict' : error.code === 'GRADE_RULE_IN_USE' ? 'grades18.configModeLocked' :
        error.code === 'GRADE_SCOPE_INCOMPLETE' ? 'grades18.configScopeIncomplete' : 'grades18.configFailed')}
    </p>{(conflict || !data) && <button type="button" className="catalog-button catalog-button-secondary"
      onClick={() => { setData(null); setRevision(value => value + 1); }}>{t('grades18.configReload')}</button>}</div>}
    {!history && data && <form onSubmit={save}>
      <div className="gradebook-history">
        <p>{t('grades18.configHint')}</p>
        {data.can_view_audit && <p><button type="button" className="catalog-button catalog-button-secondary"
          onClick={() => setHistory(true)}>{t('grades18.configHistory')}</button></p>}
        <div className="catalog-table-wrap grade-config-table-wrap"><table className="gradebook-index-table grade-config-table">
          <thead><tr><th scope="col">{t('grades18.configSubject')}</th><th scope="col">{t('grades18.configMode')}</th>
            <th scope="col">{t('grades18.configPeriods')}</th></tr></thead>
          <tbody>{data.subjects.map(subject => {
            const entry = form[subject.id];
            if (!entry) return null;
            return <tr key={subject.id}><th scope="row">{subject.name}</th><td>
              <select className="form-control" aria-label={subject.name + ' · ' + t('grades18.configMode')}
                disabled={saving || conflict} value={entry.mode}
                onChange={event => change(subject.id, { mode: event.target.value })}>
                <option value="">{t('grades18.configNone')}</option>
                <option value="numeric">{t('grades18.numeric')}</option><option value="qualitative">{t('grades18.qualitative')}</option>
              </select>
            </td><td>
              {entry.mode === 'numeric' ? <>
                <input className="form-control" type="number" min="35" max="999" step="1" inputMode="numeric"
                  aria-label={subject.name + ' · ' + t('grades18.configPeriods')} aria-invalid={Boolean(errors[subject.id])}
                  disabled={saving || conflict} value={entry.annual_periods}
                  onChange={event => change(subject.id, { annual_periods: event.target.value })} />
                {errors[subject.id] && <small className="gradebook-cell-error">{t('grades18.configInvalidPeriods')}</small>}
              </> : <span>—</span>}
            </td></tr>;
          })}</tbody>
        </table></div>
        <label className="grade-config-confirm">
          <input type="checkbox" checked={complete} disabled={saving || conflict}
            onChange={event => setComplete(event.target.checked)} /> {t('grades18.configComplete')}
        </label>
      </div>
      <div className="catalog-dialog-actions">
        <button type="button" className="catalog-button catalog-button-secondary" disabled={saving} onClick={close}>{t('grades18.close')}</button>
        <button type="submit" className="catalog-button catalog-button-primary" disabled={!dirty || saving || conflict}>
          {t(saving ? 'grades18.configSaving' : 'grades18.configSave')}
        </button>
      </div>
    </form>}
    {history && <ConfigurationHistory classId={classId} onClose={() => setHistory(false)} />}
  </Modal>;
}
