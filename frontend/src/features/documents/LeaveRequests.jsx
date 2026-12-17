import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import ForbiddenPage from '../dashboard/ForbiddenPage.jsx';
import { useData } from './useData.js';
import '../catalogs/catalogs.css';
import './documents.css';

const root = '/api/leave-requests';
const makeKey = () => globalThis.crypto?.randomUUID?.() || `leave-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const fresh = () => ({starts_on:'', ends_on:'', reason:''});
const display = v => v === null || v === undefined || v === '' ? '—' : String(v);
const statusName = (value,t) => ['submitted','received'].includes(value) ? t('docs23.'+value) : display(value);

function TemplateEditor({item,onSave,busy}) {
  const {t}=useTranslation();
  const [form,setForm]=useState({title:item.title || '',instructions:item.instructions || ''});
  return <form className="catalog-panel docs23-panel" onSubmit={e=>{e.preventDefault();onSave(form);}}>
    <h2>{t('docs23.template')} · {t('docs23.version')} {item.revision}</h2>
    <div className="docs23-field"><label htmlFor="template-title">{t('docs23.templateTitle')}</label><input id="template-title" required maxLength={200} value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></div>
    <div className="docs23-field"><label htmlFor="template-instructions">{t('docs23.templateInstructions')}</label><textarea id="template-instructions" value={form.instructions} maxLength={4000} onChange={e=>setForm({...form,instructions:e.target.value})}/></div>
    <button className="catalog-button catalog-button-primary" disabled={busy}>{t('docs23.updateTemplate')}</button>
  </form>;
}

export default function LeaveRequests() {
  const {user}=useAuth(); const {t}=useTranslation(); const [params]=useSearchParams();
  const roles=user.roles.map(r=>r.code), academic=roles.includes('ACADEMIC_AFFAIRS'), family=roles.includes('STUDENT')||roles.includes('GUARDIAN');
  const [mode,setMode]=useState(academic?'inbox':params.get('view')==='sent'?'list':'form'), [selected,setSelected]=useState(''), [detailId,setDetailId]=useState(''), [search,setSearch]=useState('');
  const [form,setForm]=useState(fresh), [errors,setErrors]=useState({}), [preview,setPreview]=useState(false), [conflict,setConflict]=useState(false), [error,setError]=useState(null), [message,setMessage]=useState(''), [result,setResult]=useState(null), [busy,setBusy]=useState(false), [revision,setRevision]=useState(0);
  const requestKey=useRef(makeKey()); const identity=String(user.id);
  const template=useData(root+'/template',identity,revision);
  const children=useData(family&&!academic?root+'/students':null,identity,revision);
  const students=children.data?.items || [];
  const childId=selected && students.some(s=>String(s.id)===selected)?selected:String(students[0]?.id || '');
  const child=students.find(s=>String(s.id)===childId);
  const listPath=academic ? root+(search?'?search='+encodeURIComponent(search):'') : childId?root+'?student_id='+encodeURIComponent(childId):null;
  const list=useData(mode==='list'||mode==='inbox'?listPath:null,identity,revision);
  const detailPath=detailId && (academic || childId) ? root+'/'+encodeURIComponent(detailId)+(academic?'':'?student_id='+encodeURIComponent(childId)) : null;
  const detail=useData(detailPath,identity,revision);
  const retry=()=>{setRevision(r=>r+1);setError(null);};
  if(!academic&&!family)return <ForbiddenPage/>;
  const validate=()=>{const e={};if(!childId)e.student=t('docs23.selectStudent');if(!form.starts_on)e.starts_on=t('docs23.invalidStart');if(!form.ends_on || (form.starts_on&&form.ends_on<form.starts_on))e.ends_on=t('docs23.invalidEnd');if(!form.reason.trim())e.reason=t('docs23.invalidReason');setErrors(e);return Object.keys(e).length===0;};
  const changeChild=value=>{setSelected(value);setDetailId('');setPreview(false);setResult(null);setErrors({});setForm(fresh());requestKey.current=makeKey();};
  const send=async()=>{
    if(busy||!validate()||!template.data?.item||conflict)return;
    setBusy(true);setError(null);
    try {const data=await authRequest(root,{method:'POST',body:{...form,student_id:Number(childId),template_version_id:template.data.item.id,request_key:requestKey.current}});
      setResult(data.item);setPreview(false);setForm(fresh());requestKey.current=makeKey();setRevision(r=>r+1);
    } catch(e){if(e.status===409 && e.code==='FORM_VERSION_CONFLICT'){setConflict(true);setPreview(false);}else if(e.status===422){const fields=e.details?.fields || {};setPreview(false);setErrors(Object.fromEntries(Object.keys(fields).map(key=>[key,t('docs23.'+({student_id:'selectStudent',starts_on:'invalidStart',ends_on:'invalidEnd',reason:'invalidReason'}[key]||'required'))])));setError(e);}else setError(e);}finally{setBusy(false);}
  };
  const receive=async()=>{if(!detail.data?.item||busy)return;setBusy(true);setError(null);try{await authRequest(root+'/'+detailId+'/receive',{method:'POST',body:{}});setMessage(t('docs23.saved'));setRevision(r=>r+1);}catch(e){setError(e);}finally{setBusy(false);}};
  const updateTemplate=async value=>{if(busy)return;setBusy(true);setError(null);try{await authRequest(root+'/template',{method:'PUT',body:{...value,version_id:template.data.item.id}});setMessage(t('docs23.templateSaved'));setRevision(r=>r+1);}catch(e){setError(e);}finally{setBusy(false);}};
  const setField=(name,value)=>{setForm(old=>({...old,[name]:value}));setErrors(old=>({...old,[name]:''}));};
  const field=(name,type='text')=><div className="docs23-field"><label htmlFor={'leave-'+name}>{t('docs23.'+name)} *</label>{type==='textarea'?<textarea id={'leave-'+name} value={form[name]} maxLength={4000} aria-invalid={!!errors[name]} aria-describedby={errors[name]?'leave-error-'+name:undefined} onChange={e=>setField(name,e.target.value)}/>:<input id={'leave-'+name} type={type} value={form[name]} aria-invalid={!!errors[name]} aria-describedby={errors[name]?'leave-error-'+name:undefined} onChange={e=>setField(name,e.target.value)}/>} {errors[name]&&<span className="docs23-error" id={'leave-error-'+name}>{errors[name]}</span>}</div>;
  return <div className="catalog-page docs23-page"><header className="catalog-page-heading"><div><h1>{t('docs23.leaveTitle')}</h1><p>{t('docs23.receiptInfo')}</p></div></header>
    <div className="docs23-tabs"><Link className="catalog-button catalog-button-secondary" to="/documents">{t('docs23.documents')}</Link>{!academic&&<><button className="catalog-button catalog-button-secondary" onClick={()=>{setMode('form');setDetailId('');}}>{t('docs23.leaveLink')}</button><button className="catalog-button catalog-button-secondary" onClick={()=>{setMode('list');setDetailId('');}}>{t('docs23.sentLink')}</button></>}{academic&&<><button className="catalog-button catalog-button-secondary" onClick={()=>{setMode('inbox');setDetailId('');}}>{t('docs23.inbox')}</button><button className="catalog-button catalog-button-secondary" onClick={()=>{setMode('template');setDetailId('');}}>{t('docs23.template')}</button></>}</div>
    {(error||template.error||children.error||list.error||detail.error)&&<div className="catalog-alert-error" role="alert">{t('docs23.error')} <button className="catalog-button catalog-button-secondary" onClick={retry}>{t('docs23.retry')}</button></div>}
    {(template.loading||children.loading||list.loading||detail.loading)&&<p role="status">{t('docs23.loading')}</p>}
    {message&&<p role="status">{message}</p>}
    {!academic&&children.data&&students.length===0&&<section className="catalog-panel docs23-panel"><p role="status">{t('docs23.noChildren')}</p></section>}
    {!academic&&students.length>0&&<div className="catalog-panel docs23-panel docs23-field"><label htmlFor="leave-student">{t('docs23.student')}</label><select id="leave-student" value={childId} disabled={busy} onChange={e=>changeChild(e.target.value)}>{students.map(s=><option key={s.id} value={s.id}>{s.full_name} · {s.code}</option>)}</select>{errors.student&&<span className="docs23-error">{errors.student}</span>}</div>}
    {academic&&mode==='template'&&template.data?.item&&<TemplateEditor key={template.data.item.id} item={template.data.item} onSave={updateTemplate} busy={busy}/>}
    {!academic&&mode==='form'&&childId&&template.data?.item&&<section className="catalog-panel docs23-panel"><h2>{template.data.item.title} · {t('docs23.version')} {template.data.item.revision}</h2><p className="docs23-content">{template.data.item.instructions}</p>
      {conflict&&<div className="docs23-alert" role="alert">{t('docs23.templateChanged')} <button type="button" className="catalog-button catalog-button-secondary" onClick={()=>{setConflict(false);retry();}}>{t('docs23.loadLatest')}</button></div>}
      {result&&<div className="docs23-alert" role="status"><strong>{t('docs23.result')}</strong> · {t('docs23.submissionCode')}: {display(result.code)} · {t('docs23.submittedAt')}: {display(result.submitted_at)} · {statusName(result.status,t)}<p>{t('docs23.resultHint')}</p></div>}
      {!preview?<form onSubmit={e=>{e.preventDefault();if(validate())setPreview(true);}} noValidate>{field('starts_on','date')}{field('ends_on','date')}{field('reason','textarea')}<button className="catalog-button catalog-button-primary" disabled={conflict||template.loading}>{t('docs23.review')}</button></form>:<div className="docs23-detail" role="region" aria-label={t('docs23.review')}><h3>{t('docs23.review')}</h3><dl><div><dt>{t('docs23.student')}</dt><dd>{child?.full_name} · {child?.code}</dd></div><div><dt>{t('docs23.starts_on')}</dt><dd>{form.starts_on}</dd></div><div><dt>{t('docs23.ends_on')}</dt><dd>{form.ends_on}</dd></div><div><dt>{t('docs23.reason')}</dt><dd className="docs23-content">{form.reason}</dd></div></dl><div className="docs23-actions"><button className="catalog-button catalog-button-primary" onClick={send} disabled={busy}>{t('docs23.submit')}</button><button className="catalog-button catalog-button-secondary" onClick={()=>setPreview(false)} disabled={busy}>{t('docs23.back')}</button></div></div>}
    </section>}
    {(mode==='list'||mode==='inbox')&&!detailId&&<section className="catalog-panel docs23-panel"><h2>{t(academic?'docs23.inbox':'docs23.sentLink')}</h2>{academic&&<div className="docs23-field"><label htmlFor="leave-search">{t('docs23.searchCode')}</label><input id="leave-search" value={search} onChange={e=>setSearch(e.target.value)}/></div>}{list.data&&(!(list.data.items||[]).length?<p>{t('docs23.noRequests')}</p>:<ul className="docs23-list">{list.data.items.map(item=><li className="docs23-item" key={item.id}><div><h3>{display(item.code)}</h3><div className="docs23-meta"><span>{display(item.student_name || item.full_name)}</span><span>{display(item.starts_on)} – {display(item.ends_on)}</span><span>{statusName(item.status,t)}</span></div></div><button className="catalog-button catalog-button-secondary" onClick={()=>setDetailId(String(item.id))}>{t('docs23.viewRequest')}</button></li>)}</ul>)}</section>}
    {detail.data?.item&&<section className="catalog-panel docs23-panel docs23-detail"><div className="docs23-item"><h2>{t('docs23.submissionCode')}: {display(detail.data.item.code)}</h2><button className="catalog-button catalog-button-secondary" onClick={()=>setDetailId('')}>{t('docs23.back')}</button></div><dl>{[['student',detail.data.item.student_name || child?.full_name],['starts_on',detail.data.item.starts_on],['ends_on',detail.data.item.ends_on],['reason',detail.data.item.reason],['submittedAt',detail.data.item.submitted_at],['status',statusName(detail.data.item.status,t)],['version',detail.data.item.form?.revision],['templateTitle',detail.data.item.form?.title],['templateInstructions',detail.data.item.form?.instructions]].map(([key,value])=><div key={key}><dt>{t('docs23.'+key)}</dt><dd className="docs23-content">{display(value)}</dd></div>)}</dl>{academic&&detail.data.item.status==='submitted'&&<button className="catalog-button catalog-button-primary" onClick={receive} disabled={busy}>{t('docs23.receive')}</button>}</section>}
  </div>;
}
