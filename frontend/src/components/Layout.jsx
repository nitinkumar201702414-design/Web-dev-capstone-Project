import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/transactions', label: 'Transactions' },
  { to: '/budgets', label: 'Budgets' },
];

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="mark">S</span>
          <div>
            <strong>SpendWise</strong>
            <small>Personal ledger</small>
          </div>
        </div>
        <nav className="nav">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {link.label}
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Admin
            </NavLink>
          )}
        </nav>
        <div className="side-user">
          <p className="side-name">{user?.name}</p>
          <p className="side-meta">{user?.email}</p>
          <span className={`role-pill role-${user?.role}`}>{user?.role}</span>
          <button type="button" className="btn btn-quiet" onClick={logout}>Log out</button>
        </div>
      </aside>
      <div className="workspace">
        <div className="mobile-bar">
          <div className="brand">
            <span className="mark">S</span>
            <strong>SpendWise</strong>
          </div>
          <button type="button" className="btn btn-quiet" onClick={logout}>Log out</button>
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                Admin
              </NavLink>
            )}
          </nav>
        </div>
        <main className="workspace-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
