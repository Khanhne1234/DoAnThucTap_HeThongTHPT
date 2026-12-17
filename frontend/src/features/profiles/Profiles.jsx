import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Eye, Pencil, Plus, RefreshCw, Search, UserRound } from 'lucide-react';
import { authRequest } from '../../api/auth.js';
import ForbiddenPage from '../dashboard/ForbiddenPage.jsx';
import { useProfilePermissions } from './ProfileContext.jsx';
import '../catalogs/catalogs.css';
import '../teachers/teachers.css';
import './profiles.css';

const studentFields = [
  { key: 'code', required: true }, { key: 'full_name', required: true }, { key: 'date_of_birth', type: 'date', required: true },
  { key: 'gender', options: ['male','female','other','undisclosed'], required: true }, { key: 'avatar_url', type: 'url' },
  { key: 'email', type: 'email' }, { key: 'phone' }, { key: 'permanent_address' }, { key: 'temporary_address' },
  { key: 'admitted_on', type: 'date' }, { key: 'status', options: ['active','reserved','transferred','graduated','inactive'], required: true }, { key: 'account_username' },
];
const guardianFields = [
  { key: 'code', required: true }, { key: 'full_name', required: true }, { key: 'email', type: 'email' }, { key: 'phone' },
  { key: 'address' }, { key: 'occupation' }, { key: 'workplace' }, { key: 'status', options: ['active','inactive'], required: true }, { key: 'account_username' },
];
const groups = { students: studentFields, guardians: guardianFields };
const field = (t, name) => t('profiles.fields.' + name);
const option = (t, value, kind) => t('profiles.options.' + (kind === 'guardians' && value === 'active' ? 'guardianActive' : kind === 'guardians' && value === 'inactive' ? 'guardianInactive' : value), { defaultValue: String(value || '—') });
const relationCode = value => ({ 'Cha': 'father', 'Mẹ': 'mother', 'Người giám hộ': 'guardian', 'Khác': 'other' }[value] || value);
const keyForError = error => ({ DUPLICATE_CODE: 'duplicate', DUPLICATE_RELATION: 'duplicate', ACCOUNT_ALREADY_LINKED: 'accountLinked', ACCOUNT_INVALID: 'accountInvalid', FORBIDDEN: 'forbidden', NOT_FOUND: 'notFound', VALIDATION_ERROR: 'required' }[error?.code] || (error?.status === 403 ? 'forbidden' : error?.status === 404 ? 'notFound' : 'error'));
const shown = value => value === null || value === undefined || value === '' ? '—' : String(value);
function relationEffective(relation) {
  const now = new Date(); const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
  return Boolean(Number(relation.is_active)) && (!relation.starts_on || relation.starts_on <= today) && (!relation.ends_on || relation.ends_on >= today);
}
async function allItems(path, signal) {
  let page = 1, pages = 1, items = [];
  do { const data = await authRequest(path + (path.includes('?') ? '&' : '?') + 'page=' + page + '&per_page=100', { signal }); items = items.concat(data.items || []); pages = data.pagination?.total_pages || 0; page++; } while (page <= pages);
  return items;
}

