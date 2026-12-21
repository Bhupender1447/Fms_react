import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { BASE_URL } from '../../config';
import { errorMessage, usePlanningRequest } from './planningData';
import { RequestState, SidePanel } from './PlanningWorkspace';

export default function ReassignDriver({trip,driver,params,onClose,onSaved}){
  const [approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const gate=useRef(false),alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const assessment=usePlanningRequest('planner/availability',{account_id:params.account_id,from:params.from,to:params.to,day:params.day,timezone:params.timezone,trip_id:trip.id,driver_record_id:driver.id});
  const data=assessment.data;
  const save=async()=>{
    if(gate.current||!approved||!data?.can_assign)return;gate.current=true;setBusy(true);setError('');
    try{
      const {data:reply}=await axios.post(`${BASE_URL}api/dispatch/assign`,{tms_trip_id:data.trip_reference,driver_record_id:driver.id,expected_driver_version:data.driver_version,expected_assignment_id:data.assignment_id,confirm_reassignment:true,planner_reassignment:true,expected_schedule_version:data.schedule_version,schedule_timezone:params.timezone,acknowledge_schedule_zone:true},{withCredentials:true});
      if(reply?.status!==true||!reply.assignment_id)throw new Error(reply?.message||'The assignment was not confirmed.');
      if(alive.current)onSaved(driver);
    }catch(failure){if(alive.current)setError(errorMessage(failure));}finally{gate.current=false;if(alive.current)setBusy(false);}
  };
  return <SidePanel title="Review driver reassignment" onClose={()=>{if(!busy)onClose();}}><p><strong>{trip.number}</strong></p><p>Assign to <strong>{data?.driver_name || `${driver.fname} ${driver.lname}`}</strong>.</p><RequestState request={assessment}/>{data&&<><dl className="planning-facts"><div><dt>Truck</dt><dd>{data.truck||'Not recorded'}</dd></div><div><dt>Trailer</dt><dd>{data.trailer||'Not recorded'}</dd></div><div><dt>Pickup time zone</dt><dd>{data.pickup_timezone||params.timezone}</dd></div><div><dt>Delivery time zone</dt><dd>{data.delivery_timezone||params.timezone}</dd></div></dl><p className="planning-note">{data.basis}</p>{!data.can_assign&&<div className="planning-error" role="alert"><strong>This assignment needs review.</strong><ul>{data.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></div>}{data.conflicts?.map(conflict=><p key={conflict.trip_id}>Review {conflict.resources.join(', ')} schedule: <Link to={`/tripviewer/${encodeURIComponent(conflict.reference)}`}>{conflict.reference}</Link>{conflict.incomplete?' · dates incomplete':''}</p>)}{data.can_assign&&<label className="planning-confirm"><input type="checkbox" checked={approved} disabled={busy} onChange={event=>setApproved(event.target.checked)}/>I reviewed the driver, equipment, and appointments in {data.pickup_timezone||params.timezone} / {data.delivery_timezone||params.timezone}, and confirm this reassignment.</label>}<div className="planning-actions"><button type="button" className="planning-button" disabled={!data.can_assign||!approved||busy} onClick={save}>{busy?'Saving assignment…':'Confirm reassignment'}</button><button type="button" disabled={busy} onClick={onClose}>Cancel</button></div></>}{error&&<p className="planning-error" role="alert">{error} Refresh the planner before retrying if the assignment changed.</p>}</SidePanel>;
}
