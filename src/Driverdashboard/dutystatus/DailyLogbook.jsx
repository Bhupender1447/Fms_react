import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { BASE_URL } from '../../config';
import DutyDayView from '../../admindashboard/eld/DutyDayView';
import '../../admindashboard/eld/eld-workspace.css';
import '../trips/trip-workflow.css';
const today = () => { const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export default function DailyLogbook() {
  const [date,setDate]=useState(today);const [account,setAccount]=useState('');const [accounts,setAccounts]=useState([]);const [accountsLoaded,setAccountsLoaded]=useState(false);const [connection,setConnection]=useState('');
  const [data,setData]=useState(null);const [error,setError]=useState('');const [refresh,setRefresh]=useState(0);const [busy,setBusy]=useState(false);const inFlight=useRef(false);
  useEffect(()=>{const controller=new AbortController();axios.get(`${BASE_URL}api/eld/accounts`,{withCredentials:true,signal:controller.signal}).then(({data:reply})=>{if(reply.status!=='success'||!Array.isArray(reply.accounts))throw new Error('Authorized company accounts are unavailable.');if(!controller.signal.aborted){setAccounts(reply.accounts);if(reply.accounts.length===1)setAccount(String(reply.accounts[0].account_id));}}).catch(failure=>{if(!controller.signal.aborted)setError(failure.response?.data?.message||failure.message);}).finally(()=>{if(!controller.signal.aborted)setAccountsLoaded(true);});return()=>controller.abort();},[]);
  useEffect(()=>{
    if(!accountsLoaded)return undefined;
    if(!accounts.length||(accounts.length>1&&!account)){setData(null);return undefined;}
    const controller=new AbortController();setData(null);setError('');
    axios.get(`${BASE_URL}api/driver/eld/logbook`,{params:{date,...(account?{account_id:account}:{}),...(connection==='driver_app'?{source:'driver_app'}:connection?{connection_id:connection}:{})},withCredentials:true,signal:controller.signal})
      .then(response=>{if(response.data.status!=='success')throw new Error(response.data.message);if(!controller.signal.aborted)setData(response.data);})
      .catch(failure=>{if(!controller.signal.aborted)setError(failure.response?.data?.message||failure.message);});
    return()=>controller.abort();
  },[date,account,accounts,accountsLoaded,connection,refresh]);
  useEffect(()=>{if(data&&!connection&&data.provider_options?.length===1)setConnection(String(data.provider_options[0].connection_id));},[data,connection]);
  const sync=async()=>{if(inFlight.current||!data)return;const options=data.provider_options||[];const source=connection||(options.length===1?options[0].connection_id:'');if(!source)return;inFlight.current=true;setBusy(true);setError('');try{const response=await axios.post(`${BASE_URL}api/driver/eld/sync`,{account_id:data.account_id,connection_id:source,date},{withCredentials:true});if(response.data.status!=='success')throw new Error(response.data.message||'Provider refresh failed.');setRefresh(value=>value+1);}catch(failure){setError(failure.response?.data?.message||failure.message);}finally{inFlight.current=false;setBusy(false);}};
  return <main id="driver-main" className="content-wrapper driver-dashboard"><div className="trip-workflow eld-workspace">
    <header className="workflow-top"><div><p>ELD & HOS / independent of your trips</p><h1>Daily logbook</h1><p>One duty day across all your assignments.</p></div><div className="workflow-actions"><Link className="driver-button driver-button-primary" to="/driver/eld-device">Open phone recorder</Link><label>Log date<input type="date" value={date} disabled={busy} max={today()} onChange={event=>setDate(event.target.value)}/></label></div></header>
    {accounts.length>1&&<label>Company account<select value={account} disabled={busy} onChange={event=>{setAccount(event.target.value);setConnection('');setData(null);setError('');}}><option value="">Choose your company</option>{accounts.map(row=><option key={row.account_id} value={row.account_id}>{row.account_name}</option>)}</select></label>}
    {accountsLoaded&&!accounts.length&&!error&&<div className="workflow-alert is-error" role="alert">No active company membership is linked to this driver login.</div>}
    {error&&<div className="workflow-alert is-error" role="alert">{error}</div>}
    {!data&&!error?<p role="status">Loading the daily logbook...</p>:data&&<>
      <div className="workflow-alert">{data.message}<p>HOS assessment: Not assessed. Provider records do not grant dispatch clearance.</p></div>
      <section className="workflow-card"><h2>{data.driver.name} / {date}</h2><dl className="workflow-facts">{[['Driver ID',data.driver.id],['Carrier',data.carrier||'Not configured'],['Home-terminal time zone',data.home_terminal_timezone||'Not configured'],['Rule set',data.rule_set||'Unverified'],['Source',data.source_status||'NOT_CONNECTED'],['Retrieved (UTC)',data.retrieved_at||'No source retrieval'],['Freshness',data.freshness||'No data']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {data.provider_options?.length>1&&<label>ELD evidence source<select value={connection} disabled={busy} onChange={event=>{setData(null);setConnection(event.target.value);}}><option value="">Choose a source</option>{data.provider_options.map(row=><option key={row.connection_id} value={row.connection_id}>{row.label || row.provider}</option>)}</select></label>}
      <button className="driver-button driver-button-light" disabled={busy||connection==='driver_app'||!data.policy_revision||!(connection||data.provider_options?.length===1)} onClick={sync}>{busy?'Refreshing source...':'Refresh provider records'}</button>
      {connection==='driver_app'&&<p>Driver App evidence is uploaded directly by your phone recorder. The live evidence panel below refreshes independently; it is not an official ELD log or HOS clearance.</p>}
      {data.issues?.length>0&&<p role="status">Source issues: {data.issues.join(', ')}</p>}</section>
      {data.source_mode==='DRIVER_APP'&&data.driver_app_source&&<section className="workflow-card"><h2>Driver App evidence</h2><div className="workflow-facts">{[
        ['Source quality',data.driver_app_source.source_quality||'Phone GPS and driver declarations'],
        ['Capture status',data.driver_app_source.status||'Unavailable'],
        ['Observed phone path',data.driver_app_source.period_metrics?.observed_path_miles==null?'Unavailable':`${data.driver_app_source.period_metrics.observed_path_miles} mi`],
        ['Covered capture',data.driver_app_source.period_metrics?.covered_minutes==null?'Unavailable':`${data.driver_app_source.period_metrics.covered_minutes} min`],
        ['Declared driving in covered capture',data.driver_app_source.period_metrics?.declared_driving_minutes==null?'Unavailable':`${data.driver_app_source.period_metrics.declared_driving_minutes} min`],
        ['Declared on-duty in covered capture',data.driver_app_source.period_metrics?.declared_on_duty_minutes==null?'Unavailable':`${data.driver_app_source.period_metrics.declared_on_duty_minutes} min`],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</div><p>{data.driver_app_source.coverage}</p></section>}
      <DutyDayView data={data}/>
      <section className="workflow-card"><h2>Certification & roadside inspection</h2><div className="workflow-actions"><button className="driver-button driver-button-light" disabled>Certify daily log</button><button className="driver-button driver-button-light" disabled>Roadside inspection / transfer</button></div><p>Complete duty changes, corrections, certification and roadside transfer in your official ELD provider.</p></section>
    </>}
  </div></main>;
}
