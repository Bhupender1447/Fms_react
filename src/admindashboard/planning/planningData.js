import { useEffect, useState } from 'react';
import axios from 'axios';
import { BASE_URL } from '../../config';

export const dateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export const addDays = (key, n) => { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate()+n); return dateKey(d); };
export const validDateKey = key => typeof key==='string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(new Date(key+'T12:00:00').getTime()) && dateKey(new Date(key+'T12:00:00'))===key;
export function calendarRange(anchor, view) {
  const d = new Date(anchor+'T12:00:00');
  if (view==='month') { d.setDate(1); const start=addDays(dateKey(d), -(d.getDay()+6)%7); return {from:start,to:addDays(start,41)}; }
  if (view==='day') return {from:anchor,to:anchor};
  const start=addDays(anchor,-(d.getDay()+6)%7); return {from:start,to:addDays(start,6)};
}
export function spanInRange(event, from, to) {
  if (!event.pickup_date) return null;
  const end=event.delivery_date && event.delivery_date>=event.pickup_date ? event.delivery_date : event.pickup_date;
  if(event.pickup_date>to || end<from)return null;
  const start=event.pickup_date<from?from:event.pickup_date;
  const finish=end>to?to:end;
  const days=(a,b)=>Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/86400000);
  return {column:days(from,start)+1,span:days(start,finish)+1};
}
export const errorMessage = error => error.response?.status===401 ? 'Your session has ended. Please sign in again.' : error.response?.data?.message || error.message || 'Could not load planning records.';

// Sidebar, page and chart strip mount together. Share only their pending
// context request; never cache authorization responses across navigations.
const pendingContexts = new Map();
function subscribeContext() {
  const identity = localStorage.getItem('logindetail') || '';
  let entry = pendingContexts.get(identity);
  if (!entry) {
    const controller = new AbortController();
    entry = { controller, subscribers: 0 };
    entry.promise = axios.get(`${BASE_URL}api/planner/context`, { withCredentials: true, signal: controller.signal, timeout: 15000 })
      .finally(() => { if (pendingContexts.get(identity) === entry) pendingContexts.delete(identity); });
    pendingContexts.set(identity, entry);
  }
  entry.subscribers += 1;
  return { promise: entry.promise, release: () => {
    entry.subscribers -= 1;
    if (!entry.subscribers) {
      if (pendingContexts.get(identity) === entry) pendingContexts.delete(identity);
      entry.controller.abort();
    }
  } };
}

export function usePlanningContext() {
  const [accounts,setAccounts]=useState([]),[selected,setSelected]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  useEffect(()=>{const controller=new AbortController();
    const subscription = subscribeContext();
    subscription.promise.then(({data})=>{
      if(controller.signal.aborted)return;if(data?.status!==true || !Array.isArray(data.accounts))throw new Error('Invalid workspace response');
      setAccounts(data.accounts.map(account=>({...account,viewer_id:data.viewer_id})));if(data.accounts.length===1)setSelected(String(data.accounts[0].account_id));
    }).catch(e=>{if(!controller.signal.aborted)setError(errorMessage(e));}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>{controller.abort();subscription.release();};
  },[]);
  return {accounts,account:accounts.find(a=>String(a.account_id)===selected),setSelected,error,loading};
}
export function usePlanningRequest(path, params, enabled=true, refresh=0) {
  const [state,setState]=useState({loading:false,data:null,error:''});
  const signature=JSON.stringify(params);
  useEffect(()=>{
    if(!enabled){setState({loading:false,data:null,error:''});return;}
    const controller=new AbortController();setState({loading:true,data:null,error:''});
    axios.get(`${BASE_URL}api/${path}`,{params:JSON.parse(signature),withCredentials:true,signal:controller.signal}).then(({data})=>{
      if(controller.signal.aborted)return;
      if(data?.status!==true || String(data.account_id)!==String(JSON.parse(signature).account_id))throw new Error('The planning workspace could not be verified.');
      setState({loading:false,data,error:''});
    }).catch(e=>{if(!controller.signal.aborted)setState({loading:false,data:null,error:errorMessage(e)});});
    return()=>controller.abort();
  },[path,signature,enabled,refresh]);
  return state;
}
