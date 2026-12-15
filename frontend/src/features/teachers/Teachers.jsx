import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Search, RefreshCw, Eye, Pencil, UserRound, ArrowLeft } from 'lucide-react';
import { authErrorKey, authRequest } from '../../api/auth.js';
import ForbiddenPage from '../dashboard/ForbiddenPage.jsx';
import { useTeacherPermissions } from './TeacherContext.jsx';
import '../catalogs/catalogs.css';
import './teachers.css';

const groups = [
  { key: 'personal', fields: [
    { name: 'code', required: true, maxLength: 30 }, { name: 'full_name', required: true, maxLength: 150 },
    { name: 'date_of_birth', type: 'date' }, { name: 'gender', options: ['male', 'female', 'other', 'undisclosed'] },
    { name: 'avatar_url', type: 'url', maxLength: 500 }, { name: 'phone', type: 'tel', maxLength: 30 },
    { name: 'email', type: 'email', maxLength: 150 }, { name: 'address', maxLength: 255 },
  ] },
  { key: 'professional', fields: [
    { name: 'main_subject_id', type: 'subject' }, { name: 'department', maxLength: 150 },
    { name: 'qualification', maxLength: 150 }, { name: 'training_school', maxLength: 150 },
    { name: 'training_major', maxLength: 150 }, { name: 'degree', maxLength: 150 },
    { name: 'certificates', type: 'textarea' }, { name: 'started_on', type: 'date' },
    { name: 'experience_years', type: 'number', min: 0, max: 100 },
    { name: 'achievements', type: 'textarea' }, { name: 'professional_notes', type: 'textarea' },
  ] },
  { key: 'employment', fields: [
    { name: 'position', maxLength: 150 }, { name: 'status', options: ['active', 'on_leave', 'inactive'], required: true },
    { name: 'account_username', maxLength: 100 },
  ] },
];
const fields = groups.flatMap(g => g.fields);
const errors = { VALIDATION_ERROR: 'teachers.errors.validation', DUPLICATE_CODE: 'teachers.errors.duplicate',
  ACCOUNT_INVALID: 'teachers.errors.accountInvalid', ACCOUNT_ALREADY_LINKED: 'teachers.errors.accountLinked',
  NOT_FOUND: 'teachers.errors.notFound', FORBIDDEN: 'teachers.errors.forbidden' };
const fieldError = error => errors[error.code] || authErrorKey(error);
const empty = value => value === null || value === undefined || value === '';

function Avatar({ person }) {
  let url = null;
  try { const parsed = new URL(person.avatar_url); if (['http:', 'https:'].includes(parsed.protocol)) url = parsed.href; } catch { /* Optional avatar. */ }
  return <span className="teacher-avatar">{url ? <img src={url} alt="" onError={event => { event.currentTarget.hidden = true; }} /> : <UserRound size={22} strokeWidth={1.5} aria-hidden="true" />}</span>;
}

function valueOf(person, field, t) {
  const value = person[field];
  if (empty(value)) return '—';
  if (field === 'main_subject_id') return person.main_subject_name || '—';
  if (field === 'gender' || field === 'status') return t('teachers.options.' + value, { defaultValue: String(value) });
  return String(value);
}

