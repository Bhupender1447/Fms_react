import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiActivity, FiArrowUpRight, FiBox, FiCheckCircle, FiClock, FiFileText, FiGrid, FiTruck } from 'react-icons/fi';
import { addDays } from './planningData';
import ControlPanelCharts from './ControlPanelCharts';
const known = value => Number.isSafeInteger(value) && value >= 0;
const count = value => known(value) ? value.toLocaleString() : 'Unavailable';
export default function ControlPanelOverview({ account, day, summary, orders, trips, showDataCharts=true }) {
  const [query, setQuery] = useState('');
  const totals = summary.data?.totals || {}, modules = summary.data?.module_totals || {};
  const permitted = account.permissions;
  const range = `date=${day}&from=${day}&to=${addDays(day, 6)}`;
  const feeds = [summary, ...(permitted.orders ? [orders] : []), ...(permitted.trips ? [trips] : [])];
  const loaded = feeds.filter(feed => !!feed.data && !feed.error && !feed.loading).length;
  const keys = [...(permitted.orders ? ['active_orders', 'unassigned_orders'] : []), ...(permitted.trips ? ['active_trips', 'unassigned_trips'] : []), 'pickups', 'deliveries', 'delayed', 'pending_documents'];
  const available = keys.filter(key => known(totals[key])).length;
  const resources = [
    ...(permitted.orders ? [{ name: 'Orders & carrier planning', detail: `${count(totals.active_orders)} active · ${count(totals.unassigned_orders)} awaiting carrier`, coverage: 'Saved order counts · selected week', to: `/planning/orders?${range}`, icon: FiBox, action: 'Plan orders' }, { name: 'Carrier registry', detail: 'Carrier profiles, verification and onboarding', coverage: 'Ownership and eligibility reviewed in carrier workspace', to: '/carriers', icon: FiCheckCircle, action: 'Review carriers' }] : []),
    ...(permitted.trips ? [
      { name: 'Trips & dispatch', detail: `${count(totals.active_trips)} active · ${count(totals.unassigned_trips)} awaiting driver`, coverage: 'Saved trip counts · selected week', to: `/planning/trips?${range}`, icon: FiTruck, action: 'Plan trips' },
      { name: 'Document review', detail: `${count(totals.pending_documents)} completed trips need approved POD`, coverage: 'Other document requirements not assessed', to: `/planning/trips?${range}&filter=missing_pod`, icon: FiFileText, action: 'Review POD' },
      { name: 'Driver performance', detail: 'Reviewed safety, availability and performance', coverage: 'Open to check driver evidence and access', to: '/drivers/performance', icon: FiActivity, action: 'Open performance' },
      { name: 'ELD & GPS sources', detail: 'Provider records and Driver App connections', coverage: 'Live connection status checked in its workspace', to: '/eldDailyLogs', icon: FiActivity, action: 'Review sources' },
      { name: 'Fleet assets', detail: 'Trucks, equipment and asset performance', coverage: 'Open asset workspace for saved records', to: '/trucks', icon: FiTruck, action: 'Open fleet' },
      { name: 'Routes & schedules', detail: 'Route planning and saved operational schedules', coverage: 'Route coverage checked in route workspace', to: '/routes/manage', icon: FiGrid, action: 'Manage routes' },
      { name: 'Maintenance', detail: 'Defects, service records and schedules', coverage: 'Fleet maintenance evidence checked on open', to: '/maintenance', icon: FiCheckCircle, action: 'Review maintenance' },
      { name: 'Customs review', detail: 'Cross-border manifests and supporting evidence', coverage: 'Manifest readiness checked in customs workspace', to: '/customs/review', icon: FiFileText, action: 'Review customs' },
    ] : []),
    { name: 'Finance & profitability', detail: 'Issued invoices, receivables and trip expenses', coverage: 'See Financial Overview below · currency separated', to: '/accounting', icon: FiGrid, action: 'Open accounting' },
  ].filter(row => `${row.name} ${row.detail}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="control-overview" aria-label="Workspace control panel">
    <div className="control-status-strip"><div><span className="control-status-dot" /><strong>{summary.error ? 'Summary needs attention' : summary.loading ? 'Updating operational snapshot' : summary.data ? 'Saved operations connected' : 'Waiting for operational data'}</strong><span>{account.account_name}</span></div><span><FiClock aria-hidden="true" /> {day} – {addDays(day, 6)} · 7-day planning window</span></div>
    <div className="control-health-grid"><article><FiGrid aria-hidden="true" /><span>Available summary metrics</span><strong>{available}<small> / {keys.length}</small></strong><p>Unavailable evidence stays explicit.</p></article><article><FiCheckCircle aria-hidden="true" /><span>Loaded dashboard feeds</span><strong>{loaded}<small> / {feeds.length}</small></strong><p>Summary and permitted planner previews.</p></article><article><FiClock aria-hidden="true" /><span>Selected-day appointments</span><strong>{count(totals.pickups)}<small> pickups · {count(totals.deliveries)} deliveries</small></strong><p>Linked orders and trips counted once.</p></article><article><FiActivity aria-hidden="true" /><span>Recorded trip exceptions</span><strong>{count(totals.delayed)}</strong><p>Explicit overdue appointments only.</p></article></div>
    <ControlPanelCharts account={account} day={day} summary={summary} showDataCharts={showDataCharts}/>
    <section className="control-matrix-panel"><header><div><p className="planning-eyebrow">WORKLOAD / ACCOUNT SCOPE</p><h2>Operational matrix</h2><p>Full saved-summary counts for the selected window. Appointment columns use the selected day.</p></div><span className="control-pill">{permitted.orders && permitted.trips ? 'Broker + carrier' : permitted.orders ? 'Broker operations' : 'Carrier operations'}</span></header>
      <div className="control-table-wrap"><table><caption>Orders and trips stay separate; their counts must not be added as unique shipments.</caption><thead><tr><th>Operation</th><th>Active · week</th><th>Awaiting assignment · week</th><th>Pickups · day</th><th>Deliveries · day</th><th>Review queue</th></tr></thead><tbody>{['orders', 'trips'].filter(kind => permitted[kind]).map(kind => <tr key={kind}><th scope="row"><span className={`control-module-icon is-${kind}`}>{kind === 'orders' ? <FiBox /> : <FiTruck />}</span>{kind === 'orders' ? 'Broker orders' : 'Carrier trips'}</th><td>{count(totals[`active_${kind}`])}</td><td><span className={known(totals[`unassigned_${kind}`]) && totals[`unassigned_${kind}`] > 0 ? 'control-needs-action' : ''}>{count(totals[`unassigned_${kind}`])}</span></td><td>{count(modules[kind]?.pickups)}</td><td>{count(modules[kind]?.deliveries)}</td><td><Link to={`/planning/${kind}?${range}&assignment=unassigned&filter=open`}>{kind === 'orders' ? 'Assign carriers' : 'Assign drivers'} <FiArrowUpRight aria-hidden="true" /></Link></td></tr>)}</tbody></table></div>
    </section>
    <section className="control-matrix-panel"><header><div><p className="planning-eyebrow">WORKSPACE DIRECTORY</p><h2>Business control matrix</h2><p>Information, coverage and the next action for each connected work area.</p></div><label className="control-search">Find a work area<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Dispatch, documents, finance…" /></label></header><div className="control-table-wrap"><table><caption>Links open each module's own access checks; they do not grant additional permissions.</caption><thead><tr><th>Work area</th><th>Information</th><th>Source / coverage</th><th>Action</th></tr></thead><tbody>{resources.map(row => <tr key={row.name}><th scope="row"><row.icon aria-hidden="true" /> {row.name}</th><td>{row.detail}</td><td>{row.coverage}</td><td><Link to={row.to}>{row.action} <FiArrowUpRight aria-hidden="true" /></Link></td></tr>)}{!resources.length && <tr><td colSpan="4">No work areas match your search.</td></tr>}</tbody></table></div></section>
  </section>;
}
