import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { invoiceMoney } from '../planning/FinancialOverview';
import { validDate } from './driverCommandData';
import DriverPerformanceManagement from './DriverPerformanceManagement';
import DriverAppSourcePanel from './DriverAppSourcePanel';
import MetricChart from '../../design-system/DataCharts';

const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function performanceRange(preset, anchor = new Date()) {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const end = new Date(start);
  if (preset === 'weekly') start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  if (preset === 'monthly') start.setDate(1);
  if (preset === 'quarterly') { start.setDate(1); start.setMonth(Math.floor(start.getMonth() / 3) * 3); }
  if (preset === 'yearly') { start.setDate(1); start.setMonth(0); }
  return { from: localDate(start), to: localDate(end) };
}
const human = key => key.replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase());
const valueLabel = metric => metric.value === null ? 'Unavailable' : `${Number(metric.value).toLocaleString(undefined, { maximumFractionDigits: 2 })}${metric.unit === '%' ? '%' : metric.unit ? ` ${metric.unit}` : ''}`;
const financialMetrics = [['Actual revenue', 'actual_revenue'], ['Revenue per working day', 'revenue_per_working_day'], ['Driver pay per mile', 'driver_pay_per_mile'], ['Fuel cost per mile', 'fuel_cost_per_mile'], ['Fuel efficiency', 'fuel_efficiency'], ['Assigned trip expenses', 'assigned_expenses'], ['Operating cost per mile', 'operating_cost_per_mile'], ['Actual trip profitability', 'actual_profit'], ['Average profit margin', 'average_profit_margin']];
// CSV readers can interpret leading formula characters, including after whitespace.
export const csvCell = value => `"${String(value ?? '').replace(/^[\s]*[=+@-]/, match => `'${match}`).replace(/"/g, '""')}"`;
export function performanceCsv(data) {
  const rows = [['IFM Driver Performance', data.driver_id, data.account_id], ['Period', data.period.from, data.period.to], ['Generated', data.as_of], ['Score', data.score.value ?? 'Insufficient evidence', data.score.status], ['Metric', 'Value', 'Unit', 'Status', 'Samples', 'Source', 'Calculation']];
  Object.values(data.metrics).forEach(m => rows.push([m.label, m.value ?? 'Unavailable', m.unit, m.status, m.samples, m.source, m.formula]));
  rows.push(['Category', 'Weight', 'Score', 'Reviewed samples', 'Explanation']);
  data.score.categories.forEach(c => rows.push([c.key, c.weight, c.score ?? 'Unavailable', c.eligible_samples, c.reason]));
  rows.push(['Financial basis', data.financial.basis], ['Financial limitation', data.financial.reason]);
  financialMetrics.forEach(([label, key]) => rows.push([label, data.financial[key] ?? 'Unavailable', 'See currency-specific evidence where supplied']));
  if (data.financial.allowed) data.financial.currencies.forEach(f => rows.push(['Booked trip contribution (minor units)', f.currency, f.booked_minor, 'Covered trips', f.trips]));
  (data.financial.invoice_values || []).forEach(f => rows.push(['Issued linked invoice value incl. tax after credits (minor units)', f.currency, f.issued_value_minor, 'Invoices', f.invoice_count, 'Trips', f.covered_trips]));
  (data.financial.settlement_values || []).forEach(f => rows.push(['Approved/paid gross driver pay (minor units)', f.currency, f.gross_pay_minor, 'Miles', f.miles, 'Gross pay per mile (minor units)', f.gross_pay_per_mile_minor]));
  rows.push(['Previous-period completed trips', data.comparison.previous_completed], ['Change in completed trips', data.comparison.completed_change], ['Fleet mean completed trips', data.comparison.fleet_average_completed], ['Comparison basis', data.comparison.basis]);
  data.history.forEach(row => rows.push(['History', row.month, 'Assigned', row.assigned, 'Completed', row.completed]));
  if (data.driver_app) rows.push(['Driver App source', data.driver_app.status, data.driver_app.source_quality, 'UTC period', data.driver_app.period?.from, data.driver_app.period?.to], ['Driver App coverage', data.driver_app.coverage], ['Driver App limitations', 'Phone GPS and driver-declared duty; engine data and HOS compliance are not verified']);
  (data.score_history || []).forEach(row => rows.push(['Saved score snapshot', row.id, row.period_from, row.period_to, row.score ?? 'Not scored', row.policy_version, row.created_at_utc]));
  if (data.comparison.previous_score !== undefined) rows.push(['Previous reviewed score', data.comparison.previous_score ?? 'Unavailable'], ['Reviewed score change', data.comparison.score_change ?? 'Unavailable'], ['Fleet reviewed-score mean', data.comparison.fleet_average_score ?? 'Unavailable', 'Scored drivers', data.comparison.fleet_scored_drivers]);
  Object.entries(data.coverage).forEach(([key, value]) => rows.push([key, value]));
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}

