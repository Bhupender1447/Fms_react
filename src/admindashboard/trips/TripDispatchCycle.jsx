import React from 'react';
import { tripCycle, DISPATCH_DELIVERY_CYCLE } from './tripCycleModel';

export default function TripDispatchCycle({trip,compact=false,onOpen}){
  const cycle=tripCycle(trip);
  if(compact)return <button onClick={event=>{event.stopPropagation();onOpen?.();}}>View cycle & map →</button>;
  return <section><h3>THE DISPATCH & DELIVERY CYCLE</h3><ol>{DISPATCH_DELIVERY_CYCLE.map(([key,label],index)=><li key={key} aria-current={cycle.index===index?'step':undefined}><strong>{label}</strong><small>{cycle.stages[index].state}</small></li>)}</ol></section>;
}
