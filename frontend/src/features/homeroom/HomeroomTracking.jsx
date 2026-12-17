import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import '../catalogs/catalogs.css';
import './homeroom.css';

const base = '/api/homeroom-tracking/classes';
const names = item => item?.full_name || item?.name || item?.class_name || item?.code || '—';
const yearName = item => item?.year_name || item?.academic_year_name || item?.year_code || String(item?.academic_year_id || '—');
const stamp = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function useData(path, revision = 0) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    authRequest(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setState({ path, revision, data });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ path, revision, error });
    });
    return () => controller.abort();
  }, [path, revision]);
  if (!path) return {};
  if (!state || state.path !== path || state.revision !== revision) return { loading: true };
  return state;
}

function ErrorBox({ error, retry }) {
  const { t } = useTranslation();
  if (!error) return null;
  return <div role="alert" className="catalog-alert-error homeroom-error">{t(error.status === 409 ? 'homeroom21.conflict' : error.status === 403 || error.status === 404 ? 'homeroom21.forbidden' : error.status === 422 ? 'homeroom21.validation' : 'homeroom21.error')}{retry && <button type="button" className="catalog-button catalog-button-secondary" onClick={retry}>{t(error.status === 409 ? 'homeroom21.reload' : 'homeroom21.retry')}</button>}</div>;
}

const empty = () => ({ kind:'note', status:'internal', event_date:new Date().toLocaleDateString('en-CA', { timeZone:'Asia/Ho_Chi_Minh' }), title:'', content:'', follow_up:'', follow_up_date:'', follow_up_result:'', recognition_form:'', incident_reason:'', measure:'', decision_reference:'', decision_date:'' });
const allFields = ['kind','status','event_date','title','content','follow_up','follow_up_date','follow_up_result','recognition_form','incident_reason','measure','decision_reference','decision_date'];

function RecordForm({ item, canDecide, onClose, onSave, error, busy, reload }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(() => item ? Object.fromEntries(allFields.map(key => [key, item[key] ?? ''])) : empty());
  const initial = useRef(JSON.stringify(form));
  const dirty = JSON.stringify(form) !== initial.current;
  useEffect(() => { const handler = event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } }; window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler); }, [dirty]);
  const close = () => { if (!dirty || window.confirm(t('homeroom21.unsaved'))) onClose(); };
  const set = (key, value) => setForm(previous => ({ ...previous, [key]:value }));
  const field = (key, type = 'text', required = false) => <div className="catalog-field" key={key}><label htmlFor={'hr-'+key}>{t('homeroom21.'+(key === 'title' ? 'titleField' : key))}{required && ' *'}</label>{type === 'textarea' ? <textarea id={'hr-'+key} value={form[key]} required={required} maxLength={4000} rows="3" onChange={event => set(key,event.target.value)} /> : <input id={'hr-'+key} type={type} value={form[key]} required={required} maxLength={type === 'text' ? (key === 'title' ? 200 : 255) : undefined} onChange={event => set(key,event.target.value)} />}</div>;
  return <section className="catalog-panel homeroom-form" aria-label={t(item ? 'homeroom21.editRecord' : 'homeroom21.newRecord')}>
    <h2>{t(item ? 'homeroom21.editRecord' : 'homeroom21.newRecord')}</h2>
    <p>{t(form.status === 'decision' ? 'homeroom21.decisionHelp' : 'homeroom21.internalHelp')}</p>
    <ErrorBox error={error} retry={error?.status === 409 ? reload : null} />
    <form onSubmit={event => { event.preventDefault(); onSave(form); }}>
      <div className="homeroom-fields">
        <div className="catalog-field"><label htmlFor="hr-kind">{t('homeroom21.kind')} *</label><select id="hr-kind" value={form.kind} onChange={event => setForm(previous => ({ ...previous, kind:event.target.value, status:event.target.value === 'note' && previous.status === 'decision' ? 'internal' : previous.status }))}>{['note','reward','discipline'].map(value => <option key={value} value={value}>{t('homeroom21.'+value)}</option>)}</select></div>
        <div className="catalog-field"><label htmlFor="hr-status">{t('homeroom21.status')} *</label><select id="hr-status" value={form.status} onChange={event => set('status',event.target.value)}>{['internal','proposal', ...(canDecide && form.kind !== 'note' ? ['decision'] : [])].map(value => <option key={value} value={value}>{t('homeroom21.'+value)}</option>)}</select></div>
        {field('event_date','date',true)}{field('title','text',true)}
      </div>
      {field('content','textarea',true)}
      {form.kind === 'note' && <><div className="homeroom-fields">{field('follow_up')}{field('follow_up_date','date')}</div>{field('follow_up_result','textarea')}</>}
      {form.kind === 'reward' && field('recognition_form','text',form.status === 'decision')}
      {form.kind === 'discipline' && <>{field('incident_reason','textarea',form.status === 'decision')}{field('measure','text',form.status === 'decision')}</>}
      {form.status === 'decision' && <div className="homeroom-fields">{field('decision_reference','text',true)}{field('decision_date','date',true)}</div>}
      <div className="homeroom-actions"><button type="submit" className="catalog-button catalog-button-primary" disabled={busy}>{t('homeroom21.save')}</button><button type="button" className="catalog-button catalog-button-secondary" disabled={busy} onClick={close}>{t('homeroom21.cancel')}</button></div>
    </form>
  </section>;
}