function Avatar({ person }) {
  let url; try { const candidate = new URL(person?.avatar_url); if (['http:', 'https:'].includes(candidate.protocol)) url = candidate.href; } catch { /* optional */ }
  return <span className="teacher-avatar">{url ? <img src={url} alt="" onError={e => { e.currentTarget.hidden = true; }} /> : <UserRound size={22} aria-hidden="true" />}</span>;
}
function AccessState({ children, permitted }) {
  const acl = useProfilePermissions(); const { t } = useTranslation();
  if (acl.loading) return <p role="status">{t('profiles.loading')}</p>;
  if (acl.error) return <div role="alert">{t('profiles.error')} <button onClick={acl.refresh}>{t('profiles.retry')}</button></div>;
  return permitted(acl) ? children : <ForbiddenPage />;
}
function EditDialog({ kind, item, onClose, onSaved }) {
  const { t } = useTranslation(); const dialog = useRef(null); const fields = groups[kind];
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(f => [f.key, String(item?.[f.key] ?? (f.key === 'status' ? 'active' : ''))])));
  const [errors, setErrors] = useState({}); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => { if (node?.open) node.close(); }; }, []);
  async function submit(event) {
    event.preventDefault(); if (busy) return;
    const found = {}; for (const f of fields) if (f.required && !values[f.key].trim()) found[f.key] = 'required';
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) found.email = 'invalidEmail';
    const today = new Date(); const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0,10);
    if (values.date_of_birth && values.date_of_birth >= local) found.date_of_birth = 'invalidDate';
    if (values.admitted_on && (values.admitted_on > local || (values.date_of_birth && values.admitted_on <= values.date_of_birth))) found.admitted_on = 'invalidDate';
    if (Object.keys(found).length) { setErrors(found); return; }
    if (item?.id && values.status !== item.status && !window.confirm(t('profiles.confirmStatus'))) return;
    const body = Object.fromEntries(fields.map(f => [f.key, values[f.key].trim() || null]));
    setBusy(true); setError('');
    try { await authRequest('/api/' + kind + (item?.id ? '/' + item.id : ''), { method: item?.id ? 'PATCH' : 'POST', body }); onSaved(); }
    catch (e) { const k = keyForError(e); setError(k); if (e.code === 'DUPLICATE_CODE') setErrors({ code: k }); if (e.code === 'ACCOUNT_INVALID' || e.code === 'ACCOUNT_ALREADY_LINKED') setErrors({ account_username: k }); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialog} className="catalog-dialog profile-dialog" aria-labelledby="profile-dialog-title" onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className="catalog-dialog-header"><h2 id="profile-dialog-title">{t(item?.id ? 'profiles.edit' : kind === 'students' ? 'profiles.addStudent' : 'profiles.addGuardian')}</h2><button className="catalog-close" onClick={onClose} disabled={busy} aria-label={t('profiles.close')}>×</button></div>
    <form onSubmit={submit} noValidate><div className="catalog-dialog-fields">{fields.map(f => {
      const id = 'profile-' + f.key, err = errors[f.key]; const props = { id, value: values[f.key], disabled: busy, required: f.required,
        'aria-invalid': Boolean(err), 'aria-describedby': err ? id + '-error' : undefined,
        onChange: e => { setValues(v => ({...v, [f.key]: e.target.value})); setErrors(v => ({...v, [f.key]: ''})); setError(''); } };
      return <div className="catalog-field" key={f.key}><label htmlFor={id}>{field(t,f.key)} {f.required && <span aria-hidden="true">*</span>}</label>
        {f.options ? <select {...props}>{!f.required && <option value="">—</option>}{f.options.map(v => <option key={v} value={v}>{option(t,v,kind)}</option>)}</select> : <input {...props} type={f.type || 'text'} />}
        {err && <p className="catalog-field-error" id={id + '-error'}>{t('profiles.' + err)}</p>}</div>;
    })}</div>{error && <p className="catalog-alert-error" role="alert">{t('profiles.' + error)}</p>}
    <div className="catalog-dialog-actions"><button type="button" className="catalog-button catalog-button-secondary" onClick={onClose} disabled={busy}>{t('profiles.cancel')}</button><button className="catalog-button catalog-button-primary" disabled={busy}>{t(busy ? 'profiles.saving' : 'profiles.save')}</button></div></form>
  </dialog>;
}