function TeacherDialog({ person, subjects, onClose, onSaved }) {
  const { t } = useTranslation();
  const dialog = useRef(null);
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(f => [f.name, String(person?.[f.name] ?? (f.name === 'status' ? 'active' : ''))])));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => { if (node?.open) node.close(); }; }, []);
  function validate() {
    const e = {};
    for (const field of fields) {
      const value = values[field.name].trim();
      if (field.required && !value) e[field.name] = 'teachers.required';
      else if (field.maxLength && value.length > field.maxLength) e[field.name] = 'teachers.tooLong';
    }
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) e.email = 'teachers.emailInvalid';
    if (values.avatar_url) { try { if (!['http:', 'https:'].includes(new URL(values.avatar_url).protocol)) throw Error(); } catch { e.avatar_url = 'teachers.urlInvalid'; } }
    const today = new Date(); const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (values.date_of_birth && values.date_of_birth >= localDate) e.date_of_birth = 'teachers.birthInvalid';
    if (values.experience_years && (!Number.isInteger(Number(values.experience_years)) || Number(values.experience_years) < 0 || Number(values.experience_years) > 100)) e.experience_years = 'teachers.experienceInvalid';
    return e;
  }
  async function save(event) {
    event.preventDefault(); if (busy) return;
    const next = validate(); setFieldErrors(next); if (Object.keys(next).length) return;
    if (person && person.status !== values.status && !window.confirm(t('teachers.confirmStatus'))) return;
    const body = Object.fromEntries(fields.map(f => { const v = values[f.name].trim(); return [f.name, !v ? null : ['main_subject_id', 'experience_years'].includes(f.name) ? Number(v) : v]; }));
    setBusy(true); setServerError('');
    try { await authRequest('/api/teachers' + (person ? '/' + person.id : ''), { method: person ? 'PATCH' : 'POST', body }); onSaved(person ? 'teachers.updated' : 'teachers.created'); }
    catch (error) {
      const key = fieldError(error); setServerError(key);
      if (error.code === 'DUPLICATE_CODE') setFieldErrors(e => ({ ...e, code: key }));
      if (['ACCOUNT_INVALID', 'ACCOUNT_ALREADY_LINKED'].includes(error.code)) setFieldErrors(e => ({ ...e, account_username: key }));
    } finally { setBusy(false); }
  }
  return <dialog ref={dialog} className="catalog-dialog teacher-dialog" aria-labelledby="teacher-dialog-title" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className="catalog-dialog-header"><h2 id="teacher-dialog-title">{t(person ? 'teachers.edit' : 'teachers.add')}</h2><button type="button" className="catalog-close" aria-label={t('teachers.close')} onClick={onClose} disabled={busy}>×</button></div>
    <form onSubmit={save} noValidate>
      {groups.map(group => <fieldset className="teacher-form-group" key={group.key}><legend>{t('teachers.sections.' + group.key)}</legend><div className="catalog-dialog-fields">
        {group.fields.map(field => { const id = 'teacher-' + field.name, err = fieldErrors[field.name];
          const props = { id, name: field.name, value: values[field.name], disabled: busy, required: field.required, 'aria-invalid': Boolean(err), 'aria-describedby': err ? id + '-error' : undefined,
            onChange: event => { setValues(v => ({ ...v, [field.name]: event.target.value })); setFieldErrors(v => ({ ...v, [field.name]: '' })); setServerError(''); } };
          return <div className={'catalog-field' + (field.type === 'textarea' ? ' catalog-field-wide' : '')} key={field.name}>
            <label htmlFor={id}>{t('teachers.fields.' + field.name)} {field.required && <span aria-hidden="true">*</span>}</label>
            {field.type === 'subject' ? <select {...props}><option value="">{t('teachers.chooseSubject')}</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select> :
             field.options ? <select {...props}>{!field.required && <option value="">—</option>}{field.options.map(v => <option key={v} value={v}>{t('teachers.options.' + v)}</option>)}</select> :
             field.type === 'textarea' ? <textarea {...props} rows="3" maxLength={3000} /> : <input {...props} type={field.type || 'text'} min={field.min} max={field.max} maxLength={field.maxLength} />}
            {err && <p className="catalog-field-error" id={id + '-error'}>{t(err)}</p>}
          </div>;
        })}</div></fieldset>)}
      {serverError && <p className="catalog-alert-error" role="alert">{t(serverError)}</p>}
      <div className="catalog-dialog-actions"><button type="button" className="catalog-button catalog-button-secondary" disabled={busy} onClick={onClose}>{t('teachers.cancel')}</button><button className="catalog-button catalog-button-primary" disabled={busy}>{t(busy ? 'teachers.saving' : 'teachers.save')}</button></div>
    </form>
  </dialog>;
}

function Status({ value }) { const { t } = useTranslation(); return <span className={'teacher-status teacher-status-' + value}>{t('teachers.options.' + value, { defaultValue: value || '—' })}</span>; }

function useSubjects() {
  const [subjects, setSubjects] = useState([]);
  useEffect(() => { const controller = new AbortController(); (async () => {
    let page = 1, pages = 1, result = [];
    do { const data = await authRequest('/api/subjects?page=' + page + '&per_page=100', { signal: controller.signal }); result = result.concat(data.items); pages = data.pagination.total_pages; page++; } while (page <= pages);
    if (!controller.signal.aborted) setSubjects(result);
  })().catch(() => { if (!controller.signal.aborted) setSubjects([]); }); return () => controller.abort(); }, []);
  return subjects;
}

