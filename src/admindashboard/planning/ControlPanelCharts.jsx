import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiBox, FiCheckSquare, FiFileText, FiTruck, FiCreditCard } from 'react-icons/fi';
import { addDays } from './planningData';
const known = value => Number.isSafeInteger(value) && value >= 0;
const count = value => known(value) ? value.toLocaleString() : 'Unavailable';
function BarChart({ title, subtitle, rows, note }) {
  const [mode, setMode] = useState('chart');
  const max = Math.max(1, ...rows.filter(row => known(row.value)).map(row => row.value));
  return <section className="control-chart-card" aria-label={title}><header><div><p className="planning-eyebrow">SAVED OPERATIONS</p><h2>{title}</h2><p>{subtitle}</p></div><div className="control-chart-toggle" role="group" aria-label={`${title} display`}><button aria-pressed={mode === 'chart'} onClick={() => setMode('chart')}>Chart</button><button aria-pressed={mode === 'table'} onClick={() => setMode('table')}>Data</button></div></header>
    {mode === 'chart' ? <div className="control-bar-chart" role="img" aria-label={rows.map(row => `${row.label}: ${count(row.value)}`).join('; ')}>{rows.map(row => <div key={row.label} className="control-bar-row"><span>{row.label}</span><div className="control-bar-track"><div className={`control-bar-fill is-${row.tone}`} style={{ width: known(row.value) ? `${row.value / max * 100}%` : '0%' }} /></div><strong>{count(row.value)}</strong></div>)}<div className="control-chart-scale"><span>0</span><span>{max === 1 && rows.every(row => !known(row.value) || row.value === 0) ? 'No positive saved counts' : max.toLocaleString()}</span></div></div> : <table className="control-chart-data"><caption>{title} source values</caption><thead><tr><th>Measure</th><th>Saved count</th></tr></thead><tbody>{rows.map(row => <tr key={row.label}><th scope="row">{row.label}</th><td>{count(row.value)}</td></tr>)}</tbody></table>}
    <p className="control-chart-note">{note}</p></section>;
}
export default function ControlPanelCharts({ account, day, summary, showDataCharts=true, showWorkflow=true }) {
  const totals = summary.data?.totals || {}, permissions = account.permissions;
  const keys = [...(permissions.orders ? ['active_orders', 'unassigned_orders'] : []), ...(permissions.trips ? ['active_trips', 'unassigned_trips'] : []), 'pickups', 'deliveries', 'delayed', 'pending_documents'];
  const available = keys.filter(key => known(totals[key])).length, percent = Math.round(available / keys.length * 100);
  const workload = [...(permissions.orders ? [{ label: 'Active orders', value: totals.active_orders, tone: 'orders' }, { label: 'Orders awaiting carrier', value: totals.unassigned_orders, tone: 'attention' }] : []), ...(permissions.trips ? [{ label: 'Active trips', value: totals.active_trips, tone: 'trips' }, { label: 'Trips awaiting driver', value: totals.unassigned_trips, tone: 'attention' }] : [])];
  const range = `date=${day}&from=${day}&to=${addDays(day, 6)}`;
  const flow = [
    ...(permissions.orders ? [{ name: 'Order planning', value: `${count(totals.active_orders)} active orders`, to: `/planning/orders?${range}`, icon: FiBox }] : []),
    { name: 'Assignment', value: permissions.trips ? `${count(totals.unassigned_trips)} trips awaiting driver` : `${count(totals.unassigned_orders)} orders awaiting carrier`, to: `/planning/${permissions.trips ? 'trips' : 'orders'}?${range}&assignment=unassigned&filter=open`, icon: FiCheckSquare },
    ...(permissions.trips ? [{ name: 'Trip execution', value: `${count(totals.active_trips)} active trips`, to: `/planning/trips?${range}`, icon: FiTruck }, { name: 'Proof of delivery', value: `${count(totals.pending_documents)} POD reviews`, to: `/planning/trips?${range}&filter=missing_pod`, icon: FiFileText }] : []),
    { name: 'Billing & review', value: 'Currency-separated invoice records', to: '/accounting', icon: FiCreditCard },
  ];
  return <section className="control-visuals" aria-label="Control panel charts and workflow">
    {showDataCharts&&<div className="control-charts-grid"><BarChart title="Workload & assignments" subtitle={`${day} to ${addDays(day, 6)}`} rows={workload} note="Independent filters, not stacked totals. Active and unassigned cohorts can overlap; orders and trips are separate records." />
      <BarChart title="Pickup & delivery activity" subtitle={`Appointments on ${day}`} rows={[{ label: 'Pickups', value: totals.pickups, tone: 'trips' }, { label: 'Deliveries', value: totals.deliveries, tone: 'orders' }]} note="Linked orders and trips count once within each measure. Pickup and delivery counts are not unique shipment totals." />
      <section className="control-chart-card control-coverage-card" aria-label="Summary data availability"><header><div><p className="planning-eyebrow">EVIDENCE COVERAGE</p><h2>Summary data availability</h2><p>Known metrics in this snapshot</p></div></header><div className="control-coverage-donut"><svg viewBox="0 0 140 140" role="img" aria-label={`${available} of ${keys.length} summary metrics available`}><circle cx="70" cy="70" r="54" fill="none" stroke="#e8edf4" strokeWidth="12" /><circle cx="70" cy="70" r="54" fill="none" stroke="#85415f" strokeWidth="12" strokeDasharray={`${percent * 3.3929} 339.29`} transform="rotate(-90 70 70)" strokeLinecap="round" /></svg><div><strong>{percent}%</strong><span>{available} of {keys.length} metrics</span></div></div><p className="control-chart-note">Data availability only. This is not an operational performance, safety or compliance score.</p><div className="control-coverage-legend"><span>● Known: {available}</span><span>○ Unavailable: {keys.length - available}</span></div></section>
    </div>}
    {showWorkflow&&<section className="control-workflow-panel"><header><div><p className="planning-eyebrow">HOW THE WORK CONNECTS</p><h2>Operations workflow map</h2><p>Open the next work area directly. Counts summarize separate queues, not the progress of a single shipment.</p></div></header><div className="control-workflow-map" aria-label="Business workflow navigation">{flow.map((step, index) => <React.Fragment key={step.name}>{index > 0 && <FiArrowRight className="control-flow-arrow" aria-hidden="true" />}<Link to={step.to}><step.icon aria-hidden="true" /><strong>{step.name}</strong><span>{step.value}</span></Link></React.Fragment>)}</div></section>}
  </section>;
}
