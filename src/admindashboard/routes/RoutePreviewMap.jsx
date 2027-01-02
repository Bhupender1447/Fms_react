import React, {useEffect, useMemo} from 'react';
import {MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './route-preview-map.css';

export function previewPoint(point) {
  if (!point || [point.lat,point.lng].some(value=>value===null||value===undefined||value===''||typeof value==='boolean')) return null;
  const lat=Number(point.lat),lng=Number(point.lng);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?[lat,lng]:null;
}
function PreviewBounds({positions}) {
  const map=useMap();
  useEffect(()=>{
    map.invalidateSize();
    if(positions.length>1)map.fitBounds(positions,{padding:[28,28],maxZoom:14});
    else if(positions.length===1)map.setView(positions[0],12);
  },[map,positions]);
  useEffect(()=>{
    if(typeof ResizeObserver==='undefined')return undefined;
    const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());
    return()=>observer.disconnect();
  },[map]);
  return null;
}
export default function RoutePreviewMap({routePath=[],markers=[],provider='milemaker'}) {
  const path=useMemo(()=>routePath.map(previewPoint).filter(Boolean),[routePath]);
  const stops=useMemo(()=>markers.map(previewPoint).filter(Boolean),[markers]);
  const bounds=path.length>1?path:stops;
  return <div className="ifm-route-preview" aria-label="Route map preview">
    <MapContainer center={stops[0]||[43.71,-79.83]} zoom={4} scrollWheelZoom={false} preferCanvas className="ifm-route-preview-canvas">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19}/>
      <PreviewBounds positions={bounds}/>
      {path.length>1&&<Polyline positions={path} pathOptions={{color:provider==='milemaker'?'#188270':'#315fbc',weight:5}}/>}
      {stops.map((position,index)=><CircleMarker key={`${index}-${position.join(',')}`} center={position} radius={8} pathOptions={{color:'#fff',weight:2,fillColor:index===0?'#188270':index===stops.length-1?'#71539c':'#b6772f',fillOpacity:1}}><Tooltip permanent direction="top">{index===0?'A · Pickup':index===stops.length-1?'B · Delivery':`Stop ${index}`}</Tooltip></CircleMarker>)}
    </MapContainer>
    <p>{path.length>1?`${provider==='milemaker'?'MileMaker truck':'Google standard-vehicle'} road route · OpenStreetMap basemap.`:stops.length?'Stop locations only; road geometry has not loaded.':'Enter pickup and delivery, then calculate the route to display its road path and stops.'}</p>
  </div>;
}
