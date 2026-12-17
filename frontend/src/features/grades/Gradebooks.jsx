import { useEffect, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authRequest } from '../../api/auth.js';
import { Modal } from '../classes/Classes.jsx';
import { CommentEditor, ConflictReview, GradebookFilters, moveGradeFocus } from './GradebookTools.jsx';
import '../catalogs/catalogs.css';
import './gradebooks.css';

function useGradeRequest(path, revision = 0) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    authRequest(path, { signal: controller.signal }).then(value => {
      if (!controller.signal.aborted) setResult({ path, revision, value });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ path, revision, error });
    });
    return () => controller.abort();
  }, [path, revision]);
  return result?.path === path && result.revision === revision ? result : {};
}

const keyOf = book => [book.semester_id, book.class_id, book.subject_id].join('/');
const keyForCell = (student, slot) => student + ':' + slot;
const batchLimit = 500;
const slotLabel = (t, slot) => t('grades16.' + slot.category, { number: slot.sequence });
const permissionError = error => [403, 404].includes(error?.status);

function ErrorNotice({ error }) {
  const { t } = useTranslation();
  const key = permissionError(error) ? 'denied' : error?.code === 'GRADEBOOK_DATE' ? 'GRADEBOOK_DATE' : 'error';
  return <p role="alert" className="catalog-alert catalog-alert-error">{t('grades16.' + key)}</p>;
}

