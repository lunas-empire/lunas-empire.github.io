// Session-only index over the existing train manager, timetable and dice records.
// The only evidence for a ride is its effective status. A draft or a Dice win never counts.
import {TRAIN_START,addTrainDays,trainTheme,persistTrainVip} from './native-train-timetable.js';

export const VIP_TWO_START='2026-12-22';
const list=x=>Array.isArray(x)?x:[];
const slotOf=r=>r.slot===2?2:1;
const key=(date,slot)=>date+'#'+slot;
const text=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[\s\u200B-\u200D\uFEFF]+/gu,'');
export const validDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export const weekday=d=>(new Date(d+'T12:00Z').getUTCDay()+6)%7;
export const monday=d=>addTrainDays(d,-weekday(d));
export const dayGap=(start,end)=>validDay(start)&&validDay(end)?Math.round((Date.parse(end)-Date.parse(start))/86400000):null;
const eligible=m=>m?.status==='active'&&!m.blacklisted&&!['former','archived','blocked'].includes(m.lifecycle);
const away=(data,id,date)=>list(data.absences).some(a=>a.member_id===id&&a.start_date<=date&&date<=a.end_date);
const stamp=x=>Number.isSafeInteger(x)&&x>=0;
const sortDate=(a,b)=>b.date.localeCompare(a.date)||a.slot-b.slot;
export function trainLedger(data,dice,model,roster=[]){
 const names=new Map(),calendar=new Map(),rides=new Map(),vips=new Map(),wins=new Map(),duplicates=new Set();
 const reviews=new Map(list(model?.fairness).map(r=>[r.id,r.review]));
 const canDrive=new Set(list(data.members).map(x=>x.id));
 for(const group of [roster,data.members,model?.identityOptions,data.train_identities])for(const person of list(group)){
  if(!person?.id)continue;
  const before=names.get(person.id);
  const known={...before,...person};
  if(before?.blacklisted)known.blacklisted=true;
  if(['former','archived','blocked'].includes(before?.status))known.status=before.status;
  known.search=text([known.name,...list(known.aliases).filter(a=>a.verified===true||a.verified===1).map(a=>a.alias)].join('|'));
  names.set(known.id,known);
 }
 const remember=(map,code,item)=>{if(map.has(code))duplicates.add(code);else map.set(code,item)};
 const events=[],archive=[];
 // Preserve verified former spellings as archive groups, never as fabricated member IDs.
 const archivedByKey=new Map();
 function former(label,date){
  const k=String(label||'').trim().normalize('NFKC').toLowerCase();
  if(!k||!validDay(date))return;
  if(!archivedByKey.has(k)){
   const record={label,index:archive.length,dates:new Set()};
   archivedByKey.set(k,record);archive.push(record);
  }
  archivedByKey.get(k).dates.add(date);
  return archivedByKey.get(k);
 }
 for(const r of list(data.archivedFormerTrainDrivers))if(r.source==='historical_train')for(const date of list(r.dates))former(r.name,date);
 const add=(date,slot,kind,status,id,label,row)=>{
  if(!validDay(date))return;
  const person=id&&names.get(id);
  const name=label||person?.name||'';
  const original=String(row.original_name||name).trim().normalize('NFKC').toLowerCase();
  const group=kind==='driver'&&!id&&status==='completed'?
   row.former_archive?former(row.original_name||name,date):archivedByKey.get(original):null;
  const archiveIndex=group?.dates.has(date)?group.index:null;
  events.push({date,slot,kind,status,id,name,person,row,archiveIndex,search:text([name,person?.search,row.original_name,date].join('|'))});
 };
 for(const row of list(data.history)){
  if(!validDay(row.date))continue;
  const slot=slotOf(row);
  remember(rides,key(row.date,slot),row);
  add(row.date,slot,'driver',row.status,row.linked!==false?row.member_id:null,row.driver||row.original_name,row);
 }
 for(const row of list(data.calendar)){
  if(!validDay(row.date))continue;
  calendar.set(row.date,row);
  for(const [i,entry]of [row.entry,row.second].entries()){
   const k=key(row.date,i+1);
   if(!entry||rides.has(k))continue;
   rides.set(k,entry);
   add(row.date,i+1,'driver',entry.status,entry.linked!==false?entry.member_id:null,entry.driver,entry);
  }
 }
 for(const group of archive){
  group.dates=[...group.dates].sort().reverse();
  for(const date of group.dates){
   if(!events.some(x=>x.archiveIndex===group.index&&x.date===date)){
    add(date,1,'archive','completed',null,group.label,{});
    events.at(-1).archiveIndex=group.index;
   }
  }
 }
 for(const row of list(data.appointments)){
  if(row.status!=='appointed_not_completed'||!validDay(row.date))continue;
  // Appointment alone does not establish a slot or that a ride was made.
  const possible=[1,2].filter(slot=>row.member_id&&rides.get(key(row.date,slot))?.member_id===row.member_id);
  if(possible.length===1)continue;
  add(row.date,0,'record','unconfirmed',row.linked?row.member_id:null,row.name,row);
 }
 for(const row of list(data.vip_passengers)){
  const slot=slotOf(row),date=row.ride_date;
  if(!validDay(date))continue;
  remember(vips,key(date,slot),row);
  add(date,slot,'vip',row.vip_status,row.vip_member_id,row.vip_name,row);
 }
 for(const row of list(dice)){
  if(!validDay(row.ride_date))continue;
  wins.set(row.ride_date,row);
  add(row.ride_date,0,'dice','dice',row.winner_id,row.winner_name,row);
 }
 // Plans from the sheet are searchable, but never become additional completed rides.
 for(const day of list(model?.past))for(const [i,s]of day.slots.entries()){
  if(s.source&&!s.officerStatus&&!rides.has(key(day.date,i+1)))add(day.date,i+1,'sheet','planned',s.member?.id,s.source,s);
 }
 events.sort(sortDate);
 const byMember=new Map();
 for(const event of events)if(event.id){
  if(!byMember.has(event.id))byMember.set(event.id,[]);
  byMember.get(event.id).push(event);
 }
 function stats(id,date=data.today){
  const rows=byMember.get(id)||[];
  const actual=rows.filter(x=>x.date<=date&&x.kind==='driver'&&x.status==='completed'&&!duplicates.has(key(x.date,x.slot)));
  const vip=rows.filter(x=>x.date<=date&&x.kind==='vip'&&x.status==='selected'&&!duplicates.has(key(x.date,x.slot)));
  const last=actual[0]?.date||null;
  return {last,days:dayGap(last,date),rides:Array.isArray(data.history)?actual.length:null,
   vipCount:Array.isArray(data.vip_passengers)?vip.length:null,lastVip:vip[0]?.date||null,events:rows,
   review:reviews.get(id)};
 }
 const getName=(id,label)=>names.get(id)?.name||label||'';
 const days=new Map();
 function day(date){
  if(days.has(date))return days.get(date);
  const stored=calendar.get(date),projected=model?.upcoming?.find(x=>x.date===date)||model?.dayAt?.(date);
  const two=data.train_slots===2&&date>=TRAIN_START;
  const slots=(two?[1,2]:[1]).map(slot=>{
   const k=key(date,slot),row=rides.get(k),vip=vips.get(k),plan=projected?.slots[slot-1];
   const driver=row?.status!=='cancelled'?row:null;
   const driverId=driver?.linked!==false&&driver?.member_id||null;
   const passenger=vip?.vip_status==='selected'?vip.vip_member_id:null;
   const name=driver?.driver||driver?.original_name||getName(driverId);
   const VIP=getName(passenger,vip?.vip_name);
   const proposal=plan?.sheetName||(!plan?.officerStatus&&plan?.source)||'';
   const proposedId=plan?.sheetMemberId||(!plan?.officerStatus&&plan?.member?.id);
   const former=['former','archived'].includes(names.get(driverId)?.status)||!!(driver&&!driverId&&(driver.former_archive||archivedByKey.get(String(driver.original_name||name).trim().normalize('NFKC').toLowerCase())?.dates.includes(date)));
   const conflict=!!(duplicates.has(k)||driver?.linked===false&&!former||passenger&&(!eligible(names.get(passenger))&&date>=data.today||wins.get(date)?.winner_id===passenger)||
    date>=data.today&&plan?.warnings?.some(w=>!w.startsWith('Rotation differs')||
     (driverId||proposedId)!==(data.rotation?.coordinators?.[weekday(date)]||stored?.coordinator_id))||row&&driver&&driverId&&date>=data.today&&!eligible(names.get(driverId))||driverId&&away(data,driverId,date)||passenger&&away(data,passenger,date)||
    proposal&&(!proposedId||row?.status==='cancelled'||driverId&&proposedId!==driverId));
   const canVip=date>='2026-11-11'&&(slot===1||data.vip_slots===2&&date>=VIP_TWO_START);
   const rank=two?(weekday(date)===0?'R5':slot===1?'R4':'R3'):null;
   return {date,slot,rank,driverId,row,name,proposal,proposedId,plan,vip,passenger,VIP,conflict,canVip,former,
    status:row?.status||(proposal?'suggestion':'open'),duplicate:duplicates.has(k)};
  });
  for(const s of slots){
   if(s.passenger&&slots.some(p=>p.driverId===s.passenger||p.slot!==s.slot&&p.passenger===s.passenger))s.conflict=true;
   if(weekday(date)!==0&&s.driverId&&slots.some(p=>p.slot!==s.slot&&p.driverId===s.driverId))s.conflict=true;
  }
  const a=slots[0],coord=data.rotation?.coordinators?.[weekday(date)]??stored?.coordinator_id;
  const duty=getName(coord)||a.name||a.proposal||a.plan?.expected?.name||'';
  const estimate=!coord&&!a.name&&!!duty;
  const protocol=list(data.appointments).filter(x=>x.date===date&&x.status==='appointed_not_completed');
  const attestation=!a.row&&protocol.length===1&&protocol[0].linked&&protocol[0].member_id&&(!a.proposal||a.proposedId===protocol[0].member_id)&&
    [protocol[0].event_id,protocol[0].source_sha256].every(x=>/^[a-f0-9]{64}$/.test(x))&&date<=data.today&&
    !slots.some(s=>s.slot!==1&&s.driverId===protocol[0].member_id)?protocol[0]:null;
  const result={date,theme:date>=TRAIN_START?trainTheme(date):stored?.type||trainTheme(date),slots,stored,projected,duty,estimate,coord,attestation,dice:wins.get(date)};
  days.set(date,result);
  return result;
 }
 function candidates(date,slot,kind){
  const current=day(date),item=current.slots[slot-1];
  if(!item)return [];
  const isVip=kind==='vip',targetR3=!isVip&&item.rank==='R3';
  const source=targetR3?model?.choicesAt?.(date):null;
  const ranks=source?.recommendations?.items||[],pool=new Set(list(source?.eligible).map(m=>m.id));
  const result=[];
  for(const m of names.values()){
   if(!eligible(m)||!canDrive.has(m.id)&&!isVip)continue;
   if(isVip?date>=VIP_TWO_START&&m.rank!=='R3':item.rank&&item.rank!==m.rank)continue;
   const other=current.slots.some(s=>s.slot!==slot&&(isVip?s.passenger:s.driverId)===m.id);
   const blocked=away(data,m.id,date)?'away':
    other&&(isVip||item.rank!=='R5')?'conflict':
    current.slots.some(s=>(isVip?s.driverId:s.passenger)===m.id)?'conflict':
    current.dice?.winner_id===m.id&&(isVip||targetR3&&current.theme!=='Game Day')?'conflict':'';
   const prior=stats(m.id,date<data.today?date:data.today);
   const last=prior.events.find(x=>x.date<date&&x.kind==='driver'&&['assigned','planned','completed'].includes(x.status));
   const recent=targetR3&&last&&dayGap(last.date,date)<14;
   const reason=blocked||(!isVip&&recent?'cooldown':'');
   const rank=ranks.findIndex(r=>r.id===m.id);
   const onPlan=m.id===item.proposedId&&!!item.proposal&&!item.driverId&&!item.plan?.localOnly;
   const rotation=m.id===(item.proposedId||current.coord||item.plan?.expected?.id);
   const recommended=!reason&&data.rotation?.auto_suggest!==false&&Array.isArray(data.history)&&(isVip?prior.vipCount!==null:targetR3?
    source?.eligibilityVerified&&(onPlan||rank>=0&&pool.has(m.id)):rotation);
   const hint=source?.candidates?.items?.find(x=>x.id===m.id);
   result.push({...m,...prior,blocked,reason,recommended,recentDate:last?.date,order:recommended?(isVip?prior.vipCount:onPlan?-1:Math.max(rank,0)):Infinity,
    metric:ranks[rank]?.evidence||null,points:hint?.points,reference:source?.candidates?.provisional,rotation});
  }
  return result.sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||a.order-b.order||
   (isVip?a.lastVip||'':a.last||'').localeCompare(isVip?b.lastVip||'':b.last||'')||a.name.localeCompare(b.name));
 }
 return {names,events,archive,byMember,day,stats,candidates};
}


