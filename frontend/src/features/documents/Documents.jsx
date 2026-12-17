import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import { useData } from './useData.js';
import '../catalogs/catalogs.css';
import './documents.css';

const root='/api/documents';
const types=['rules','administrative','form','other'];
const audiences=['all','family','staff'];
const blank=()=>({title:'',type:'rules',audience:'family',content:'',effective_from:'',effective_to:''});
const fromVersion = version => Object.fromEntries(Object.keys(blank()).map(k=>[k,version?.[k] ?? '']));
const latest = item => [...(item.versions||[])].sort((a,b)=>b.version-a.version)[0];
const labelAudience = (t,a) => t('docs23.'+(a==='all'?'allAudience':a));
const date = value => value || '—';

function Info({item}) {
  const {t}=useTranslation();return <div className="docs23-meta"><span>{t('docs23.'+item.type)}</span><span>{labelAudience(t,item.audience)}</span><span>{t('docs23.version')} {item.version}</span><span>{t('docs23.released')}: {date(item.published_at)}</span><span>{t('docs23.effectiveFrom')}: {item.effective_from||t('docs23.noLimit')}</span><span>{t('docs23.effectiveTo')}: {item.effective_to||t('docs23.noLimit')}</span></div>;
}

function Editor({source,onSave,onCancel,busy,error}) {
  const {t}=useTranslation();const [form,setForm]=useState(()=>source?fromVersion(source):blank()), [preview,setPreview]=useState(false);
  const set=(name,value)=>setForm(old=>({...old,[name]:value}));
  return <section className="catalog-panel docs23-panel"><h2>{t(source?'docs23.edit':'docs23.newDocument')}</h2>
    {error&&<div className="catalog-alert-error" role="alert">{t(error.status===409?'docs23.conflict':'docs23.required')}</div>}
    {!preview?<form onSubmit={e=>{e.preventDefault();onSave({...form,effective_from:form.effective_from||null,effective_to:form.effective_to||null});}}>
      <div className="docs23-field"><label htmlFor="doc-title">{t('docs23.titleField')} *</label><input id="doc-title" required maxLength={200} value={form.title} onChange={e=>set('title',e.target.value)}/></div>
      <div className="docs23-grid"><div className="docs23-field"><label htmlFor="doc-type">{t('docs23.type')}</label><select id="doc-type" value={form.type} onChange={e=>set('type',e.target.value)}>{types.map(x=><option key={x} value={x}>{t('docs23.'+x)}</option>)}</select></div><div className="docs23-field"><label htmlFor="doc-audience">{t('docs23.audience')}</label><select id="doc-audience" value={form.audience} onChange={e=>set('audience',e.target.value)}>{audiences.map(x=><option key={x} value={x}>{labelAudience(t,x)}</option>)}</select></div></div>
      <div className="docs23-grid"><div className="docs23-field"><label htmlFor="doc-from">{t('docs23.effectiveFrom')}</label><input id="doc-from" type="date" value={form.effective_from} onChange={e=>set('effective_from',e.target.value)}/></div><div className="docs23-field"><label htmlFor="doc-to">{t('docs23.effectiveTo')}</label><input id="doc-to" type="date" value={form.effective_to} onChange={e=>set('effective_to',e.target.value)}/></div></div>
      <div className="docs23-field"><label htmlFor="doc-content">{t('docs23.content')} *</label><textarea id="doc-content" required maxLength={20000} value={form.content} onChange={e=>set('content',e.target.value)}/></div>
      <div className="docs23-actions"><button className="catalog-button catalog-button-primary" disabled={busy}>{t('docs23.saveDraft')}</button><button className="catalog-button catalog-button-secondary" type="button" onClick={()=>setPreview(true)}>{t('docs23.preview')}</button><button className="catalog-button catalog-button-secondary" type="button" onClick={onCancel}>{t('docs23.back')}</button></div>
    </form>:<><h3>{form.title}</h3><div className="docs23-meta"><span>{t('docs23.'+form.type)}</span><span>{labelAudience(t,form.audience)}</span></div><p className="docs23-content">{form.content}</p><button className="catalog-button catalog-button-secondary" onClick={()=>setPreview(false)}>{t('docs23.back')}</button></>}
  </section>;
}

