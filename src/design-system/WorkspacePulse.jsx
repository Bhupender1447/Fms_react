import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { addDays, dateKey, usePlanningContext, usePlanningRequest } from '../admindashboard/planning/planningData';
import './workspace-pulse.css';
import { readStoredLoginDetail } from '../components/ProtectedRoute';

const known = value => Number.isSafeInteger(value) && value >= 0;
export function PulseBars({title,rows}) {
  const max=Math.max(1,...rows.filter(row=>known(row.value)).map(row=>row.value));
  return <article className="workspace-pulse-chart"><h3>{title}</h3><div role="img" aria-label={`${title}: ${rows.map(row=>`${row.label}: ${known(row.value)?row.value:'Unavailable'}`).join('; ')}`}>{rows.map((row,i)=><div className="workspace-pulse-bar" key={row.label}><span>{row.label}</span><div><i className={`pulse-tone-${i%4}`} style={{width:known(row.value)?`${row.value/max*100}%`:'0%'}}/></div><strong>{known(row.value)?row.value.toLocaleString():'—'}</strong></div>)}</div></article>;
}
export function WorkspacePulseCharts({account,day,refresh=0}) {
  const request=usePlanningRequest('dashboard/summary',{account_id:account.account_id,from:day,to:addDays(day,6),day,timezone:'America/Toronto'},true,refresh);
  const totals=request.data?.totals||{},permissions=account.permissions||{};
  const workload=[...(permissions.orders?[{label:'Active orders',value:totals.active_orders},{label:'Orders awaiting carrier',value:totals.unassigned_orders}]:[]),...(permissions.trips?[{label:'Active trips',value:totals.active_trips},{label:'Trips awaiting driver',value:totals.unassigned_trips}]:[])];
  if(request.loading)return <p role="status">Loading saved workspace chart data…</p>;
  if(request.error||!request.data)return <p role="alert">Workspace charts unavailable. {request.error||'A verified summary has not loaded.'}</p>;
  return <><div className="workspace-pulse-charts"><PulseBars title="Workload & assignments" rows={workload}/><PulseBars title="Appointments & review queues" rows={[{label:'Pickups on selected date',value:totals.pickups},{label:'Deliveries on selected date',value:totals.deliveries},...(permissions.trips?[{label:'POD reviews',value:totals.pending_documents}]:[]),{label:'Recorded delays',value:totals.delayed}]}/></div><p className="workspace-pulse-source">Company operations snapshot · {day} to {addDays(day,6)} · appointments use {day} · America/Toronto. Independent measures can overlap; orders and trips are not added together. Missing values stay unavailable. Page-specific charts appear below.</p></>;
}
function PulseWorkspace({role}) {
  const context=usePlanningContext();
  const [expanded,setExpanded]=useState(true),[day,setDay]=useState(dateKey()),[refresh,setRefresh]=useState(0);
  return <section className="workspace-pulse" aria-label="Workspace charts on every page"><header><div><p>ISOVIA / WORKSPACE SNAPSHOT</p><h2>Workspace charts</h2></div><div className="workspace-pulse-actions"><Link to={role==='agent'?'/agentdashboard':'/admin'}>Open dashboard ↗</Link><button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Hide workspace charts':'Show workspace charts'}</button></div></header>{expanded&&<>
    <div className="workspace-pulse-filters"><label>Chart company<select value={context.account?.account_id||''} onChange={e=>context.setSelected(e.target.value)} disabled={context.loading}><option value="">{context.loading?'Loading companies…':'Choose company'}</option>{context.accounts.map(account=><option key={account.account_id} value={account.account_id}>{account.account_name}</option>)}</select></label><label>Chart operations date<input type="date" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value);}}/></label><button type="button" onClick={()=>setRefresh(v=>v+1)} disabled={!context.account}>Refresh charts</button></div>
    {context.error&&<p role="alert">{context.error}</p>}{!context.loading&&!context.error&&!context.accounts.length&&<p>No authorized planning data is available for workspace charts. Other page-specific data retains its own permissions.</p>}{!context.loading&&context.accounts.length>1&&!context.account&&<p>Choose a company to show its saved operations charts.</p>}
    {context.account&&<WorkspacePulseCharts key={`${context.account.viewer_id}-${context.account.account_id}`} account={context.account} day={day} refresh={refresh}/>}
  </>}</section>;
}
export default function WorkspacePulse({role='admin'}) {
  const {pathname}=useLocation();
  const identity=readStoredLoginDetail();
  if(!identity||identity.role!==role)return null;
  // The dashboard already has the full charts; every other staff page gets this compact snapshot.
  if(['/admin','/dashboard','/workspace/dashboard'].includes(pathname))return null;
  return <PulseWorkspace role={role}/>;
}
