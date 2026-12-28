/** Read-only officer action priorities, using already localized interface phrases. */
const count=value=>Number.isSafeInteger(value)&&value>=0?value:0;
const openTask=item=>item&&!['done','completed','cancelled'].includes(item.status);
const weekFinal=week=>['final','confirmed'].includes(week?.state);
export function buildOfficerActions({today,summary={},operations={},trains={},alerts=null,vs=null,donations=null}={}){
 const items=[];
 let order=0;
 const add=(priority,action,art,eyebrow,title,detail)=>{
  items.push({priority,order:order++,action,art,eyebrow,title,detail});
 };
 const reviews=count(summary.reviews);
 if(reviews)add(0,'review-open','vs','DATEN · PRÜFAUFTRÄGE',
  reviews+' offene Prüffälle','Unbestätigte Werte prüfen · nicht automatisch als Fehler gewertet');
 const tasks=(operations.tasks||[]).filter(openTask);
 const due=tasks.filter(t=>t.due_date&&t.due_date<=today);
 if(due.length)add(1,'tasks-open','tasks','Admin-Aufgaben',
  due.length+' · '+due[0].due_date,'Aufgaben öffnen');
 const unstaffed=(operations.absences||[]).filter(a=>a.start_date<=today&&a.end_date>=today&&!a.substitute_id);
 if(unstaffed.length)add(2,'absences-open','today','Abwesenheiten',
  String(unstaffed.length),'Abwesenheiten & Vertretung');
 const slot=(trains.calendar||[]).find(x=>x.date===today);
 if(slot&&(!slot.entry||slot.entry.status==='planned'||slot.unavailable_driver||slot.entry.linked===false)){
  const detail=slot.unavailable_driver?'Abwesend':!slot.entry?'Fahrer noch nicht eingetragen':
   slot.entry.linked===false?'Zuordnung nicht verifiziert':'Geplant';
  add(3,'train-today','season','ZUG · HEUTE',slot.type||'Tageszug',detail);
 }
 // Use already loaded VS/donation data only; do not add repeated D1 scans.
 const week=vs?.weeks?.[0];
 const vsAvailable=alerts?.vs && typeof alerts.vs.confirmed_repeated_low==='number';
 const flagged=vsAvailable?count(alerts.vs.confirmed_repeated_low):
  weekFinal(week)?(week.members||[]).filter(x=>x.repeatedLowDays===true&&count(x.failed)>0).length:0;
 if(flagged)add(4,'vs-open','vs','VS-Duell',flagged+' · '+(vsAvailable?alerts.vs.week:week.week),'Tagesziel');
 const donationWeek=donations?.weeks?.[0];
 const donationAvailable=alerts?.donations && typeof alerts.donations.confirmed_below==='number';
 const below=donationAvailable?count(alerts.donations.confirmed_below):
  donationWeek?.is_complete===true?(donationWeek.members||[]).filter(x=>x.status==='below'&&Number.isSafeInteger(x.points)).length:0;
 if(below)add(5,'donations-open','vs','Allianzspenden',below+' · '+(donationAvailable?alerts.donations.week:donationWeek.week),'Wochenauswertung');
 const soon=(operations.events||[]).filter(x=>x.event_date>=today&&x.event_date<=addDays(today,7)&&
  !['completed','cancelled','failed'].includes(x.outcome)).sort((a,b)=>a.event_date.localeCompare(b.event_date));
 const noLead=soon.find(x=>!x.lead_id);
 if(noLead)add(6,'event-planning','hero','Allianz-Events',
  ({marshall_guard:'Marshall Guard',zombie_siege:'Zombie Siege'}[noLead.event_type]||'Allianz-Event'),
  noLead.event_date+' · Noch ohne zuständigen R4/R5');
 if(!due.length&&tasks.length)add(7,'tasks-open','tasks','Offene Aufgaben',
  String(tasks.length),'Aufgaben öffnen');
 return items.sort((a,b)=>a.priority-b.priority||a.order-b.order).slice(0,5);
}
function addDays(day,days){
 const d=new Date(day+'T12:00:00Z');
 if(Number.isNaN(d.getTime()))return day;
 d.setUTCDate(d.getUTCDate()+days);
 return d.toISOString().slice(0,10);
}

