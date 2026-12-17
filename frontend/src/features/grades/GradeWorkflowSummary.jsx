import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';

export default function GradeWorkflowSummary({ role }) {
  const { t } = useTranslation();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const enabled = role === 'MANAGEMENT' || role === 'ACADEMIC_AFFAIRS';
  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    authRequest('/api/grade-workflows', { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setItems(data.items || []);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [enabled]);
  if (!enabled) return null;
  const categories = role === 'MANAGEMENT' ? [['pending', 'pendingCount']]
    : [['pending', 'pendingCount'], ['returned', 'returnedCount'], ['approved', 'approvedCount']];
  const visible = items?.filter(item => categories.some(([status]) => item.status === status)).slice(0, 3);
  return <section className="catalog-panel dashboard-profile-panel schedule-summary">
    <div className="dashboard-profile-heading"><h2>{t('grades19.title')}</h2>
      <Link to="/grade-workflows">{t('grades19.viewAll')}</Link></div>
    {error ? <p role="alert">{t('grades19.error')}</p> : !items ? <p role="status">{t('grades19.loading')}</p> : <>
      <div className="schedule-summary-counts">{categories.map(([status, label]) => <p key={status}>
        {t('grades19.' + label)}: <strong>{items.filter(item => item.status === status).length}</strong></p>)}</div>
      {visible.length > 0 && <ul>{visible.map(item => <li key={item.semester_id + ':' + item.class_id}>
        <Link to={'/grade-workflows/' + item.semester_id + '/' + item.class_id}>
          {item.class_name} · {item.semester_name || item.semester_number} · {t('grades19.' + item.status)}
        </Link></li>)}</ul>}
    </>}
  </section>;
}
