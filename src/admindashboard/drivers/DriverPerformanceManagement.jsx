import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';

const title = value => value.replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase());
const today = () => new Date().toISOString().slice(0, 10);
const newReview = () => ({ expected_version: 0, category: 'safety', finding_type: 'STANDARD', document_kind: 'LICENCE', valid_until: '', occurred_day: today(), source_type: 'MANAGER_ATTESTATION', source_reference: '', standard_text: '', met_standard: true, driver_attributable: false, excused: true, circumstance: 'NONE', note: '', withdrawn: false });
const newDay = () => ({ expected_version: 0, day: today(), day_kind: 'AVAILABLE', available_minutes: 0, working_minutes: 0, source_reference: '', note: '' });
const clockKeys = ['execution_timestamp_zone', 'audit_timestamp_zone', 'document_timestamp_zone', 'dispatch_timestamp_zone'];
export default function DriverPerformanceManagement({ driver, report, onUpdated }) {
  const [open, setOpen] = useState(false), [mode, setMode] = useState('review'), [context, setContext] = useState(null);
  const [loading, setLoading] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [review, setReview] = useState(newReview), [day, setDay] = useState(newDay), [policy, setPolicy] = useState(null);
  const gate = useRef(false), alive = useRef(true), request = useRef(null), snapshotRequest = useRef(null);
  const scope = `${driver.account_id}:${driver.id}:${report.period.from}:${report.period.to}`;
  const url = `${BASE_URL}api/driver-command/driver/${encodeURIComponent(driver.id)}/performance/`;
  const params = { account_id: driver.account_id, from: report.period.from, to: report.period.to };
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current?.abort(); }; }, []);
  useEffect(() => { setContext(null); setOpen(false); setReview(newReview()); setDay(newDay()); setError(''); snapshotRequest.current = null; request.current?.abort(); }, [scope]);
  const load = async () => {
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setLoading(true); setError('');
    try {
      const { data } = await axios.get(url + 'management', { params, withCredentials: true, signal: controller.signal });
      if (controller.signal.aborted || !alive.current) return;
      if (data?.status !== 'success' || data.contract !== 'driver-performance-management.v1' || String(data.account_id) !== String(driver.account_id) || String(data.driver_id) !== String(driver.id) || !Number.isInteger(data.driver_version)) throw new Error('Management response could not be verified.');
      setContext({ ...data, scope });
      setPolicy({ expected_version: data.policy_revision, weights: { ...data.policy.weights }, minimum_reviewed_samples: data.policy.minimum_reviewed_samples, minimum_score_coverage: data.policy.minimum_score_coverage, on_time_grace_minutes: data.policy.on_time_grace_minutes, reason: '', timestamp_zones: Object.fromEntries(clockKeys.map(key => [key, { zone: data.policy[key], reference: data.policy.clock_provenance?.[key] || '' }])) });
    } catch (failure) { if (!controller.signal.aborted && alive.current) setError(failure.response?.data?.message || failure.message || 'Unable to load manager evidence.'); }
    finally { if (!controller.signal.aborted && alive.current) setLoading(false); }
  };
  const save = async (event, action, body) => {
    event.preventDefault(); if (gate.current || !context || context.scope !== scope) return;
    gate.current = true; setSaving(true); setError(''); setMessage('');
    try {
      const { data } = await axios.post(url + action, { ...body, expected_driver_version: context.driver_version }, { params, withCredentials: true });
      if (!alive.current) return;
      if (data?.status !== 'success' || data.contract !== 'driver-performance-management.v1' || String(data.account_id) !== String(driver.account_id) || String(data.driver_id) !== String(driver.id)) throw new Error('The save response could not be verified. Refresh before retrying.');
      setMessage('Saved as an audited revision. Performance will refresh from the server.');
      if (action === 'reviews') setReview(newReview());
      if (action === 'availability') setDay(newDay());
      if (action === 'snapshots') snapshotRequest.current = null;
      await load(); if (alive.current) onUpdated();
    } catch (failure) { if (alive.current) setError(failure.response?.data?.message || failure.message || 'Unable to save. Your entries remain in the form.'); }
    finally { gate.current = false; if (alive.current) setSaving(false); }
  };
  if (!report.management?.ready) return <p>Performance management requires its database migration.</p>;
  if (!report.management?.can_manage) return <p className="dcc-performance-asof">Evidence reviews, availability declarations, policy changes and saved score snapshots require verified company administrator access.</p>;
  const field = (label, value, onChange, options = {}) => <label>{label}<input value={value} onChange={event => onChange(event.target.value)} disabled={saving} {...options} /></label>;
  return <section className="dcc-performance-management" aria-label="Performance management">
    <button type="button" className="iso-button iso-button--secondary" disabled={saving} onClick={() => { setOpen(value => !value); if (!open) load(); }}>{open ? 'Close management tools' : 'Manage evidence & scoring policy'}</button>
    {open && <><p>Manager declarations are audited and labelled separately from provider-verified measurements. Corrections create new revisions; history is retained. External circumstances must remain excused.</p>
      <div className="dcc-performance-management-modes">{[['review', 'Evidence reviews'], ['availability', 'Availability'], ['policy', 'Scoring policy'], ['snapshot', 'Save score snapshot']].map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} disabled={saving} onClick={() => { setMode(value); setMessage(''); }}>{label}</button>)}<button type="button" disabled={saving || loading} onClick={load}>Reload evidence</button></div>
      {loading && <p role="status">Loading manager evidence…</p>}{error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
      {context?.scope === scope && !loading && <>
        {mode === 'review' && <><form className="dcc-performance-management-form" onSubmit={event => save(event, 'reviews', review)}>
          <h4>{review.expected_version ? `Revise review · version ${review.expected_version}` : 'Record a reviewed outcome'}</h4>
          <label>Category<select value={review.category} disabled={saving} onChange={event => setReview({ ...review, expected_version: 0, category: event.target.value, finding_type: 'STANDARD' })}>{Object.keys(context.finding_types).map(key => <option key={key}>{key}</option>)}</select></label>
          <label>Finding<select value={review.finding_type} disabled={saving} onChange={event => setReview({ ...review, finding_type: event.target.value, document_kind: review.document_kind || 'LICENCE' })}>{context.finding_types[review.category].map(key => <option key={key} value={key}>{title(key)}</option>)}</select></label>
          {field('Evidence date', review.occurred_day, value => setReview({ ...review, expected_version: 0, occurred_day: value }), { type: 'date', required: true, max: today() })}
          {review.finding_type === 'DOCUMENT_VALIDITY' && <><label>Document kind<select value={review.document_kind || 'LICENCE'} disabled={saving} onChange={event => setReview({ ...review, document_kind: event.target.value })}>{['LICENCE', 'MEDICAL', 'REQUIRED_DOCUMENT'].map(key => <option key={key} value={key}>{title(key)}</option>)}</select></label>{field('Recorded valid-until date', review.valid_until || '', value => setReview({ ...review, valid_until: value }), { type: 'date', required: true })}</>}
          <label>Evidence source<select value={review.source_type} disabled={saving} onChange={event => setReview({ ...review, expected_version: 0, source_type: event.target.value })}>{['MANAGER_ATTESTATION', 'TRIP_EVENT', 'INSPECTION', 'DOCUMENT_REVIEW'].map(key => <option key={key}>{key}</option>)}</select></label>
          {field('Source reference / record ID', review.source_reference, value => setReview({ ...review, expected_version: 0, source_reference: value }), { required: true, maxLength: 100 })}
          {field('Evaluation standard', review.standard_text, value => setReview({ ...review, standard_text: value }), { required: true, minLength: 10, maxLength: 1000 })}
          <label>Outcome<select value={String(review.met_standard)} disabled={saving} onChange={event => setReview({ ...review, met_standard: event.target.value === 'true' })}><option value="true">Met the stated standard</option><option value="false">Did not meet the stated standard</option></select></label>
          <label>Circumstance<select value={review.circumstance} disabled={saving} onChange={event => setReview({ ...review, circumstance: event.target.value, excused: event.target.value !== 'NONE' ? true : review.excused })}>{context.circumstances.map(key => <option key={key}>{key}</option>)}</select></label>
          <label className="dcc-performance-check"><input type="checkbox" checked={review.driver_attributable} disabled={saving} onChange={event => setReview({ ...review, driver_attributable: event.target.checked })} />Evidence explicitly establishes driver attribution</label>
          <label className="dcc-performance-check"><input type="checkbox" checked={review.excused} disabled={saving || review.circumstance !== 'NONE'} onChange={event => setReview({ ...review, excused: event.target.checked })} />Excused / excluded from scoring</label>
          <label className="dcc-performance-check"><input type="checkbox" checked={review.withdrawn} disabled={saving} onChange={event => setReview({ ...review, withdrawn: event.target.checked })} />Withdraw this evidence from current evaluation</label>
          {field('Review reasoning', review.note, value => setReview({ ...review, note: value }), { required: true, minLength: 10, maxLength: 1000 })}
          <button type="submit" className="iso-button" disabled={saving}>Record reviewed outcome</button><button type="button" disabled={saving} onClick={() => setReview(newReview())}>New review</button>
        </form><h4>Latest evidence reviews</h4>{context.reviews.length === 0 ? <p>No reviews in the selected period.</p> : <div className="dcc-performance-review-list">{context.reviews.map(row => <article key={row.id}><strong>{title(row.category)} · {row.occurred_day} · revision {row.revision}</strong><p>{row.source_type} / {row.source_reference} · {Number(row.withdrawn) ? 'Withdrawn' : Number(row.excused) ? 'Excused' : Number(row.driver_attributable) ? 'Attributable' : 'Attribution not established'}</p><p>{row.standard_text}</p><p>{row.note}</p><button type="button" disabled={saving} onClick={() => setReview(Object.fromEntries(Object.keys(newReview()).map(key => [key, key === 'expected_version' ? Number(row.revision) : ['met_standard', 'driver_attributable', 'excused', 'withdrawn'].includes(key) ? Boolean(Number(row[key])) : row[key]])))}>Revise this review</button></article>)}</div>}</>}
        {mode === 'availability' && <><form className="dcc-performance-management-form" onSubmit={event => save(event, 'availability', day)}><h4>Record an availability day</h4>
          {field('Day', day.day, value => setDay({ ...newDay(), day: value }), { type: 'date', required: true })}
          <label>Day type<select value={day.day_kind} disabled={saving} onChange={event => setDay({ ...day, day_kind: event.target.value, available_minutes: event.target.value === 'AVAILABLE' ? day.available_minutes : 0, working_minutes: event.target.value === 'MANDATORY_REST' ? 0 : day.working_minutes })}>{['AVAILABLE', 'UNAVAILABLE', 'TIME_OFF', 'MANDATORY_REST'].map(key => <option key={key}>{key}</option>)}</select></label>
          {field('Available minutes', day.available_minutes, value => setDay({ ...day, available_minutes: Number(value) }), { type: 'number', min: 0, max: 1440, step: 1, required: true })}
          {field('Recorded working minutes', day.working_minutes, value => setDay({ ...day, working_minutes: Number(value) }), { type: 'number', min: 0, max: 1440, step: 1, required: true })}
          {field('Availability source reference', day.source_reference, value => setDay({ ...day, source_reference: value }), { required: true, maxLength: 100 })}
          {field('Availability reasoning', day.note, value => setDay({ ...day, note: value }), { required: true, minLength: 10, maxLength: 1000 })}
          <button type="submit" className="iso-button" disabled={saving}>Record availability revision</button>
        </form>{context.availability.map(row => <p key={row.id}>{row.day} · {title(row.day_kind)} · available {row.available_minutes} min / work {row.working_minutes} min · v{row.revision} <button type="button" disabled={saving} onClick={() => setDay({ expected_version: Number(row.revision), day: row.day, day_kind: row.day_kind, available_minutes: Number(row.available_minutes), working_minutes: Number(row.working_minutes), source_reference: row.source_reference, note: row.note })}>Revise day</button></p>)}</>}
        {mode === 'policy' && policy && <form className="dcc-performance-management-form" onSubmit={event => save(event, 'policy', policy)}><h4>Company scoring policy · version {policy.expected_version}</h4>
          {Object.entries(policy.weights).map(([key, value]) => <React.Fragment key={key}>{field(`${title(key)} weight`, value, next => setPolicy({ ...policy, weights: { ...policy.weights, [key]: Number(next) } }), { type: 'number', min: 0, max: 100, step: 1, required: true })}</React.Fragment>)}
          <p>Weights total: {Object.values(policy.weights).reduce((sum, value) => sum + value, 0)} / 100. Missing categories are never assigned zero performance.</p>
          {field('Minimum reviewed samples per category', policy.minimum_reviewed_samples, value => setPolicy({ ...policy, minimum_reviewed_samples: Number(value) }), { type: 'number', min: 1, step: 1, required: true })}
          {field('Minimum score coverage (%)', policy.minimum_score_coverage, value => setPolicy({ ...policy, minimum_score_coverage: Number(value) }), { type: 'number', min: 1, max: 100, step: 1, required: true })}
          {field('On-time grace (minutes)', policy.on_time_grace_minutes, value => setPolicy({ ...policy, on_time_grace_minutes: Number(value) }), { type: 'number', min: 0, max: 1440, step: 1, required: true })}
          <details><summary>Confirmed historical source clocks</summary><p>Leave unknown clocks blank. Enter an IANA zone only after confirming the historical source semantics; record the evidence reference.</p>{clockKeys.map(key => <div key={key}>{field(`${title(key)} IANA identifier`, policy.timestamp_zones[key].zone || '', value => setPolicy({ ...policy, timestamp_zones: { ...policy.timestamp_zones, [key]: { ...policy.timestamp_zones[key], zone: value || null } } }))}{field(`${title(key)} provenance`, policy.timestamp_zones[key].reference, value => setPolicy({ ...policy, timestamp_zones: { ...policy.timestamp_zones, [key]: { ...policy.timestamp_zones[key], reference: value } } }), { maxLength: 1000 })}</div>)}</details>
          {field('Policy change reasoning', policy.reason, value => setPolicy({ ...policy, reason: value }), { required: true, minLength: 10, maxLength: 1000 })}<button type="submit" className="iso-button" disabled={saving || Object.values(policy.weights).reduce((sum, value) => sum + value, 0) !== 100}>Save policy revision</button>
        </form>}
        {mode === 'snapshot' && <form onSubmit={event => { if (!snapshotRequest.current) snapshotRequest.current = window.crypto?.randomUUID?.() || `ifm-${Date.now()}-${Math.random().toString(36).slice(2)}`; save(event, 'snapshots', { request_id: snapshotRequest.current, expected_report_version: report.report_version }); }}><h4>Preserve this reviewed score</h4><p>Save {report.period.from}–{report.period.to}, policy {report.policy.version}, score {report.score.value ?? 'not scored'} and evidence coverage. Financial amounts and private review notes are excluded. Refreshing after evidence changes is required.</p><button className="iso-button" type="submit" disabled={saving || !report.report_version}>Save immutable score snapshot</button></form>}
      </>}
      {context?.scope === scope && context.document_dates?.length > 0 && <section><h4>Restricted document-date review</h4><p>Manager-recorded dates require confirmation against authoritative documents. They do not establish legal validity or dispatch clearance.</p>{context.document_dates.map(item => <p key={item.document_kind}>{title(item.document_kind)} · {item.valid_until || 'Withdrawn'} · {title(item.state)} · reference {item.source_reference}</p>)}</section>}
    </>}
  </section>;
}