function validReport(data, driver, range) {
  return data?.status === 'success' && data.contract === 'driver-performance.v1'
    && String(data.account_id) === String(driver.account_id) && String(data.driver_id) === String(driver.id)
    && data.period?.from === range.from && data.period?.to === range.to
    && data.metrics && Object.values(data.metrics).every(m => m && (m.value === null || (typeof m.value === 'number' && Number.isFinite(m.value))) && Number.isInteger(m.samples) && m.samples >= 0 && ['label', 'unit', 'source', 'formula', 'status'].every(key => typeof m[key] === 'string'))
    && Array.isArray(data.score?.categories) && (data.score.value === null || (typeof data.score.value === 'number' && data.score.value >= 0 && data.score.value <= 100)) && Array.isArray(data.history)
    && data.financial && typeof data.financial.allowed === 'boolean' && Array.isArray(data.financial.currencies)
    && (data.financial.allowed || (!data.financial.currencies.length && !(data.financial.invoice_values || []).length))
    && (data.financial.payroll_allowed || !(data.financial.settlement_values || []).length)
    && data.financial.currencies.every(f => ['CAD', 'USD'].includes(f.currency) && /^\d+$/.test(f.booked_minor) && /^\d+$/.test(f.average_booked_per_trip_minor))
    && data.comparison && data.coverage;
}

function MetricCard({ metric }) {
  return <article className={metric.value === null ? 'is-unavailable' : ''}><span>{metric.label}</span><strong>{valueLabel(metric)}</strong><small>{human(metric.status)} · {metric.samples} samples</small><details><summary>Source & calculation</summary><p>{metric.source}</p><p>{metric.formula}</p></details></article>;
}

