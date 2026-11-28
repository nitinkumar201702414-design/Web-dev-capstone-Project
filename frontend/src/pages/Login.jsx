import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <section className="auth-hero">
        <p className="eyebrow">SpendWise</p>
        <h1>See where your money actually goes.</h1>
        <p>Record income and expenses, set a budget for each category, and catch overspending before the month ends.</p>
        <ul>
          <li>Monthly cash flow, drawn with plain CSS</li>
          <li>Category totals from a MongoDB aggregation</li>
          <li>A warning as soon as a budget is crossed</li>
        </ul>
      </section>
      <section className="auth-panel">
        <h2>Log in</h2>
        <form onSubmit={submit} className="stack">
          {error && <p className="alert" role="alert">{error}</p>}
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="email" value={form.email} onChange={update} required />
          </label>
          <label className="field">
            Password
            <input name="password" type="password" autoComplete="current-password" value={form.password} onChange={update} required />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
        </form>
        <div className="demo-card">
          <p>Seeded accounts</p>
          <button type="button" className="text-btn" onClick={() => setForm({ email: 'demo@spendwise.local', password: 'Demo@12345' })}>
            Demo user · demo@spendwise.local / Demo@12345
          </button>
          <button type="button" className="text-btn" onClick={() => setForm({ email: 'admin@spendwise.local', password: 'Admin@12345' })}>
            Admin · admin@spendwise.local / Admin@12345
          </button>
        </div>
        <p className="switch">New here? <Link to="/register">Create an account</Link></p>
      </section>
    </div>
  );
}
