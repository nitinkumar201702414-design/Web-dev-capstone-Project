import { CATEGORY_COLORS } from '../constants';
import { money } from '../utils';

export function ColumnChart({ series }) {
  const max = Math.max(...series.flatMap((item) => [item.income, item.expense]), 0);
  if (!series.length || max === 0) {
    return <p className="muted">Nothing to chart for this range yet.</p>;
  }
  return (
    <div className="column-chart" role="img" aria-label="Income and expense by month">
      {series.map((item) => (
        <div className="col" key={item.month}>
          <div className="pair">
            <div
              className="vbar income"
              style={{ height: `${(item.income / max) * 150}px` }}
              title={`Income ${money(item.income)}`}
            />
            <div
              className="vbar expense"
              style={{ height: `${(item.expense / max) * 150}px` }}
              title={`Expense ${money(item.expense)}`}
            />
          </div>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function CategoryBars({ items }) {
  if (!items.length) return <p className="muted">No spending in this month yet.</p>;
  const max = Math.max(...items.map((item) => item.total), 0);
  return (
    <div className="category-bars">
      {items.map((item) => (
        <div className="hbar" key={item.category}>
          <div className="hbar-top">
            <span>{item.category}</span>
            <strong>{money(item.total)}</strong>
          </div>
          <div className="htrack" aria-hidden="true">
            <div
              className="hfill"
              style={{
                width: `${max ? (item.total / max) * 100 : 0}%`,
                background: CATEGORY_COLORS[item.category] || '#5c665e',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SplitDonut({ income, expense }) {
  const total = income + expense;
  const incomeDeg = total === 0 ? 0 : (income / total) * 360;
  const background = total === 0
    ? 'conic-gradient(#e4ddd0 0 360deg)'
    : `conic-gradient(#0f7a5a 0 ${incomeDeg}deg, #b33b2e ${incomeDeg}deg 360deg)`;
  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background }} role="img" aria-label="Income versus expense">
        <div className="donut-hole">
          <strong>{total === 0 ? '—' : `${Math.round((income / total) * 100)}%`}</strong>
          <span>income share</span>
        </div>
      </div>
      <ul className="legend">
        <li><i className="swatch income" /> Income {money(income)}</li>
        <li><i className="swatch expense" /> Spent {money(expense)}</li>
      </ul>
    </div>
  );
}