export function ProfileList({ kind }) {
  const acl = useProfilePermissions(); const allowed = kind === 'students' ? acl.studentRead || acl.studentScoped : acl.guardianRead;
  return <AccessState permitted={() => allowed}><ProfileListContent key={kind} kind={kind} /></AccessState>;
}
function ProfileListContent({ kind }) {
  const { t } = useTranslation(); const acl = useProfilePermissions(); const canWrite = kind === 'students' ? acl.studentWrite : acl.guardianWrite;
  const [params] = useSearchParams();
  const [query,setQuery]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[year,setYear]=useState(''),[grade,setGrade]=useState(''),[classId,setClassId]=useState(params.get('class_id') || ''),[sort,setSort]=useState('full_name'),[page,setPage]=useState(1),[revision,setRevision]=useState(0);
  const [result,setResult]=useState(null),[stats,setStats]=useState(null),[years,setYears]=useState([]),[classes,setClasses]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[editing,setEditing]=useState(null),[notice,setNotice]=useState(false);
  useEffect(() => { if (kind !== 'students') return; const ctrl = new AbortController(); allItems('/api/academic-years',ctrl.signal).then(setYears).catch(()=>{}); return () => ctrl.abort(); }, [kind]);
  useEffect(() => { if (kind !== 'students') return; const ctrl = new AbortController(); authRequest('/api/profiles/classes',{signal:ctrl.signal}).then(d=>setClasses(d.items||[])).catch(()=>{}); return () => ctrl.abort(); }, [kind]);
  useEffect(() => { const ctrl = new AbortController(); setLoading(true); setError(''); const p = new URLSearchParams({page:String(page),per_page:'10',sort,direction:'asc'}); if(search)p.set('search',search); if(status)p.set('status',status); if(year)p.set('academic_year_id',year); if(grade)p.set('grade',grade); if(classId)p.set('class_id',classId);
    authRequest('/api/'+kind+'?'+p,{signal:ctrl.signal}).then(d=>{setResult(d); if(kind==='students' && !acl.studentRead) setStats(d.summary);}).catch(e=>{if(!ctrl.signal.aborted)setError(keyForError(e));}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false);}); return ()=>ctrl.abort();
  },[kind,page,search,status,year,grade,classId,sort,revision,acl.studentRead]);
  useEffect(()=>{ if(kind!=='students' || !acl.studentRead)return; const ctrl=new AbortController(); authRequest('/api/students/statistics',{signal:ctrl.signal}).then(setStats).catch(()=>{});return ()=>ctrl.abort(); },[kind,acl.studentRead,revision]);
  const change = setter => e => {setPage(1);setter(e.target.value);};
  const columns = kind === 'students' ? ['code','photo','full_name','grade','class_name','year_name','status','actions'] : ['code','full_name','phone','email','student_count','status','actions'];
  const openEdit=async row=>{try{const d=await authRequest('/api/'+kind+'/'+row.id);setEditing(d.item);}catch(e){setError(keyForError(e));}};
  return <div className="catalog-page profile-page"><header className="catalog-page-heading"><div><h1>{t('profiles.'+kind)}</h1><p>{t('profiles.description')}</p></div>{canWrite && <button className="catalog-button catalog-button-primary" onClick={()=>setEditing({})}><Plus size={18}/>{t(kind==='students'?'profiles.addStudent':'profiles.addGuardian')}</button>}</header>
    {kind==='students' && <section className="catalog-stats profile-stats" aria-label={t('profiles.statusSummary')}>{['total','active','reserved','other'].map(k=><article className="catalog-stat" key={k}><span>{k==='total'?t('profiles.students'):k==='other'?t('profiles.other'):option(t,k,kind)}</span><strong>{stats?.[k] ?? (k==='other' && ['transferred','graduated','inactive'].every(key => Number.isInteger(stats?.[key])) ? stats.transferred+stats.graduated+stats.inactive : '—')}</strong></article>)}</section>}
    {notice && <p className="teacher-notice" role="status">{t('profiles.saved')}</p>}<section className="catalog-panel"><div className="catalog-panel-heading"><h2>{t('profiles.'+kind)}</h2><button className="catalog-icon-button" onClick={()=>setRevision(v=>v+1)} title={t('profiles.refresh')} aria-label={t('profiles.refresh')}><RefreshCw size={18}/></button></div>
    <div className="catalog-toolbar"><form className="catalog-search" onSubmit={e=>{e.preventDefault();setPage(1);setSearch(query.trim());}}><label className="visually-hidden" htmlFor="profile-search">{t('profiles.search')}</label><input id="profile-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('profiles.search')}/><button aria-label={t('profiles.find')}><Search size={18}/></button></form>
      <label>{field(t,'status')}<select value={status} onChange={change(setStatus)}><option value="">{t('profiles.all')}</option>{(kind==='students'?['active','reserved','transferred','graduated','inactive']:['active','inactive']).map(s=><option key={s} value={s}>{option(t,s,kind)}</option>)}</select></label>
      {kind==='students' && <><label>{t('profiles.filterYear')}<select value={year} onChange={e=>{change(setYear)(e);setClassId('');}}><option value="">{t('profiles.all')}</option>{years.map(y=><option value={y.id} key={y.id}>{y.name||y.code}</option>)}</select></label><label>{t('profiles.filterGrade')}<select value={grade} onChange={e=>{change(setGrade)(e);setClassId('');}}><option value="">{t('profiles.all')}</option>{[10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>{field(t,'class_name')}<select value={classId} onChange={change(setClassId)}><option value="">{t('profiles.all')}</option>{classes.filter(c=>(!year||String(c.year_id)===year)&&(!grade||String(c.grade)===grade)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></>}
      <label>{t('profiles.sort')}<select value={sort} onChange={change(setSort)}><option value="full_name">{field(t,'full_name')}</option><option value="code">{field(t,'code')}</option></select></label></div>
    {error && <p className="catalog-alert-error" role="alert">{t('profiles.'+error)} <button onClick={()=>setRevision(v=>v+1)}>{t('profiles.retry')}</button></p>}
    {loading?<p className="catalog-empty" role="status">{t('profiles.loading')}</p>:<div className="catalog-table-wrap"><table><thead><tr>{columns.map(c=><th scope="col" key={c}>{field(t,c)}</th>)}</tr></thead><tbody>{result?.items?.length?result.items.map(row=><tr key={row.id}>{columns.map(c=><td key={c}>{c==='photo'?<Avatar person={row}/>:c==='status'?<span className={'teacher-status teacher-status-'+row.status}>{option(t,row.status,kind)}</span>:c==='actions'?<div className="catalog-row-actions"><Link className="catalog-icon-button" to={'/'+kind+'/'+row.id} title={t('profiles.view')} aria-label={t('profiles.view')+' '+row.full_name}><Eye size={17}/></Link>{canWrite && <button className="catalog-icon-button" title={t('profiles.edit')} aria-label={t('profiles.edit')+' '+row.full_name} onClick={()=>openEdit(row)}><Pencil size={17}/></button>}</div>:shown(row[c])}</td>)}</tr>):<tr><td className="catalog-empty" colSpan={columns.length}>{t('profiles.empty')}</td></tr>}</tbody></table></div>}
    <div className="catalog-pagination"><span>{t('profiles.page',{page,pages:Math.max(1,result?.pagination?.total_pages||1),total:result?.pagination?.total||0})}</span><div><button disabled={loading||page<=1} onClick={()=>setPage(v=>v-1)}>{t('profiles.previous')}</button><button disabled={loading||page>=(result?.pagination?.total_pages||1)} onClick={()=>setPage(v=>v+1)}>{t('profiles.next')}</button></div></div></section>
    {editing && <EditDialog kind={kind} item={editing} onClose={()=>setEditing(null)} onSaved={()=>{setEditing(null);setNotice(true);setRevision(v=>v+1);}}/>}</div>;
}

function RelationDialog({ studentId, guardianId, existing, onClose, onSaved }) {
  const { t } = useTranslation(); const ref=useRef(null); const [guardians,setGuardians]=useState([]),[students,setStudents]=useState([]); const [values,setValues]=useState({student_id:studentId||existing?.student_id||'',guardian_id:guardianId||existing?.guardian_id||'',relationship:relationCode(existing?.relationship)||'father',is_primary:Boolean(Number(existing?.is_primary||0)),is_active:existing ? Boolean(Number(existing.is_active)) : true,starts_on:existing?.starts_on||new Date().toISOString().slice(0,10),ends_on:existing?.ends_on||''}); const [busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{const n=ref.current;n?.showModal();return ()=>{if(n?.open)n.close();};},[]);
  useEffect(()=>{if(existing)return;const ctrl=new AbortController();allItems(guardianId?'/api/students':'/api/guardians',ctrl.signal).then(guardianId?setStudents:setGuardians).catch(()=>setError('error'));return()=>ctrl.abort();},[existing,guardianId]);
  async function submit(e){e.preventDefault();if(busy)return;if(!values.student_id||!values.guardian_id||!values.relationship||!values.starts_on){setError('required');return;}if(existing&&existing.is_active&&!values.is_active&&!window.confirm(t('profiles.confirmEnd')))return;setBusy(true);setError('');try{const body={relationship:values.relationship,is_primary:values.is_primary,is_active:values.is_active,starts_on:values.starts_on,ends_on:values.ends_on||null};if(!existing)body.guardian_id=Number(values.guardian_id);await authRequest('/api/students/'+values.student_id+'/guardians'+(existing?'/'+values.guardian_id:''),{method:existing?'PATCH':'POST',body});onSaved();}catch(err){setError(keyForError(err));}finally{setBusy(false);}}
  return <dialog ref={ref} className="catalog-dialog" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}><div className="catalog-dialog-header"><h2>{t(existing?'profiles.editLink':'profiles.link')}</h2><button className="catalog-close" onClick={onClose} disabled={busy} aria-label={t('profiles.close')}>×</button></div><form onSubmit={submit}><div className="catalog-dialog-fields">
    {!existing && !guardianId && <div className="catalog-field"><label htmlFor="relation-guardian">{t('profiles.chooseGuardian')}</label><select id="relation-guardian" value={values.guardian_id} onChange={e=>setValues(v=>({...v,guardian_id:e.target.value}))}><option value="">{t('profiles.select')}</option>{guardians.map(g=><option key={g.id} value={g.id}>{g.code} · {g.full_name}</option>)}</select></div>}
    {!existing && guardianId && <div className="catalog-field"><label htmlFor="relation-student">{t('profiles.chooseStudent')}</label><select id="relation-student" value={values.student_id} onChange={e=>setValues(v=>({...v,student_id:e.target.value}))}><option value="">{t('profiles.select')}</option>{students.map(s=><option key={s.id} value={s.id}>{s.code} · {s.full_name}</option>)}</select></div>}
    <div className="catalog-field"><label htmlFor="relation-type">{field(t,'relationship')}</label><select id="relation-type" value={values.relationship} onChange={e=>setValues(v=>({...v,relationship:e.target.value}))}>{['father','mother','guardian','other'].map(r=><option key={r} value={r}>{option(t,r==='other'?'other_relation':r)}</option>)}</select></div>
    {['starts_on','ends_on'].map(k=><div className="catalog-field" key={k}><label htmlFor={'relation-'+k}>{field(t,k)}</label><input id={'relation-'+k} type="date" value={values[k]} onChange={e=>setValues(v=>({...v,[k]:e.target.value}))}/></div>)}
    {['is_primary','is_active'].map(k=><label className="profile-check" key={k}><input type="checkbox" checked={values[k]} onChange={e=>setValues(v=>({...v,[k]:e.target.checked}))}/>{field(t,k)}</label>)}
    </div>{error && <p className="catalog-alert-error" role="alert">{t('profiles.'+error)}</p>}<div className="catalog-dialog-actions"><button type="button" className="catalog-button catalog-button-secondary" onClick={onClose}>{t('profiles.cancel')}</button><button className="catalog-button catalog-button-primary" disabled={busy}>{t(busy?'profiles.saving':'profiles.save')}</button></div></form></dialog>;
}

export function ProfileDetail({ kind, self = false }) {
  const acl=useProfilePermissions();const permitted = kind==='students' ? acl.studentRead||acl.studentScoped||acl.studentSelf||acl.guardianSelf : acl.guardianRead||acl.guardianSelf;
  return <AccessState permitted={()=>permitted}><DetailContent key={kind+String(self)} kind={kind} self={self}/></AccessState>;
}
function DetailContent({ kind, self }) {
  const { id }=useParams(), {t}=useTranslation(), acl=useProfilePermissions();const [item,setItem]=useState(null),[relations,setRelations]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[relationError,setRelationError]=useState(''),[revision,setRevision]=useState(0),[edit,setEdit]=useState(false),[relation,setRelation]=useState(null);
  const canWrite=kind==='students'?acl.studentWrite:acl.guardianWrite; const canSeeRelations=kind==='guardians'?(acl.guardianRead||self):(acl.studentRead||self);
  useEffect(()=>{const ctrl=new AbortController();setLoading(true);setError('');authRequest('/api/'+kind+'/'+(self?'me':encodeURIComponent(id)),{signal:ctrl.signal}).then(d=>setItem(d.item)).catch(e=>{if(!ctrl.signal.aborted)setError(keyForError(e));}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});return()=>ctrl.abort();},[id,kind,self,revision]);
  useEffect(()=>{if(!item?.id||!canSeeRelations){setRelations([]);return;}const ctrl=new AbortController();setRelationError('');authRequest(kind==='students'?'/api/students/'+item.id+'/guardians':self?'/api/guardians/me/students':'/api/guardians/'+item.id+'/students',{signal:ctrl.signal}).then(d=>setRelations(d.items||[])).catch(()=>{if(!ctrl.signal.aborted)setRelationError('error');});return()=>ctrl.abort();},[item?.id,kind,self,canSeeRelations,revision]);
  if(loading)return <p role="status">{t('profiles.loading')}</p>;if(error||!item)return <div className="catalog-page"><p role="alert">{t('profiles.'+(error||'notFound'))}</p><Link to="/dashboard">{t('dashboardNav.dashboard')}</Link></div>;
  const names=kind==='students'?['code','date_of_birth','gender','email','phone','permanent_address','temporary_address','admitted_on','status','account_username']:['code','phone','email','address','occupation','workplace','status','account_username'];
  const visible=names.filter(k=>Object.prototype.hasOwnProperty.call(item,k));
  const info=k=>k==='status'||k==='gender'?option(t,item[k],kind):shown(item[k]);
  const guardianChild = kind === 'students' && acl.guardianSelf && !acl.studentRead && !acl.studentScoped;
  return <div className="catalog-page profile-page"><header className="catalog-page-heading"><div>{!self&&<Link className="teacher-back" to={guardianChild?'/guardians/me/students':'/'+kind}><ArrowLeft size={16}/>{t(guardianChild?'profiles.children':'profiles.'+kind)}</Link>}<h1>{t(self?(kind==='students'?'profiles.studentSelf':'profiles.guardianSelf'):(kind==='students'?'profiles.studentDetail':'profiles.guardianDetail'))}</h1><p>{t('profiles.description')}</p></div>{canWrite&&!self&&<button className="catalog-button catalog-button-primary" onClick={()=>setEdit(true)}><Pencil size={18}/>{t('profiles.edit')}</button>}</header>
    <section className="catalog-panel teacher-overview"><Avatar person={item}/><div><h2>{item.full_name}</h2><p>{item.code} {item.class_name?'· '+item.class_name:''} {item.year_name?'· '+item.year_name:''}</p></div><span className={'teacher-status teacher-status-'+item.status}>{option(t,item.status,kind)}</span></section>
    <section className="catalog-panel teacher-detail-section"><h2>{t('profiles.personal')}</h2><dl>{visible.map(k=><div key={k}><dt>{field(t,k)}</dt><dd>{info(k)}</dd></div>)}</dl></section>
    {kind==='students'&&<section className="catalog-panel teacher-detail-section"><h2>{t('profiles.learning')}</h2><dl>{['grade','class_name','year_name','homeroom_teacher'].map(k=><div key={k}><dt>{field(t,k)}</dt><dd>{k==='class_name'&&item.class_id?<Link to={'/classes/'+item.class_id}>{shown(item[k])}</Link>:shown(item[k])}</dd></div>)}</dl><Link to={'/students/'+item.id+'/enrollment-history'}>{t('classes11.studentHistory')}</Link>{!self&&(acl.studentRead||acl.studentScoped)&&<p><Link to={'/homeroom-tracking?class_id='+encodeURIComponent(item.class_id||'')+'&student_id='+encodeURIComponent(item.id)}>{t('homeroom21.openTracking')}</Link></p>}<p>{t('profiles.schoolSummary')}</p></section>}
    {canSeeRelations&&<section className="catalog-panel teacher-detail-section"><div className="profile-section-heading"><h2>{t(kind==='students'?'profiles.family':'profiles.linkedChildren')}</h2>{acl.studentWrite&&<button className="catalog-button catalog-button-secondary" onClick={()=>setRelation({})}><Plus size={16}/>{t('profiles.link')}</button>}</div>{relationError&&<p role="alert">{t('profiles.'+relationError)}</p>}{relations.length?<ul className="profile-relations">{relations.map((r,i)=>{const student=kind==='guardians', name=student?r.full_name:r.guardian_name||r.full_name, code=student?r.code:r.guardian_code||r.code, rel=relationCode(r.relationship);return <li key={(r.guardian_id||r.id||i)}><div><strong>{name||'—'}</strong><span>{code||''} {rel?'· '+option(t,rel==='other'?'other_relation':rel):''} {r.class_name?'· '+r.class_name:''} · {relationEffective(r)?t('profiles.effective'):t('profiles.notEffective')}{Number(r.is_primary)?' · '+t('profiles.primary'):''}</span><span>{field(t,'starts_on')}: {shown(r.starts_on)} · {field(t,'ends_on')}: {shown(r.ends_on)}</span></div><div>{student&&<Link to={'/students/'+r.id}>{t('profiles.openProfile')}</Link>} {acl.studentWrite&&<button type="button" className="catalog-button catalog-button-secondary" onClick={()=>setRelation(student?{...r,student_id:r.id,guardian_id:item.id}:r)}>{t('profiles.editLink')}</button>}</div></li>;})}</ul>:<p>{t(kind==='students'?'profiles.noFamily':'profiles.noChildren')}</p>}</section>}
    {kind==='students'&&<section className="catalog-panel teacher-detail-section"><h2>{t('profiles.history')}</h2>{Array.isArray(item.class_history)&&item.class_history.length?<ul className="profile-relations">{item.class_history.map((h,i)=><li key={i}><div><strong>{shown(h.year_name)} · {shown(h.class_name)}</strong><span>{field(t,'starts_on')}: {shown(h.starts_on)} · {field(t,'ends_on')}: {shown(h.ends_on)}</span></div></li>)}</ul>:<p>{t('profiles.empty')}</p>}<p>{t('profiles.unavailable')}</p></section>}
    {edit&&<EditDialog kind={kind} item={item} onClose={()=>setEdit(false)} onSaved={()=>{setEdit(false);setRevision(v=>v+1);}}/>}
    {relation&&<RelationDialog studentId={kind==='students'?item.id:relation.student_id} guardianId={kind==='guardians'?item.id:undefined} existing={relation.guardian_id?relation:null} onClose={()=>setRelation(null)} onSaved={()=>{setRelation(null);setRevision(v=>v+1);}}/>}
  </div>;
}

export function ChildrenPage() {
  const acl=useProfilePermissions();return <AccessState permitted={()=>acl.guardianSelf}><ChildrenContent/></AccessState>;
}
function ChildrenContent() {
  const {t}=useTranslation();const [items,setItems]=useState([]),[selected,setSelected]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('');
  useEffect(()=>{const ctrl=new AbortController();authRequest('/api/guardians/me/students',{signal:ctrl.signal}).then(d=>{setItems(d.items||[]);setSelected(String(d.items?.[0]?.id||''));}).catch(e=>{if(!ctrl.signal.aborted)setError(keyForError(e));}).finally(()=>{if(!ctrl.signal.aborted)setLoading(false);});return()=>ctrl.abort();},[]);
  const child=items.find(x=>String(x.id)===selected);return <div className="catalog-page profile-page"><header className="catalog-page-heading"><div><h1>{t('profiles.children')}</h1><p>{t('profiles.description')}</p></div></header><section className="catalog-panel teacher-detail-section">{loading?<p role="status">{t('profiles.loading')}</p>:error?<p role="alert">{t('profiles.'+error)}</p>:!items.length?<p>{t('profiles.noChildren')}</p>:<><label className="profile-child-select">{t('profiles.chooseChild')}<select value={selected} onChange={e=>setSelected(e.target.value)}>{items.map(c=><option key={c.id} value={c.id}>{c.full_name} · {c.code}</option>)}</select></label>{child&&<div className="profile-child-card"><Avatar person={child}/><div><h2>{child.full_name}</h2><p>{child.code} · {shown(child.class_name)} · {shown(child.year_name)}</p><Link to={'/students/'+child.id}>{t('profiles.openProfile')}</Link></div></div>}</>}<p>{t('profiles.schoolSummary')}</p></section></div>;
}
