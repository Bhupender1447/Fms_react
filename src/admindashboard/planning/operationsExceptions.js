export function operationalExceptions(events=[],podSources=[]){
  const rows=[];
  const seen=new Set();
  events.forEach(event=>{
    const status=String(event.status||'').toUpperCase();
    if(['COMPLETED','COMPLETE','CANCELLED','CANCELED'].includes(status))return;
    const key=`${event.kind}:${event.id}`;
    const indicators=event.indicators||[];
    if(!indicators.length)return;
    if(seen.has(key))return; seen.add(key);
    rows.push({...event,id:key,priority:indicators.some(value=>value.startsWith('overdue'))?'urgent':'review',title:event.title||`${event.number||event.id} requires review`,appointment:event.delivery_at||null,links:event.links||{}});
  });
  podSources.forEach(event=>{
    const status=String(event.status||'').toUpperCase();
    if(['CANCELLED','CANCELED'].includes(status))return;
    const key=`${event.kind}:${event.id}:pod`;
    if(seen.has(key))return;seen.add(key);
    rows.push({...event,id:key,indicators:['missing_pod'],priority:'review',title:`${event.number||event.id} is missing POD`,to:event.links?.documents,links:event.links||{}});
  });
  return rows.sort((a,b)=>a.priority===b.priority?0:a.priority==='urgent'?-1:1);
}
