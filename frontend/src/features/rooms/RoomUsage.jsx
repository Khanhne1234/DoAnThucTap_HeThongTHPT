import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { roomText } from './translations.js';
import '../catalogs/catalogs.css';
import './room-usage.css';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const plusDays = (date, n) => { const value = new Date(date + 'T12:00:00Z'); value.setUTCDate(value.getUTCDate() + n); return value.toISOString().slice(0, 10); };

export default function RoomUsage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const text = key => roomText(i18n, key);
  const [date, setDate] = useState(today);
  const [range, setRange] = useState('day');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!date) { setData(null); return; }
    const controller = new AbortController();
    setData(null); setError(false);
    const query = new URLSearchParams({ from: date, to: plusDays(date, range === 'week' ? 6 : 0), status: 'published' });
    Promise.all([
      authRequest('/api/rooms/' + id, { signal: controller.signal }),
      authRequest('/api/rooms/' + id + '/timetable?' + query, { signal: controller.signal }),
    ]).then(([room, schedule]) => setData({ room: room.item, ...schedule }))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [id, date, range, revision]);
  const invalidTime = Boolean(start || end) && (!start || !end || start >= end);
  const rows = (data?.items || []).filter(item => !start || !end || (item.start_time.slice(0, 5) < end && item.end_time.slice(0, 5) > start));
  return <div className="catalog-page room-usage">
    <Link className="room-usage-back" to="/catalog/rooms">‹ {text('back')}</Link>
    <header className="catalog-page-heading"><div><h1>{text('title')}</h1><p>{text('description')}</p></div></header>
    {data?.room && <section className="catalog-panel room-usage-panel"><h2>{data.room.code} · {data.room.name}</h2>
      <dl className="room-usage-details">{['building', 'floor', 'capacity', 'room_type', 'status'].map(key => <div key={key}><dt>{t('catalog.fields.' + key)}</dt><dd>{data.room[key] == null || data.room[key] === '' ? '—' : ['room_type', 'status'].includes(key) ? t('catalog.options.' + data.room[key]) : data.room[key]}</dd></div>)}</dl>
    </section>}
    <section className="catalog-panel room-usage-panel">
      <div className="room-usage-filters">
        <label>{text('date')}<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>{text('range')}<select value={range} onChange={e => setRange(e.target.value)}><option value="day">{text('day')}</option><option value="week">{text('week')}</option></select></label>
        <label>{text('start')}<input type="time" value={start} onChange={e => setStart(e.target.value)} /></label>
        <label>{text('end')}<input type="time" value={end} onChange={e => setEnd(e.target.value)} /></label>
      </div>
      {!date ? <p role="alert">{text('invalidDate')}</p> : invalidTime ? <p role="alert">{text('invalidTime')}</p> : error ? <p role="alert">{text('error')} <button className="catalog-button" onClick={() => setRevision(x => x + 1)}>{text('retry')}</button></p> : !data ? <p role="status">{text('loading')}</p> : <>
        {data.truncated ? <p role="status">{text('truncated')}</p> : <p role="status"><strong>{text(rows.length ? 'occupied' : 'empty')}</strong></p>}
        <p>{text('caution')}</p>
        {rows.length > 0 && <div className="catalog-table-wrap"><table><thead><tr><th>{text('date')}</th><th>{text('period')}</th><th>{text('subject')}</th><th>{text('classroom')}</th><th>{text('teacher')}</th></tr></thead>
          <tbody>{rows.map(item => <tr key={item.id}><td>{item.lesson_date}</td><td>{item.start_time.slice(0,5)}–{item.end_time.slice(0,5)}</td><td>{item.subject_name}</td><td>{item.class_name}</td><td>{item.teacher_name}</td></tr>)}</tbody></table></div>}
      </>}
    </section>
  </div>;
}
