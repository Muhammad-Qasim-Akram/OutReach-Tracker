import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from './api';
import './CsvImportPage.css';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const headerExample = 'name,website,country,contactName,contactEmail';

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CsvImportPage() {
  const inputRef = useRef(null);
  const submitLock = useRef(false);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  function chooseFile(event) {
    const selected = event.target.files?.[0] || null;
    setFile(selected);
    setResult(null);
    setError('');
    if (!selected) return;
    if (!selected.name.toLowerCase().endsWith('.csv')) setError('Choose a file with the .csv extension.');
    else if (selected.size > MAX_FILE_SIZE) setError('The selected file exceeds the 5 MB upload limit.');
  }

  function chooseAnother() {
    setFile(null);
    setResult(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    inputRef.current?.click();
  }

  async function submitImport(event) {
    event.preventDefault();
    if (submitLock.current || !file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) { setError('Choose a file with the .csv extension.'); return; }
    if (file.size > MAX_FILE_SIZE) { setError('The selected file exceeds the 5 MB upload limit.'); return; }

    submitLock.current = true;
    setSubmitting(true);
    setError('');
    setResult(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const payload = await apiRequest('/api/agencies/import', { method: 'POST', body: formData });
      if (!payload.summary || !Array.isArray(payload.errors)) throw new Error('The import response is incomplete.');
      setResult(payload);
    } catch (requestError) {
      setError(requestError.message || 'The CSV could not be imported.');
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const fileInvalid = Boolean(file && (!file.name.toLowerCase().endsWith('.csv') || file.size > MAX_FILE_SIZE));

  return <main className="page-content csv-page">
    <div className="csv-heading"><div><p className="eyebrow">Agencies</p><h1>Import a CSV</h1><p className="page-subtitle">Add multiple agencies from a spreadsheet export.</p></div><Link className="button button-secondary" to="/agencies">Back to agencies</Link></div>

    <section className="csv-instructions" aria-labelledby="csv-format-heading">
      <div className="csv-section-heading"><span className="csv-step">01</span><div><h2 id="csv-format-heading">Prepare your file</h2><p>Use one header row followed by one agency per row.</p></div></div>
      <div className="csv-header-example"><span>Required header row</span><code>{headerExample}</code></div>
      <p className="csv-help">The file must be a <strong>.csv</strong> and no larger than <strong>5 MB</strong>. Website URLs and contact emails are checked by the server. Duplicate websites are skipped and listed in the results.</p>
    </section>

    <section className="csv-upload-card" aria-labelledby="csv-upload-heading">
      <div className="csv-section-heading"><span className="csv-step">02</span><div><h2 id="csv-upload-heading">Choose and upload</h2><p>Your import follows your account’s existing agency access.</p></div></div>
      <form onSubmit={submitImport}>
        <label className={`csv-file-picker${file ? ' has-file' : ''}`} htmlFor="csv-file">
          <span className="csv-upload-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3m0 0L8 7m4-4 4 4M4 14v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6" /></svg></span>
          <span className="csv-file-copy"><strong>{file ? file.name : 'Choose a CSV file'}</strong><small>{file ? `${formatFileSize(file.size)}${file.size > MAX_FILE_SIZE ? ' · over the upload limit' : ''}` : 'Select a .csv file from your device · 5 MB maximum'}</small></span>
          <span className="csv-browse">Browse files</span>
          <input ref={inputRef} id="csv-file" name="file" type="file" accept=".csv,text/csv,application/csv,application/vnd.ms-excel" onChange={chooseFile} disabled={submitting} />
        </label>
        {error && <div className="csv-alert" role="alert">{error}</div>}
        <div className="csv-upload-actions"><button className="button button-primary" type="submit" disabled={!file || fileInvalid || submitting}>{submitting && <span className="spinner spinner-dark" aria-hidden="true" />}{submitting ? 'Importing…' : 'Import agencies'}</button>{result && <button className="button button-secondary" type="button" onClick={chooseAnother}>Choose another file</button>}</div>
      </form>
    </section>

    {result && <section className="csv-results" aria-labelledby="csv-results-heading" aria-live="polite">
      <div className="csv-result-heading"><div><p className="eyebrow">Import complete</p><h2 id="csv-results-heading">{result.message || 'Import completed'}</h2><p>Your file was processed by the server.</p></div><span className="csv-complete-mark" aria-hidden="true">✓</span></div>
      <dl className="csv-summary">
        <div><dt>Total rows</dt><dd>{result.summary.total}</dd></div>
        <div><dt>Added</dt><dd>{result.summary.added}</dd></div>
        <div><dt>Skipped</dt><dd>{result.summary.skipped}</dd></div>
        <div><dt>Invalid</dt><dd>{result.summary.invalid}</dd></div>
      </dl>
      <div className="csv-row-results"><h3>Row details</h3>{result.errors.length ? <ol>{result.errors.map((item, index) => <li key={`${item.row}-${index}`}><span>Row {item.row}</span><p>{item.reason}</p></li>)}</ol> : <p className="csv-no-errors">No row-level issues were reported.</p>}</div>
      <p className="csv-result-file">Imported file: <strong>{file?.name}</strong></p>
    </section>}
  </main>;
}
