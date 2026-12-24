import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { BASE_URL } from '../../config';
import SamsaraApiExplorer from './SamsaraApiExplorer';
import RecordInsights from '../../design-system/RecordInsights';
import './provider-data.css';

const today = () => new Date().toISOString().slice(0, 10);
const title = key => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_.]/g, ' ');
const text = value => value === null || value === undefined ? 'Not supplied' : typeof value === 'boolean' ? value ? 'Yes' : 'No' : String(value);
export function providerFields(value, prefix = '', result = {}, depth = 0) {
  if (depth > 12) { result[prefix] = JSON.stringify(value); return result; }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value); if (!entries.length && prefix) result[prefix] = Array.isArray(value) ? '[]' : '{}';
    entries.forEach(([key, child]) => providerFields(child, prefix ? `${prefix}.${key}` : key, result, depth + 1));
  } else if (prefix) result[prefix] = value;
  return result;
}
function RecordDetails({ record, onClose }) {
  const close = useRef(null), dialog = useRef(null);
  useEffect(() => { const previous = document.activeElement, overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; close.current?.focus(); const key = event => { if (event.key === 'Escape') onClose(); if (event.key === 'Tab') { const controls = [...dialog.current.querySelectorAll('button, summary')]; const first = controls[0], last = controls[controls.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); } } }; document.addEventListener('keydown', key); return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', key); previous?.focus(); }; }, [onClose]);
  return <div className="provider-record-backdrop" onClick={event => { if (event.target === event.currentTarget) onClose(); }}><section ref={dialog} className="provider-record-dialog" role="dialog" aria-modal="true" aria-labelledby="provider-record-title"><header><div><p>PROVIDER SOURCE RECORD</p><h2 id="provider-record-title">Complete record details</h2></div><button ref={close} onClick={onClose} aria-label="Close record details">Close</button></header><p>All returned fields are shown below. Authentication secrets are protected by the server. Missing provider fields are not estimated.</p><dl className="provider-field-list">{Object.entries(providerFields(record)).map(([key, value]) => <div key={key}><dt>{title(key)}</dt><dd>{text(value)}</dd></div>)}</dl><details><summary>Original provider JSON</summary><pre>{JSON.stringify(record, null, 2)}</pre></details></section></div>;
}
export default function ProviderDataWorkspace({ provider, initialSection = 'drivers' }) {
  const name = provider === 'samsara' ? 'Samsara' : 'GoMotive';
  const [allResources, setAllResources] = useState(provider === 'samsara');
  const [accounts, setAccounts] = useState([]), [account, setAccount] = useState(''), [catalogReply, setCatalog] = useState(null), [section, setSection] = useState(initialSection);
  const [from, setFrom] = useState(today), [to, setTo] = useState(today), [storedResult, setResult] = useState(null), [loading, setLoading] = useState(false), [error, setError] = useState('');
  const [search, setSearch] = useState(''), [statusFilter, setStatusFilter] = useState(''), [columns, setColumns] = useState([]), [record, setRecord] = useState(null), [pages, setPages] = useState(['']), [pageIndex, setPageIndex] = useState(0);
  const read = useRef(null), gate = useRef(false), view = useRef(''); const scope = `${provider}:${account}:${section}:${from}:${to}`; view.current = scope;
  const catalog = String(catalogReply?.account_id) === account && catalogReply?.provider === provider ? catalogReply : null;
  const result = storedResult?._scope === scope ? storedResult : null;
  useEffect(() => { const controller = new AbortController(); axios.get(`${BASE_URL}api/eld/accounts`, { withCredentials: true, signal: controller.signal, timeout: 20000 }).then(({ data }) => { if (controller.signal.aborted) return; if (data.status !== 'success' || !Array.isArray(data.accounts)) throw new Error('Authorized company accounts are unavailable.'); setAccounts(data.accounts); if (data.accounts.length === 1) setAccount(String(data.accounts[0].account_id)); }).catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || failure.message); }); return () => controller.abort(); }, []);
  useEffect(() => {
    setCatalog(null); if (!account) return undefined; const controller = new AbortController(); setError('');
    axios.get(`${BASE_URL}api/eld/companies/${encodeURIComponent(account)}/providers/${provider}`, { withCredentials: true, signal: controller.signal, timeout: 20000 }).then(({ data }) => { if (controller.signal.aborted) return; if (data.status !== 'success' || data.contract !== 'eld-provider-data.v1' || String(data.account_id) !== account || data.provider !== provider || !Array.isArray(data.sections)) throw new Error('Provider connection could not be verified.'); setCatalog(data); }).catch(failure => { if (!controller.signal.aborted) setError(failure.response?.data?.message || failure.message); }); return () => controller.abort();
  }, [account, provider]);
  useEffect(() => { read.current?.abort(); gate.current = false; setResult(null); setRecord(null); setColumns([]); setSearch(''); setStatusFilter(''); setPages(['']); setPageIndex(0); setLoading(false); }, [scope]);
  useEffect(() => () => read.current?.abort(), []);
  const spec = catalog?.sections.find(item => item.id === section);
  const load = async (cursor = '', index = 0) => {
    if (gate.current || !catalog || !spec) return; const identity = scope; gate.current = true; read.current?.abort(); const controller = new AbortController(); read.current = controller; setLoading(true); setError(''); setRecord(null);
    try {
      const params = { ...(spec.dated ? { from, to } : {}), ...(provider === 'samsara' ? cursor ? { cursor } : {} : { page: cursor || 1 }) };
      const { data } = await axios.get(`${BASE_URL}api/eld/companies/${encodeURIComponent(account)}/providers/${provider}/${section}`, { params, withCredentials: true, signal: controller.signal, timeout: 30000 });
      if (controller.signal.aborted || view.current !== identity) return;
      if (data.status !== 'success' || data.contract !== 'eld-provider-data.v1' || String(data.account_id) !== account || data.provider !== provider || data.section !== section || !Array.isArray(data.records)) throw new Error('Provider data could not be verified.');
      setResult({ ...data, _scope: identity }); setPageIndex(index); setPages(previous => [...previous.slice(0, index), cursor]);
      const fields = [...new Set(data.records.flatMap(row => Object.keys(providerFields(row))))];
      const primary = fields.filter(field => ['id','name','number','email','first_name','last_name','username','phone','time_zone','timezone','role','status','driverActivationStatus','vin','make','model','year','license_plate_number','fuel_type'].includes(field.split('.').at(-1)));
      setColumns(previous => previous.length ? previous : primary.length ? primary : fields.slice(0, 8));
    } catch (failure) { if (!controller.signal.aborted && view.current === identity) { setResult(null); setError(failure.response?.data?.message || failure.message); } }
    finally { if (read.current === controller) { gate.current = false; if (!controller.signal.aborted) setLoading(false); } }
  };
  const rows = result?.records || [], fields = [...new Set(rows.flatMap(row => Object.keys(providerFields(row))))];
  const statusField = fields.find(field => /(?:^|\.)(status|driverActivationStatus)$/.test(field));
  const statuses = statusField ? [...new Set(rows.map(row => providerFields(row)[statusField]).filter(value => typeof value === 'string'))] : [];
  const filtered = rows.map((raw, index) => ({ raw, index, values: providerFields(raw) })).filter(row => JSON.stringify(row.raw).toLowerCase().includes(search.toLowerCase()) && (!statusFilter || row.values[statusField] === statusFilter));
  const exportPage = () => { const { _scope, ...data } = result; const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${provider}-${section}-${today()}-page-${pageIndex + 1}.json`; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); };
  const canRead = catalog?.connection?.credential_configured;
  const next = result?.next;
  const nextRepeated = next !== null && next !== undefined && pages.some(value => String(value) === String(next));
  return <main className="content-wrapper provider-data-workspace">
    <header className="provider-data-heading"><div><p>IFM / CONNECTED FLEET DATA</p><h1>{name} data center</h1><p>Explore provider records, inspect every returned field, and keep source coverage visible.</p></div><Link className="provider-button" to="/hos/company-settings">Connection settings</Link></header>
    <nav className="provider-links" aria-label="Provider workspaces"><Link to="/samsara/samsarausers">Samsara</Link><Link to="/gomotive/gomotiveusers">GoMotive</Link><Link to="/eldDailyLogs">Duty timeline & mapped driver logbook</Link></nav>
    <div className="provider-connection"><label>Company account<select value={account} onChange={event => setAccount(event.target.value)}><option value="">Choose authorized company</option>{accounts.map(item => <option key={item.account_id} value={item.account_id}>{item.account_name}</option>)}</select></label><div><span>Server connection</span><strong>{!account ? 'Select company' : !catalog ? 'Checking…' : !catalog.connection ? 'Not connected' : canRead ? 'Credential configured' : 'Credential required'}</strong><small>{catalog?.connection?.verified_at ? `Last connection verification: ${catalog.connection.verified_at}` : 'Read access is checked when you retrieve a section.'}</small></div></div>
    {error && <div className="provider-alert" role="alert"><strong>Data could not be loaded</strong><p>{error}</p></div>}
    {catalog && !canRead && <div className="provider-empty"><h2>Connect {name} to this company</h2><p>A company administrator must configure the provider connection and its protected server credential in ELD settings. No provider records are requested until that is ready.</p><Link to="/hos/company-settings">Open ELD settings</Link></div>}
    {provider === 'samsara' && <div className="provider-api-mode" role="group" aria-label="Samsara data views"><button className="provider-button" aria-pressed={!allResources} onClick={() => setAllResources(false)}>Fleet overview sections</button><button className="provider-button" aria-pressed={allResources} onClick={() => setAllResources(true)}>All Samsara data · full API catalog</button></div>}
    {provider === 'samsara' && allResources ? <SamsaraApiExplorer key={account} account={account} /> : <div className="provider-workbench"><nav className="provider-sections" aria-label={`${name} data sections`}>{catalog?.sections.map(item => <button key={item.id} aria-current={section === item.id ? 'page' : undefined} onClick={() => setSection(item.id)}>{item.label}<small>{item.dated ? 'Date range' : 'Latest provider records'}</small></button>)}</nav><section className="provider-results" aria-label="Provider records" aria-busy={loading}>
      <div className="provider-section-heading"><div><h2>{spec?.label || 'Provider records'}</h2><p>{spec ? `Required access: ${spec.permission}` : 'Choose a company to view the available data sections.'}</p></div><button className="provider-button is-primary" disabled={!canRead || !spec || loading} onClick={() => load()}>{loading ? 'Retrieving…' : result ? 'Refresh from provider' : 'Load provider data'}</button></div>
      {spec?.dated && <div className="provider-filters"><label>From (UTC)<input type="date" value={from} max={today()} onChange={event => setFrom(event.target.value)} /></label><label>To (UTC)<input type="date" value={to} min={from} max={today()} onChange={event => setTo(event.target.value)} /></label><p>Up to 31 calendar days per range. Daily log records retain their provider terminal/date fields.</p></div>}
      {result ? <>
        <div className="provider-summary"><article><span>Records on this page</span><strong>{rows.length}</strong></article><article><span>Returned data fields</span><strong>{fields.length}</strong></article><article><span>Retrieved</span><strong>{new Date(result.retrieved_at).toLocaleString()}</strong></article><article><span>Page coverage</span><strong>{result.traversal_complete === true ? 'Last page reached' : result.next != null ? 'More pages available' : 'Not confirmed'}</strong></article></div>
        <RecordInsights title={`${name} source-page analytics`} rows={filtered.map(row => row.raw)} getCategory={row => row.status ?? row.user?.status ?? row.vehicle?.status ?? row.driverActivationStatus ?? row.log?.status} scope="Filtered records on this provider page only. Source status categories are not device coverage, performance scores or HOS clearance." />
        <div className="provider-filters"><label>Search this page<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search any returned field…" /></label>{statuses.length > 0 && <label>Provider status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>}<button className="provider-button" onClick={exportPage}>Export page JSON</button><details className="provider-column-picker"><summary>Choose columns ({columns.length})</summary><div>{fields.map(field => <label key={field}><input type="checkbox" checked={columns.includes(field)} onChange={event => setColumns(previous => event.target.checked ? [...previous, field] : previous.filter(value => value !== field))} />{title(field)}</label>)}</div></details></div>
        <div className="provider-table-wrap"><table><caption>{filtered.length} of {rows.length} records on page {pageIndex + 1}. Open a record for all nested fields.</caption><thead><tr><th>Details</th>{columns.map(field => <th key={field}>{title(field)}</th>)}</tr></thead><tbody>{filtered.map(row => <tr key={row.index}><td><button className="provider-record-open" onClick={() => setRecord({ scope, value: row.raw })}>View record {row.index + 1}</button></td>{columns.map(field => <td key={field} title={text(row.values[field])}>{text(row.values[field])}</td>)}</tr>)}{!filtered.length && <tr><td colSpan={columns.length + 1}>{rows.length ? 'No records match this page search.' : 'The provider returned no records for this section and range.'}</td></tr>}</tbody></table></div>
        <div className="provider-pagination"><button className="provider-button" disabled={loading || pageIndex === 0} onClick={() => load(pages[pageIndex - 1], pageIndex - 1)}>Previous page</button><span>Page {pageIndex + 1} · Search covers this page</span><button className="provider-button" disabled={loading || next == null || nextRepeated} onClick={() => load(next, pageIndex + 1)}>Next provider page</button></div>
        {nextRepeated && <p role="status">The provider repeated a page cursor. Refresh the section before continuing.</p>}
      </> : <div className="provider-empty"><h3>{loading ? 'Retrieving provider records…' : 'Ready to explore'}</h3><p>Select a section and load provider data. Missing records remain unavailable; they are never filled with sample values.</p></div>}
      <p className="provider-source-note">Provider records are limited by the connected company's token permissions, tags, subscription, device support and upload history. Retrieving all pages does not prove device coverage. HOS remains provider-reported; IFM does not grant dispatch clearance from this data.</p>
    </section></div>}
    {record?.scope === scope && <RecordDetails record={record.value} onClose={() => setRecord(null)} />}
  </main>;
}
