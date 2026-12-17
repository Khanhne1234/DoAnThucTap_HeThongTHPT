import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { useAuth } from '../auth/AuthProvider.jsx';
import ForbiddenPage from '../dashboard/ForbiddenPage.jsx';
import '../catalogs/catalogs.css';
import './management-reports.css';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Ho_Chi_Minh', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
const clamp = (value, min, max) => value < min ? min : value > max ? max : value;

// The key includes both identity and the complete filter. Never display a response
// from a previous account or selection while a newer request is in flight.
function useReportData(path, identity, attempt) {
  const [state, setState] = useState(null);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    authRequest(path, {signal:controller.signal}).then(data => {
      if (!controller.signal.aborted) setState({path,identity,attempt,data});
    }).catch(error => {
      if (!controller.signal.aborted) setState({path,identity,attempt,error});
    });
    return () => controller.abort();
  }, [path,identity,attempt]);
  if (!path) return {};
  if (!state || state.path !== path || state.identity !== identity || state.attempt !== attempt) return {loading:true};
  return state;
}

function Columns({rows, label}) {
  const max = Math.max(1,...rows.map(row => Number(row.value) || 0));
  return <div className="report22-columns" role="img" aria-label={label}>
    {rows.map(row => <div className="report22-column" key={row.key}>
      <strong>{row.value}</strong><span className="report22-bar-track"><span className="report22-bar" style={{height: `${(Number(row.value)||0)/max*100}%`}} /></span><span>{row.label}</span>
    </div>)}
  </div>;
}

function DataTable({headers, rows, empty}) {
  const { t } = useTranslation();
  return <div className="report22-table-wrap" role="region" aria-label={t('reports22.table')} tabIndex="0"><table className="report22-table"><thead><tr>{headers.map((head,index) => <th scope="col" key={index}>{head}</th>)}</tr></thead>
    <tbody>{rows.length ? rows.map((row,index) => <tr key={row.key ?? index}>{row.cells.map((cell,i) => i === 0 ? <th scope="row" key={i}>{cell}</th> : <td key={i}>{cell}</td>)}</tr>) : <tr><td colSpan={headers.length}>{empty}</td></tr>}</tbody></table></div>;
}