export default function Documents() {
  const {user}=useAuth();const {t}=useTranslation();const [params,setParams]=useSearchParams();
  const academic=user.roles.some(r=>r.code==='ACADEMIC_AFFAIRS'); const [mode,setMode]=useState('read'), [search,setSearch]=useState(''), [type,setType]=useState(''), [revision,setRevision]=useState(0), [error,setError]=useState(null), [busy,setBusy]=useState(false), [edit,setEdit]=useState(null), [manageId,setManageId]=useState(''), [message,setMessage]=useState('');
  const docId=params.get('id')||'';const identity=String(user.id);
  const query=new URLSearchParams();if(search)query.set('search',search);if(type)query.set('type',type);
  const list=useData(mode==='read'?root+(query.size?'?'+query.toString():''):null,identity,revision);
  const detail=useData(mode==='read'&&docId?root+'/'+encodeURIComponent(docId):null,identity,revision);
  const management=useData(academic&&mode==='manage'?root+'/manage':null,identity,revision);
  const manageDetail=useData(academic&&mode==='manage'&&manageId?root+'/manage/'+manageId:null,identity,revision);
  const reload=()=>{setRevision(r=>r+1);setError(null);};
  const submit=async(form)=>{if(busy)return;setBusy(true);setError(null);try{let url=root+'/manage', method='POST', body=form;if(edit?.kind==='newVersion')url+='/'+manageId+'/versions';else if(edit?.kind==='edit'){url+='/'+manageId+'/versions/'+edit.item.id;method='PUT';body={...form,revision:edit.item.revision};}const result=await authRequest(url,{method,body});setManageId(String(result.item.id));setEdit(null);setMessage(t('docs23.saved'));setRevision(r=>r+1);}catch(e){setError(e);}finally{setBusy(false);}};
  const action=async(kind,version)=>{if(busy||!window.confirm(t(kind==='archive'?'docs23.confirmArchive':'docs23.confirmPublish')))return;setBusy(true);setError(null);try{const url=root+'/manage/'+manageId+(kind==='archive'?'/archive':'/versions/'+version.id+'/publish');await authRequest(url,{method:'POST',body:kind==='archive'?{}:{revision:version.revision}});setMessage(t('docs23.saved'));setRevision(r=>r+1);}catch(e){setError(e);}finally{setBusy(false);}};
  const setDocId=id=>setParams(id?{id:String(id)}:{});
  return <div className="catalog-page docs23-page"><header className="catalog-page-heading"><div><h1>{t('docs23.title')}</h1><p>{t('docs23.subtitle')}</p></div></header>
    <div className="docs23-tabs"><button className="catalog-button catalog-button-secondary" onClick={()=>{setMode('read');setDocId('');setEdit(null);}}>{t('docs23.documents')}</button>{academic&&<button className="catalog-button catalog-button-secondary" onClick={()=>{setMode('manage');setDocId('');setEdit(null);}}>{t('docs23.manage')}</button>}{user.roles.some(r=>['ACADEMIC_AFFAIRS','STUDENT','GUARDIAN'].includes(r.code))&&<Link className="catalog-button catalog-button-secondary" to="/leave-requests">{t(academic?'docs23.inbox':'docs23.leaveLink')}</Link>}{!academic&&user.roles.some(r=>['STUDENT','GUARDIAN'].includes(r.code))&&<Link className="catalog-button catalog-button-secondary" to="/leave-requests?view=sent">{t('docs23.sentLink')}</Link>}</div>
    {(list.loading||detail.loading||management.loading||manageDetail.loading)&&<p role="status">{t('docs23.loading')}</p>}
    {(list.error||detail.error||management.error||manageDetail.error||error&&!edit)&&<div className="catalog-alert-error" role="alert">{t(error?.status===409?'docs23.conflict':'docs23.error')} <button className="catalog-button catalog-button-secondary" onClick={reload}>{t('docs23.retry')}</button></div>}{message&&<p role="status">{message}</p>}
    {mode==='read'&&!docId&&<section className="catalog-panel docs23-panel"><div className="docs23-grid"><div className="docs23-field"><label htmlFor="doc-search">{t('docs23.search')}</label><input id="doc-search" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="docs23-field"><label htmlFor="doc-filter">{t('docs23.type')}</label><select id="doc-filter" value={type} onChange={e=>setType(e.target.value)}><option value="">{t('docs23.all')}</option>{types.map(x=><option key={x} value={x}>{t('docs23.'+x)}</option>)}</select></div></div>
      {list.data&&(!(list.data.items||[]).length?<p>{t('docs23.empty')}</p>:<ul className="docs23-list">{list.data.items.map(item=><li className="docs23-item" key={item.id}><div><h3>{item.title}</h3><Info item={item}/></div><button className="catalog-button catalog-button-secondary" onClick={()=>setDocId(item.id)}>{t(item.type==='rules'?'docs23.open':'docs23.read')}</button></li>)}</ul>)}
    </section>}
    {mode==='read'&&docId&&detail.data?.item&&<section className="catalog-panel docs23-panel"><div className="docs23-item"><h2>{detail.data.item.title}</h2><button className="catalog-button catalog-button-secondary" onClick={()=>setDocId('')}>{t('docs23.back')}</button></div><Info item={detail.data.item}/><p className="docs23-content">{detail.data.item.content}</p></section>}
    {mode==='manage'&&!edit&&!manageId&&<section className="catalog-panel docs23-panel"><div className="docs23-item"><h2>{t('docs23.manage')}</h2><button className="catalog-button catalog-button-primary" onClick={()=>{setEdit({kind:'create'});setError(null);}}>{t('docs23.newDocument')}</button></div>{management.data&&(!(management.data.items||[]).length?<p>{t('docs23.empty')}</p>:<ul className="docs23-list">{management.data.items.map(item=><li className="docs23-item" key={item.id}><div><h3>{latest(item)?.title || '—'}</h3><div className="docs23-meta"><span>{t(item.archived?'docs23.archived':'docs23.versions')}: {item.versions?.length || 0}</span></div></div><button className="catalog-button catalog-button-secondary" onClick={()=>setManageId(String(item.id))}>{t('docs23.read')}</button></li>)}</ul>)}</section>}
    {mode==='manage'&&!edit&&manageId&&manageDetail.data?.item&&<section className="catalog-panel docs23-panel"><div className="docs23-item"><h2>{latest(manageDetail.data.item)?.title || '—'}</h2><div className="docs23-actions">{!manageDetail.data.item.archived&&<><button className="catalog-button catalog-button-primary" onClick={()=>{setEdit({kind:'newVersion',item:latest(manageDetail.data.item)});setError(null);}}>{t('docs23.newVersion')}</button><button className="catalog-button catalog-button-secondary" onClick={()=>action('archive')} disabled={busy}>{t('docs23.archive')}</button></>}<button className="catalog-button catalog-button-secondary" onClick={()=>setManageId('')}>{t('docs23.back')}</button></div></div><h3>{t('docs23.history')}</h3><ul className="docs23-list">{[...(manageDetail.data.item.versions||[])].sort((a,b)=>b.version-a.version).map(v=><li key={v.id}><div className="docs23-item"><div><h3>{t('docs23.version')} {v.version} · {t(v.state==='draft'?'docs23.draft':'docs23.published')}</h3><Info item={v}/><p className="docs23-meta">{t('docs23.author')}: {v.author || v.author_name || v.created_by_name || '—'} · {date(v.created_at)}</p></div>{v.state==='draft'&&!manageDetail.data.item.archived&&<div className="docs23-actions"><button className="catalog-button catalog-button-secondary" onClick={()=>{setEdit({kind:'edit',item:v});setError(null);}}>{t('docs23.edit')}</button><button className="catalog-button catalog-button-primary" onClick={()=>action('publish',v)} disabled={busy}>{t('docs23.publish')}</button></div>}</div><p className="docs23-content">{v.content}</p></li>)}</ul></section>}
    {mode==='manage'&&edit&&<Editor key={edit.kind+':'+(edit.item?.id||'new')} source={edit.item} onSave={submit} onCancel={()=>{setEdit(null);setError(null);}} busy={busy} error={error}/>}
  </div>;
}