function RecordDetail({ record, history, canEdit, edit, close }) {
  const { t } = useTranslation();
  const fields = ['event_date','title','content','follow_up','follow_up_date','follow_up_result','recognition_form','incident_reason','measure','decision_reference','decision_date','version','created_at','updated_at'];
  const label = key => t('homeroom21.'+(key === 'title' ? 'titleField' : key));
  const readable = (key,value) => value === null || value === undefined || value === '' ? '—' : ['kind','status'].includes(key) ? t('homeroom21.'+value) : String(value);
  return <section className="catalog-panel homeroom-detail" data-testid="homeroom-detail"><div className="homeroom-heading"><h2>{t('homeroom21.details')}</h2><div className="homeroom-actions">{canEdit && <button className="catalog-button catalog-button-secondary" onClick={edit}>{t('homeroom21.edit')}</button>}<button className="catalog-button catalog-button-secondary" onClick={close}>{t('homeroom21.back')}</button></div></div>
    <p><strong>{t('homeroom21.'+record.kind)}</strong> · {t('homeroom21.'+record.status)}</p>
    <dl>{fields.filter(key => record[key] !== null && record[key] !== undefined && record[key] !== '').map(key => <div key={key}><dt>{t('homeroom21.'+(key === 'title' ? 'titleField' : key))}</dt><dd>{String(record[key])}</dd></div>)}</dl>
    <h3>{t('homeroom21.history')}</h3>{history?.length ? <ol className="homeroom-history">{history.map((entry,index) => {
      const changed = entry.before && entry.after ? allFields.filter(key => String(entry.before[key] ?? '') !== String(entry.after[key] ?? '')) : [];
      return <li key={entry.id || index}><strong>{t(entry.action === 'create' ? 'homeroom21.createdAction' : 'homeroom21.updatedAction')}</strong> · {entry.actor_name || entry.user_name || entry.actor || '—'} · {entry.recorded_at || entry.created_at || entry.changed_at || '—'}{entry.action !== 'create' && (changed.length ? <ul>{changed.map(key => <li key={key}><strong>{label(key)}:</strong> {readable(key,entry.before[key])} → {readable(key,entry.after[key])}</li>)}</ul> : <p>{t('homeroom21.noFieldChanges')}</p>)}</li>;
    })}</ol> : <p>{t('homeroom21.noHistory')}</p>}
  </section>;
}

