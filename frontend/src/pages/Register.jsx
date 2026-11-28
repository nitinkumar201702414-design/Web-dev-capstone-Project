import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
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
        <h1>Start a ledger that stays yours.</h1>
        <p>Your password is hashed with bcrypt. Sessions use a short-lived access token and a rotating refresh token.</p>
      </section>
      <section className="auth-panel">
        <h2>Create account</h2>
        <form onSubmit={submit} className="stack">
          {error && <p className="alert" role="alert">{error}</p>}
          <label className="field">
            Name
            <input name="name" value={form.name} onChange={update} minLength={2} maxLength={60} required />
          </label>
          <label className="field">
            Email
            <input name="email" type="email" autoComplete="email" value={form.email} onChange={update} required />
          </label>
          <label className="field">
            Password
            <input name="password" type="password" autoComplete="new-password" value={form.password} onChange={update} minLength={6} required />
          </label>
          <label className="field">
            Confirm password
            <input name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={update} required />
          </label>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        </form>
        <p className="switch">Already registered? <Link to="/login">Log in</Link></p>
      </section>
    </div>
  );
}
