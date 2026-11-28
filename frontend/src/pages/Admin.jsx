import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { CategoryBars, ColumnChart } from '../components/Charts';
import Pager from '../components/Pager';
import { formatDate, money } from '../utils';

export default function Admin() {
  const { api, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Admin · SpendWise';
  }, []);

  async function load(nextPage = page) {
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes] = await Promise.all([
        api('/admin/stats'),
        api(`/admin/users?page=${nextPage}&limit=8`),
      ]);
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setPagination(usersRes.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(page);
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  async function changeRole(person) {
    const role = person.role === 'admin' ? 'user' : 'admin';
    try {
      await api(`/admin/users/${person.id}/role`, { method: 'PATCH', body: { role } });
      await load(page);
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(person) {
    if (!window.confirm(`Delete ${person.email} and all of their records?`)) return;
    try {
      await api(`/admin/users/${person.id}`, { method: 'DELETE' });
      await load(page);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">Role-based access</p>
          <h1>Admin</h1>
        </div>
      </header>
      {error && <p className="alert" role="alert">{error}</p>}
      {loading && <p className="muted">Loading platform report…</p>}

      {stats && (
        <>
          <section className="stat-grid">
            <article className="stat"><span>Users</span><strong>{stats.users.total}</strong></article>
            <article className="stat"><span>Transactions</span><strong>{stats.transactions}</strong></article>
            <article className="stat"><span>All income</span><strong className="pos">{money(stats.income)}</strong></article>
            <article className="stat"><span>All expenses</span><strong className="neg">{money(stats.expense)}</strong></article>
          </section>
          <section className="split">
            <article className="card">
              <h2>Platform cash flow</h2>
              <ColumnChart series={stats.trend} />
            </article>
            <article className="card">
              <h2>Top expense categories</h2>
              <CategoryBars items={stats.topCategories} />
            </article>
          </section>
          <article className="card">
            <h2>Recent activity</h2>
            <ul className="recent">
              {stats.recent.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.user?.name || 'User'}</strong>
                    <small>{item.category} · {formatDate(item.date)}</small>
                  </div>
                  <span className={item.type === 'income' ? 'pos' : 'neg'}>{money(item.amount)}</span>
                </li>
              ))}
            </ul>
          </article>
        </>
      )}

      <section className="card">
        <h2>Users</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((person) => (
                <tr key={person.id}>
                  <td data-label="Name">{person.name}</td>
                  <td data-label="Email">{person.email}</td>
                  <td data-label="Role"><span className={`role-pill role-${person.role}`}>{person.role}</span></td>
                  <td data-label="Joined">{formatDate(person.createdAt)}</td>
                  <td className="row-actions">
                    {person.id !== user.id && (
                      <>
                        <button type="button" className="btn btn-ghost" onClick={() => changeRole(person)}>
                          {person.role === 'admin' ? 'Make user' : 'Make admin'}
                        </button>
                        <button type="button" className="btn btn-danger" onClick={() => remove(person)}>Delete</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager page={pagination.page} pages={pagination.pages} onPage={setPage} />
      </section>
    </div>
  );
}
