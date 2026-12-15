import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search, RefreshCw, Eye, Pencil, CheckCircle2, Archive, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useClassPermissions } from '../classes/ClassContext.jsx';
import { roomText } from '../rooms/translations.js';
import { authRequest, authErrorKey } from '../../api/auth.js';
import './catalogs.css';

const statusOptions = ['active', 'ended', 'archived'];
const roomOptions = ['active', 'maintenance', 'inactive'];
const roomTypes = ['general', 'computer', 'laboratory', 'specialized', 'multipurpose'];

const resources = {
  'academic-years': {
    fields: [
      { name: 'code', required: true, maxLength: 20 },
      { name: 'name', required: true, maxLength: 150 },
      { name: 'starts_on', type: 'date', required: true },
      { name: 'ends_on', type: 'date', required: true },
      { name: 'status', options: statusOptions, required: true },
    ],
    defaults: { code: '', name: '', starts_on: '', ends_on: '', status: 'active' },
    columns: ['code', 'name', 'starts_on', 'ends_on', 'status', 'is_current'],
    sort: ['code', 'name', 'starts_on', 'ends_on', 'status'],
    activate: true,
  },
  semesters: {
    fields: [
      { name: 'academic_year_id', type: 'year', required: true },
      { name: 'number', type: 'semesterNumber', required: true },
      { name: 'name', required: true, maxLength: 150 },
      { name: 'starts_on', type: 'date', required: true },
      { name: 'ends_on', type: 'date', required: true },
      { name: 'status', options: statusOptions, required: true },
    ],
    defaults: { academic_year_id: '', number: '1', name: '', starts_on: '', ends_on: '', status: 'active' },
    columns: ['academic_year_id', 'number', 'name', 'starts_on', 'ends_on', 'status', 'is_current'],
    sort: ['number', 'name', 'starts_on', 'ends_on', 'status'],
    activate: true,
  },
  subjects: {
    fields: [
      { name: 'code', required: true, maxLength: 30 },
      { name: 'name', required: true, maxLength: 150 },
      { name: 'name_en', maxLength: 150 },
      { name: 'description', type: 'textarea' },
      { name: 'is_active', options: ['active', 'inactive'], required: true },
    ],
    defaults: { code: '', name: '', name_en: '', description: '', is_active: 'active' },
    columns: ['code', 'name', 'name_en', 'is_active'],
    sort: ['code', 'name', 'is_active'],
  },
  rooms: {
    fields: [
      { name: 'code', required: true, maxLength: 30 },
      { name: 'name', required: true, maxLength: 150 },
      { name: 'building', maxLength: 100 },
      { name: 'floor', type: 'number', step: '1' },
      { name: 'capacity', type: 'number', min: '1', step: '1', required: true },
      { name: 'room_type', options: roomTypes, required: true },
      { name: 'status', options: roomOptions, required: true },
      { name: 'description', type: 'textarea' },
    ],
    defaults: { code: '', name: '', building: '', floor: '', capacity: '', room_type: 'general', status: 'active', description: '' },
    columns: ['code', 'name', 'building', 'floor', 'capacity', 'room_type', 'status'],
    sort: ['code', 'name', 'capacity', 'room_type', 'status'],
  },
};

const errorKeys = {
  VALIDATION_ERROR: 'catalog.errors.validation',
  DUPLICATE_CODE: 'catalog.errors.duplicate',
  DATE_OVERLAP: 'catalog.errors.overlap',
  DATE_RANGE: 'catalog.errors.range',
  RELATED_DATA: 'catalog.errors.related',
  CURRENT_CONFLICT: 'catalog.errors.currentConflict',
  INVALID_FILTER: 'catalog.errors.invalidFilter',
  NOT_FOUND: 'catalog.errors.notFound',
};

function errorKey(error) {
  return errorKeys[error.code] || authErrorKey(error);
}

function fieldValue(resource, name, value, years, t) {
  if (name === 'academic_year_id') {
    const year = years.find(item => String(item.id) === String(value));
    return year ? (year.name || year.code) : String(value ?? '—');
  }
  if (name === 'is_active') return t(value === true || Number(value) === 1 || value === 'active' ? 'catalog.options.active' : 'catalog.options.inactive');
  if (name === 'is_current') return t(value === true || Number(value) === 1 ? 'catalog.yes' : 'catalog.no');
  if (name === 'status' || name === 'room_type') return t('catalog.options.' + value, { defaultValue: String(value ?? '—') });
  if (name === 'number') return t('catalog.semesterNumber', { number: value });
  return value === null || value === undefined || value === '' ? '—' : String(value);
}