export function GradebookIndex() {
  const { t } = useTranslation();
  const { value, error } = useGradeRequest('/api/gradebooks');
  const [filters, setFilters] = useState({});
  const visible = (value?.items || []).filter(book => Object.entries(filters).every(([field, id]) => !id || String(book[field]) === id));
  const termLabel = book => book.year_name + ' · ' + (book.semester_name || t('grades16.semester', { number: book.semester_number }));
  return <div className="catalog-page gradebook-page">
    <header className="catalog-page-heading"><div><h1>{t('grades16.title')}</h1><p>{t('grades16.internal')}</p></div></header>
    {error ? <ErrorNotice error={error} /> : !value ? <p role="status">{t('common.loading')}</p> : <>
      <section className="catalog-panel gradebook-panel">
        <GradebookFilters items={value.items} selection={filters} onChange={setFilters} allowAll />
        {value.summary_only && <p className="gradebook-note">{t('grades16.summaryOnly')}</p>}
      </section>
      <section className="catalog-panel gradebook-panel">
        {visible.length === 0 ? <p role="status">{t('grades16.emptyBooks')}</p> :
          <div className="catalog-table-wrap"><table className="gradebook-index-table">
            <thead><tr>{['class', 'subject', 'yearSemester', 'recorded', 'gradedStudents'].map(key =>
              <th scope="col" key={key}>{t('grades16.' + key)}</th>)}<th scope="col">{t('grades17.commented')}</th>
              <th scope="col">{t('grades18.summary')}</th></tr></thead>
            <tbody>{visible.map(book => <tr key={keyOf(book)}>
              <th scope="row">{book.class_name}</th>
              <td>{book.can_view_roster ? <Link to={'/gradebook/' + keyOf(book)}>{book.subject_name}</Link> : book.subject_name}</td>
              <td>{termLabel(book)}</td><td>{book.recorded}</td><td>{book.graded_students}</td><td>{book.commented_students}</td>
              <td><Link to={'/gradebook/' + keyOf(book) + '/summary'}>{t('grades18.openSummary')}</Link></td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </>}
  </div>;
}

function GradeHistory({ path, slots, kind, onClose }) {
  const { t } = useTranslation();
  const [cursor, setCursor] = useState(null);
  const [previous, setPrevious] = useState([]);
  const comments = kind === 'comments';
  const qualitative = kind === 'qualitative';
  const { value, error } = useGradeRequest(path + '/history?kind=' + kind + (cursor === null ? '' : '&before=' + cursor));
  const items = [...previous, ...(value?.items || [])];
  const labelFor = code => slotLabel(t, slots.find(slot => slot.code === code) || { category: code, sequence: 1 });
  return <Modal title={t(comments ? 'grades17.commentAudit' : qualitative ? 'grades18.qualitativeAudit' : 'grades16.audit')} onClose={onClose}>
    <div className="gradebook-history">
      {error && <ErrorNotice error={error} />}
      {!value && !error && <p role="status">{t('common.loading')}</p>}
      {value && !items.length && <p>{t(comments ? 'grades17.noCommentAudit' : 'grades16.noAudit')}</p>}
      {items.length > 0 && <div className="catalog-table-wrap"><table className="gradebook-index-table">
        <thead><tr>{['student', 'slot', 'old', 'next', 'actor', 'time'].map(key =>
          <th key={key} scope="col">{t(comments && key === 'old' ? 'grades17.oldComment' :
            comments && key === 'next' ? 'grades17.newComment' : qualitative && key === 'old' ? 'grades18.qualitativeOld' :
              qualitative && key === 'next' ? 'grades18.qualitativeNew' : 'grades16.' + key)}</th>)}</tr></thead>
        <tbody>{items.map(event => <tr key={event.id}><th scope="row">{event.full_name}</th>
          <td>{comments ? t('grades17.comment') : labelFor(event.slot)}</td>
          <td className="gradebook-text">{qualitative && event.old_result ? t('grades18.' + event.old_result) : (comments ? event.old_comment : qualitative ? event.old_result : event.old_score) ?? '—'}</td>
          <td className="gradebook-text">{qualitative && event.new_result ? t('grades18.' + event.new_result) : (comments ? event.new_comment : qualitative ? event.new_result : event.new_score) ?? '—'}</td>
          <td>{event.actor}</td><td>{event.recorded_at}</td>
        </tr>)}</tbody>
      </table></div>}
      {value?.more && <button className="catalog-button catalog-button-secondary mt-3" type="button" onClick={() => {
        setPrevious(items); setCursor(items.at(-1).id);
      }}>{t('grades16.older')}</button>}
    </div>
  </Modal>;
}

function DatePicker({ book, current, onApply }) {
  const { t } = useTranslation();
  const [day, setDay] = useState(current);
  return <form className="gradebook-filters" onSubmit={event => { event.preventDefault(); onApply(day); }}>
    <div className="catalog-field">
      <label htmlFor="grade-as-of">{t('grades16.asOf')}</label>
      <input id="grade-as-of" type="date" required min={book.starts_on} max={book.ends_on}
        value={day} onChange={event => setDay(event.target.value)} />
    </div>
    <button className="catalog-button catalog-button-secondary" disabled={day === current}>{t('grades16.applyDate')}</button>
  </form>;
}

function GradeGrid({ initial, path, contexts, onBook, onDate }) {
  const { t } = useTranslation();
  const [data, setData] = useState(initial);
  const [draft, setDraft] = useState({});
  const [commentDraft, setCommentDraft] = useState({});
  const [cellErrors, setCellErrors] = useState({});
  const [commentErrors, setCommentErrors] = useState({});
  const [commentStudent, setCommentStudent] = useState(null);
  const [commentEditorDirty, setCommentEditorDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState(null);
  const [latest, setLatest] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [history, setHistory] = useState(null);
  const qualitative = data.mode === 'qualitative';
  const slots = qualitative ? data.slots.filter(slot => ['regular-1', 'regular-2', 'midterm-1', 'final-1'].includes(slot.code)) : data.slots;
  const cellOf = (student, slot) => qualitative ? student.qualitative_cells[slot] : student.cells[slot];
  const valueOf = cell => qualitative ? cell?.result : cell?.score;
  const edits = Object.values(draft);
  const notes = Object.entries(commentDraft);
  const dirty = edits.length > 0 || notes.length > 0 || commentEditorDirty;
  const batchFull = edits.length === batchLimit;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && nextLocation.pathname !== '/login'
    && (nextLocation.pathname !== currentLocation.pathname || nextLocation.search !== currentLocation.search));

  useEffect(() => {
    if (!dirty) return undefined;
    const beforeUnload = event => { event.preventDefault(); event.returnValue = ''; };
    const beforeLogout = event => { if (!window.confirm(t('grades17.discard'))) event.preventDefault(); };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('auth:beforeLogout', beforeLogout);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('auth:beforeLogout', beforeLogout);
    };
  }, [dirty, t]);

  function update(student, slot, value) {
    const key = keyForCell(student.id, slot.code);
    const original = valueOf(cellOf(student, slot.code)) ?? '';
    setDraft(previous => {
      const next = { ...previous };
      if (value === original) delete next[key];
      else next[key] = { student_id: student.id, slot: slot.code, value };
      return next;
    });
    setCellErrors(previous => ({ ...previous, [key]: null }));
    if (notice !== 'conflict') setNotice('');
  }

  function updateComment(student, value) {
    setCommentDraft(previous => {
      const next = { ...previous };
      if (value === (student.comment.text ?? '')) delete next[student.id];
      else next[student.id] = value;
      return next;
    });
    setCommentErrors(previous => ({ ...previous, [student.id]: null }));
    setNotice('');
    closeComment();
  }

  function closeComment() {
    setCommentEditorDirty(false);
    setCommentStudent(null);
  }

  async function save() {
    setSaving(true);
    try {
      const value = await authRequest(path + (qualitative ? '/qualitative' : ''), { method: 'PUT', body: {
        version: data.book.version, as_of: data.as_of,
        changes: edits.map(({ student_id, slot, value }) => qualitative
          ? ({ student_id, slot, result: value || null })
          : ({ student_id, slot, score: value.trim().replace(',', '.') || null })),
        comments: notes.map(([student, value]) => ({ student_id: Number(student), text: value || null })),
      } });
      setData(value);
      setDraft({});
      setCommentDraft({});
      setCellErrors({});
      setCommentErrors({});
      setNotice('saved');
    } catch (error) {
      setNotice(error.code === 'GRADE_WORKFLOW_LOCKED' ? 'workflowLocked' : error.status === 409 ? 'conflict' : error.code === 'GRADE_BATCH_INVALID' ? error.code
        : permissionError(error) ? 'denied' : 'error');
      const failures = {};
      for (const entry of error.details?.cells || []) {
        const edit = edits[entry.index];
        if (edit) failures[keyForCell(edit.student_id, edit.slot)] = entry.code;
      }
      setCellErrors(failures);
      const commentFailures = {};
      for (const entry of error.details?.comments || []) {
        const note = notes[entry.index];
        if (note) commentFailures[note[0]] = entry.code;
      }
      setCommentErrors(commentFailures);
    } finally {
      setSaving(false);
      setConfirm(false);
    }
  }

  async function loadLatest() {
    setComparing(true);
    setCompareError(null);
    try {
      setLatest(await authRequest(path + '?as_of=' + encodeURIComponent(data.as_of)));
    } catch (error) {
      setCompareError(error);
    } finally {
      setComparing(false);
    }
  }

  const students = new Map(data.students.map(student => [student.id, student]));
  const latestStudents = latest && new Map(latest.students.map(student => [student.id, student]));
  const comparison = latest ? [
    ...edits.map(edit => {
      const student = students.get(edit.student_id);
      const latestStudent = latestStudents.get(edit.student_id);
      const current = latestStudent && cellOf(latestStudent, edit.slot);
      return { key: keyForCell(edit.student_id, edit.slot),
        label: student.full_name + ' · ' + slotLabel(t, data.slots.find(slot => slot.code === edit.slot)),
        original: valueOf(cellOf(student, edit.slot)), latest: valueOf(current),
        draft: edit.value, editable: current?.editable, qualitative };
    }),
    ...notes.map(([id, note]) => {
      const student = students.get(Number(id));
      const current = latestStudents.get(Number(id))?.comment;
      return { key: id, label: student.full_name + ' · ' + t('grades17.comment'),
        original: student.comment.text, latest: current?.text, draft: note, editable: current?.editable };
    }),
  ] : [];

  function applyComparison(keep) {
    const retained = new Set(comparison.filter(row => row.editable && row.draft !== (row.latest ?? '')).map(row => row.key));
    setDraft(keep ? Object.fromEntries(Object.entries(draft).filter(([key]) => retained.has(key))) : {});
    setCommentDraft(keep ? Object.fromEntries(notes.filter(([id]) => retained.has(id))) : {});
    setCellErrors({});
    setCommentErrors({});
    setData(latest);
    setLatest(null);
    setNotice(keep && retained.size ? 'rebased' : '');
  }

  const book = data.book;
  return <div className="catalog-page gradebook-page">
    <header className="catalog-page-heading"><div>
      <h1>{t('grades16.title')} · {book.subject_name}</h1>
      <p>{book.class_name} · {book.year_name} · {book.semester_name || t('grades16.semester', { number: book.semester_number })}</p>
    </div><div className="gradebook-audit-actions">
      <Link className="catalog-button catalog-button-secondary" to={'/gradebook/' + keyOf(book) + '/summary?as_of=' + encodeURIComponent(data.as_of)}>{t('grades18.summary')}</Link>
      <Link className="catalog-button catalog-button-secondary" to="/gradebook">{t('grades16.back')}</Link>
    </div></header>
    {contexts.error ? <ErrorNotice error={contexts.error} /> : !contexts.value ? <p role="status">{t('common.loading')}</p> :
      <section className="catalog-panel gradebook-panel">
        <GradebookFilters items={contexts.value.items} selection={book} onChange={onBook} />
      </section>}
    <section className="catalog-panel gradebook-panel gradebook-top">
      <div><strong>{t('grades16.' + book.status)}</strong>{book.status !== 'published' && <p className="gradebook-note">{t('grades16.internal')}</p>}
        {data.roster_count !== null && <p className="gradebook-note">{t('grades17.rosterCount', { count: data.roster_count })}</p>}
        {data.workflow_locked && <p className="gradebook-note" role="status">{t('grades19.scopeLocked')}
          {' '}<Link to={'/grade-workflows/' + book.semester_id + '/' + book.class_id}>{t('grades19.open')}</Link></p>}
      </div>
      {book.can_view_roster && <DatePicker key={data.as_of} current={data.as_of} onApply={onDate} book={book} />}
      {data.can_view_audit && <div className="gradebook-audit-actions">
        <button className="catalog-button catalog-button-secondary" type="button" onClick={() => setHistory(qualitative ? 'qualitative' : 'scores')}>
          {t(qualitative ? 'grades18.qualitativeAudit' : 'grades16.audit')}</button>
        <button className="catalog-button catalog-button-secondary" type="button" onClick={() => setHistory('comments')}>{t('grades17.commentAudit')}</button>
      </div>}
    </section>
    {notice && <div role={['saved', 'rebased'].includes(notice) ? 'status' : 'alert'}
      className={'catalog-alert ' + (['saved', 'rebased'].includes(notice) ? 'catalog-alert-success' : 'catalog-alert-error')}>
      {notice === 'saved' ? <><strong>{t(qualitative ? data.saved.qualitative ? 'grades18.qualitativeSaved' : 'grades17.savedComments' :
        data.saved.cells ? 'grades16.saved' : 'grades17.savedComments')}</strong>
        {' '}{t(qualitative ? 'grades18.qualitativeSavedCounts' : 'grades17.savedCounts', data.saved)}</> : t({ rebased: 'grades17.rebased',
          GRADE_BATCH_INVALID: 'grades17.batchInvalid', workflowLocked: 'grades19.workflowLocked' }[notice] || 'grades16.' + notice)}
      {notice === 'workflowLocked' && <Link className="catalog-button catalog-button-secondary ms-2"
        to={'/grade-workflows/' + book.semester_id + '/' + book.class_id}>{t('grades19.open')}</Link>}
      {notice === 'conflict' && <button className="catalog-button catalog-button-secondary ms-2" type="button" disabled={comparing} onClick={loadLatest}>
        {t(comparing ? 'common.loading' : 'grades17.loadCompare')}</button>}
    </div>}
    {compareError && <ErrorNotice error={compareError} />}
    {book.can_view_roster ? <section className="catalog-panel gradebook-panel">
      <p className="gradebook-note">{t(data.can_edit ? qualitative ? 'grades18.qualitativeHint' : 'grades16.scoreHint' : 'grades16.readonly')}</p>
      {data.can_edit && !qualitative && <p className="gradebook-note" id="grade-keyboard-hint">{t('grades17.keyboard')}</p>}
      {data.students.length === 0 ? <p role="status">{t('grades16.noStudents')}</p> :
        <div className="catalog-table-wrap gradebook-grid-wrap" tabIndex={0} role="region" aria-label={t('grades16.title')}>
          <table className="gradebook-grid">
            <thead><tr><th scope="col">{t('grades16.student')}</th>
              {slots.map(slot => <th key={slot.code} scope="col">{slotLabel(t, slot)}</th>)}
              <th scope="col">{t('grades17.comment')}</th>
            </tr></thead>
            <tbody>{data.students.map((student, row) => <tr key={student.id}>
              <th scope="row">{student.full_name}<small>{student.code}{!student.enrolled && ' · ' + t('grades16.former')}</small></th>
              {slots.map((slot, column) => {
                const cell = cellOf(student, slot.code);
                const key = keyForCell(student.id, slot.code);
                const error = cellErrors[key];
                return <td key={slot.code} className={draft[key] ? 'gradebook-changed' : undefined}>
                  {cell.editable ? <>
                    {qualitative ? <select className="form-control gradebook-assessment"
                      aria-label={student.full_name + ' · ' + slotLabel(t, slot)} aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'grade-error-' + key : draft[key] ? 'grade-dirty-legend' : undefined}
                      disabled={saving || notice === 'conflict' || (batchFull && !draft[key])}
                      value={draft[key]?.value ?? cell.result ?? ''} onChange={event => update(student, slot, event.target.value)}>
                      <option value="">{t('grades16.missing')}</option><option value="pass">{t('grades18.pass')}</option>
                      <option value="fail">{t('grades18.fail')}</option>
                    </select> : <input className="form-control gradebook-input" inputMode="decimal" maxLength={12} placeholder="—"
                      data-row={row} data-column={column} onKeyDown={moveGradeFocus}
                      aria-label={student.full_name + ' · ' + slotLabel(t, slot)} aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'grade-error-' + key : draft[key] ? 'grade-dirty-legend' : 'grade-keyboard-hint'}
                      disabled={saving || notice === 'conflict' || (batchFull && !draft[key])} value={draft[key]?.value ?? cell.score ?? ''}
                      onChange={event => update(student, slot, event.target.value)} />}
                    {error && <small className="gradebook-cell-error" id={'grade-error-' + key}>{t(qualitative && !['GRADE_ROSTER', 'GRADE_DUPLICATE', 'GRADE_SLOT'].includes(error)
                      ? 'grades18.qualitativeInvalid' : 'grades16.' + error)}</small>}
                  </> : <span title={cell.assessed_on || (cell.after_date ? t('grades16.afterDate') : t('grades16.missing'))}>
                    {qualitative ? cell.result ? t('grades18.' + cell.result) : '—' : cell.score ?? '—'}</span>}
                </td>;
              })}
              <td className={Object.hasOwn(commentDraft, student.id) ? 'gradebook-changed' : undefined}>
                {student.comment.text || Object.hasOwn(commentDraft, student.id) || student.comment.editable ?
                  <button className="catalog-button catalog-button-secondary gradebook-comment-button"
                    type="button" aria-label={student.full_name + ' · ' + t('grades17.comment')}
                    disabled={saving || notice === 'conflict' || (notes.length >= 100
                      && !student.comment.text && !Object.hasOwn(commentDraft, student.id))}
                    onClick={() => setCommentStudent(student)}>
                    {t(Object.hasOwn(commentDraft, student.id) ? 'grades17.commentChanged' : student.comment.text ? 'grades17.openComment' : 'grades17.addComment')}
                  </button> : <span title={student.comment.after_date ? t('grades16.afterDate') : undefined}>—</span>}
                {commentErrors[student.id] && <small className="gradebook-cell-error">{t('grades17.' + commentErrors[student.id])}</small>}
              </td>
            </tr>)}</tbody>
          </table>
        </div>}
      {data.can_edit && <div className="gradebook-actions">
        {dirty && <span role="status" id="grade-dirty-legend">{t(qualitative ? 'grades18.qualitativePending' : 'grades17.pending', { cells: edits.length, comments: notes.length })}
          {batchFull && ' ' + t('grades16.batchLimit', { count: edits.length })}
          {notes.length >= 100 && ' ' + t('grades17.commentLimit')}</span>}
        <button className="catalog-button catalog-button-primary" type="button" disabled={!dirty || saving || notice === 'conflict'}
          onClick={() => setConfirm(true)}>{t('grades16.review')}</button>
      </div>}
    </section> : <section className="catalog-panel gradebook-panel">
      <p>{t('grades16.summaryOnly')}</p>
      <p><strong>{t('grades16.recorded')}:</strong> {book.recorded} · <strong>{t('grades16.gradedStudents')}:</strong> {book.graded_students}
        {' · '}<strong>{t('grades17.commented')}:</strong> {book.commented_students}</p>
    </section>}
    {confirm && <Modal title={t(qualitative ? 'grades18.qualitativeReview' : 'grades16.reviewTitle')} onClose={() => { if (!saving) setConfirm(false); }}>
      <div className="gradebook-history"><p>{t(qualitative ? 'grades18.qualitativePending' : 'grades17.pending', { cells: edits.length, comments: notes.length })}</p>
        <ul className="gradebook-review">{edits.map(edit => <li key={keyForCell(edit.student_id, edit.slot)}>
          {students.get(edit.student_id)?.full_name} · {slotLabel(t, data.slots.find(slot => slot.code === edit.slot))}
          {' → '}{qualitative ? edit.value ? t('grades18.' + edit.value) : t('grades16.missing') : edit.value.trim() || t('grades16.missing')}
        </li>)}{notes.map(([id, value]) => <li className="gradebook-text" key={id}>
          {students.get(Number(id))?.full_name} · {t('grades17.comment')}{' → '}{value || '—'}
        </li>)}</ul>
      </div>
      <div className="catalog-dialog-actions">
        <button className="catalog-button catalog-button-secondary" type="button" disabled={saving} onClick={() => setConfirm(false)}>{t('grades16.stay')}</button>
        <button className="catalog-button catalog-button-primary" type="button" disabled={saving} onClick={save}>
          {t(saving ? 'grades16.saving' : qualitative ? 'grades18.qualitativeSave' : 'grades16.save')}</button>
      </div>
    </Modal>}
    {blocker.state === 'blocked' && <Modal title={t('grades17.discard')} onClose={blocker.reset}>
      <div className="catalog-dialog-actions">
        <button className="catalog-button catalog-button-secondary" type="button" onClick={blocker.reset}>{t('grades16.stay')}</button>
        <button className="catalog-button catalog-button-primary" type="button" onClick={blocker.proceed}>{t('grades16.leave')}</button>
      </div>
    </Modal>}
    {history && <GradeHistory path={path} slots={data.slots} kind={history} onClose={() => setHistory(null)} />}
    {commentStudent && <CommentEditor student={commentStudent} error={commentErrors[commentStudent.id]}
      value={commentDraft[commentStudent.id] ?? commentStudent.comment.text} onClose={closeComment}
      onDirtyChange={setCommentEditorDirty}
      onApply={commentStudent.comment.editable && (notes.length < 100 || Object.hasOwn(commentDraft, commentStudent.id))
        ? value => updateComment(commentStudent, value) : undefined} />}
    {latest && <ConflictReview rows={comparison} onClose={() => setLatest(null)}
      onUseLatest={() => applyComparison(false)} onKeep={() => applyComparison(true)} />}
  </div>;
}

export function GradebookDetail() {
  const { semesterId, classId, subjectId } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const contexts = useGradeRequest('/api/gradebooks');
  const endpoint = '/api/gradebooks/' + [semesterId, classId, subjectId].map(encodeURIComponent).join('/');
  const date = params.get('as_of');
  const query = endpoint + (date === null ? '' : '?as_of=' + encodeURIComponent(date));
  const { value, error } = useGradeRequest(query);
  if (error) return <div className="catalog-page gradebook-page">
    <ErrorNotice error={error} /><Link to="/gradebook">{t('grades16.back')}</Link>
  </div>;
  if (!value) return <p role="status">{t('common.loading')}</p>;
  return <GradeGrid key={query} initial={value} path={endpoint} contexts={contexts}
    onBook={book => navigate('/gradebook/' + keyOf(book))}
    onDate={day => navigate('/gradebook/' + [semesterId, classId, subjectId].join('/') + '?as_of=' + encodeURIComponent(day))} />;
}
