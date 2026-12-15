import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { roomText } from '../rooms/translations.js';
import './timetable.css';

const dateInSchool = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const timeInSchool = () => new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
const plusDays = (date,n) => {const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const isTeacher = role => ['SUBJECT_TEACHER','HOMEROOM_TEACHER'].includes(role);
export default function TimetableSummary({role,children=[],onSummary}) {
 const {t,i18n}=useTranslation(),[child,setChild]=useState(''),[today,setToday]=useState(null),[next,setNext]=useState(null),[stats,setStats]=useState(null),[error,setError]=useState(false),[truncated,setTruncated]=useState(false);
 useEffect(()=>{if(role==='GUARDIAN'&&!children.some(c=>String(c.id)===child))setChild(children.length?String(children[0].id):'');},[role,children,child]);
 useEffect(()=>{if(!role)return;const controller=new AbortController(),date=dateInSchool();setToday(null);setNext(null);setStats(null);setError(false);setTruncated(false);
 const staff=role==='MANAGEMENT'||role==='ACADEMIC_AFFAIRS';if(staff){authRequest('/api/timetables?from='+date+'&to='+plusDays(date,6)+'&status=published',{signal:controller.signal}).then(d=>{if(d.truncated){setTruncated(true);return;}const entries=d.items||[];setStats({lessons:entries.length,classes:new Set(entries.map(x=>x.class_id)).size,rooms:new Set(entries.map(x=>x.room_id).filter(Boolean)).size});}).catch(()=>{if(!controller.signal.aborted)setError(true);});}
 else if(role==='GUARDIAN'){if(!child){setToday([]);return()=>controller.abort();}authRequest('/api/guardians/me/students/'+child+'/timetable?from='+date+'&to='+plusDays(date,180),{signal:controller.signal}).then(d=>{if(d.truncated){setTruncated(true);return;}const rows=d.items||[];setToday(rows.filter(x=>x.lesson_date===date));setNext(rows.find(x=>x.lesson_date>date||(x.lesson_date===date&&String(x.start_time).slice(0,5)>timeInSchool()))||null);}).catch(()=>{if(!controller.signal.aborted)setError(true);});}
 else {const prefix=isTeacher(role)?'/api/teachers/me/timetable':'/api/timetables/me';Promise.all([authRequest(prefix+'/today',{signal:controller.signal}),authRequest(prefix+'/next-lesson',{signal:controller.signal})]).then(([a,b])=>{setToday(a.items||[]);setNext(b.item||null);}).catch(()=>{if(!controller.signal.aborted)setError(true);});}
 return()=>controller.abort();},[role,child]);
 useEffect(()=>{onSummary?.(today);},[today,onSummary]);
 if(!role)return null;const staff=role==='MANAGEMENT'||role==='ACADEMIC_AFFAIRS';return <section className="catalog-panel dashboard-profile-panel timetable-dashboard" aria-labelledby="timetable-summary-title"><div className="dashboard-profile-heading"><h2 id="timetable-summary-title">{t('timetable12.todayLessons')}</h2><Link className="dashboard-profile-link" to="/timetables">{t('timetable12.viewTimetable')} <span aria-hidden="true">›</span></Link></div>
 {role==='GUARDIAN'&&children.length>0&&<div className="catalog-field"><label htmlFor="dashboard-child">{t('timetable12.child')}</label><select id="dashboard-child" value={child} onChange={e=>setChild(e.target.value)}>{children.map(c=><option key={c.id} value={c.id}>{c.full_name}</option>)}</select></div>}
 {error?<p role="alert">{t('timetable12.error')}</p>:truncated?<p role="status">{t('timetable12.truncated')}</p>:staff?stats?<><p>{t('timetable12.publishedLessons')}: {stats.lessons} · {t('timetable12.scheduledClasses')}: {stats.classes} <span>({t('timetable12.next')} — 7 {t('timetable12.day').toLowerCase()})</span></p><p><Link to="/catalog/rooms">{roomText(i18n,'dashboardRooms')}</Link>: {stats.rooms} · {roomText(i18n,'dashboardNote')}</p></>:<p role="status">{t('timetable12.loading')}</p>:today===null?<p role="status">{t('timetable12.loading')}</p>:<><p>{t('timetable12.totalLessons')}: <strong>{today.length}</strong></p>{today.length?<ul className="timetable-dashboard-list">{today.map(item=><li key={item.id}><strong>{item.subject_name} · {String(item.start_time).slice(0,5)}–{String(item.end_time).slice(0,5)}</strong><span>{isTeacher(role)?item.class_name:item.teacher_name} · {item.room_code||item.room_name}</span></li>)}</ul>:<p>{t('timetable12.noneToday')}</p>}<p><strong>{t('timetable12.nextLesson')}:</strong> {next?`${next.subject_name} · ${next.lesson_date} ${String(next.start_time).slice(0,5)} · ${isTeacher(role)?next.class_name:next.teacher_name} · ${next.room_code||next.room_name}`:t('timetable12.noNext')}</p></>}
 </section>;
}
