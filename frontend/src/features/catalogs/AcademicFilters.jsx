import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { useCatalogPermissions } from './CatalogContext.jsx';

async function allItems(path, signal) {
  const items = [];
  let page = 1;
  let totalPages = 1;
  do {
    const separator = path.includes('?') ? '&' : '?';
    const data = await authRequest(path + separator + 'page=' + page + '&per_page=100', { signal });
    items.push(...data.items);
    totalPages = data.pagination.total_pages;
    page += 1;
  } while (page <= totalPages);
  return items;
}

export default function AcademicFilters() {
  const { t } = useTranslation();
  const { canRead, loading: permissionLoading, error: permissionError, refresh: refreshPermissions } = useCatalogPermissions();
  const [years, setYears] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [current, setCurrent] = useState({ year: null, semester: null });
  const [yearId, setYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [loadingYears, setLoadingYears] = useState(true);
  const [loadingSemesters, setLoadingSemesters] = useState(false);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    window.addEventListener('catalog:changed', refresh);
    return () => window.removeEventListener('catalog:changed', refresh);
  }, [refresh]);

  useEffect(() => {
    if (permissionLoading) return;
    if (!canRead) { setLoadingYears(false); return; }
    const controller = new AbortController();
    setLoadingYears(true);
    setError(false);
    Promise.all([
      allItems('/api/academic-years', controller.signal),
      authRequest('/api/catalog/current', { signal: controller.signal }),
    ]).then(([items, selected]) => {
      setYears(items);
      setCurrent(selected);
      setYearId(previous => items.some(item => String(item.id) === previous)
        ? previous : String(selected.year?.id || ''));
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingYears(false);
    });
    return () => controller.abort();
  }, [canRead, permissionLoading, revision]);

  useEffect(() => {
    if (!yearId || !canRead) { setSemesters([]); setSemesterId(''); return; }
    const controller = new AbortController();
    setLoadingSemesters(true);
    setError(false);
    allItems('/api/semesters?academic_year_id=' + encodeURIComponent(yearId), controller.signal)
      .then(items => {
        setSemesters(items);
        setSemesterId(previous => items.some(item => String(item.id) === previous)
          ? previous : String(String(current.year?.id || '') === yearId ? current.semester?.id || '' : ''));
      }).catch(() => {
        if (!controller.signal.aborted) setError(true);
      }).finally(() => {
        if (!controller.signal.aborted) setLoadingSemesters(false);
      });
    return () => controller.abort();
  }, [yearId, canRead, current, revision]);

  return <div>
    <div className="dashboard-v1-filters">
      <label>
        <span>{t('dashboardV1.schoolYear')}</span>
        <select aria-label={t('dashboardV1.schoolYear')} value={yearId}
          disabled={!canRead || loadingYears} onChange={event => { setYearId(event.target.value); setSemesterId(''); }}>
          <option value="">{t(loadingYears || permissionLoading ? 'catalog.filters.loading' : 'catalog.filters.selectYear')}</option>
          {years.map(item => <option key={item.id} value={item.id}>{item.name || item.code}</option>)}
        </select>
      </label>
      <label>
        <span>{t('dashboardV1.semester')}</span>
        <select aria-label={t('dashboardV1.semester')} value={semesterId}
          disabled={!canRead || !yearId || loadingSemesters} onChange={event => setSemesterId(event.target.value)}>
          <option value="">{t(loadingSemesters ? 'catalog.filters.loading' : 'catalog.filters.selectSemester')}</option>
          {semesters.map(item => <option key={item.id} value={item.id}>{item.name || t('catalog.semesterNumber', { number: item.number })}</option>)}
        </select>
      </label>
    </div>
    {!loadingYears && canRead && !current.year && <p className="academic-filter-note" role="status">{t('catalog.filters.noYear')}</p>}
    {!loadingSemesters && canRead && yearId && String(current.year?.id || '') === yearId && !current.semester && <p className="academic-filter-note" role="status">{t('catalog.filters.noSemester')}</p>}
    {(error || permissionError) && <p className="academic-filter-error" role="alert">{t('catalog.filters.loadError')} <button type="button" onClick={() => { refreshPermissions(); refresh(); }}>{t('common.retry')}</button></p>}
  </div>;
}
