import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from './api';
import './AgencyWorkflow.css';

const stages = ['found', 'contacted', 'replied', 'call', 'client', 'lost'];

function stageTitle(stage) {
  return stage.charAt(0).toUpperCase() + stage.slice(1);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

async function fetchPipelineAgencies() {
  const first = await apiRequest('/api/agencies?page=1&limit=100');
  if (!Array.isArray(first.data) || !first.pagination) throw new Error('The agencies response is incomplete.');
  const remainingPages = Array.from({ length: Math.max(0, first.pagination.totalPages - 1) }, (_, index) => index + 2);
  const pages = await Promise.all(remainingPages.map((page) => apiRequest(`/api/agencies?page=${page}&limit=100`)));
  return [...first.data, ...pages.flatMap((payload) => payload.data || [])];
}

export function PipelinePage() {
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(() => new Set());

  const refresh = useCallback(async () => {
    const rows = await fetchPipelineAgencies();
    setAgencies(rows);
    return rows;
  }, []);

  useEffect(() => {
    let active = true;
    fetchPipelineAgencies()
      .then((rows) => { if (active) setAgencies(rows); })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load the pipeline.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function transition(agency, stage) {
    if (stage === agency.stage) return;
    setPending((current) => new Set(current).add(agency._id));
    setError('');
    try {
      const payload = await apiRequest(`/api/agencies/${agency._id}/stage`, { method: 'PATCH', body: JSON.stringify({ stage }) });
      setAgencies((current) => current.map((item) => item._id === agency._id ? payload.agency : item));
      try {
        await refresh();
      } catch {
        setError('The stage was saved, but the full pipeline could not refresh. Reload to update the board.');
      }
    } catch (requestError) {
      try {
        await refresh();
        setError(`${requestError.message || 'Stage change failed.'} The pipeline now shows the latest server state.`);
      } catch {
        setAgencies((current) => current.map((item) => item._id === agency._id ? { ...item, stage: null } : item));
        setError('The stage change could not be confirmed and the latest state could not be loaded. This agency is marked unconfirmed; refresh the pipeline before changing it again.');
      }
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(agency._id);
        return next;
      });
    }
  }

  async function reload() {
    setLoading(true);
    setError('');
    try { await refresh(); } catch (requestError) { setError(requestError.message || 'Could not refresh the pipeline.'); }
    finally { setLoading(false); }
  }

  return <main className="page-content workflow-page">
    <div className="workflow-heading"><div><p className="eyebrow">Pipeline</p><h1>Outreach stages</h1><p className="page-subtitle">Move an agency to a new stage to record the transition.</p></div><button className="button button-secondary" type="button" onClick={reload} disabled={loading}>Refresh</button></div>
    {error && <div className="agency-alert" role="alert">{error}</div>}
    {loading ? <div className="workflow-loading"><span className="spinner" aria-hidden="true" /> Loading pipeline…</div> : <div className="pipeline-board" aria-label="Agency pipeline by stage">
      {stages.map((stage) => {
        const rows = agencies.filter((agency) => agency.stage === stage);
        return <section className="pipeline-column" key={stage} aria-labelledby={`pipeline-${stage}`}>
          <header><h2 id={`pipeline-${stage}`}>{stageTitle(stage)}</h2><span>{rows.length}</span></header>
          <div className="pipeline-cards">
            {rows.map((agency) => <article className="pipeline-card" key={agency._id}>
              <Link className="pipeline-agency-name" to={`/agencies/${agency._id}`}>{agency.name}</Link>
              <p>{agency.contactName} <span>·</span> {agency.country}</p>
              <small>{agency.followUpDate ? `Follow-up ${formatDate(agency.followUpDate)}` : 'No follow-up scheduled'}</small>
              <label>Move to<select value={agency.stage} disabled={pending.has(agency._id)} onChange={(event) => transition(agency, event.target.value)} aria-label={`Move ${agency.name} to stage`}><option value={agency.stage}>{stageTitle(agency.stage)}</option>{stages.filter((item) => item !== agency.stage).map((item) => <option key={item} value={item}>{stageTitle(item)}</option>)}</select></label>
            </article>)}
            {!rows.length && <p className="pipeline-column-empty">No agencies in this stage.</p>}
          </div>
        </section>;
      })}
      {agencies.some((agency) => !agency.stage) && <div className="workflow-unconfirmed" role="status">One or more agency stages could not be confirmed. Use Refresh before making another change.</div>}
    </div>}
    {!loading && agencies.length === 0 && !error && <p className="workflow-empty">No agencies are available in your pipeline yet.</p>}
  </main>;
}

export function OverduePage() {
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const payload = await apiRequest('/api/agencies/overdue');
    if (!Array.isArray(payload.agencies)) throw new Error('The overdue response is incomplete.');
    setAgencies(payload.agencies);
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest('/api/agencies/overdue')
      .then((payload) => {
        if (!Array.isArray(payload.agencies)) throw new Error('The overdue response is incomplete.');
        if (active) setAgencies(payload.agencies);
      })
      .catch((requestError) => { if (active) setError(requestError.message || 'Could not load overdue follow-ups.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function refresh() {
    setLoading(true);
    setError('');
    try { await load(); } catch (requestError) { setError(requestError.message || 'Could not load overdue follow-ups.'); }
    finally { setLoading(false); }
  }

  return <main className="page-content workflow-page">
    <div className="workflow-heading"><div><p className="eyebrow">Follow-ups</p><h1>Overdue follow-ups</h1><p className="page-subtitle">These dates are past due. The server returns them oldest first.</p></div><button className="button button-secondary" type="button" onClick={refresh} disabled={loading}>Refresh</button></div>
    {error && <div className="agency-alert" role="alert">{error}</div>}
    <section className="agency-table-wrap" aria-busy={loading}>
      <table className="agency-table overdue-table"><thead><tr><th scope="col">Agency</th><th scope="col">Contact</th><th scope="col">Stage</th><th scope="col">Follow-up date</th><th scope="col">Owner</th></tr></thead>
        <tbody>
          {loading && <tr><td colSpan="5"><div className="table-loading"><span className="spinner" aria-hidden="true" /> Loading overdue follow-ups…</div></td></tr>}
          {!loading && !error && agencies.map((agency) => <tr key={agency._id}><td><Link className="agency-name" to={`/agencies/${agency._id}`}>{agency.name}</Link><a className="overdue-website" href={agency.website} target="_blank" rel="noreferrer">{agency.website}</a></td><td><div className="agency-contact-cell"><span>{agency.contactName}</span><a href={`mailto:${agency.contactEmail}`}>{agency.contactEmail}</a></div></td><td><span className={`stage-pill stage-${agency.stage}`}>{stageTitle(agency.stage)}</span></td><td className="overdue-date">{formatDate(agency.followUpDate)}</td><td>{agency.owner?.name || agency.owner?.email || '—'}</td></tr>)}
          {!loading && !error && agencies.length === 0 && <tr><td colSpan="5"><div className="agency-empty"><h2>No overdue follow-ups</h2><p>There are no past-due follow-up dates in your accessible records.</p><Link className="button button-secondary" to="/agencies">View agencies</Link></div></td></tr>}
        </tbody>
      </table>
    </section>
  </main>;
}
