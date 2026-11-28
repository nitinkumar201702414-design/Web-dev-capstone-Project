import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { CategoryBars, ColumnChart, SplitDonut } from '../components/Charts';
import { currentMonth, formatDate, greeting, money } from '../utils';

export default function Dashboard() {
  const { user, api } = useAuth();
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Dashboard · SpendWise';
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api(`/reports/overview?month=${month}`)
      .then((response) => {
        if (!cancelled) setData(response.data);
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
  }, [api, month]);

  const over = data?.budgets.filter((item) => item.overBudget) || [];
  const near = data?.budgets.filter((item) => item.nearLimit) || [];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{greeting()}</p>
          <h1>{user?.name?.split(' ')[0]}</h1>
        </div>
        <label className="field inline">
          Month
          <input type="month" value={month} max={currentMonth()} onChange={(event) => setMonth(event.target.value)} />
        </label>
      </header>

      {error && <p className="alert" role="alert">{error}</p>}
      {loading && <p className="muted">Adding up this month…</p>}

      {data && !loading && (
        <>
          <section className="stat-grid">
            <article className="stat">
              <span>Income</span>
              <strong className="pos">{money(data.income)}</strong>
            </article>
            <article className="stat">
              <span>Expenses</span>
              <strong className="neg">{money(data.expense)}</strong>
            </article>
            <article className="stat">
              <span>Balance</span>
              <strong className={data.balance < 0 ? 'neg' : 'pos'}>{money(data.balance)}</strong>
            </article>
            <article className="stat">
              <span>Saved</span>
              <strong>{data.savingsRate === null ? '—' : `${data.savingsRate}%`}</strong>
              <small>
                {data.savingsRate === null
                  ? 'No income this month.'
                  : data.balance < 0
                    ? 'Spent more than you earned.'
                    : 'Share of income still left.'}
              </small>
            </article>
          </section>

          {(over.length > 0 || near.length > 0 || data.unbudgeted.length > 0) && (
            <section className="card warn-card">
              <h2>Budget watch</h2>
              <ul className="warn-list">
                {over.map((item) => (
                  <li key={item.id}>
                    <strong>{item.category}</strong> is over budget by {money(Math.abs(item.remaining))}.
                  </li>
                ))}
                {near.map((item) => (
                  <li key={item.id}>
                    <strong>{item.category}</strong> is at {item.percent}% of its limit.
                  </li>
                ))}
                {data.unbudgeted.map((item) => (
                  <li key={item.category}>
                    <strong>{item.category}</strong> has {money(item.spent)} spent and no budget.
                  </li>
                ))}
              </ul>
              <Link to="/budgets">Adjust budgets</Link>
            </section>
          )}

          <section className="split">
            <article className="card">
              <h2>Six-month cash flow</h2>
              <div className="legend legend-inline">
                <span><i className="swatch income" /> Income</span>
                <span><i className="swatch expense" /> Expense</span>
              </div>
              <ColumnChart series={data.trend} />
            </article>
            <article className="card">
              <h2>This month</h2>
              <SplitDonut income={data.income} expense={data.expense} />
            </article>
          </section>

          <section className="split">
            <article className="card">
              <h2>Spending by category</h2>
              <CategoryBars items={data.expenseCategories} />
            </article>
            <article className="card">
              <div className="card-head">
                <h2>Latest entries</h2>
                <Link to="/transactions">View all</Link>
              </div>
              {data.recent.length === 0 ? (
                <p className="muted">No transactions yet.</p>
              ) : (
                <ul className="recent">
                  {data.recent.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.category}</strong>
                        <small>{formatDate(item.date)} · {item.note || item.type}</small>
                      </div>
                      <span className={item.type === 'income' ? 'pos' : 'neg'}>
                        {item.type === 'income' ? '+' : '−'}{money(item.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </section>
        </>
      )}
    </div>
  );
}
