import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
import { addDays, dateKey, usePlanningRequest } from './planningData';
import { RequestState, SidePanel } from './PlanningWorkspace';
import RecordInsights from '../../design-system/RecordInsights';
import './driver-leave.css';

const statuses = ['all','PENDING','APPROVED','DENIED','CANCELLED'];
const message = e => e.response?.data?.message || e.message || 'Unable to save time off.';
export async function saveLeave(path, account, body) {
  const csrf = await axios.get(`${BASE_URL}api/security/csrf-token`, {withCredentials:true});
  if (!csrf.data?.token) throw new Error('Request protection unavailable. Please reload.');
  const {data} = await axios.post(`${BASE_URL}api/${path}`, body, {withCredentials:true, params:{account_id:account}, headers:{'X-IFM-CSRF':csrf.data.token}});
  if(data?.status!==true || String(data.account_id)!==String(account)) throw new Error('The saved workspace could not be verified. Reload before retrying.');
  return data;
}
function LeaveDetail({account,id,staff,onClose,onChanged,canApprove}) {
  const [legacyZone,setLegacyZone]=useState('');
  const [refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState(''),[confirmed,setConfirmed]=useState(false);
  const request=usePlanningRequest(`${staff?'dispatch':'driver'}/time-off/detail/${id}`,{account_id:account.account_id,...(staff&&legacyZone?{review_timezone:legacyZone}:{})},true,refresh);
  const row=request.data?.request, assessment=request.data?.assessment;
  async function decide(status) {
    setBusy(true);setError('');
    try {await saveLeave(`${staff?'dispatch/time-off/respond':'driver/time-off/cancel'}`,account.account_id,{id,expected_version:row.version,status,reviewer_notes:note,confirmed_review:confirmed,expected_driver_record_id:assessment?.driver_record_id,leave_timezone:row.leave_timezone||legacyZone});setConfirmed(false);setNote('');setRefresh(v=>v+1);onChanged();}
    catch(e){setError(message(e));}finally{setBusy(false);}
  }
  return <SidePanel title="Time-off request" onClose={busy?()=>{}:onClose}><RequestState request={request}/>{error&&<p role="alert">{error}</p>}{row&&<>
    <h3>{row.driver_name} · {row.status}</h3><p>{row.start_date} → {row.end_date} · {row.leave_timezone || 'Time zone requires review'}</p><p>{row.request_type.replaceAll('_',' ')} · Return location: {row.return_location||'Not recorded'}</p><p>{row.notes||'No driver note.'}</p>
    {staff&&canApprove&&!row.leave_timezone&&row.status==='PENDING'&&<label>Review legacy leave time zone<select value={legacyZone} onChange={e=>{setLegacyZone(e.target.value);setConfirmed(false);}}><option value="">Choose the driver-requested time zone</option>{['UTC','America/Toronto','America/Vancouver','America/Edmonton','America/Winnipeg','America/Halifax','America/St_Johns','America/New_York','America/Chicago','America/Denver','America/Los_Angeles','America/Phoenix'].map(zone=><option key={zone}>{zone}</option>)}</select><small>Confirm this with the driver before approval. Existing saved request time zones cannot be changed.</small></label>}
    {staff&&assessment&&<section className="leave-assessment"><h4>Assignment review</h4><p>{assessment.can_approve?'No overlapping active trip was found. A dispatcher must still review the request.':assessment.reason}</p>{assessment.conflicts?.map(trip=><p key={trip.id}>Trip {trip.reference||trip.id}: {trip.pickup_date||'Unknown'} → {trip.delivery_date||'Unknown'}</p>)}{assessment.truncated&&<p role="alert">Conflict results are incomplete. Approval is blocked.</p>}</section>}
    {staff&&canApprove&&['PENDING','APPROVED'].includes(row.status)&&<div className="leave-review"><label>Decision note<textarea maxLength={500} value={note} onChange={e=>setNote(e.target.value)} /></label><label className="leave-check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I reviewed the driver profile, dates, time zone and assigned work.</label><div className="leave-actions">{row.status==='PENDING'?<><button disabled={busy||!confirmed||note.trim().length<10||!assessment?.can_approve} onClick={()=>decide('APPROVED')}>Approve request</button><button disabled={busy||!confirmed||note.trim().length<10} onClick={()=>decide('DENIED')}>Deny request</button></>:<button disabled={busy||!confirmed||note.trim().length<10} onClick={()=>decide('CANCELLED')}>Withdraw approval</button>}</div></div>}
    {!staff&&row.status==='PENDING'&&<button disabled={busy} onClick={()=>decide('CANCELLED')}>Cancel pending request</button>}
    <h3>Decision history</h3><ol className="leave-history">{request.data.history.map(entry=><li key={entry.id}><strong>{entry.action} · revision {entry.version}</strong><small>{entry.created_at} UTC · User {entry.actor_user_id}</small><p>{entry.snapshot?.reviewer_notes||entry.snapshot?.notes||'Request recorded.'}</p></li>)}</ol>{!request.data.history.length&&<p>Legacy request: no versioned history is available.</p>}
  </>}</SidePanel>;
}
function LeaveForm({account,onChanged}) {
  const [form,setForm]=useState({request_type:'HOME_TIME',start_date:'',end_date:'',leave_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'',return_location:'',notes:''});
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const key=useRef(null);const update=(field,value)=>{key.current=null;setForm(f=>({...f,[field]:value}));setNotice('');};
  async function submit(e){e.preventDefault();setBusy(true);setError('');setNotice('');try{if(!key.current)key.current=crypto.randomUUID();await saveLeave('driver/time-off/request',account.account_id,{...form,request_id:key.current});setNotice('Request submitted for dispatcher review.');key.current=null;setForm(f=>({...f,start_date:'',end_date:'',notes:''}));onChanged();}catch(e){setError(message(e));}finally{setBusy(false);}}
  return <form className="leave-form" onSubmit={submit}><h2>Request time off</h2><p>Dates include the entire first and last day in the selected time zone. Medical details are not required.</p><fieldset disabled={busy}><div className="leave-form-grid"><label>Request type<select value={form.request_type} onChange={e=>update('request_type',e.target.value)}>{['HOME_TIME','VACATION','PERSONAL','SICK'].map(t=><option key={t}>{t}</option>)}</select></label>{['start_date','end_date'].map(field=><label key={field}>{field==='start_date'?'First day':'Last day'}<input required type="date" value={form[field]} onChange={e=>update(field,e.target.value)}/></label>)}<label>Time zone<input required value={form.leave_timezone} onChange={e=>update('leave_timezone',e.target.value)} placeholder="America/Toronto"/></label><label>Return location<input maxLength={200} value={form.return_location} onChange={e=>update('return_location',e.target.value)}/></label><label>Optional scheduling note<textarea maxLength={1000} value={form.notes} onChange={e=>update('notes',e.target.value)}/></label></div><button type="submit">{busy?'Submitting…':'Submit for review'}</button></fieldset>{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}</form>;
}
export function DriverLeaveContent({account,staff=false}) {
  const [status,setStatus]=useState('all'),[offset,setOffset]=useState(0),[refresh,setRefresh]=useState(0),[selected,setSelected]=useState(null),[anchor,setAnchor]=useState(dateKey());
  const base=staff?'dispatch':'driver';
  const context=usePlanningRequest('dispatch/time-off/context',{account_id:account.account_id},staff);
  const list=usePlanningRequest(`${base}/time-off`,{account_id:account.account_id,status,limit:25,offset},true,refresh);
  const rows=list.data?.requests||[],page=list.data?.page;
  const calendar=usePlanningRequest(`${base}/time-off`,{account_id:account.account_id,status:'APPROVED',from:anchor,to:addDays(anchor,6),limit:100,offset:0},true,refresh);
  const changed=()=>setRefresh(v=>v+1);
  return <div className="leave-workspace">{!staff&&<LeaveForm account={account} onChanged={changed}/>}
    <section className="leave-calendar"><header><h2>Approved time-off calendar</h2><label>Week beginning<input type="date" required value={anchor} onChange={e=>{if(e.target.value)setAnchor(e.target.value);}}/></label></header><RequestState request={calendar}/>{calendar.data&&<><p>Dates are shown as requested, in each request’s saved time zone. {calendar.data.page.returned} of {calendar.data.page.total} matching requests loaded.</p>{calendar.data.page.total>100&&<p role="alert">Calendar is incomplete. Use the request register to inspect additional records.</p>}<div className="leave-week">{Array.from({length:7},(_,i)=>addDays(anchor,i)).map(day=><article key={day}><h3>{day}</h3>{calendar.data.requests.filter(row=>row.start_date<=day&&row.end_date>=day).map(row=><button key={row.id} onClick={()=>setSelected(row.id)}>{row.driver_name||'Driver'}<small>{row.leave_timezone||'Zone unverified'}</small></button>)}</article>)}</div></>}</section>
    <div className="leave-toolbar"><h2>Request register</h2><label>Status<select value={status} onChange={e=>{setStatus(e.target.value);setOffset(0);}}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><button onClick={changed}>Refresh</button></div>
    <RecordInsights title="Time-off request analytics" getDate={row=>row.start_date} dateLabel="Requested leave starts by date" rows={rows} loading={list.loading} unavailable={!!list.error} secondaryLabel="Requested start month" getSecondary={row=>row.start_date?.slice(0,7)} scope="Current register page only, with the selected status filter. Counts are scheduling activity, not employee performance scores."/>
    <RequestState request={list} empty={!!list.data&&!rows.length}/>{!!rows.length&&<div className="leave-table-wrap"><table><caption>{page.returned} of {page.total} matching requests · page {Math.floor(offset/25)+1}</caption><thead><tr><th>Driver</th><th>Dates</th><th>Time zone</th><th>Status</th><th>Review</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{row.driver_name}</td><td>{row.start_date}<br/>{row.end_date}</td><td>{row.leave_timezone||'Review required'}</td><td>{row.status}</td><td><button onClick={()=>setSelected(row.id)}>View request</button></td></tr>)}</tbody></table></div>}
    <nav className="leave-actions" aria-label="Request pages"><button disabled={offset===0||list.loading} onClick={()=>setOffset(v=>Math.max(0,v-25))}>Previous</button><button disabled={!page||offset+page.returned>=page.total||list.loading} onClick={()=>setOffset(v=>v+25)}>Next</button></nav>
    {selected&&<LeaveDetail key={selected} account={account} id={selected} staff={staff} canApprove={context.data?.can_approve===true} onClose={()=>setSelected(null)} onChanged={changed}/>}
  </div>;
}
export default function DriverLeave({staff=false}) {
  const [accounts,setAccounts]=useState([]),[selected,setSelected]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState('');
  useEffect(()=>{const controller=new AbortController();setLoading(true);setAccounts([]);setSelected('');setError('');axios.get(`${BASE_URL}api/${staff?'work-items/accounts':'driver/time-off/accounts'}`,{withCredentials:true,params:staff?{domain:'leave'}:{},signal:controller.signal}).then(({data})=>{if(controller.signal.aborted)return;if(data?.status!==true||!Array.isArray(data.accounts))throw new Error('Company access could not be verified.');setAccounts(data.accounts);if(data.accounts.length===1)setSelected(String(data.accounts[0].account_id));}).catch(e=>{if(!controller.signal.aborted)setError(message(e));}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[staff]);
  const account=accounts.find(a=>String(a.account_id)===selected);
  return <main className={`content-wrapper planning-page ${staff?'':'driver-leave-page'}`}><div className="planning-inner"><header className="planning-hero"><div><p className="planning-eyebrow">ISOVIA / SCHEDULING</p><h1>{staff?'Driver time off & home time':'My time off & home time'}</h1><p>Requests, human review, calendar visibility and assignment protection.</p></div></header>{loading&&<p role="status">Loading company access…</p>}{error&&<p role="alert">{error}</p>}{!loading&&!error&&!accounts.length&&<p>No verified company access is configured for this work area.</p>}{!!accounts.length&&<label>Company<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select a company</option>{accounts.map(a=><option key={a.account_id} value={a.account_id}>{a.account_name}</option>)}</select></label>}{account&&<DriverLeaveContent key={`${staff}-${selected}`} account={account} staff={staff}/>}</div></main>;
}
