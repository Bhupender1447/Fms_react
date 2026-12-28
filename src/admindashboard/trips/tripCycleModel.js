export const DISPATCH_DELIVERY_CYCLE=[
  ['CREATED','Created'],['ASSIGNED','Assigned'],['ARRIVED_PICKUP','Arrival / Loading'],['IN_TRANSIT','In transit'],['ARRIVED_DELIVERY','Arrived delivery'],['DOCUMENTS_RECEIVED','Documents'],['COMPLETED','Completed'],['INVOICE','Invoice unavailable'],['PAYMENT','Payment unavailable'],
];
const map={CREATED:0,ASSIGNED:1,ARRIVED_PICKUP:2,LOADED:2,IN_TRANSIT:3,ARRIVED_DELIVERY:4,DELIVERED:4,DOCUMENTS_RECEIVED:5,COMPLETED:6};
export function tripCycle(trip={}){
  const status=String(trip.status||'').toUpperCase(),dispatch=String(trip.dispatch_status||status).toUpperCase();
  const index=['CANCELLED','CANCELED'].includes(status)?null:(status==='COMPLETED'?6:(map[dispatch]??map[status]??null));
  const stages=DISPATCH_DELIVERY_CYCLE.map(([key,label],stageIndex)=>({key,label,state:index===null?'unavailable':stageIndex===index?'recorded':stageIndex<5&&stageIndex<index?'complete':stageIndex===7||stageIndex===8?'unavailable':'Not in this feed'}));
  if(index!==null&&index<5)stages[5].state='unconfirmed';
  if(index!==null&&index<6)stages[6].state='unavailable';
  if(status==='COMPLETED')stages[5].state='unconfirmed';
  return {index,paused:status==='PAUSED',label:index===null?(status==='CANCELLED'?'Cancelled':'Status unknown'):DISPATCH_DELIVERY_CYCLE[index][1],stages};
}