// The result of an edit is checked against the exact slot and the next revision.
// Never reissue a POST when its receipt or the verification read was lost.
export async function saveTrainChange({request,role,data,ledger,date,slot,kind,id,note,revision,live=()=>true}){
 if(!['R4','R5'].includes(role)||!validDay(date)||!live())throw Error('forbidden');
 const day=ledger.day(date),item=day.slots[slot-1],vip=kind==='vip';
 if(!item||item.duplicate||item.former||!Array.isArray(data.history)||data.summary_only||data.train_slots===2&&
    (date<'2026-01-01'||date>addTrainDays(data.today,365)))throw Error('conflict');
 const prior=vip?item.vip:item.row;
 const expected=prior?(vip?prior.vip_revision:prior.revision):0;
 if(!stamp(expected)||expected!==revision)throw Error('conflict');
 if(kind==='protocol'){
  const source=day.attestation;
  if(slot!==1||!source||source.member_id!==id)throw Error('conflict');
  const {event_id,source_sha256}=source;
  const receipt=await request('/api/train-assignments/confirm-protocol',{method:'POST',body:{event_id,source_sha256,completed:true}});
  if(!live()||receipt?.event_id!==event_id||receipt.source_sha256!==source_sha256||receipt.member_id!==id||receipt.date!==date||receipt.status!=='completed')throw Error('unverified');
  const fresh=await request('/api/train-manager?fresh=1');
  if(fresh.today!==data.today||!fresh.appointments?.some(x=>x.event_id===event_id&&x.status==='completed')||
    !fresh.history?.some(r=>r.date===date&&slotOf(r)===1&&r.status==='completed'&&r.member_id===id&&r.linked))throw Error('unverified');
  return fresh;
 }
 if(vip||kind==='driver'){
  if(id){
   const selected=ledger.candidates(date,slot,kind).find(m=>m.id===id);
   if(!selected||selected.blocked)throw Error('conflict');
  }
  if(vip){
   if(!item.canVip||!Array.isArray(data.vip_passengers)||(!id&&!item.passenger))throw Error('conflict');
   const freshRequest=(url,options)=>request(url==='/api/train-manager'?url+'?fresh=1':url,options);
   return persistTrainVip(freshRequest,date,slot,id||null,revision,data.today);
  }
  if(!id||item.status==='completed'||item.row?.linked===false)throw Error('conflict');
 }else if(!['cancel','attest'].includes(kind)||!id||id!==item.driverId||item.status==='completed'||kind==='attest'&&date>data.today)throw Error('conflict');
 const status=kind==='cancel'?'cancelled':kind==='attest'?'completed':'planned';
 const body={date,slot,member_id:id,status,note:String(note??item.row?.note??'').trim(),expected_revision:revision};
 if(body.note.length>300)throw Error('invalid');
 const receipt=await request('/api/train-assignments',{method:'POST',body});
 if(!live()||receipt?.ok!==true||receipt.date!==date||receipt.slot!==slot||receipt.member_id!==id||receipt.status!==status||receipt.revision!==revision+1)throw Error('unverified');
 const fresh=await request('/api/train-manager?fresh=1');
 const matching=list(fresh.history).filter(r=>r.date===date&&slotOf(r)===slot);
 const actual=matching[0];
 if(fresh.today!==data.today||matching.length!==1||actual.member_id!==id||actual.assignment_status!==status||
  actual.revision!==revision+1||!actual.linked||String(actual.note??'').trim()!==body.note||!(status==='completed'?['assigned','completed'].includes(actual.status):actual.status===status))throw Error('unverified');
 return fresh;
}
