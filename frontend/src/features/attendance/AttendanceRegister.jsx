import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { Modal } from '../classes/Classes.jsx';
import { errorKey, LessonTime, statuses, useAttendanceData } from './AttendanceShared.jsx';
import './attendance.css';

function StatusSelect({ label, value, onChange, allowEmpty = false, disabled = false }) {
  const { t } = useTranslation();
  return <select className="form-select" aria-label={label} value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
    {allowEmpty && <option value="">{t('attendance15.unrecorded')}</option>}
    {statuses.map(status => <option key={status} value={status}>{t('attendance15.' + status)}</option>)}
  </select>;
}

const searchKey = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');

function RegisterEditor({ source, path, reload }) {
  const { t } = useTranslation();
  const [register, setRegister] = useState(source);
  const [draft, setDraft] = useState({});
  const [selection, setSelection] = useState([]);
  const [search, setSearch] = useState('');
  const [bulk, setBulk] = useState('present');
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [older, setOlder] = useState([]);
  const [historyState, setHistoryState] = useState('');
  const lesson = register.lesson;
  const canEdit = register.can_write && !saving && message !== 'conflict';
  const filtered = register.rows.filter(row => searchKey(row.full_name + ' ' + row.code).includes(searchKey(search.trim())));
  const visibleIds = filtered.filter(row => row.enrolled).map(row => row.student_id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selection.includes(id));

  const current = row => draft[row.student_id] ?? { status: row.status ?? '', note: row.internal_note ?? '' };
  const changes = register.rows.flatMap(row => {
    const value = current(row);
    if (value.status === (row.status ?? '') && (!register.can_note || value.note.trim() === (row.internal_note ?? ''))) return [];
    return [{ student_id: row.student_id, status: value.status || null, ...(register.can_note ? { internal_note: value.status ? value.note : null } : {}) }];
  });
  const counts = { present: 0, late: 0, excused_absence: 0, unexcused_absence: 0, unrecorded: 0 };
  register.rows.filter(row => row.enrolled).forEach(row => { counts[current(row).status || 'unrecorded']++; });

  function setRow(row, fields) {
    setDraft(previous => ({ ...previous, [row.student_id]: { ...current(row), ...fields } }));
    setMessage('');
  }

  function mark(ids, status) {
    const selected = new Set(ids);
    setDraft(previous => {
      const next = { ...previous };
      for (const row of register.rows) {
        if (row.enrolled && selected.has(row.student_id)) next[row.student_id] = { ...current(row), status };
      }
      return next;
    });
    setMessage('');
  }

  async function save() {
    setSaving(true);
    try {
      const result = await authRequest(path, { method: 'PUT', body: { revision: register.revision, changes } });
      setRegister(result);
      setDraft({});
      setSelection([]);
      setOlder([]);
      setHistoryState('');
      setMessage('saved');
      setReview(false);
    } catch (error) {
      setMessage(errorKey(error));
      setReview(false);
    } finally {
      setSaving(false);
    }
  }

  async function loadOlder() {
    const cursor = (older.length ? older : register.history).at(-1)?.id;
    if (!cursor) return;
    setHistoryState('loading');
    try {
      const result = await authRequest(path + '?history_before=' + encodeURIComponent(cursor));
      setOlder(previous => [...previous, ...(result.history ?? [])]);
      setHistoryState(result.history_truncated ? '' : 'done');
    } catch {
      setHistoryState('error');
    }
  }

  return <>
    <header className="catalog-page-heading"><div>
      <h1>{t('attendance15.register')}</h1>
      <p><strong>{lesson.class_name} · {lesson.subject_name}</strong> · <LessonTime lesson={lesson} /></p>
    </div><Link className="catalog-button catalog-button-secondary" to="/attendance">{t('attendance15.back')}</Link></header>
    <section className="catalog-panel attendance-panel">
      <dl className="attendance-counts">
        <div><dt>{t('attendance15.headcount')}</dt><dd>{register.headcount}</dd></div>
        {Object.entries(counts).map(([key, number]) => <div key={key}><dt>{t('attendance15.' + key)}</dt><dd>{number}</dd></div>)}
      </dl>
      {lesson.status !== 'published' ? <p role="status"><strong>{t('attendance15.' + lesson.status)}.</strong> {t('attendance15.archiveHint')}</p>
        : !register.can_write && <p role="status">{t('attendance15.readOnly')}</p>}
      {message && <p role={message === 'saved' ? 'status' : 'alert'} className={'catalog-alert ' + (message === 'saved' ? 'catalog-alert-success' : 'catalog-alert-error')}>
        {t('attendance15.' + message)}
        {message === 'conflict' && <button type="button" className="catalog-button catalog-button-secondary ms-2" onClick={() => {
          if (window.confirm(t('attendance15.discard'))) reload();
        }}>{t('attendance15.reload')}</button>}
      </p>}
    </section>
    <section className="catalog-panel attendance-panel">
      <div className="attendance-toolbar">
        <div className="catalog-field"><label htmlFor="attendance-search">{t('attendance15.search')}</label>
          <input id="attendance-search" type="search" value={search} onChange={event => setSearch(event.target.value)} /></div>
        {canEdit && register.headcount > 0 && <button className="catalog-button catalog-button-secondary" type="button"
          onClick={() => mark(register.rows.map(row => row.student_id), 'present')}>{t('attendance15.allPresent')}</button>}
      </div>
      {canEdit && selection.length > 0 && <div className="attendance-bulk">
        <span>{t('attendance15.selected', { count: selection.length })}</span>
        <StatusSelect label={t('attendance15.status')} value={bulk} onChange={setBulk} />
        <button className="catalog-button catalog-button-secondary" type="button" onClick={() => mark(selection, bulk)}>{t('attendance15.apply')}</button>
      </div>}
      {!filtered.length ? <p role="status">{t(register.rows.length ? 'attendance15.noMatches' : 'attendance15.noRoster')}</p> :
        <div className="attendance-table-wrap"><table className="table attendance-table">
          <caption className="visually-hidden">{t('attendance15.roster')}</caption>
          <thead><tr>
            {register.can_write && <th scope="col"><input type="checkbox" aria-label={t('attendance15.selectVisible')}
              checked={allVisibleSelected} disabled={!canEdit || !visibleIds.length} onChange={() => setSelection(previous => (
                allVisibleSelected ? previous.filter(id => !visibleIds.includes(id)) : [...new Set([...previous, ...visibleIds])]
              ))} /></th>}
            <th scope="col">{t('attendance15.student')}</th><th scope="col">{t('attendance15.status')}</th>
            {register.can_note && <th scope="col">{t('attendance15.note')}</th>}
          </tr></thead>
          <tbody>{filtered.map(row => {
            const value = current(row);
            return <tr key={row.student_id}>
              {register.can_write && <td><input type="checkbox" aria-label={t('attendance15.selectStudent', { name: row.full_name })}
                checked={selection.includes(row.student_id)} disabled={!canEdit || !row.enrolled} onChange={() => setSelection(previous => (
                  previous.includes(row.student_id) ? previous.filter(id => id !== row.student_id) : [...previous, row.student_id]
                ))} /></td>}
              <th scope="row">{row.full_name}<small>{row.code}{row.enrolled ? '' : ' · ' + t('attendance15.outsideRoster')}</small></th>
              <td>{register.can_write && row.enrolled ? <StatusSelect label={t('attendance15.status') + ': ' + row.full_name}
                value={value.status} onChange={status => setRow(row, { status })} allowEmpty disabled={!canEdit} />
                : <span className={'attendance-status is-' + (value.status || 'unrecorded')}>{t('attendance15.' + (value.status || 'unrecorded'))}</span>}</td>
              {register.can_note && <td>{register.can_write && row.enrolled ? <input className="form-control" maxLength={500}
                aria-label={t('attendance15.note') + ': ' + row.full_name} value={value.note} disabled={!canEdit || !value.status}
                onChange={event => setRow(row, { note: event.target.value })} /> : value.note || '—'}</td>}
            </tr>;
          })}</tbody>
        </table></div>}
      {register.can_write && <div className="attendance-save">
        {counts.unrecorded > 0 && <span role="status">{t('attendance15.missing', { count: counts.unrecorded })}</span>}
        <button type="button" className="catalog-button catalog-button-primary" disabled={!canEdit || !changes.length} onClick={() => setReview(true)}>{t('attendance15.review')}</button>
      </div>}
    </section>
    {register.history?.length > 0 && <section className="catalog-panel attendance-panel">
      <h2>{t('attendance15.audit')}</h2>
      <div className="attendance-table-wrap"><table className="table attendance-table">
        <thead><tr>{['when', 'who', 'student', 'before', 'after'].map(key => <th key={key} scope="col">{t('attendance15.' + key)}</th>)}</tr></thead>
        <tbody>{[...register.history, ...older].map(event => <tr key={event.id}><td>{event.recorded_at}</td><td>{event.actor}</td>
          <td>{register.rows.find(row => row.student_id === Number(event.student_id))?.full_name || '#' + event.student_id}</td>
          <td>{t('attendance15.' + (event.old_status || 'unrecorded'))}{event.old_note && <small>{event.old_note}</small>}</td>
          <td>{t('attendance15.' + (event.new_status || 'unrecorded'))}{event.new_note && <small>{event.new_note}</small>}</td></tr>)}</tbody>
      </table></div>
      {historyState === 'error' && <p role="alert">{t('attendance15.error')}</p>}
      {register.history_truncated && historyState !== 'done' && <button type="button" className="catalog-button catalog-button-secondary mt-3"
        disabled={historyState === 'loading' || saving} onClick={loadOlder}>{t(historyState === 'loading' ? 'common.loading' : 'attendance15.older')}</button>}
    </section>}
    {review && <Modal title={t('attendance15.review')} onClose={() => { if (!saving) setReview(false); }}>
      <p>{t('attendance15.reviewHint', { changed: changes.length, missing: counts.unrecorded })}</p>
      <ul className="attendance-review">{changes.map(change => <li key={change.student_id}>
        {register.rows.find(row => row.student_id === change.student_id)?.full_name} · {t('attendance15.' + (change.status || 'unrecorded'))}</li>)}</ul>
      <div className="catalog-dialog-actions">
        <button className="catalog-button catalog-button-secondary" type="button" disabled={saving} onClick={() => setReview(false)}>{t('timetable12.cancel')}</button>
        <button className="catalog-button catalog-button-primary" type="button" disabled={saving} onClick={save}>{t(saving ? 'attendance15.saving' : 'attendance15.save')}</button>
      </div>
    </Modal>}
  </>;
}

export default function AttendanceRegister() {
  const { entryId } = useParams();
  const { t } = useTranslation();
  const [version, setVersion] = useState(0);
  const path = '/api/timetables/' + encodeURIComponent(entryId) + '/attendance';
  const { data, error } = useAttendanceData(path + (version ? '?refresh=' + version : ''));
  return <div className="catalog-page attendance-page">
    {error ? <p role="alert">{t('attendance15.' + errorKey(error))}</p> : data
      ? <RegisterEditor source={data} path={path} key={entryId + ':' + version} reload={() => setVersion(value => value + 1)} />
      : <p role="status">{t('common.loading')}</p>}
  </div>;
}