export function TeacherList() {
  const { t } = useTranslation(); const { canRead, canWrite, loading: aclLoading, error: aclError, refresh: refreshAcl } = useTeacherPermissions();
  const subjects = useSubjects(); const [query, setQuery] = useState(''); const [search, setSearch] = useState('');
  const [status, setStatus] = useState(''); const [subject, setSubject] = useState(''); const [department, setDepartment] = useState('');
  const [sort, setSort] = useState('full_name'); const [page, setPage] = useState(1); const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null); const [statistics, setStatistics] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); const [notice, setNotice] = useState('');
  useEffect(() => { if (!canRead) { setLoading(false); return; } const controller = new AbortController(); setLoading(true); setError('');
    const params = new URLSearchParams({ page: String(page), per_page: '10', sort, direction: 'asc' });
    if (search) params.set('search', search); if (status) params.set('status', status); if (subject) params.set('subject_id', subject); if (department) params.set('department', department);
    Promise.all([authRequest('/api/teachers?' + params, { signal: controller.signal }), authRequest('/api/teachers/statistics', { signal: controller.signal })]).then(([data, stats]) => { setResult(data); setStatistics(stats); }).catch(e => { if (!controller.signal.aborted) setError(fieldError(e)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [canRead, page, search, status, subject, department, sort, revision]);
  function reload(message) { setEditing(null); setNotice(message); setRevision(x => x + 1); }
  if (aclLoading) return <p role="status">{t('teachers.loading')}</p>;
  if (aclError) return <div role="alert">{t('teachers.errors.load')} <button onClick={refreshAcl}>{t('common.retry')}</button></div>;
  if (!canRead) return <ForbiddenPage />;
  return <div className="catalog-page teacher-page">
    <header className="catalog-page-heading"><div><h1>{t('teachers.title')}</h1><p>{t('teachers.description')}</p></div>{canWrite && <button className="catalog-button catalog-button-primary" onClick={() => setEditing({})}><Plus size={18} />{t('teachers.add')}</button>}</header>
    <section className="catalog-stats teacher-stats" aria-label={t('teachers.statistics')}>{['total','active','on_leave','inactive'].map(k => <article className="catalog-stat" key={k}><span>{t('teachers.stats.' + k)}</span><strong>{statistics?.[k] ?? '—'}</strong></article>)}</section>
    {notice && <p className="teacher-notice" role="status">{t(notice)}</p>}
    <section className="catalog-panel"><div className="catalog-panel-heading"><div><h2>{t('teachers.list')}</h2><p>{t('teachers.listDescription')}</p></div><button type="button" className="catalog-icon-button" aria-label={t('teachers.refresh')} title={t('teachers.refresh')} onClick={() => setRevision(v => v + 1)}><RefreshCw size={18} /></button></div>
      <div className="catalog-toolbar"><form className="catalog-search" onSubmit={e => { e.preventDefault(); setPage(1); setSearch(query.trim()); }}><label className="visually-hidden" htmlFor="teacher-search">{t('teachers.search')}</label><input id="teacher-search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('teachers.search')} /><button aria-label={t('teachers.search')}><Search size={18} /></button></form>
        <label>{t('teachers.fields.main_subject_id')}<select value={subject} onChange={e => { setPage(1); setSubject(e.target.value); }}><option value="">{t('teachers.allSubjects')}</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>{t('teachers.fields.status')}<select value={status} onChange={e => { setPage(1); setStatus(e.target.value); }}><option value="">{t('teachers.allStatuses')}</option>{['active','on_leave','inactive'].map(v => <option key={v} value={v}>{t('teachers.options.' + v)}</option>)}</select></label>
        <label>{t('teachers.fields.department')}<input className="teacher-filter-input" value={department} onChange={e => { setPage(1); setDepartment(e.target.value); }} /></label>
        <label>{t('teachers.sort')}<select value={sort} onChange={e => { setPage(1); setSort(e.target.value); }}><option value="full_name">{t('teachers.fields.full_name')}</option><option value="code">{t('teachers.fields.code')}</option><option value="status">{t('teachers.fields.status')}</option></select></label>
      </div>
      {error && <p className="catalog-alert-error" role="alert">{t(error)} <button onClick={() => setRevision(v => v + 1)}>{t('common.retry')}</button></p>}
      {loading ? <p className="catalog-empty" role="status">{t('teachers.loading')}</p> : <div className="catalog-table-wrap"><table><thead><tr>{['code','avatar_url','full_name','main_subject_id','qualification','email','status','actions'].map(k => <th scope="col" key={k}>{t(k === 'avatar_url' ? 'teachers.photo' : 'teachers.fields.' + k)}</th>)}</tr></thead><tbody>
        {result?.items?.length ? result.items.map(person => <tr key={person.id}><td>{person.code}</td><td><Avatar person={person} /></td><td>{person.full_name}</td><td>{person.main_subject_name || '—'}</td><td>{person.qualification || '—'}</td><td>{person.email || '—'}</td><td><Status value={person.status} /></td><td><div className="catalog-row-actions"><Link className="catalog-icon-button" to={'/teachers/' + person.id} title={t('teachers.view')} aria-label={t('teachers.view') + ' ' + person.full_name}><Eye size={17} /></Link>{canWrite && <button type="button" className="catalog-icon-button" title={t('teachers.edit')} aria-label={t('teachers.edit') + ' ' + person.full_name} onClick={async () => { try { const data = await authRequest('/api/teachers/' + person.id); setEditing(data.item); } catch (e) { setError(fieldError(e)); } }}><Pencil size={17} /></button>}</div></td></tr>) : <tr><td colSpan="8" className="catalog-empty">{t('teachers.empty')}</td></tr>}
      </tbody></table></div>}
      <div className="catalog-pagination"><span>{t('teachers.page', { page, pages: Math.max(1, result?.pagination?.total_pages || 1), total: result?.pagination?.total || 0 })}</span><div><button disabled={loading || page <= 1} onClick={() => setPage(p => p - 1)}>{t('teachers.previous')}</button><button disabled={loading || page >= (result?.pagination?.total_pages || 1)} onClick={() => setPage(p => p + 1)}>{t('teachers.next')}</button></div></div>
    </section>
    {editing && <TeacherDialog person={editing.id ? editing : null} subjects={subjects} onClose={() => setEditing(null)} onSaved={reload} />}
  </div>;
}

export function TeacherDetail({ self = false }) {
  const { id } = useParams(); const { t } = useTranslation(); const acl = useTeacherPermissions(); const subjects = useSubjects();
  const [person, setPerson] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [edit, setEdit] = useState(false); const [revision, setRevision] = useState(0); const [notice, setNotice] = useState('');
  const allowed = self ? acl.canSelf : acl.canRead;
  useEffect(() => { if (acl.loading) return; if (!allowed) { setLoading(false); return; } const controller = new AbortController(); setLoading(true); setError('');
    authRequest('/api/teachers/' + (self ? 'me' : encodeURIComponent(id)), { signal: controller.signal }).then(data => setPerson(data.item)).catch(e => { if (!controller.signal.aborted) setError(fieldError(e)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort();
  }, [self, id, allowed, acl.loading, revision]);
  if (acl.loading || loading) return <p role="status">{t('teachers.loading')}</p>;
  if (acl.error) return <div role="alert">{t('teachers.errors.load')} <button onClick={acl.refresh}>{t('common.retry')}</button></div>;
  if (!allowed) return <ForbiddenPage />;
  if (error || !person) return <div className="catalog-page"><p role="alert">{t(error || 'teachers.errors.notFound')}</p>{!self && <Link to="/teachers">{t('teachers.back')}</Link>}</div>;
  return <div className="catalog-page teacher-page"><header className="catalog-page-heading"><div>{!self && <Link className="teacher-back" to="/teachers"><ArrowLeft size={16} />{t('teachers.back')}</Link>}<h1>{self ? t('teachers.myProfile') : t('teachers.detail')}</h1><p>{t('teachers.detailDescription')}</p></div>{acl.canWrite && !self && <button className="catalog-button catalog-button-primary" onClick={() => setEdit(true)}><Pencil size={18} />{t('teachers.edit')}</button>}</header>
    {notice && <p className="teacher-notice" role="status">{t(notice)}</p>}
    <section className="catalog-panel teacher-overview"><Avatar person={person} /><div><h2>{person.full_name}</h2><p>{person.code} · {person.main_subject_name || t('teachers.noSubject')}</p><p>{(person.roles || []).map(role => t('roles.' + role, { defaultValue: role })).join(' · ')}</p></div><Status value={person.status} /></section>
    {groups.map(group => <section className="catalog-panel teacher-detail-section" key={group.key}><h2>{t('teachers.sections.' + group.key)}</h2><dl>{group.fields.filter(f => f.name !== 'avatar_url' && f.name !== 'code' && f.name !== 'full_name').map(f => <div key={f.name}><dt>{t('teachers.fields.' + f.name)}</dt><dd>{valueOf(person, f.name, t)}</dd></div>)}</dl></section>)}
    <section className="catalog-panel teacher-detail-section"><h2>{t('teachers.assignment')}</h2><p>{t('teachers.comingSoon')}</p></section>
    {edit && <TeacherDialog person={person} subjects={subjects} onClose={() => setEdit(false)} onSaved={message => { setEdit(false); setNotice(message); setRevision(x => x + 1); }} />}
  </div>;
}
