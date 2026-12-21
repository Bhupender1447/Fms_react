import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';
export const DEFAULT_SECTIONS={operations:true,previews:true,calendar:true,finance:true};
export function useDashboardPreferences(account){
  const key=`ifm.dashboard.sections.${account.viewer_id||'local'}.${account.account_id}`;
  const [sections,setSections]=useState(()=>{try{const saved=JSON.parse(localStorage.getItem(key)||'null');return Object.fromEntries(Object.entries(DEFAULT_SECTIONS).map(([name,value])=>[name,typeof saved?.[name]==='boolean'?saved[name]:value]));}catch{return DEFAULT_SECTIONS;}});
  const [syncError,setSyncError]=useState('');
  const edited=useRef(false),saveQueue=useRef(Promise.resolve());
  useEffect(()=>{let active=true;
    axios.get(`${BASE_URL}api/dashboard/preferences`,{params:{account_id:account.account_id},withCredentials:true}).then(({data})=>{
      if(!active||edited.current||data?.status!==true||String(data.account_id)!==String(account.account_id)||!data.sections)return;
      const next=Object.fromEntries(Object.entries(DEFAULT_SECTIONS).map(([name,value])=>[name,typeof data.sections[name]==='boolean'?data.sections[name]:value]));
      setSections(next);try{localStorage.setItem(key,JSON.stringify(next));}catch{}setSyncError('');
    }).catch(failure=>{if(active)setSyncError(failure.response?.data?.message||'Dashboard layout is saved only in this browser.');});
    return()=>{active=false;};
  },[account.account_id,key]);
  const save=value=>{edited.current=true;setSections(value);setSyncError('');try{localStorage.setItem(key,JSON.stringify(value));}catch{}
    saveQueue.current=saveQueue.current.catch(()=>{}).then(()=>axios.post(`${BASE_URL}api/dashboard/preferences`,{sections:value},{params:{account_id:account.account_id},withCredentials:true})).then(({data})=>{if(data?.status!==true||String(data.account_id)!==String(account.account_id))throw new Error('Dashboard layout was not confirmed.');}).catch(failure=>setSyncError(failure.response?.data?.message||'Dashboard layout is saved only in this browser.'));
  };
  return {sections,save,syncError};
}
export default function DashboardPreferences({sections,onChange,syncError=''}){
  return <details className="planning-preferences"><summary>Customize dashboard</summary><fieldset><legend>Show dashboard sections</legend>{[['operations',"Operations & attention"],['previews','Planner previews'],['calendar','Operations Calendar'],['finance','Financial Overview']].map(([key,label])=><label key={key}><input type="checkbox" checked={sections[key]} onChange={e=>onChange({...sections,[key]:e.target.checked})}/>{label}</label>)}<button type="button" onClick={()=>onChange(DEFAULT_SECTIONS)}>Restore default layout</button><small>Saved for this login and company; this browser is used as an offline fallback.</small>{syncError&&<small role="alert" className="planning-error">{syncError}</small>}</fieldset></details>;
}