export default function ManagementReport() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const allowed = user.roles.some(role => role.code === 'MANAGEMENT');
  const identity = String(user.id);
  const [attempt,setAttempt] = useState(0);
  const [filters,setFilters] = useState(null);
  const options = useReportData(allowed ? '/api/management-report/options' : null,identity,attempt);
  const years = options.data?.years || [];
  const semesters = options.data?.semesters || [];
  const classes = options.data?.classes || [];
  useEffect(() => {
    if (!options.data || filters) return;
    const current = today();
    const year = years.find(item => item.starts_on <= current && item.ends_on >= current) || years[0];
    if (!year) return;
    const terms = semesters.filter(term => String(term.academic_year_id) === String(year.id));
    const term = terms.find(item => item.starts_on <= current && item.ends_on >= current) || terms[0];
    if (!term) return;
    setFilters({year_id:String(year.id),semester_id:String(term.id),grade:'',class_id:'',as_of:clamp(current < term.ends_on ? current : term.ends_on,year.starts_on,year.ends_on)});
  }, [options.data,filters,years,semesters]);
  const year = years.find(item => String(item.id) === filters?.year_id);
  const terms = semesters.filter(item => String(item.academic_year_id) === filters?.year_id);
  const grades = [...new Set(classes.filter(item => String(item.academic_year_id) === filters?.year_id).map(item => String(item.grade)))].sort((a,b)=>Number(a)-Number(b));
  const classOptions = classes.filter(item => String(item.academic_year_id) === filters?.year_id && (!filters?.grade || String(item.grade) === filters.grade));
  const query = useMemo(() => {
    if (!filters || !filters.year_id || !filters.semester_id || !filters.as_of) return null;
    return '/api/management-report?' + new URLSearchParams(Object.entries(filters).filter(([,value])=>value !== '')).toString();
  }, [filters]);
  const report = useReportData(allowed ? query : null,identity,attempt);
  if (!allowed) return <ForbiddenPage />;
  const error = options.error || report.error;
  const changeYear = value => {
    const nextYear = years.find(item => String(item.id) === value);
    const nextTerms = semesters.filter(item => String(item.academic_year_id) === value);
    const current = today(), nextTerm = nextTerms.find(item => item.starts_on <= current && item.ends_on >= current) || nextTerms[0];
    setFilters({year_id:value,semester_id:nextTerm ? String(nextTerm.id) : '',grade:'',class_id:'',as_of:nextYear && nextTerm ? clamp(current < nextTerm.ends_on ? current : nextTerm.ends_on,nextYear.starts_on,nextYear.ends_on) : ''});
  };
  const set = changes => setFilters(previous => ({...previous,...changes}));
  const data = report.data;
  const levelKeys = ['excellent','good','pass','fail'];
  const levelRows = data ? levelKeys.map(key=>({key,label:t('reports22.'+key),value:Number(data.learning.levels[key] || 0)})) : [];
  const attendanceKeys = ['present','late','excused_absence','unexcused_absence','unrecorded'];
  const workflowKeys = ['not_started','draft','pending','returned','approved','published'];
  return <div className="catalog-page report22-page">
    <header className="catalog-page-heading"><div><h1>{t('reports22.title')}</h1><p>{t('reports22.subtitle')}</p></div></header>
    {error && <div className="catalog-alert-error" role="alert">{t('reports22.error')} <button className="catalog-button catalog-button-secondary" onClick={()=>setAttempt(value=>value+1)}>{t('reports22.retry')}</button></div>}
    {(options.loading || report.loading) && <p role="status">{t('reports22.loading')}</p>}
    {options.data && !filters && <p role="status">{t('reports22.noOptions')}</p>}
    {filters && <section className="catalog-panel report22-filters" aria-label={t('reports22.scope')}>
      <div className="catalog-field"><label htmlFor="report-year">{t('reports22.year')}</label><select id="report-year" value={filters.year_id} onChange={event=>changeYear(event.target.value)}>{years.map(item=><option key={item.id} value={item.id}>{item.name || item.code}</option>)}</select></div>
      <div className="catalog-field"><label htmlFor="report-semester">{t('reports22.semester')}</label><select id="report-semester" value={filters.semester_id} onChange={event=>set({semester_id:event.target.value})}>{terms.map(item=><option key={item.id} value={item.id}>{item.name || item.number}</option>)}</select></div>
      <div className="catalog-field"><label htmlFor="report-grade">{t('reports22.grade')}</label><select id="report-grade" value={filters.grade} onChange={event=>set({grade:event.target.value,class_id:''})}><option value="">{t('reports22.all')}</option>{grades.map(item=><option key={item} value={item}>{item}</option>)}</select></div>
      <div className="catalog-field"><label htmlFor="report-class">{t('reports22.class')}</label><select id="report-class" value={filters.class_id} onChange={event=>set({class_id:event.target.value})}><option value="">{t('reports22.all')}</option>{classOptions.map(item=><option key={item.id} value={item.id}>{item.code && item.name && item.code !== item.name ? item.code+' · '+item.name : item.code || item.name}</option>)}</select></div>
      <div className="catalog-field"><label htmlFor="report-date">{t('reports22.asOf')}</label><input id="report-date" type="date" min={year?.starts_on} max={year?.ends_on} value={filters.as_of} onChange={event=>set({as_of:event.target.value})} /></div>
    </section>}
    {!error && data && <div className="report22-content" data-testid="management-report">
      <section className="catalog-panel report22-panel" aria-labelledby="enrollment-heading"><div className="report22-heading"><div><h2 id="enrollment-heading">{t('reports22.enrollment')}</h2><p>{t('reports22.enrollmentHint')}</p></div><p className="report22-number"><strong>{data.enrollment.total}</strong> {t('reports22.students')}<small>{data.enrollment.as_of}</small></p></div>
        <DataTable headers={[t('reports22.class'),t('reports22.students')]} rows={(data.enrollment.by_class||[]).map(row=>({key:row.class_id,cells:[row.class_name,row.total]}))} empty={t('reports22.noData')} /></section>
      <section className="catalog-panel report22-panel" aria-labelledby="learning-heading"><h2 id="learning-heading">{t('reports22.learning')}</h2><p>{t('reports22.learningHint')}</p>
        <div className="report22-statline"><span>{t('reports22.published')}: <strong>{data.learning.published}</strong> {t('reports22.students')}</span><span>{t('reports22.missing')}: <strong>{data.learning.missing}</strong> {t('reports22.students')}</span></div>
        {Number(data.learning.published) + Number(data.learning.missing) === 0 && <p role="status">{t('reports22.noData')}</p>}
        <div className="report22-chart-grid"><Columns rows={levelRows} label={t('reports22.chart')} /><DataTable headers={[t('reports22.level'),t('reports22.count')]} rows={levelRows.map(row=>({key:row.key,cells:[row.label,row.value]}))} empty={t('reports22.noData')} /></div>
        <h3>{t('reports22.classResults')}</h3><DataTable headers={[t('reports22.class'),t('reports22.published'),t('reports22.missing'),...levelKeys.map(key=>t('reports22.'+key))]} rows={(data.learning.by_class||[]).map(row=>({key:row.class_id,cells:[row.class_name,row.published,row.missing,...levelKeys.map(key=>row.levels?.[key] ?? 0)]}))} empty={t('reports22.noData')} /></section>
      <section className="catalog-panel report22-panel" aria-labelledby="workflow-heading"><h2 id="workflow-heading">{t('reports22.workflow')}</h2><p>{t('reports22.workflowHint')}</p>
        <DataTable headers={[t('grades19.state'),t('reports22.classSemester')]} rows={workflowKeys.map(key=>({key,cells:[t('reports22.'+(key==='published'?'publishedState':key)),key === 'pending' ? <a href="#report-pending" aria-label={t('reports22.pendingList')}>{data.workflow.counts[key] ?? 0}</a> : data.workflow.counts[key] ?? 0]}))} empty={t('reports22.noData')} />
        <h3 id="report-pending" tabIndex="-1">{t('reports22.pendingList')} ({data.workflow.counts.pending ?? 0})</h3>{data.workflow.pending_classes?.length ? <ul>{data.workflow.pending_classes.map(item=><li key={item.class_id+':'+item.semester_id}><Link to={'/grade-workflows/'+item.semester_id+'/'+item.class_id}>{item.class_name} · {t('reports22.open')}</Link></li>)}</ul> : <p>{t('reports22.noPending')}</p>}</section>
      <section className="catalog-panel report22-panel" aria-labelledby="attendance-heading"><h2 id="attendance-heading">{t('reports22.attendance')}</h2><p>{t('reports22.attendanceHint')} {t('reports22.timeRange',{from:data.attendance.from,to:data.attendance.to})}</p>
        <p><strong>{t('reports22.attendanceRate')}: </strong>{Number(data.attendance.denominator) === 0 ? t('reports22.noDenominator') : new Intl.NumberFormat(i18n.language === 'en' ? 'en-GB' : 'vi-VN',{maximumFractionDigits:1}).format(data.attendance.rate)+'%'}</p>
        <p>{t('reports22.formula',{numerator:data.attendance.numerator,denominator:data.attendance.denominator})} · {t('reports22.unrecordedHint',{count:data.attendance.counts.unrecorded ?? 0})}</p>
        <DataTable headers={[t('grades19.state'),t('reports22.count')]} rows={attendanceKeys.map(key=>({key,cells:[t('reports22.'+key),data.attendance.counts[key] ?? 0]}))} empty={t('reports22.noData')} /></section>
      <section className="catalog-panel report22-panel" aria-labelledby="decision-heading"><h2 id="decision-heading">{t('reports22.decisions')}</h2><p>{t('reports22.decisionHint')} {t('reports22.timeRange',{from:data.attendance.from,to:data.attendance.to})}</p>
        <DataTable headers={[t('reports22.decisions'),t('reports22.count')]} rows={['reward','discipline'].map(key=>({key,cells:[t('reports22.'+key),data.decisions[key] ?? 0]}))} empty={t('reports22.noData')} /></section>
    </div>}
  </div>;
}
