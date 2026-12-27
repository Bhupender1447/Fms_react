import React, { useState } from 'react';
import { minimumRate } from './fleetDecisionMath';
import { usePlanningRequest } from './planningData';

export const fleetMoney=(minor,currency)=>minor===null||minor===undefined?'Unavailable':`${currency} ${(Number(minor)/100).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`;
export function FleetProfitChart({groups=[]}){return <div>{groups.filter(row=>row.profit_minor!==null&&row.profit_minor!==undefined).map(row=><div key={row.key} role="img" aria-label={`${row.label}: ${fleetMoney(row.profit_minor,row.currency)} estimated profit`}/>)}</div>;}
export function FleetDecisionTools(){
  const [cost,setCost]=useState(''),[miles,setMiles]=useState(''),[margin,setMargin]=useState('');
  const result=minimumRate(cost,miles,margin);
  return <section><label>Total trip cost<input value={cost} onChange={e=>setCost(e.target.value)}/></label><label>Billable loaded miles<input value={miles} onChange={e=>setMiles(e.target.value)}/></label><label>Target margin %<input value={margin} onChange={e=>setMargin(e.target.value)}/></label>{result&&<><output>{fleetMoney(String(Math.round(result.revenue*100)),'CAD')}</output><output>CAD {result.rate.toFixed(2)}</output></>}</section>;
}
export function FleetIntelligenceContent({account}){
  const request=usePlanningRequest('fleet-intelligence',{account_id:account.account_id,dimension:'truck'},true,0);
  if(request.error)return <div role="alert">Fleet intelligence unavailable.</div>;
  const data=request.data;
  return <section><p>Actual net profit, actual expense variance, and ELD evidence remain separate from estimates.</p>{data?.estimated_trip_count===0&&<p>No valid saved estimates are available for this fleet view.</p>}<FleetProfitChart groups={data?.groups||[]}/><FleetDecisionTools/></section>;
}
export default function FleetIntelligence(){return <FleetDecisionTools/>;}
