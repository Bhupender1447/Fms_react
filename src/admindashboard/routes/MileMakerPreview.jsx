import React,{useEffect,useRef,useState} from 'react';
import axios from 'axios';
import {BASE_URL} from '../../config';
import './route-preview-map.css';
export default function MileMakerPreview({routePath=[],markers=[]}) {
  const frame=useRef(null),[config,setConfig]=useState(null),[error,setError]=useState(''),[ready,setReady]=useState(false);
  useEffect(()=>{const controller=new AbortController();axios.get(`${BASE_URL}api/maps/milemaker-display`,{withCredentials:true,signal:controller.signal}).then(({data})=>{if(!controller.signal.aborted){if(data?.status!==true)throw Error('MileMaker map connection could not be verified.');setConfig(data);}}).catch(()=>{if(!controller.signal.aborted)setError('MileMaker map connection unavailable. Check your session and company connection.');});return()=>controller.abort();},[]);
  useEffect(()=>{const receive=event=>{if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow)return;if(event.data?.type==='ifm-milemaker-ready')setReady(true);if(event.data?.type==='ifm-milemaker-error')setError('MileMaker map could not load. Check the map-display token and subscription.');};window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);},[]);
  useEffect(()=>{if(ready&&config?.configured&&config.access_token)frame.current?.contentWindow.postMessage({type:'ifm-milemaker-map',accessToken:config.access_token,routePath,markers},window.location.origin);},[ready,config,routePath,markers]);
  if(error)return <div className="ifm-milemaker-notice" role="alert">{error}</div>;
  if(!config)return <div className="ifm-milemaker-notice" role="status">Connecting MileMaker map…</div>;
  if(!config.configured)return <div className="ifm-milemaker-notice" role="status"><strong>MileMaker map display is not connected</strong><p>A MileMaker map-display access token is required. Routing and map-display access are separate.</p><small>You can select OpenStreetMap in Map display to keep using the existing preview.</small></div>;
  return <div className="ifm-route-preview"><iframe ref={frame} title="MileMaker map preview" src={`${process.env.PUBLIC_URL||''}/milemaker-map-preview.html`} style={{width:'100%',flex:'1 1 auto',minHeight:220,border:0}}/><p>MileMaker map display · selected road route and stop locations.</p></div>;
}