export default function DriverPerformanceDetail({ driver }) {
  const { id: driverId, account_id: accountId } = driver;
  const [preset, setPreset] = useState('monthly');
  const [range, setRange] = useState(() => performanceRange('monthly'));
  const [reload, setReload] = useState(0);
  const [request, setRequest] = useState({ loading: true, data: null, error: '' });
  const [savedScope, setSavedScope] = useState('');
  const scope = `${accountId}:${driverId}:${range.from}:${range.to}`;
  const validRange = Boolean(validDate(range.from) && validDate(range.to) && range.from <= range.to && (validDate(range.to) - validDate(range.from)) / 86400000 < 366);
  const requestKey = `${accountId}:${driverId}:${range.from}:${range.to}:${reload}`;
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    setRequest({ key: requestKey, loading: true, data: null, error: '' });
    if (!accountId || !driverId) { setRequest({ key: requestKey, loading: false, data: null, error: 'Select a verified company driver to view performance.' }); return () => controller.abort(); }
    if (!validRange) { setRequest({ key: requestKey, loading: false, data: null, error: 'Choose valid start and end dates covering at most 366 days.' }); return () => controller.abort(); }
    Promise.resolve().then(() => axios.get(`${BASE_URL}api/driver-command/driver/${encodeURIComponent(driverId)}/performance`, {
      params: { account_id: accountId, ...range }, withCredentials: true, signal: controller.signal,
    })).then(({ data }) => {
      if (!active || controller.signal.aborted) return;
      if (!validReport(data, { id: driverId, account_id: accountId }, range)) throw new Error('The performance response could not be verified.');
      setRequest({ key: requestKey, loading: false, data, error: '' });
    }).catch(error => {
      if (!active || controller.signal.aborted) return;
      const message = error.response?.status === 401 ? 'Your session expired. Sign in again to view driver performance.' : error.response?.data?.message || error.message || 'Performance data could not be loaded.';
      setRequest({ key: requestKey, loading: false, data: null, error: message });
    });
    return () => { active = false; controller.abort(); };
  }, [accountId, driverId, range, reload, requestKey, validRange]);
  const data = request.key === requestKey ? request.data : null;
  const metrics = useMemo(() => data ? Object.entries(data.metrics) : [], [data]);
  const exportReport = () => {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([performanceCsv(data)], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url;
    link.download = `IFM-driver-${driver.id}-${range.from}-${range.to}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <section className="dcc-performance-detail" aria-label="Driver performance management">
    <div className="dcc-performance-heading"><div><p className="dcc-eyebrow">Performance intelligence</p><h3>Evidence before evaluation</h3></div><button type="button" className="iso-button iso-button--secondary" onClick={exportReport} disabled={!data}>Download report</button></div>
    <p className="dcc-performance-intro">Review operational outcomes, coverage and financial context. Missing data stays unavailable. These measures do not automatically rate driver fault.</p>
    <div className="dcc-performance-filters">
      <label>Period<select value={preset} onChange={event => { const next = event.target.value; setPreset(next); if (next !== 'custom') setRange(performanceRange(next)); }}>
        {['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'].map(value => <option key={value} value={value}>{human(value)}{!['daily', 'custom'].includes(value) ? ' to date' : ''}</option>)}
      </select></label>
      <label>From<input type="date" value={range.from} onChange={event => { setPreset('custom'); setRange(current => ({ ...current, from: event.target.value })); }} /></label>
      <label>To<input type="date" value={range.to} onChange={event => { setPreset('custom'); setRange(current => ({ ...current, to: event.target.value })); }} /></label>
      <button type="button" className="iso-button iso-button--secondary" onClick={() => setReload(value => value + 1)}>Refresh performance</button>
    </div>
    {(request.loading || request.key !== requestKey) && <p role="status">Loading verified performance records…</p>}
    {request.key === requestKey && request.error && <div role="alert" className="dcc-performance-warning"><strong>Performance unavailable</strong><p>{request.error}</p></div>}
    {savedScope === scope && <p role="status">The audited revision was saved. This report refreshes from the latest server evidence.</p>}
    {data && <>
      {data.driver_app && <DriverAppSourcePanel driver={driver} period={data.period} initialSource={data.driver_app} onRefreshPeriod={() => setReload(value => value + 1)} />}
      <div className="dcc-performance-score"><div><span>Overall performance score</span><strong>{data.score.value === null ? 'Not scored' : `${data.score.value} / 100`}</strong><p>{data.score.classification || 'Insufficient reviewed evidence'}</p></div><div><span>Scorable category coverage</span><strong>{data.score.coverage_percent}%</strong><p>{data.score.reason}</p></div></div>
      <div className="dcc-performance-categories">{data.score.categories.map(category => <div key={category.key}><span>{human(category.key)}</span><strong>{category.score === null ? 'Unavailable' : `${category.score}%`}</strong><small>{category.weight} points · {category.eligible_samples} reviewed samples</small><p>{category.reason}</p></div>)}</div>
      <div className="dcc-performance-comparison"><h4>Period & fleet context</h4><div className="dcc-performance-grid"><div><span>Completed · previous equal period</span><strong>{data.comparison.previous_completed}</strong></div><div><span>Change in completed trips</span><strong>{data.comparison.completed_change > 0 ? '+' : ''}{data.comparison.completed_change}</strong></div><div><span>Fleet mean completed trips</span><strong>{data.comparison.fleet_average_completed ?? 'Unavailable'}</strong><small>{data.comparison.fleet_driver_count} linked drivers</small></div>{data.comparison.previous_score !== undefined && <><div><span>Previous reviewed score</span><strong>{data.comparison.previous_score ?? 'Unavailable'}</strong></div><div><span>Reviewed score change</span><strong>{data.comparison.score_change ?? 'Unavailable'}</strong></div><div><span>Fleet reviewed-score mean</span><strong>{data.comparison.fleet_average_score ?? 'Unavailable'}</strong><small>{data.comparison.fleet_scored_drivers} drivers with sufficient reviewed evidence</small></div></>}</div><p>{data.comparison.basis}</p></div>
      <h4>Operational measures</h4><div className="dcc-performance-measures">{metrics.filter(([, metric]) => metric.value !== null).map(([key, metric]) => <MetricCard key={key} metric={metric} />)}</div>
      <details className="dcc-performance-coverage"><summary>Unavailable measures & evidence needed ({metrics.filter(([, metric]) => metric.value === null).length})</summary><div className="dcc-performance-measures">{metrics.filter(([, metric]) => metric.value === null).map(([key, metric]) => <MetricCard key={key} metric={metric} />)}</div></details>
      <section className="dcc-performance-finance" aria-label="Financial contribution"><h4>Financial contribution · operational context</h4><p>{data.financial.basis}</p>
        {!data.financial.allowed ? <p>Financial amounts require company administrator access or an active invoice read permission for this company.</p> : data.financial.currencies.length === 0 ? <p>No validated booked trip amounts in this period.</p> : <div className="dcc-performance-categories">{data.financial.currencies.map(f => <div key={f.currency}><span>{f.currency} · {f.trips} covered trips</span><strong>{invoiceMoney(f.booked_minor, f.currency)}</strong><p>Booked trip value</p><p>Mean per covered trip: {invoiceMoney(f.average_booked_per_trip_minor, f.currency)}</p><p>Per planned loaded mile: {f.booked_per_loaded_mile_minor === null ? 'Unavailable' : `${f.currency} ${(f.booked_per_loaded_mile_minor / 100).toFixed(2)}`}</p><p>Per paired estimated total mile: {f.booked_per_total_mile_minor === null ? 'Unavailable' : `${f.currency} ${(f.booked_per_total_mile_minor / 100).toFixed(2)}`}</p></div>)}</div>}
        {(data.financial.invoice_values || []).map(f => <p key={f.currency}><strong>{f.currency} linked issued invoice value:</strong> {invoiceMoney(f.issued_value_minor, f.currency)} · including tax, after credits · {f.invoice_count} invoices / {f.covered_trips} covered trips.</p>)}
        {data.financial.settlement_values?.length > 0 && <MetricChart
          title="Approved or paid driver gross pay per mile"
          unit="currency / mile"
          scope="Each bar belongs to its stated currency and is calculated from approved or paid settlements only. Bars are visual context and are not added or converted across CAD and USD."
          rows={data.financial.settlement_values.map(value => ({ label: `${value.currency} · ${value.settlement_count} settlements`, value: Number(value.gross_pay_per_mile_minor) / 100 }))}
        />}
        {(data.financial.settlement_values || []).map(f => <p key={f.currency}><strong>{f.currency} approved/paid gross driver pay per mile:</strong> {(f.gross_pay_per_mile_minor / 100).toFixed(2)} · {f.settlement_count} settlements / {f.miles.toLocaleString()} recorded settlement miles.</p>)}
        {data.financial.currencies.some(f => f.booked_per_loaded_mile_minor !== null || f.booked_per_total_mile_minor !== null) && <MetricChart
          title="Booked trip value per planned mile"
          unit="currency / mile"
          scope="Loaded-mile and total-mile values remain labeled by currency. They are estimates from booked trip values, not reconciled revenue or profit, and currencies must not be added together."
          rows={data.financial.currencies.flatMap(value => [
            { label: `${value.currency} · loaded mile`, value: value.booked_per_loaded_mile_minor === null ? null : Number(value.booked_per_loaded_mile_minor) / 100 },
            { label: `${value.currency} · paired total mile`, value: value.booked_per_total_mile_minor === null ? null : Number(value.booked_per_total_mile_minor) / 100 },
          ])}
        />}
        {data.financial.currencies.filter(f => f.booked_per_declared_working_day_minor !== undefined).map(f => <p key={f.currency}><strong>Booked value per manager-recorded working day:</strong> {invoiceMoney(f.booked_per_declared_working_day_minor, f.currency)} · complete declared calendar coverage required.</p>)}
        <p>{data.financial.reason}</p><dl className="dcc-profile-facts">{financialMetrics.map(([label, key]) => <div key={key}><dt>{label}</dt><dd>{key === 'driver_pay_per_mile' && data.financial.settlement_values?.length ? 'See currency breakdown above' : data.financial[key] === null ? 'Unavailable' : data.financial[key]}</dd></div>)}</dl>
      </section>
      <h4>Performance history</h4>{data.history.length ? <div className="dcc-performance-table"><table><caption>Pickup-date cohort · current assignee</caption><thead><tr><th>Month</th><th>Assigned</th><th>Completed</th></tr></thead><tbody>{data.history.map(row => <tr key={row.month}><th scope="row">{row.month}</th><td>{row.assigned}</td><td>{row.completed}</td></tr>)}</tbody></table></div> : <p>No dated trip records in this period. Select a historical period to review earlier work.</p>}
      {data.score_history?.length > 0 && <div className="dcc-performance-table"><table><caption>Saved score history · original policies retained</caption><thead><tr><th>Period</th><th>Score</th><th>Coverage</th><th>Policy</th></tr></thead><tbody>{data.score_history.map(row => <tr key={row.id}><td>{row.period_from}–{row.period_to}</td><td>{row.score ?? 'Not scored'}</td><td>{row.coverage_percent}%</td><td>{row.policy_version}</td></tr>)}</tbody></table></div>}
      <section className="dcc-performance-warning"><h4>Strengths, improvement & alerts</h4>{data.metrics.missing_pod?.value > 0 && <p><strong>Document review:</strong> {data.metrics.missing_pod.value} completed trips have no approved POD on record. Check uploads and the dispatcher review queue.</p>}<p>Strengths and improvement recommendations require reviewed attributable outcomes. Missing documents and inspection records are evidence gaps for review, not automatic fault findings. Safety, HOS and compliance clearance remain in their authorized workspaces.</p></section>
      {data.insights && <div className="dcc-performance-categories"><div><h4>Reviewed strengths</h4>{data.insights.strengths.length ? data.insights.strengths.map(item => <p key={item.category}>{human(item.category)} · {item.score}% / {item.samples} eligible samples</p>) : <p>Insufficient reviewed evidence for a strength finding.</p>}</div><div><h4>Reviewed improvement areas</h4>{data.insights.improvement.length ? data.insights.improvement.map(item => <p key={item.category}>{human(item.category)} · {item.score}% / {item.samples} eligible samples. Review the recorded standard and consider a support plan.</p>) : <p>No improvement finding supported by the current eligible samples.</p>}</div><div><h4>Manager-reviewed alerts</h4>{data.insights.alerts.length ? data.insights.alerts.map((item, index) => <p key={`${item.category}:${item.day}:${index}`}>{human(item.finding_type)} · {item.day} · {item.excused ? 'Excused; excluded from scoring' : item.attributable ? 'Reviewed driver attribution' : 'Attribution not established'}</p>) : <p>No reviewed safety/compliance alerts in this period. This does not establish safety or HOS clearance.</p>}</div></div>}
      {data.management && <DriverPerformanceManagement driver={driver} report={data} onUpdated={() => { setSavedScope(scope); setReload(value => value + 1); }} />}
      <details className="dcc-performance-coverage"><summary>Data reliability, fairness & future integrations</summary>{Object.entries(data.coverage).map(([key, value]) => <p key={key}><strong>{human(key)}:</strong> {value}</p>)}<p>Policy {data.policy.version} · Minimum {data.policy.minimum_reviewed_samples} reviewed samples per category · {data.policy.minimum_score_coverage}% category coverage required · On-time grace {data.policy.on_time_grace_minutes} minutes.</p></details>
      <p className="dcc-performance-asof">Updated {new Date(data.as_of).toLocaleString()} · Read-only operational evidence</p>
    </>}
  </section>;
}
