import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { EXPENSE_CATEGORIES } from '../constants';
import { currentMonth, money } from '../utils';

export default function Budgets() {
  const { api } = useAuth();
  const [month, setMonth] = useState(currentMonth);
  const [report, setReport] = useState(null);
  const [form, setForm] = useState({ category: 'Food', limit: '' });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Budgets · SpendWise';
  }, []);

  async function load(target = month) {
    setLoading(true);
    setError('');
    try {
      const response = await api(`/budgets/status?month=${target}`);
      setReport(response.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(month);
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  const used = new Set(report?.budgets.map((item) => item.category) || []);
  const available = EXPENSE_CATEGORIES.filter((category) => !used.has(category));

  useEffect(() => {
    if (available.length && !available.includes(form.category)) {
      setForm((current) => ({ ...current, category: available[0] }));
    }
  }, [available, form.category]);

  async function create(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api('/budgets', {
        method: 'POST',
        body: { category: form.category, month, limit: Number(form.limit) },
      });
      setForm({ category: available.find((item) => item !== form.category) || form.category, limit: '' });
      await load(month);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api(`/budgets/${editing.id}`, { method: 'PUT', body: { limit: Number(editing.limit) } });
      setEditing(null);
      await load(month);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Remove the ${item.category} budget?`)) return;
    try {
      await api(`/budgets/${item.id}`, { method: 'DELETE' });
      await load(month);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Limits</p>
          <h1>Budgets</h1>
        </div>
        <label className="field inline">
          Month
          <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}

      <form className="card budget-form" onSubmit={create}>
        <h2>Set a category limit</h2>
        <div className="form-row">
          <label className="field">
            Category
            <select
              value={form.category}
              onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
              disabled={!available.length}
            >
              {(available.length ? available : EXPENSE_CATEGORIES).map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Limit (₹)
            <input
              type="number"
              min="1"
              step="1"
              value={form.limit}
              onChange={(event) => setForm((current) => ({ ...current, limit: event.target.value }))}
              required
            />
          </label>
          <button className="btn btn-primary" type="submit" disabled={saving || !available.length}>
            {available.length ? 'Add budget' : 'All categories set'}
          </button>
        </div>
      </form>

      {loading && <p className="muted">Checking budgets…</p>}

      {!loading && report?.budgets.length === 0 && (
        <div className="empty">
          <h2>No budgets for {month}</h2>
          <p>Add a limit above. Spending in that category will be compared with it.</p>
        </div>
      )}

      <div className="budget-list">
        {report?.budgets.map((item) => {
          const width = Math.min(item.percent, 100);
          const tone = item.overBudget ? 'over' : item.nearLimit ? 'near' : 'ok';
          return (
            <article className={`card budget ${tone}`} key={item.id}>
              <div className="card-head">
                <h2>{item.category}</h2>
                {item.overBudget && <span className="badge over">Over budget</span>}
                {item.nearLimit && <span className="badge near">Near limit</span>}
              </div>
              <div className="progress" aria-hidden="true">
                <div className={`progress-fill ${tone}`} style={{ width: `${width}%` }} />
              </div>
              <p>
                {money(item.spent)} of {money(item.limit)} · {item.percent}%
              </p>
              {item.overBudget ? (
                <p className="warn-text">Over by {money(Math.abs(item.remaining))}.</p>
              ) : (
                <p className="muted">{money(item.remaining)} left this month.</p>
              )}
              {editing?.id === item.id ? (
                <form className="inline-edit" onSubmit={saveEdit}>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={editing.limit}
                    onChange={(event) => setEditing({ ...editing, limit: event.target.value })}
                    required
                  />
                  <button className="btn btn-primary" type="submit" disabled={saving}>Save</button>
                  <button className="btn btn-ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : (
                <div className="row-actions">
                  <button className="btn btn-ghost" type="button" onClick={() => setEditing({ id: item.id, limit: item.limit })}>
                    Edit limit
                  </button>
                  <button className="btn btn-danger" type="button" onClick={() => remove(item)}>Delete</button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {!!report?.unbudgeted.length && (
        <section className="card">
          <h2>Spent without a budget</h2>
          <ul className="warn-list">
            {report.unbudgeted.map((item) => (
              <li key={item.category}>
                <strong>{item.category}</strong> · {money(item.spent)} across {item.count} transaction{item.count === 1 ? '' : 's'}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
