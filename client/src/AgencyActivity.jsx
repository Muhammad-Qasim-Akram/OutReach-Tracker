import { useState } from 'react';
import { apiRequest } from './api';
import './AgencyActivity.css';

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function personLabel(person) {
  if (person && typeof person === 'object') return person.name || person.email || person._id || 'Unknown user';
  return person ? `User ID ${person}` : 'Unknown user';
}

export function AgencyHistory({ entries }) {
  return <section className="agency-section" aria-labelledby="history-heading">
    <div className="agency-section-heading"><div><p className="eyebrow">Activity</p><h2 id="history-heading">Stage history</h2></div></div>
    {entries.length === 0 ? <p className="section-empty">No stage changes have been recorded.</p> : <ol className="history-list">{entries.map((entry, index) => <li key={entry._id || `${entry.changedAt}-${index}`}><span className="history-marker" aria-hidden="true" /><div><p><strong>{entry.from}</strong><span aria-hidden="true"> → </span><strong>{entry.to}</strong></p><small>{formatDateTime(entry.changedAt)} <span>·</span> Changed by {personLabel(entry.changedBy)}</small></div></li>)}</ol>}
  </section>;
}

export function AgencyNotes({ agencyId, initialNotes }) {
  const [notes, setNotes] = useState(initialNotes);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function addNote(event) {
    event.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) { setError('Write a note before adding it.'); return; }
    if (trimmed.length > 2000) { setError('Notes can be up to 2,000 characters.'); return; }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = await apiRequest(`/api/agencies/${agencyId}/notes`, { method: 'POST', body: JSON.stringify({ content: trimmed }) });
      setNotes((current) => [...current, payload.note]);
      setContent('');
      setSuccess('Note added.');
    } catch (requestError) {
      setError(requestError.message || 'Could not add this note.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="agency-section" aria-labelledby="notes-heading">
    <div className="agency-section-heading"><div><p className="eyebrow">Outreach record</p><h2 id="notes-heading">Notes <span className="note-count">{notes.length}</span></h2></div></div>
    {error && <div className="agency-alert" role="alert">{error}</div>}
    {success && <div className="agency-alert agency-alert-success" role="status">{success}</div>}
    <form className="note-form" onSubmit={addNote}>
      <label htmlFor="agency-note">Add a note</label>
      <textarea id="agency-note" value={content} onChange={(event) => { setContent(event.target.value); setError(''); setSuccess(''); }} maxLength={2000} rows={3} placeholder="Record a conversation or next step…" />
      <div className="note-form-footer"><span>{content.length}/2000</span><button className="button button-primary" type="submit" disabled={saving || !content.trim()}>{saving ? 'Adding…' : 'Add note'}</button></div>
    </form>
    {notes.length === 0 ? <p className="section-empty">No notes yet. Notes you add will appear here.</p> : <ol className="notes-list">{notes.map((note, index) => <li key={note._id || `${note.createdAt}-${index}`}><p>{note.content}</p><small>{formatDateTime(note.createdAt)} <span>·</span> Added by {personLabel(note.createdBy)}</small></li>)}</ol>}
  </section>;
}

function localDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function FollowUpEditor({ agency, onUpdated }) {
  const [date, setDate] = useState(() => localDateInput(agency.followUpDate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function saveFollowUp(value) {
    setSaving(true);
    setError('');
    setSuccess('');
    const followUpDate = value ? new Date(`${value}T00:00:00`).toISOString() : null;
    try {
      const payload = await apiRequest(`/api/agencies/${agency._id}/follow-up`, { method: 'PATCH', body: JSON.stringify({ followUpDate }) });
      onUpdated(payload.agency);
      setDate(localDateInput(payload.agency.followUpDate));
      setSuccess(followUpDate ? 'Follow-up date saved.' : 'Follow-up date cleared.');
    } catch (requestError) {
      setError(requestError.message || 'Could not update the follow-up date.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="agency-section" aria-labelledby="follow-up-heading">
    <div className="agency-section-heading"><div><p className="eyebrow">Next action</p><h2 id="follow-up-heading">Follow-up</h2></div></div>
    <form className="follow-up-form" onSubmit={(event) => { event.preventDefault(); if (date) saveFollowUp(date); }}>
      <label htmlFor="follow-up-date">Follow-up date</label>
      <div className="follow-up-controls"><input id="follow-up-date" type="date" value={date} onChange={(event) => { setDate(event.target.value); setError(''); setSuccess(''); }} /><button className="button button-primary" type="submit" disabled={saving || !date}>{saving ? 'Saving…' : 'Save date'}</button><button className="button button-secondary" type="button" onClick={() => saveFollowUp('')} disabled={saving || !agency.followUpDate}>{saving ? 'Saving…' : 'Clear date'}</button></div>
    </form>
    {error && <div className="agency-alert follow-up-feedback" role="alert">{error}</div>}
    {success && <div className="agency-alert agency-alert-success follow-up-feedback" role="status">{success}</div>}
  </section>;
}
