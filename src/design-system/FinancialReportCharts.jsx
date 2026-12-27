/* global BigInt */
import React from 'react';
import MetricChart from './DataCharts';

export function exactMinor(value){
  if((typeof value!=='string'&&typeof value!=='number')||!/^[-]?\d+(\.\d{1,2})?$/.test(String(value)))return null;
  const text=String(value),negative=text.startsWith('-'),[whole,fraction='']=(negative?text.slice(1):text).split('.');
  const result=(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')))*(negative?-1n:1n);
  return result>=-9007199254740991n&&result<=9007199254740991n?result:null;
}
export function financialGroups(rows,measures){
  const groups=new Map();let excluded=0;
  rows.forEach(row=>{const currency=row.currency;if(typeof currency!=='string'||!(/^[A-Z]{3}$/).test(currency)){excluded++;return;}if(!groups.has(currency))groups.set(currency,{currency,records:0,values:measures.map(()=>0n)});const group=groups.get(currency);group.records++;measures.forEach((measure,i)=>{const amount=exactMinor(row[measure.key]);group.values[i]=amount===null||group.values[i]===null?null:group.values[i]+amount;});});
  return {groups:[...groups.values()].map(group=>({...group,values:group.values.map(value=>value!==null&&value>=-9007199254740991n&&value<=9007199254740991n?Number(value)/100:null)})),excluded};
}
export default function FinancialReportCharts({rows=[],measures,title='Financial report comparison',scope,loading=false,unavailable=false}){
  if(loading||unavailable)return <section className="data-metric" aria-label={title}><h3>{title}</h3><p role="status">{loading?'Loading financial chart evidence…':'Financial charts unavailable until the report loads successfully.'}</p></section>;
  const result=financialGroups(rows,measures);
  return <div aria-label={title}>{result.groups.map(group=><MetricChart key={group.currency} title={`${group.currency} · ${title}`} unit={group.currency} scope={`${scope} ${group.records} loaded source rows. A missing or invalid amount makes that entire measure unavailable.`} rows={measures.map((measure,i)=>({label:measure.label,value:group.values[i]}))}/>)}{!result.groups.length&&<p>No currency-identified financial records are available for charts.</p>}{result.excluded>0&&<p>{result.excluded} rows excluded because their currency is missing or invalid.</p>}</div>;
}
