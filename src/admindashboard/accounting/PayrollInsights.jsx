/* global BigInt */
import React from 'react';
import './payroll-insights.css';
import MetricChart from '../../design-system/DataCharts';

export const payrollMinor = value => {
  const text=String(value ?? '');
  if(!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole,fraction='']=text.split('.');const result=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
  return result<=9007199254740991n?result:null;
};
export const payrollAmount = minor => `${minor/100n}.${String(minor%100n).padStart(2,'0')}`;
export function payrollInsights(rows) {
  const groups={};const warnings=[];const seen=new Set();
  rows.forEach(row=>{
    if(row.payroll_warning){warnings.push(`${row.tms_trip_id}: ${row.payroll_warning}`);return;}
    if(seen.has(row.tms_trip_id))warnings.push(`${row.tms_trip_id}: duplicate trip`);seen.add(row.tms_trip_id);
    const currency=String(row.currency||'').toUpperCase();
    const values=['calculated_pay','additional_payment','deduction_amount','final_pay'].map(key=>payrollMinor(row[key]??0));
    if(!['CAD','USD'].includes(currency)||values.some(v=>v===null)){warnings.push(`${row.tms_trip_id}: invalid currency or amount`);return;}
    const [base,add,ded,net]=values;
    if(base+add<ded||base+add-ded!==net)warnings.push(`${row.tms_trip_id}: amount needs reconciliation`);
    if((add>0n||ded>0n)&&!String(row.adjustment_reason||'').trim())warnings.push(`${row.tms_trip_id}: explain the manual adjustment`);
    if(!groups[currency])groups[currency]={currency,base:0n,add:0n,ded:0n,net:0n,trips:0,drivers:new Set(),miles:0};
    const g=groups[currency];g.base+=base;g.add+=add;g.ded+=ded;g.net+=net;g.trips++;g.drivers.add(row.driver_record_id);
    if(Number.isFinite(Number(row.distance_miles))&&Number(row.distance_miles)>=0)g.miles+=Number(row.distance_miles);
  });
  return {groups:Object.values(groups),warnings,canFinalize:rows.length>0&&Object.keys(groups).length===1&&warnings.length===0};
}
export default function PayrollInsights({rows,previewCount,duplicateCount,runs}){
  const {groups,warnings}=payrollInsights(rows);
  const history={};(runs||[]).forEach(run=>{const amount=payrollMinor(run.final_payable);if(['CAD','USD'].includes(run.currency)&&amount!==null)history[run.currency]=(history[run.currency]||0n)+amount;});
  return <section className="payroll-insights" aria-label="Payroll analysis">
    <div className="payroll-insights-heading"><div><span>PAYROLL COMMAND CENTER</span><h3>Review • reconcile • finalize</h3><p>Trip-based gross driver pay, additions and deductions. Tax withholding and statutory payroll calculations are not included.</p></div><div><strong>{rows.length}</strong> selected of {previewCount} preview trips<br/>{duplicateCount} already recorded</div></div>
    <div className="payroll-insights-grid">{groups.map(g=><article key={g.currency}><h4>{g.currency} selected payroll</h4><strong className="payroll-insights-total">{g.currency} {payrollAmount(g.net)}</strong><dl>{[['Base earnings',g.base],['Additions',g.add],['Deductions',g.ded]].map(([label,amount])=><React.Fragment key={label}><dt>{label}</dt><dd>{payrollAmount(amount)}</dd></React.Fragment>)}</dl><p>{g.drivers.size} drivers · {g.trips} trips · {g.miles.toFixed(1)} recorded miles</p><div className="payroll-composition" role="img" aria-label={`${g.currency} earnings ${payrollAmount(g.base)}, additions ${payrollAmount(g.add)}, deductions ${payrollAmount(g.ded)}`}><span style={{flex:Number(g.base)||1}}/><span style={{flex:Number(g.add)}}/></div><small>Teal: base earnings · amber: additions. Deductions are listed separately.</small></article>)}</div>
    {groups.map(g=><MetricChart key={g.currency} title={`${g.currency} payroll comparison`} unit={g.currency} scope="Selected validated preview trips only. Deductions are shown separately from earnings; this is not tax or statutory payroll advice." rows={[['Base earnings',g.base],['Additions',g.add],['Deductions',g.ded],['Net payable',g.net]].map(([label,value])=>({label,value:value<=9007199254740991n?Number(value)/100:null}))}/>)}
    {!groups.length&&<p>Select drivers and preview trips to build a payroll review. No amounts are estimated from speed data.</p>}
    {groups.length>1&&<p role="alert">Multiple currencies selected. Finalize CAD and USD as separate payroll runs.</p>}
    {warnings.length>0&&<div role="alert"><strong>{warnings.length} review items</strong><ul>{warnings.slice(0,10).map((warning,i)=><li key={i}>{warning}</li>)}</ul></div>}
    <details><summary>Recorded run overview ({(runs||[]).length} loaded runs)</summary><p>Finalized amounts are records, not proof of bank payment.</p>{Object.entries(history).map(([currency,amount])=><p key={currency}>{currency} {payrollAmount(amount)} recorded finalized pay</p>)}</details>
  </section>;
}
