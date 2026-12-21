import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from './api';
import { useAuth } from './useAuth';
import { AgencyHistory, AgencyNotes, FollowUpEditor } from './AgencyActivity';
import './AgencyPages.css';

const stages = ['found', 'contacted', 'replied', 'call', 'client', 'lost'];
const blankAgency = { name: '', website: '', country: '', contactName: '', contactEmail: '' };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function displayStage(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : 'Unknown';
}

function PageTitle({ eyebrow = 'Agencies', title, description, action }) {
  return <div className="agency-page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="page-subtitle">{description}</p>}</div>{action}</div>;
}

function Alert({ children, kind = 'error' }) {
  return <div className={`agency-alert agency-alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function AgencyListPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState('');
  const [owner, setOwner] = useState('');
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [debounced, setDebounced] = useState({ search: '', country: '', owner: '' });
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isLead = user?.role === 'lead';

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = { search: search.trim(), country: country.trim(), owner: owner.trim() };
      if (debounced.search !== next.search || debounced.country !== next.country || debounced.owner !== next.owner) {
        setLoading(true);
        setError('');
        setDebounced(next);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, country, owner, debounced]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (debounced.search) query.set('search', debounced.search);
    if (stage) query.set('stage', stage);
    if (debounced.country) query.set('country', debounced.country);
    if (isLead && debounced.owner) query.set('owner', debounced.owner);
    apiRequest(`/api/agencies?${query}`, { signal: controller.signal })
      .then((payload) => {
        setRows(Array.isArray(payload.data) ? payload.data : []);
        if (payload.pagination) setPagination(payload.pagination);
        else throw new Error('The agencies response is missing pagination data.');
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Could not load agencies.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, limit, stage, debounced, isLead]);

  function resetPage(update) {
    setLoading(true);
    setError('');
    update();
    setPage(1);
  }

  function changePage(nextPage) {
    setLoading(true);
    setError('');
    setPage(nextPage);
  }

  return <main className="page-content agency-page">
    <PageTitle title="Agencies" description="Manage the organizations and contacts in your outreach pipeline." action={<Link className="button button-primary" to="/agencies/new">Add agency <span aria-hidden="true">+</span></Link>} />
    <section className="agency-toolbar" aria-label="Agency filters">
      <label className="filter-search"><span>Search agencies</span><input type="search" value={search} onChange={(event) => resetPage(() => setSearch(event.target.value))} placeholder="Name, website, or contact" /></label>
      <label><span>Stage</span><select value={stage} onChange={(event) => resetPage(() => setStage(event.target.value))}><option value="">All stages</option>{stages.map((value) => <option key={value} value={value}>{displayStage(value)}</option>)}</select></label>
      <label><span>Country</span><input value={country} onChange={(event) => resetPage(() => setCountry(event.target.value))} placeholder="Exact country" /></label>
      {isLead && <label><span>Owner ID</span><input value={owner} onChange={(event) => resetPage(() => setOwner(event.target.value))} placeholder="Paste user ID" /></label>}
      <label><span>Rows per page</span><select value={limit} onChange={(event) => { setLoading(true); setError(''); setLimit(Number(event.target.value)); setPage(1); }}>{[10, 25, 50, 100].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
    </section>

    {error && <Alert>{error}</Alert>}
    <section className="agency-table-wrap" aria-label="Agency records" aria-busy={loading}>
      <table className="agency-table">
        <thead><tr><th scope="col">Agency</th><th scope="col">Country</th><th scope="col">Contact</th><th scope="col">Stage</th><th scope="col">Follow-up</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>
          {loading && <tr><td colSpan="6"><div className="table-loading"><span className="spinner" aria-hidden="true" /> Loading agencies…</div></td></tr>}
          {!loading && !error && rows.map((agency) => <tr key={agency._id}>
            <td><div className="agency-name-cell"><Link to={`/agencies/${agency._id}`} className="agency-name">{agency.name}</Link><a className="agency-website" href={agency.website} target="_blank" rel="noreferrer">{agency.website}</a></div></td>
            <td>{agency.country}</td>
            <td><div className="agency-contact-cell"><span>{agency.contactName}</span><a href={`mailto:${agency.contactEmail}`}>{agency.contactEmail}</a></div></td>
            <td><span className={`stage-pill stage-${agency.stage}`}>{displayStage(agency.stage)}</span></td>
            <td>{formatDate(agency.followUpDate)}</td>
            <td><div className="table-actions"><Link to={`/agencies/${agency._id}`} aria-label={`View ${agency.name}`}>View</Link><Link to={`/agencies/${agency._id}/edit`} aria-label={`Edit ${agency.name}`}>Edit</Link></div></td>
          </tr>)}
          {!loading && !error && rows.length === 0 && <tr><td colSpan="6"><div className="agency-empty"><h2>{debounced.search || stage || debounced.country || debounced.owner ? 'No matching agencies' : 'No agencies yet'}</h2><p>{debounced.search || stage || debounced.country || debounced.owner ? 'Try changing or clearing your filters.' : 'Add an agency to start building your outreach list.'}</p>{!(debounced.search || stage || debounced.country || debounced.owner) && <Link className="button button-primary" to="/agencies/new">Add first agency</Link>}</div></td></tr>}
        </tbody>
      </table>
    </section>
    <div className="agency-pagination"><p>{pagination.total === 0 ? 'No records' : <>Showing <strong>{(page - 1) * limit + 1}–{Math.min(page * limit, pagination.total)}</strong> of <strong>{pagination.total}</strong> agencies</>}</p><div><button type="button" className="pagination-button" onClick={() => changePage(Math.max(1, page - 1))} disabled={loading || page <= 1}>Previous</button><span>Page {page} of {Math.max(1, pagination.totalPages)}</span><button type="button" className="pagination-button" onClick={() => changePage(page + 1)} disabled={loading || page >= pagination.totalPages}>Next</button></div></div>
  </main>;
}

function validateAgency(values) {
  for (const field of ['name', 'website', 'country', 'contactName', 'contactEmail']) {
    if (!values[field].trim()) return `${field === 'contactName' ? 'Contact name' : field === 'contactEmail' ? 'Contact email' : field.charAt(0).toUpperCase() + field.slice(1)} is required.`;
  }
  try {
    const url = new URL(values.website.trim());
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) return 'Enter a valid HTTP or HTTPS website URL.';
  } catch {
    return 'Enter a valid HTTP or HTTPS website URL.';
  }
  if (!emailPattern.test(values.contactEmail.trim())) return 'Enter a valid contact email address.';
  return '';
}

export function AgencyFormPage({ mode }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState(blankAgency);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode !== 'edit') return undefined;
    const controller = new AbortController();
    apiRequest(`/api/agencies/${id}`, { signal: controller.signal })
      .then(({ agency }) => setValues(Object.fromEntries(Object.keys(blankAgency).map((field) => [field, agency[field] || '']))))
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message || 'Could not load this agency.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id, mode]);

  function updateField(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    const validationError = validateAgency(values);
    if (validationError) { setError(validationError); return; }
    setSaving(true);
    setError('');
    const body = Object.fromEntries(Object.keys(blankAgency).map((field) => [field, values[field].trim()]));
    try {
      const payload = mode === 'edit'
        ? await apiRequest(`/api/agencies/${id}`, { method: 'PUT', body: JSON.stringify(body) })
        : await apiRequest('/api/agencies', { method: 'POST', body: JSON.stringify(body) });
      navigate(`/agencies/${payload.agency._id}`, { replace: true, state: { notice: mode === 'edit' ? 'Agency updated.' : 'Agency created.' } });
    } catch (requestError) {
      setError(requestError.message || 'Could not save this agency.');
      setSaving(false);
    }
  }

  if (loading) return <main className="page-content"><div className="table-loading"><span className="spinner" aria-hidden="true" /> Loading agency…</div></main>;

  return <main className="page-content agency-page">
    <PageTitle title={mode === 'edit' ? 'Edit agency' : 'Add agency'} description={mode === 'edit' ? 'Update the core agency and contact details.' : 'Add an organization to your outreach workspace.'} />
    {error && <Alert>{error}</Alert>}
    <form className="agency-form" onSubmit={submit} noValidate>
      <div className="agency-form-grid">
        <label>Agency name<input name="name" value={values.name} onChange={updateField} required autoComplete="organization" /></label>
        <label>Website<input name="website" type="url" value={values.website} onChange={updateField} placeholder="https://example.com" required /></label>
        <label>Country<input name="country" value={values.country} onChange={updateField} required autoComplete="country-name" /></label>
        <label>Contact name<input name="contactName" value={values.contactName} onChange={updateField} required autoComplete="name" /></label>
        <label className="form-field-wide">Contact email<input name="contactEmail" type="email" value={values.contactEmail} onChange={updateField} required autoComplete="email" /></label>
      </div>
      <p className="form-hint">Owner and pipeline stage are managed by the workspace.</p>
      <div className="agency-form-actions"><Link className="button button-secondary" to={mode === 'edit' ? `/agencies/${id}` : '/agencies'}>Cancel</Link><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Create agency'}</button></div>
    </form>
  </main>;
}

export function AgencyDetailPage() {
  const { id } = useParams();
  return <AgencyDetailContent key={id} id={id} />;
}

function AgencyDetailContent({ id }) {
  const location = useLocation();
  const [agency, setAgency] = useState(null);
  const [history, setHistory] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const notice = location.state?.notice;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      apiRequest(`/api/agencies/${id}`, { signal: controller.signal }),
      apiRequest(`/api/agencies/${id}/history`, { signal: controller.signal }),
      apiRequest(`/api/agencies/${id}/notes`, { signal: controller.signal }),
    ])
      .then(([agencyPayload, historyPayload, notesPayload]) => {
        setAgency(agencyPayload.agency);
        setHistory(Array.isArray(historyPayload.history) ? historyPayload.history : []);
        setNotes(Array.isArray(notesPayload.notes) ? notesPayload.notes : []);
      })
      .catch((requestError) => { if (requestError.name !== 'AbortError') setError(requestError.message || 'Could not load this agency.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  if (loading) return <main className="page-content"><div className="table-loading"><span className="spinner" aria-hidden="true" /> Loading agency…</div></main>;
  return <main className="page-content agency-page">
    <PageTitle title={agency?.name || 'Agency details'} description="Agency and contact information." action={<Link className="button button-secondary" to="/agencies">Back to agencies</Link>} />
    {notice && <Alert kind="success">{notice}</Alert>}
    {error && <Alert>{error}</Alert>}
    {agency && <section className="agency-detail-card">
      <div className="detail-topline"><span className={`stage-pill stage-${agency.stage}`}>{displayStage(agency.stage)}</span><Link className="button button-primary" to={`/agencies/${agency._id}/edit`}>Edit agency</Link></div>
      <dl className="agency-detail-grid">
        <div><dt>Website</dt><dd><a href={agency.website} target="_blank" rel="noreferrer">{agency.website}</a></dd></div>
        <div><dt>Country</dt><dd>{agency.country}</dd></div>
        <div><dt>Contact name</dt><dd>{agency.contactName}</dd></div>
        <div><dt>Contact email</dt><dd><a href={`mailto:${agency.contactEmail}`}>{agency.contactEmail}</a></dd></div>
        <div><dt>Follow-up date</dt><dd>{formatDate(agency.followUpDate)}</dd></div>
        {agency.owner && <div><dt>Owner</dt><dd>{agency.owner.name || agency.owner.email || 'Assigned user'}</dd></div>}
        <div><dt>Created</dt><dd>{formatDate(agency.createdAt)}</dd></div>
        <div><dt>Last updated</dt><dd>{formatDate(agency.updatedAt)}</dd></div>
      </dl>
    </section>}
    {agency && <FollowUpEditor key={agency._id} agency={agency} onUpdated={setAgency} />}
    {agency && <AgencyHistory entries={history} />}
    {agency && <AgencyNotes agencyId={agency._id} initialNotes={notes} />}
  </main>;
}