export default function HomeroomTracking() {
  const { t } = useTranslation();
  const [params,setParams] = useSearchParams();
  const [revision,setRevision] = useState(0), [detailId,setDetailId] = useState(''), [editing,setEditing] = useState(false), [formError,setFormError] = useState(null), [busy,setBusy] = useState(false), [message,setMessage] = useState(''), [filter,setFilter] = useState('all');
  const requestKey = useRef('');
  const classes = useData(base, revision);
  const items = classes.data?.items || [];
  const selectedClass = params.get('class_id') || '';
  const year = params.get('year') || (items.find(item => String(item.id) === selectedClass)?.academic_year_id ?? '');
  const filtered = items.filter(item => !year || String(item.academic_year_id) === String(year));
  const classId = filtered.some(item => String(item.id) === selectedClass) ? selectedClass : '';
  const students = useData(classId ? base+'/'+classId+'/students' : null, revision);
  const studentsList = students.data?.items || [];
  const requestedStudent = params.get('student_id') || '';
  const studentId = studentsList.some(item => String(item.id || item.student_id) === requestedStudent) ? requestedStudent : '';
  const recordsPath = classId && studentId ? base+'/'+classId+'/students/'+studentId+'/records' : null;
  const records = useData(recordsPath,revision);
  const detail = useData(recordsPath && detailId ? recordsPath+'/'+detailId : null,revision);
  const person = studentsList.find(item => String(item.id || item.student_id) === studentId);
  const classItem = items.find(item => String(item.id) === classId);
  const years = [...new Map(items.map(item => [String(item.academic_year_id),yearName(item)])).entries()];
  const refresh = () => { setRevision(value => value+1); setFormError(null); setEditing(false); };
  const choose = update => { const next = new URLSearchParams(params); for(const [key,value] of Object.entries(update)) value ? next.set(key,value) : next.delete(key); setParams(next); setDetailId(''); setEditing(false); setMessage(''); };
  const save = async form => {
    setBusy(true); setFormError(null);
    try {
      const body = { ...form, ...(detailId && detail.data?.item ? { version:detail.data.item.version } : { request_key:requestKey.current }) };
      await authRequest(detailId ? recordsPath+'/'+detailId : recordsPath, { method:detailId ? 'PUT' : 'POST', body });
      setEditing(false); setDetailId(''); setMessage(t('homeroom21.saved')); setRevision(value => value+1);
    } catch (error) { setFormError(error); } finally { setBusy(false); }
  };
  const list = (records.data?.items || []).filter(item => filter === 'all' || item.kind === filter);
  return <div className="catalog-page homeroom-page"><header className="catalog-page-heading"><div><h1>{t('homeroom21.title')}</h1><p>{t('homeroom21.subtitle')}</p></div></header>
    <ErrorBox error={classes.error || students.error || records.error || detail.error} retry={refresh} />
    <section className="catalog-panel homeroom-selector"><div className="homeroom-fields">
      <div className="catalog-field"><label htmlFor="hr-year">{t('homeroom21.year')}</label><select id="hr-year" value={String(year)} onChange={event => choose({ year:event.target.value, class_id:'', student_id:'' })}><option value="">{t('homeroom21.all')}</option>{years.map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></div>
      <div className="catalog-field"><label htmlFor="hr-class">{t('homeroom21.class')}</label><select id="hr-class" value={classId} onChange={event => choose({ class_id:event.target.value, student_id:'' })}><option value="">{t('homeroom21.select')}</option>{filtered.map(item => <option key={item.id} value={item.id}>{names(item)}</option>)}</select></div>
      <div className="catalog-field"><label htmlFor="hr-student">{t('homeroom21.student')}</label><select id="hr-student" value={studentId} disabled={!classId} onChange={event => choose({ student_id:event.target.value })}><option value="">{t('homeroom21.select')}</option>{studentsList.map(item => <option key={item.id || item.student_id} value={item.id || item.student_id}>{names(item)}{item.code ? ' · '+item.code : ''}</option>)}</select></div>
    </div>{(classes.loading || students.loading) && <p role="status">{t('homeroom21.loading')}</p>}{classes.data && !items.length && <p>{t('homeroom21.emptyClasses')}</p>}{students.data && !studentsList.length && <p>{t('homeroom21.emptyStudents')}</p>}{requestedStudent && students.data && !studentId && <p role="alert">{t('homeroom21.unassigned')}</p>}</section>
    {message && <p role="status">{message}</p>}
    {records.loading && <p role="status">{t('homeroom21.loading')}</p>}
    {!studentId && !classes.error && <p>{t('homeroom21.chooseStudent')}</p>}
    {records.data && !editing && !detailId && <section className="catalog-panel homeroom-timeline" data-testid="homeroom-timeline"><div className="homeroom-heading"><div><h2>{names(person)}</h2><p>{t('homeroom21.classAtTime')}: {names(classItem)}</p><Link to={'/students/'+studentId}>{t('homeroom21.profile')}</Link></div>{records.data.can_write && <button className="catalog-button catalog-button-primary" onClick={() => { requestKey.current=stamp(); setFormError(null); setEditing(true); }}>{t('homeroom21.add')}</button>}</div>
      <div className="catalog-field homeroom-filter"><label htmlFor="hr-filter">{t('homeroom21.filter')}</label><select id="hr-filter" value={filter} onChange={event => setFilter(event.target.value)}>{['all','note','reward','discipline'].map(value => <option key={value} value={value}>{t('homeroom21.'+value)}</option>)}</select></div>
      {list.length ? <ol className="homeroom-list">{list.map(item => <li key={item.id}><div><span className="homeroom-date">{item.event_date}</span><h3>{item.title}</h3><span className="homeroom-badge">{t('homeroom21.'+item.kind)}</span> <span className="homeroom-badge">{t('homeroom21.'+item.status)}</span></div><button className="catalog-button catalog-button-secondary" onClick={() => setDetailId(String(item.id))}>{t('homeroom21.details')}</button></li>)}</ol> : <p>{t('homeroom21.empty')}</p>}
    </section>}
    {detail.loading && <p role="status">{t('homeroom21.loading')}</p>}
    {detail.data?.item && !editing && <RecordDetail record={detail.data.item} history={detail.data.history || []} canEdit={(detail.data.can_write ?? records.data?.can_write) && (detail.data.item.status !== 'decision' || (detail.data.can_decide ?? records.data?.can_decide))} edit={() => { setFormError(null); setEditing(true); }} close={() => setDetailId('')} />}
    {editing && <RecordForm key={detailId || 'new'} item={detailId ? detail.data?.item : null} canDecide={detailId ? (detail.data?.can_decide ?? records.data?.can_decide) : records.data?.can_decide} onClose={() => setEditing(false)} onSave={save} error={formError} busy={busy} reload={refresh} />}
  </div>;
}