function initialValues(resource, item, selectedYear) {
  const result = { ...resources[resource].defaults };
  if (resource === 'semesters' && selectedYear) result.academic_year_id = String(selectedYear);
  if (!item) return result;
  for (const key of Object.keys(result)) {
    const value = item[key];
    result[key] = key === 'is_active'
      ? (value === true || Number(value) === 1 ? 'active' : 'inactive')
      : (value ?? '').toString();
  }
  return result;
}

function CatalogDialog({ resource, item, mode, years, selectedYear, onClose, onSaved }) {
  const { t } = useTranslation();
  const spec = resources[resource];
  const [values, setValues] = useState(() => initialValues(resource, item, selectedYear));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef(null);
  const editing = mode === 'edit';
  const viewing = mode === 'view';

  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => { if (node?.open) node.close(); };
  }, []);

  function update(name, value) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: '' }));
    setServerError('');
  }

  function validate() {
    const result = {};
    for (const field of spec.fields) {
      const value = String(values[field.name] ?? '').trim();
      const legacyCapacity = editing && resource === 'rooms' && field.name === 'capacity' && item.capacity == null;
      if (field.required && !legacyCapacity && !value) result[field.name] = 'catalog.required';
      if (field.maxLength && value.length > field.maxLength) result[field.name] = 'catalog.tooLong';
    }
    if (values.starts_on && values.ends_on && values.starts_on >= values.ends_on) result.ends_on = 'catalog.dateOrder';
    if (resource === 'semesters' && values.academic_year_id) {
      const year = years.find(row => String(row.id) === String(values.academic_year_id));
      if (year && (values.starts_on < year.starts_on || values.ends_on > year.ends_on)) result.ends_on = 'catalog.outsideYear';
    }
    if (resource === 'rooms' && values.capacity && (!Number.isInteger(Number(values.capacity)) || Number(values.capacity) <= 0)) result.capacity = 'catalog.positiveInteger';
    if (resource === 'rooms' && values.floor && !Number.isInteger(Number(values.floor))) result.floor = 'catalog.integer';
    return result;
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length) return;
    const body = {};
    for (const field of spec.fields) {
      const value = String(values[field.name] ?? '').trim();
      if (field.name === 'is_active') body[field.name] = value === 'active';
      else if (['academic_year_id', 'number', 'floor', 'capacity'].includes(field.name)) body[field.name] = value === '' ? null : Number(value);
      else body[field.name] = value;
    }
    const deactivating = editing && (
      (body.status === 'archived' && item.status !== 'archived') ||
      (body.status === 'inactive' && item.status !== 'inactive') ||
      (body.is_active === false && Number(item.is_active) === 1)
    );
    if (deactivating && !window.confirm(t('catalog.confirmArchive'))) return;
    setBusy(true);
    setServerError('');
    try {
      await authRequest('/api/' + resource + (editing ? '/' + item.id : ''), { method: editing ? 'PATCH' : 'POST', body });
      onSaved(editing ? 'catalog.updated' : 'catalog.created');
    } catch (error) {
      const key = errorKey(error);
      setServerError(key);
      if (error.code === 'DUPLICATE_CODE') setErrors(previous => ({ ...previous, code: key }));
      if (error.code === 'DATE_OVERLAP' || error.code === 'DATE_RANGE') setErrors(previous => ({ ...previous, ends_on: key }));
    } finally {
      setBusy(false);
    }
  }

  const title = t(viewing ? 'catalog.view' : editing ? 'catalog.edit' : 'catalog.add') + ' · ' + t('catalog.resource.' + resource);
  return <dialog ref={dialog} className="catalog-dialog" aria-labelledby="catalog-dialog-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="catalog-dialog-header"><h2 id="catalog-dialog-title">{title}</h2>
      <button className="catalog-close" type="button" aria-label={t('catalog.close')} disabled={busy} onClick={onClose}>×</button>
    </div>
    {viewing ? <div className="catalog-detail">
      <dl>{[...spec.fields, ...['created_at', 'updated_at'].filter(key => item[key]).map(name => ({ name }))].map(field =>
        <div key={field.name}><dt>{t('catalog.fields.' + field.name)}</dt>
          <dd>{fieldValue(resource, field.name, item[field.name], years, t)}</dd></div>)}</dl>
      <div className="catalog-dialog-actions"><button className="catalog-button catalog-button-secondary" onClick={onClose}>{t('catalog.close')}</button></div>
    </div> : <form onSubmit={submit} noValidate>
      <div className="catalog-dialog-fields">
        {spec.fields.map(field => {
          const id = 'catalog-' + field.name;
          const error = errors[field.name];
          const required = field.required && !(editing && resource === 'rooms' && field.name === 'capacity' && item.capacity == null);
          const lockedYear = editing && resource === 'semesters' && field.name === 'academic_year_id';
          const common = { id, name: field.name, value: values[field.name], disabled: busy || lockedYear, required,
            'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : lockedYear ? id + '-hint' : undefined,
            onChange: event => update(field.name, event.target.value) };
          return <div className={'catalog-field' + (field.type === 'textarea' ? ' catalog-field-wide' : '')} key={field.name}>
            <label htmlFor={id}>{t('catalog.fields.' + field.name)} {required && <span aria-hidden="true">*</span>}</label>
            {field.type === 'textarea' ? <textarea {...common} rows="3" maxLength={3000} /> :
              field.type === 'year' ? <select {...common}><option value="">{t('catalog.chooseYear')}</option>
                {years.map(year => <option key={year.id} value={year.id}>{year.name || year.code}</option>)}</select> :
              field.type === 'semesterNumber' ? <select {...common}><option value="1">{t('catalog.semesterNumber', { number: 1 })}</option>
                <option value="2">{t('catalog.semesterNumber', { number: 2 })}</option></select> :
              field.options ? <select {...common}>{field.options.map(option =>
                <option key={option} value={option}>{t('catalog.options.' + option)}</option>)}</select> :
              <input {...common} type={field.type || 'text'} maxLength={field.maxLength} min={field.min} step={field.step} />}
            {error && <p className="catalog-field-error" id={id + '-error'}>{t(error)}</p>}
            {lockedYear && <small id={id + '-hint'}>{t('catalog.semesterYearLocked')}</small>}
          </div>;
        })}
      </div>
      {serverError && <p className="catalog-alert catalog-alert-error" role="alert">{t(serverError)}</p>}
      <div className="catalog-dialog-actions">
        <button className="catalog-button catalog-button-secondary" type="button" disabled={busy} onClick={onClose}>{t('catalog.cancel')}</button>
        <button className="catalog-button catalog-button-primary" type="submit" disabled={busy}>{t(busy ? 'catalog.saving' : 'catalog.save')}</button>
      </div>
    </form>}
  </dialog>;
}

