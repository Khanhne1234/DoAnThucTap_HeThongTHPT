
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../classes/Classes.jsx';

const fields = [
  ['academic_year_id', 'year', book => book.year_name],
  ['semester_id', 'term', (book, t) => book.semester_name || t('grades16.semester', { number: book.semester_number })],
  ['class_id', 'class', book => book.class_name],
  ['subject_id', 'subject', book => book.subject_name],
];

export function GradebookFilters({ items, selection, onChange, allowAll = false }) {
  const { t } = useTranslation();
  let candidates = items;
  return <div className="gradebook-filters">
    {fields.map(([field, label, format], index) => {
      const options = [...new Map(candidates.map(book => [String(book[field]), book])).entries()];
      const selected = String(selection[field] || '');
      const matching = selected ? candidates.filter(book => String(book[field]) === selected) : candidates;
      function select(value) {
        const upstream = fields.slice(0, index).filter(([key]) => selection[key]);
        const eligible = items.filter(book => upstream.every(([key]) => String(book[key]) === String(selection[key]))
          && String(book[field]) === value);
        if (allowAll) {
          onChange({ ...Object.fromEntries(upstream.map(([key]) => [key, selection[key]])), [field]: value });
        } else {
          // Keep the closest valid downstream selection when jumping between contexts.
          const downstream = fields.slice(index + 1);
          const bestMatch = eligible.find(book => downstream.every(([key]) => book[key] === selection[key]));
          const next = bestMatch || eligible.find(book => book[downstream[0]?.[0]] === selection[downstream[0]?.[0]]) || eligible[0];
          if (next) onChange(next);
        }
      }
      candidates = matching;
      return <div className="catalog-field" key={field}>
        <label htmlFor={'grade-filter-' + field}>{t('grades17.' + label)}</label>
        <select id={'grade-filter-' + field} value={selected} onChange={event => select(event.target.value)}>
          {allowAll && <option value="">{t('grades17.all')}</option>}
          {options.map(([id, book]) => <option key={id} value={id}>{format(book, t)}</option>)}
        </select>
      </div>;
    })}
  </div>;
}

export function moveGradeFocus(event) {
  const input = event.currentTarget;
  if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
  const { key } = event;
  const row = Number(input.dataset.row);
  const column = Number(input.dataset.column);
  const forward = key === 'ArrowRight';
  const horizontal = forward || key === 'ArrowLeft';
  const wholeValueSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
  const atEdge = input.selectionStart === input.selectionEnd
    && input.selectionStart === (forward ? input.value.length : 0);
  if (horizontal && (event.shiftKey || (!wholeValueSelected && !atEdge))) return;
  const step = key === 'ArrowUp' || (key === 'Enter' && event.shiftKey) ? -1 : 1;
  if (!horizontal && !['ArrowUp', 'ArrowDown', 'Enter'].includes(key)) return;
  const grid = input.closest('table');
  const controls = Array.from(grid.querySelectorAll('input[data-row]:enabled'));
  const candidates = controls.filter(control =>
    horizontal ? Number(control.dataset.row) === row : Number(control.dataset.column) === column);
  const next = candidates[candidates.indexOf(input) + (horizontal ? (forward ? 1 : -1) : step)];
  if (!next) return;
  event.preventDefault();
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  next.select();
}

export function CommentEditor({ student, value, error, onClose, onApply, onDirtyChange }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value ?? '');
  const length = [...draft].length;
  const tooLong = length > 1000;
  const changed = draft !== (value ?? '');
  const close = () => { if (!changed || window.confirm(t('grades17.discardComment'))) onClose(); };
  const identity = <p><strong>{student.full_name}</strong> · {student.code}</p>;
  return <Modal title={t('grades17.comment')} onClose={close}>
    {onApply ? <form onSubmit={event => { event.preventDefault(); onApply(draft.trim()); }}>
      <div className="gradebook-history">
        {identity}
        <div className="catalog-field">
          <label htmlFor="grade-comment-text">{t('grades17.commentText')}</label>
          <textarea id="grade-comment-text" className="form-control" rows="5" value={draft} onChange={event => {
            setDraft(event.target.value);
            onDirtyChange(event.target.value !== (value ?? ''));
          }}
            aria-invalid={Boolean(tooLong || error)} aria-describedby="grade-comment-length" />
          <small id="grade-comment-length">{t('grades17.commentLength', { length })}</small>
          {(tooLong || error) && <p role="alert" className="gradebook-cell-error">{t('grades17.' + (tooLong ? 'COMMENT_LENGTH' : error))}</p>}
        </div>
      </div>
      <div className="catalog-dialog-actions">
        <button type="button" className="catalog-button catalog-button-secondary" onClick={close}>{t('grades17.close')}</button>
        <button className="catalog-button catalog-button-primary" disabled={tooLong}>{t('grades17.stageComment')}</button>
      </div>
    </form> : <div className="gradebook-history">{identity}<p className="gradebook-text">{value || '—'}</p></div>}
  </Modal>;
}

export function ConflictReview({ rows, onClose, onUseLatest, onKeep }) {
  const { t } = useTranslation();
  const show = (row, value) => row.qualitative && ['pass', 'fail'].includes(value)
    ? t('grades18.' + value) : value || '—';
  return <Modal title={t('grades17.compareTitle')} onClose={onClose}>
    <div className="gradebook-history">
      <p>{t('grades17.compareHint')}</p>
      <div className="catalog-table-wrap"><table className="gradebook-index-table">
        <thead><tr>{['comparisonItem', 'baseline', 'latest', 'yourDraft'].map(key => <th scope="col" key={key}>{t('grades17.' + key)}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.key}><th scope="row">{row.label}</th>
          <td className="gradebook-text">{show(row, row.original)}</td>
          <td className="gradebook-text">{show(row, row.latest)}</td>
          <td className="gradebook-text">{show(row, row.draft)}{!row.editable && <small className="gradebook-cell-error">{t('grades17.noLongerEditable')}</small>}</td>
        </tr>)}</tbody>
      </table></div>
    </div>
    <div className="catalog-dialog-actions">
      <button type="button" className="catalog-button catalog-button-secondary" onClick={onUseLatest}>{t('grades17.useLatest')}</button>
      <button type="button" className="catalog-button catalog-button-primary" onClick={onKeep}>{t('grades17.keepDraft')}</button>
    </div>
  </Modal>;
}
