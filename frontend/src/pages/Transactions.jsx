import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants';
import { formatDate, money } from '../utils';
import Pager from '../components/Pager';
import TransactionModal from '../components/TransactionModal';

const initialFilters = {
  type: '',
  category: '',
  from: '',
  to: '',
  search: '',
  sort: 'date_desc',
  page: 1,
};

export default function Transactions() {
  const { api } = useAuth();
  const [filters, setFilters] = useState(initialFilters);
  const [searchInput, setSearchInput] = useState('');
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [modal, setModal] = useState(null);

  useEffect(() => {
    document.title = 'Transactions · SpendWise';
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => (
        current.search === searchInput ? current : { ...current, search: searchInput, page: 1 }
      ));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    setLoading(true);
    setError('');
    api(`/transactions?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        setRows(response.data);
        setPagination(response.pagination);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, filters]);

  function patch(partial) {
    setFilters((current) => ({ ...current, ...partial, page: partial.page || 1 }));
  }

  async function save(payload) {
    const response = modal?.id
      ? await api(`/transactions/${modal.id}`, { method: 'PUT', body: payload })
      : await api('/transactions', { method: 'POST', body: payload });
    setWarning(response.warning || '');
    setModal(null);
    setFilters((current) => ({ ...current }));
  }

  async function remove(row) {
    if (!window.confirm(`Delete this ${row.category} ${row.type}?`)) return;
    try {
      await api(`/transactions/${row.id}`, { method: 'DELETE' });
      const nextPage = rows.length === 1 && filters.page > 1 ? filters.page - 1 : filters.page;
      setFilters((current) => ({ ...current, page: nextPage }));
    } catch (err) {
      setError(err.message);
    }
  }

  const categories = filters.type === 'income'
    ? INCOME_CATEGORIES
    : filters.type === 'expense'
      ? EXPENSE_CATEGORIES
      : [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Ledger</p>
          <h1>Transactions</h1>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal({})}>Add transaction</button>
      </header>

      <form className="filters" onSubmit={(event) => event.preventDefault()}>
        <label className="field">
          Type
          <select value={filters.type} onChange={(event) => patch({ type: event.target.value, category: '' })}>
            <option value="">All</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </label>
        <label className="field">
          Category
          <select value={filters.category} onChange={(event) => patch({ category: event.target.value })}>
            <option value="">All</option>
            {categories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </label>
        <label className="field">
          From
          <input type="date" value={filters.from} onChange={(event) => patch({ from: event.target.value })} />
        </label>
        <label className="field">
          To
          <input type="date" value={filters.to} onChange={(event) => patch({ to: event.target.value })} />
        </label>
        <label className="field">
          Note
          <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search notes" />
        </label>
        <label className="field">
          Sort
          <select value={filters.sort} onChange={(event) => patch({ sort: event.target.value })}>
            <option value="date_desc">Newest date</option>
            <option value="date_asc">Oldest date</option>
            <option value="amount_desc">Highest amount</option>
            <option value="amount_asc">Lowest amount</option>
          </select>
        </label>
      </form>

      {error && <p className="alert" role="alert">{error}</p>}
      {warning && (
        <div className="card warn-card dismissible" role="status">
          <span>{warning}</span>
          <button type="button" className="btn btn-ghost" onClick={() => setWarning('')}>Dismiss</button>
        </div>
      )}
      {loading && <p className="muted">Loading transactions…</p>}

      {!loading && rows.length === 0 && (
        <div className="empty">
          <h2>No matching transactions</h2>
          <p>Change the filters, or add the first entry for this view.</p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Category</th>
                <th>Note</th>
                <th>Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td data-label="Date">{formatDate(row.date)}</td>
                  <td data-label="Type"><span className={`badge ${row.type}`}>{row.type}</span></td>
                  <td data-label="Category">{row.category}</td>
                  <td data-label="Note">{row.note || '—'}</td>
                  <td data-label="Amount" className={row.type === 'income' ? 'pos' : 'neg'}>{money(row.amount)}</td>
                  <td className="row-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setModal(row)}>Edit</button>
                    <button type="button" className="btn btn-danger" onClick={() => remove(row)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pager page={pagination.page} pages={pagination.pages} onPage={(page) => patch({ page })} />
      <p className="muted count">{pagination.total || 0} transaction{pagination.total === 1 ? '' : 's'}</p>

      {modal && (
        <TransactionModal
          initial={modal.id ? modal : null}
          onClose={() => setModal(null)}
          onSave={save}
        />
      )}
    </div>
  );
}
