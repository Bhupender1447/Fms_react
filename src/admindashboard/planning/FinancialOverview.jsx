import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { dateKey, usePlanningRequest, validDateKey } from './planningData';
import MetricChart from '../../design-system/DataCharts';
import { RequestState } from './PlanningWorkspace';

export function invoiceMoney(value,currency){
  if(value===null||value===undefined)return 'Unavailable';
  try{const amount=window.BigInt(value),hundred=window.BigInt(100);return `${currency} ${(amount/hundred).toLocaleString()}.${(amount%hundred).toString().padStart(2,'0')}`;}catch{return 'Unavailable';}
}
export default function FinancialOverview({accountId,refresh}){
  const today=dateKey();const [from,setFrom]=useState(today.slice(0,8)+'01'),[to,setTo]=useState(today);
  const duration=(new Date(to+'T12:00:00Z')-new Date(from+'T12:00:00Z'))/86400000;
  const valid=validDateKey(from)&&validDateKey(to)&&duration>=0&&duration<=41;
  const request=usePlanningRequest('dashboard/financial',{account_id:accountId,from,to,day:to,timezone:'America/Toronto'},valid,refresh);
  return <section className="planning-panel"><div className="planning-section-title"><h2>Financial Overview</h2><Link to="/accounting">Open Accounting ↗</Link></div>
    <div className="planning-finance-period"><label>Financial period from<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Financial period to<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
    {!valid&&<p role="alert" className="planning-error">Choose an invoice period of up to 42 days.</p>}<RequestState request={request}/>
    {valid&&request.data&&<>{request.data.reason&&<p className="planning-note">{request.data.reason}</p>}{request.data.currencies?.map(row=><div className="planning-finance-currency" key={row.currency}><h3>{row.currency} · {row.invoice_count} saved invoices</h3><MetricChart title={`${row.currency} financial comparison`} unit={row.currency} scope="Selected saved financial period. Independent values; amounts are never combined across currencies." rows={['billed_minor','receivable_minor','trip_expenses_minor','profit_minor'].map((key,i)=>({label:['Issued invoice value','Outstanding receivables','Actual trip expenses','Trip profit / loss'][i],value:row[key]!==null&&row[key]!==undefined&&/^-?\d+$/.test(String(row[key]))&&Number.isSafeInteger(Number(row[key]))?Number(row[key])/100:null}))}/><dl className="planning-finance-values"><div><dt>Issued invoice value · incl. tax</dt><dd>{invoiceMoney(row.billed_minor,row.currency)}</dd></div><div><dt>Outstanding receivables</dt><dd>{invoiceMoney(row.receivable_minor,row.currency)}</dd></div><div><dt>Pending invoices</dt><dd>{row.pending_invoices}</dd></div><div><dt>Paid invoices</dt><dd>{row.paid_invoices}</dd></div><div><dt>Actual trip expenses</dt><dd>{invoiceMoney(row.trip_expenses_minor,row.currency)}</dd></div><div><dt>Trip profit / loss</dt><dd>{invoiceMoney(row.profit_minor,row.currency)}</dd></div></dl></div>)}<p className="planning-note">{request.data.basis}</p><p className="planning-note">{request.data.limitations}</p></>}
  </section>;
}