export default function CatalogPage({ resource, canWrite = false }) {
  const classPermissions = useClassPermissions();
  const { t, i18n } = useTranslation();
  const canManage = canWrite;
  const [tab, setTab] = useState(resource === 'academic-years' ? 'academic-years' : resource);
  const [data, setData] = useState(null);
  const [years, setYears] = useState([]);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [year, setYear] = useState('');
  const [sort, setSort] = useState('');
  const [direction, setDirection] = useState('asc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const spec = resources[tab];

  useEffect(() => { setTab(resource === 'academic-years' ? 'academic-years' : resource); }, [resource]);

  useEffect(() => {
    if (resource !== 'academic-years') return;
    const controller = new AbortController();
    async function fetchYears() {
      try {
        let all = [], next = 1, last = 1;
        while (next <= last) {
          const result = await authRequest('/api/academic-years?page=' + next + '&per_page=100', { signal: controller.signal });
          all = all.concat(result.items || []);
          last = result.pagination?.total_pages || 1;
          next++;
        }
        setYears(all);
      } catch (failure) {
        if (!controller.signal.aborted) setError(errorKey(failure));
      }
    }
    fetchYears();
    return () => controller.abort();
  }, [resource, revision]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), per_page: '10' });
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    if (type && tab === 'rooms') params.set('room_type', type);
    if (year && tab === 'semesters') params.set('academic_year_id', year);
    if (sort) { params.set('sort', sort); params.set('direction', direction); }
    setLoading(true);
    setError('');
    authRequest('/api/' + tab + '?' + params, { signal: controller.signal })
      .then(result => { setData(result); setLoading(false); })
      .catch(failure => {
        if (!controller.signal.aborted) { setData(null); setError(errorKey(failure)); setLoading(false); }
      });
    return () => controller.abort();
  }, [tab, search, status, type, year, sort, direction, page, revision]);

  function changeTab(next) {
    setTab(next); setPage(1); setSearch(''); setQuery(''); setStatus(''); setType(''); setYear(''); setSort(''); setDirection('asc'); setNotice('');
  }

  function reload(message = '') {
    setDialog(null); setNotice(message); setRevision(value => value + 1);
    window.dispatchEvent(new Event('catalog:changed'));
  }

  async function openItem(item, mode) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const result = await authRequest('/api/' + tab + '/' + item.id);
      setDialog({ mode, item: result.item });
    } catch (failure) { setError(errorKey(failure)); }
    finally { setBusy(false); }
  }

  async function activate(item) {
    if (busy || !window.confirm(t('catalog.confirmActivate'))) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await authRequest('/api/' + tab + '/' + item.id + '/activate', { method: 'POST' });
      reload('catalog.activated');
    } catch (failure) { setError(errorKey(failure)); }
    finally { setBusy(false); }
  }

  async function archive(item) {
    if (busy || !window.confirm(t('catalog.confirmArchive'))) return;
    setBusy(true); setError(''); setNotice('');
    const body = tab === 'subjects' ? { is_active: false } : { status: tab === 'rooms' ? 'inactive' : 'archived' };
    try {
      await authRequest('/api/' + tab + '/' + item.id, { method: 'PATCH', body });
      reload('catalog.archived');
    } catch (failure) { setError(errorKey(failure)); }
    finally { setBusy(false); }
  }

  const summary = data?.summary;
  const pagination = data?.pagination;
  const statuses = tab === 'rooms' ? roomOptions : tab === 'subjects' ? ['active', 'inactive'] : statusOptions;
  return <div className="catalog-page">
    <header className="catalog-page-heading">
      <div><h1>{t('catalog.resource.' + resource)}</h1><p>{t('catalog.description.' + resource)}</p></div>
      {canManage && <button className="catalog-button catalog-button-primary" onClick={() => setDialog({ mode: 'create' })}><Plus size={18} />{t('catalog.addNew')}</button>}
    </header>
    {resource === 'academic-years' && <div className="catalog-tabs" role="tablist" aria-label={t('catalog.resource.academic-years')}>
      {['academic-years', 'semesters'].map(key => <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'is-active' : ''} onClick={() => changeTab(key)}>
        {t('catalog.resource.' + key)}
      </button>)}
    </div>}
    {notice && <div role="status" className="catalog-alert catalog-alert-success">{t(notice)}</div>}
    {error && <div role="alert" className="catalog-alert catalog-alert-error">{t(error)} <button onClick={() => setRevision(value => value + 1)}>{t('common.retry')}</button></div>}
    {summary && !loading && !error && <section className="catalog-stats" aria-label={t('catalog.statistics')}>
      {['total', 'active', 'inactive'].filter(key => summary[key] !== undefined).map(key => <article className="catalog-stat" key={key}>
        <span>{t('catalog.summary.' + key)}</span><strong>{Number(summary[key]).toLocaleString(i18n.resolvedLanguage === 'en' ? 'en-US' : 'vi-VN')}</strong>
      </article>)}
    </section>}
    <section className="catalog-panel" aria-labelledby="catalog-list-title">
      <div className="catalog-panel-heading"><div><h2 id="catalog-list-title">{t('catalog.listTitle', { resource: t('catalog.resource.' + tab) })}</h2>
        <p>{t('catalog.listDescription')}</p></div><button className="catalog-icon-button" aria-label={t('common.retry')} title={t('common.retry')} onClick={() => setRevision(value => value + 1)}><RefreshCw size={18} /></button></div>
      <div className="catalog-toolbar">
        <form onSubmit={event => { event.preventDefault(); setPage(1); setSearch(query.trim()); }} className="catalog-search">
          <label htmlFor="catalog-search" className="visually-hidden">{t('catalog.search')}</label>
          <input id="catalog-search" value={query} placeholder={t('catalog.searchPlaceholder')} onChange={event => setQuery(event.target.value)} />
          <button type="submit" aria-label={t('catalog.search')}><Search size={18} /></button>
        </form>
        <label><span>{t('catalog.fields.status')}</span><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
          <option value="">{t('catalog.allStatuses')}</option>{statuses.map(value => <option key={value} value={value}>{t('catalog.options.' + value)}</option>)}
        </select></label>
        {tab === 'rooms' && <label><span>{t('catalog.fields.room_type')}</span><select value={type} onChange={event => { setType(event.target.value); setPage(1); }}>
          <option value="">{t('catalog.allTypes')}</option>{roomTypes.map(value => <option key={value} value={value}>{t('catalog.options.' + value)}</option>)}
        </select></label>}
        {tab === 'semesters' && <label><span>{t('catalog.fields.academic_year_id')}</span><select value={year} onChange={event => { setYear(event.target.value); setPage(1); }}>
          <option value="">{t('catalog.allYears')}</option>{years.map(item => <option key={item.id} value={item.id}>{item.name || item.code}</option>)}
        </select></label>}
        <label><span>{t('catalog.sort')}</span><select value={sort} onChange={event => { setSort(event.target.value); setPage(1); }}>
          <option value="">{t('catalog.defaultSort')}</option>{spec.sort.map(key => <option key={key} value={key}>{t('catalog.fields.' + key)}</option>)}
        </select></label>
        <label><span>{t('catalog.order')}</span><select value={direction} disabled={!sort} onChange={event => { setDirection(event.target.value); setPage(1); }}>
          <option value="asc">{t('catalog.asc')}</option><option value="desc">{t('catalog.desc')}</option>
        </select></label>
      </div>
      {loading ? <p className="catalog-empty" role="status">{t('catalog.loading')}</p> : !error && <div className="catalog-table-wrap">
        <table><thead><tr>{spec.columns.map(column => <th scope="col" key={column}>{t('catalog.fields.' + column)}</th>)}<th scope="col">{t('catalog.actions')}</th></tr></thead>
          <tbody>{!data?.items?.length ? <tr><td className="catalog-empty" colSpan={spec.columns.length + 1}>{t('catalog.empty')}</td></tr> :
            data.items.map(item => <tr key={item.id}>{spec.columns.map(column =>
              <td key={column}>{fieldValue(tab, column, item[column], years, t)}</td>)}
              <td><div className="catalog-row-actions">
                <button type="button" className="catalog-icon-button" disabled={busy} title={t('catalog.view')} aria-label={t('catalog.view') + ' ' + (item.name || item.code)} onClick={() => openItem(item, 'view')}><Eye size={17} /></button>
                {tab === 'rooms' && classPermissions.read && <Link className="catalog-icon-button" to={'/catalog/rooms/' + item.id + '/usage'} title={roomText(i18n, 'viewUsage')} aria-label={roomText(i18n, 'viewUsage') + ' ' + item.code}><CalendarDays size={17} /></Link>}
                {canManage && <><button type="button" className="catalog-icon-button" disabled={busy} title={t('catalog.edit')} aria-label={t('catalog.edit') + ' ' + (item.name || item.code)} onClick={() => openItem(item, 'edit')}><Pencil size={17} /></button>
                  {spec.activate && !Number(item.is_current) && item.status === 'active' && <button type="button" className="catalog-icon-button" disabled={busy} title={t('catalog.makeCurrent')} aria-label={t('catalog.makeCurrent') + ' ' + (item.name || item.code)} onClick={() => activate(item)}><CheckCircle2 size={17} /></button>}
                  {((tab === 'subjects' && Number(item.is_active)) || (tab === 'rooms' && item.status !== 'inactive') || (spec.activate && item.status !== 'archived')) &&
                    <button type="button" className="catalog-icon-button" disabled={busy} title={t('catalog.archive')} aria-label={t('catalog.archive') + ' ' + (item.name || item.code)} onClick={() => archive(item)}><Archive size={17} /></button>}</>}
              </div></td>
            </tr>)}</tbody></table></div>}
      {pagination && <div className="catalog-pagination"><span>{t('catalog.pageInfo', { page: pagination.page, pages: Math.max(1, pagination.total_pages), total: pagination.total })}</span>
        <div><button type="button" disabled={loading || page <= 1} onClick={() => setPage(value => value - 1)}>{t('catalog.previous')}</button>
          <button type="button" disabled={loading || page >= pagination.total_pages} onClick={() => setPage(value => value + 1)}>{t('catalog.next')}</button></div>
      </div>}
    </section>
    {dialog && <CatalogDialog key={tab + '-' + dialog.mode + '-' + (dialog.item?.id || 'new')} resource={tab} item={dialog.item} mode={dialog.mode}
      years={years} selectedYear={year} onClose={() => setDialog(null)} onSaved={reload} />}
  </div>;
}
