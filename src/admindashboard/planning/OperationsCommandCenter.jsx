import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlanningRequest } from './planningData';
import { operationalExceptions } from './operationsExceptions';

export default function OperationsCommandCenter({account,day,refresh=0}){
  const [filter,setFilter]=useState('all');
  const request=usePlanningRequest('planner/trips',{account_id:account.account_id,limit:200,day},true,refresh);
  const podRequest=usePlanningRequest('planner/trips',{account_id:account.account_id,limit:200,day,filter:'missing_pod'},true,refresh);
  const rows=operationalExceptions(request.data?.events||[],podRequest.data?.events||[]);
  const visible=rows.filter(row=>filter==='all'||row.indicators?.includes(filter)||row.priority===filter);
  if(request.error)return <div role="alert">Exceptions are unavailable. <span>Coverage unavailable</span><span>Coverage unavailable</span><span>Coverage unavailable</span></div>;
  return <section><p>{(request.data?.page?.total||0)>200?'Partial coverage':`${rows.length} exceptions`}</p><label>Exception priority<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All</option><option value="urgent">Urgent</option><option value="review">Review</option><option value="missing_pod">Missing POD</option></select></label>{visible.length?visible.map(row=><article key={row.id}><strong>{row.title}</strong>{row.links?.assign&&<Link to={row.links.assign}>Review assignment</Link>}</article>):<p>No exceptions match these filters.</p>}</section>;
}
