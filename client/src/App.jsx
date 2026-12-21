import { useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';
import { AgencyDetailPage, AgencyFormPage, AgencyListPage } from './AgencyPages';
import { OverduePage, PipelinePage } from './AgencyWorkflow';
import CsvImportPage from './CsvImportPage';
import './App.css';

const navigation = [
  { label: 'Overview', path: '/', icon: 'overview' },
  { label: 'Agencies', path: '/agencies', icon: 'agencies' },
  { label: 'Pipeline', path: '/pipeline', icon: 'pipeline' },
  { label: 'Follow-ups', path: '/follow-ups', icon: 'followups' },
  { label: 'CSV import', path: '/import', icon: 'import' },
];

function Icon({ name }) {
  const paths = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    agencies: <><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4" /></>,
    pipeline: <><path d="M4 6h16M4 12h12M4 18h8" /><circle cx="19" cy="12" r="2" /><circle cx="15" cy="18" r="2" /></>,
    followups: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 15l2 2 5-5" /></>,
    import: <><path d="M12 15V3m0 0L8 7m4-4 4 4M4 14v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6" /></>,
    team: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6m3-3h-6" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="icon" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function LoadingPanel({ title = 'Restoring your session' }) {
  return <main className="session-panel" aria-live="polite"><span className="spinner" aria-hidden="true" /><h1>{title}</h1><p>Please wait a moment.</p></main>;
}

function ProtectedRoute() {
  const { status, retryRestore } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <LoadingPanel />;
  if (status === 'unavailable') return <main className="session-panel"><p className="eyebrow">Connection issue</p><h1>We couldn’t restore your session</h1><p>Check that the API is available, then try again.</p><button className="button button-primary" onClick={retryRestore}>Retry connection</button></main>;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

function PublicRoute() {
  const { status } = useAuth();
  if (status === 'loading') return <LoadingPanel />;
  if (status === 'unavailable') return <ProtectedRoute />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <LoginPage />;
}

function LeadRoute() {
  const { user } = useAuth();
  return user?.role === 'lead' ? <Outlet /> : <Navigate to="/" replace />;
}

function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(normalizedEmail, password);
      const destination = location.state?.from?.pathname || '/';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="login-page">
    <section className="login-card" aria-labelledby="login-title">
      <BrandMark />
      <p className="eyebrow">Outreach workspace</p>
      <h1 id="login-title">Welcome back</h1>
      <p className="login-copy">Sign in to keep your agency outreach moving.</p>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="email">Work email</label>
        <input id="email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(error && !/password/i.test(error))} required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary login-submit" type="submit" disabled={submitting}>
          {submitting ? <><span className="spinner spinner-dark" aria-hidden="true" /> Signing in…</> : 'Sign in'}
        </button>
      </form>
      <p className="login-footnote">Access is managed by your team administrator.</p>
    </section>
  </main>;
}

function BrandMark() {
  return <div className="brand-mark" aria-hidden="true"><span>O</span><span className="brand-dot" /></div>;
}

function AppShell() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <NavLink to="/" className="sidebar-brand"><BrandMark /><span>Outreach Tracker</span></NavLink>
      <p className="nav-label">Workspace</p>
      <nav aria-label="Main navigation" className="primary-nav">
        {navigation.map((item) => <NavLink key={item.path} to={item.path} end={item.path === '/'} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}><Icon name={item.icon} /><span>{item.label}</span></NavLink>)}
        {user?.role === 'lead' && <><p className="nav-label nav-label-spaced">Team</p><NavLink to="/team" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}><Icon name="team" /><span>Team overview</span></NavLink></>}
      </nav>
      <div className="sidebar-bottom">
        <div className="profile-row"><div className="avatar" aria-hidden="true">{user?.name?.trim()?.charAt(0)?.toUpperCase() || 'U'}</div><div className="profile-copy"><strong>{user?.name || 'User'}</strong><span>{user?.role === 'lead' ? 'Team lead' : 'Associate'}</span></div></div>
        <button className="logout-button" type="button" onClick={handleLogout} disabled={loggingOut}><Icon name="logout" /><span>{loggingOut ? 'Signing out…' : 'Sign out'}</span></button>
      </div>
    </aside>
    <div className="main-column"><header className="mobile-header"><BrandMark /><span>Outreach Tracker</span></header><Outlet /></div>
  </div>;
}

function OverviewPage() {
  const { user } = useAuth();
  return <main className="page-content overview-page">
    <div className="page-heading"><div><p className="eyebrow">Overview</p><h1>Good to have you back, {user?.name?.split(' ')[0] || 'there'}.</h1><p className="page-subtitle">Your outreach workspace is ready when you are.</p></div><span className="status-chip"><span /> Workspace active</span></div>
    <section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-mark"><BrandMark /></div>
      <div className="welcome-copy"><p className="eyebrow">Start with a clear next step</p><h2 id="welcome-title">Build your outreach pipeline</h2><p>Keep agency details, conversations, and follow-ups together as your work grows.</p><div className="welcome-actions"><NavLink className="button button-primary" to="/agencies">Open agencies <Icon name="arrow" /></NavLink><NavLink className="button button-secondary" to="/import">Import a CSV</NavLink></div></div>
    </section>
    <section className="empty-workspace" aria-labelledby="empty-title"><div className="empty-icon"><Icon name="agencies" /></div><div><h2 id="empty-title">No overview data is loaded here yet</h2><p>This page doesn’t invent totals or activity. Open your agency list to see records from the workspace.</p></div><NavLink className="text-link" to="/agencies">Go to agencies <Icon name="arrow" /></NavLink></section>
    <p className="overview-note">Signed in as <strong>{user?.email}</strong><span className="note-divider">·</span>{user?.role === 'lead' ? 'You have team-wide access.' : 'Your records stay private to your account.'}</p>
  </main>;
}

function PendingPage({ title }) {
  return <main className="page-content"><div className="page-heading"><div><p className="eyebrow">Workspace</p><h1>{title}</h1><p className="page-subtitle">This workspace area is ready for its next implementation phase.</p></div></div><section className="empty-workspace"><div className="empty-icon"><Icon name="overview" /></div><div><h2>Nothing to show yet</h2><p>This view will use live outreach data when it is implemented.</p></div><NavLink className="text-link" to="/">Back to overview <Icon name="arrow" /></NavLink></section></main>;
}

function AppRoutes() {
  return <Routes>
    <Route path="/login" element={<PublicRoute />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppShell />}>
        <Route index element={<OverviewPage />} />
        <Route path="agencies" element={<AgencyListPage />} />
        <Route path="agencies/new" element={<AgencyFormPage mode="create" />} />
        <Route path="agencies/:id/edit" element={<AgencyFormPage mode="edit" />} />
        <Route path="agencies/:id" element={<AgencyDetailPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="follow-ups" element={<OverduePage />} />
        <Route path="import" element={<CsvImportPage />} />
        <Route element={<LeadRoute />}><Route path="team" element={<PendingPage title="Team overview" />} /></Route>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function App() {
  return <AuthProvider><BrowserRouter><AppRoutes /></BrowserRouter></AuthProvider>;
}

export default App;
