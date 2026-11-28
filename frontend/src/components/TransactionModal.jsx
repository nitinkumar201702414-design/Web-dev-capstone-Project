import { useEffect, useState } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants';
import { todayInput, toInputDate } from '../utils';

const empty = {
  type: 'expense',
  category: 'Food',
  amount: '',
  date: todayInput(),
  note: '',
};

export default function TransactionModal({ initial, onClose, onSave }) {
  const [form, setForm] = useState(() => (
    initial
      ? {
          type: initial.type,
          category: initial.category,
          amount: String(initial.amount),
          date: toInputDate(initial.date),
          note: initial.note || '',
        }
      : empty
  ));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function update(event) {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === 'type') {
        const list = value === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
        if (!list.includes(next.category)) next.category = list[0];
      }
      return next;
    });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        type: form.type,
        category: form.category,
        amount,
        date: form.date,
        note: form.note.trim(),
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="tx-title" onMouseDown={(event) => event.stopPropagation()}>
        <h2 id="tx-title">{initial ? 'Edit transaction' : 'Add transaction'}</h2>
        <form onSubmit={submit} className="stack">
          {error && <p className="alert" role="alert">{error}</p>}
          <label className="field">
            Type
            <select name="type" value={form.type} onChange={update}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label className="field">
            Category
            <select name="category" value={form.category} onChange={update}>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Amount (₹)
            <input name="amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={update} required />
          </label>
          <label className="field">
            Date
            <input name="date" type="date" value={form.date} onChange={update} required />
          </label>
          <label className="field">
            Note
            <input name="note" maxLength={240} value={form.note} onChange={update} placeholder="Optional" />
          </label>
          <div className="row-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