export function officerPlan(ops,officer,day,history=[]){
 const roster=ops.members||[];
 const officers=roster.filter(m=>['R4','R5'].includes(m.rank)&&!['former','archived'].includes(m.status));
 const match=officers.filter(m=>officer?.member_id?m.id===officer.member_id:m.name===officer?.name&&m.rank===officer?.role);
 const id=match.length===1?match[0].id:null;
 const plus=n=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
 const weight={urgent:0,high:1,normal:2,low:3};
 const tasks=(ops.tasks||[]).filter(openTask).map(x=>{
  const priority=weight[x.priority]??2;
  const mine=!!id&&x.assignee_id===id,backup=!!id&&x.substitute_id===id;
  const due=!!x.due_date&&x.due_date<=day;
  return {...x,mine,backup,order:[due||priority===0?0:1,mine?0:backup?1:2,priority,x.due_date||'9999']};
 }).sort((a,b)=>a.order.join('|').localeCompare(b.order.join('|')));
 const duties=history.filter(h=>h.status!=='cancelled'&&h.slot===1);
 const selected=[];
 const conflicts=(ops.absences||[]).filter(a=>officers.some(m=>m.id===a.member_id)&&a.start_date<=plus(6)&&a.end_date>=day)
  .sort((a,b)=>a.start_date.localeCompare(b.start_date)).map(a=>{
   const from=a.start_date<day?day:a.start_date,until=a.end_date>plus(6)?plus(6):a.end_date;
   const overlap=(start,end)=>start<=until&&end>=from;
   const available=m=>m.id!==a.member_id&&m.rank==='R4'&&!selected.some(x=>x.id===m.id&&overlap(x.from,x.until))&&
    !(ops.absences||[]).some(b=>b.member_id===m.id&&overlap(b.start_date,b.end_date))&&
    !duties.some(h=>h.member_id===m.id&&overlap(h.date,h.date))&&
    !(ops.absences||[]).some(b=>b.substitute_id===m.id&&overlap(b.start_date,b.end_date));
   const load=m=>duties.filter(h=>h.member_id===m.id&&h.date>=plus(-27)&&h.date<=day).length;
   const existing=officers.find(m=>m.id===a.substitute_id);
   const blocked=existing&&(existing.id===a.member_id||(ops.absences||[]).some(b=>b.member_id===existing.id&&overlap(b.start_date,b.end_date)));
   const suggestion=existing&&!blocked?null:officers.filter(available).sort((a,b)=>load(a)-load(b)||a.name.localeCompare(b.name))[0];
   if(suggestion)selected.push({id:suggestion.id,from,until});
   return {...(a.id?{id:a.id}:{}),name:officers.find(m=>m.id===a.member_id).name,from,until,existing:existing?.name,blocked,suggestion:suggestion?.name};
  });
 return {id,tasks,conflicts};
}

export function visitChanges(storage,id,current){
 if(!id||!storage)return [];
 const key='rzsn.officer.totals.v1.'+id;
 try{
  const prev=JSON.parse(storage.getItem(key)||'{}')||{};
  const deltas=[];
  for(const [field,value] of Object.entries(current)){
   if(!Number.isSafeInteger(value)||value<0)continue;
   if(Number.isSafeInteger(prev[field])&&prev[field]!==value)deltas.push([field,value-prev[field]]);
   prev[field]=value;
  }
  storage.setItem(key,JSON.stringify(prev));
  return deltas;
 }catch{return []}
}

// One actionable row per concern. A missing response is never a measured zero.
export function officerPriorities({day,plan,summary,alerts,rides=[]}){
 const rows=[];
 const trip=rides.find(row=>row.issue);
 if(trip)rows.push({key:'train-today',label:trip.issue,context:day+' · T'+trip.slot,date:day,slot:trip.slot});
 const due=plan.tasks.filter(task=>task.id&&task.due_date&&task.due_date<=day&&(task.mine||task.backup))
   .sort((a,b)=>a.due_date.localeCompare(b.due_date))[0];
 if(due)rows.push({key:'tasks-open',label:'tasks',context:[due.due_date,due.title].filter(Boolean).join(' · '),record:due.id});
 const positive=n=>Number.isSafeInteger(n)&&n>0;
 if(positive(summary?.reviews))rows.push({key:'review-open',label:'reviews',context:summary.reviews});
 const cover=plan.conflicts.find(a=>!a.existing||a.blocked);
 if(cover)rows.push({key:'absences-open',label:'absence',context:cover.name+' · '+cover.from,record:cover.id});
 if(positive(alerts?.vs?.confirmed_repeated_low))
   rows.push({key:'vs-open',label:'vsLow',context:'VS · '+alerts.vs.confirmed_repeated_low,week:alerts.vs.week,category:'low'});
 if(positive(alerts?.donations?.confirmed_below))
   rows.push({key:'donations-open',label:'giftsLow',context:alerts.donations.confirmed_below,week:alerts.donations.week,category:'below'});
 return rows.slice(0,3);
}
