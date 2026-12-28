/** Two-train plan: private, read-only projection of the officer's Google Sheet.
 * No roster data or source URL is stored in this public repository.
 * Sheet assignments are NOT evidence of completed rides.
 */
import {rewardDays,compareRewards} from './officer-reward-fairness.js';
import {officerCopy} from './officer-copy.js';
import {MEMBER_TRAIN_GUIDE} from './train-guide.js';

export const TRAIN_START='2026-12-09';
const DAY=86400000;
const weekdays=['R5 Day',"Members' Day",'Donation King',"Members' Day",'Game Day','War Hero','VS Hero'];
const weekdaysShort=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const normalize=s=>String(s??'').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('en-US');
const dateMs=d=>Date.parse(d+'T00:00:00Z');
const iso=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dateMs(d))&&new Date(dateMs(d)).toISOString().slice(0,10)===d;
export const addTrainDays=(d,n)=>new Date(dateMs(d)+n*DAY).toISOString().slice(0,10);
const dow=d=>(new Date(dateMs(d)).getUTCDay()+6)%7;
export const trainTheme=d=>weekdays[dow(d)];
export function trainSheetExportUrl(source){
 const u=new URL(String(source).trim());
 const match=u.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]{20,150})(?:\/(?:edit|view|htmlview|export))?\/?$/);
 if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||u.port||u.username||u.password||!match)throw Error('Use a valid HTTPS Google Sheets link.');
 const gid=u.searchParams.get('gid')||new URLSearchParams(u.hash.slice(1)).get('gid');
 if(gid!==null&&!/^\d{1,12}$/.test(gid))throw Error('Invalid sheet tab ID.');
 const out=new URL('https://docs.google.com/spreadsheets/d/'+match[1]+'/export');
 out.searchParams.set('format','csv');
 if(gid!==null)out.searchParams.set('gid',gid);
 return out.href;
}
// The provisioning link lives in the URL fragment, not public source or HTTP requests.
export function trainSourceFromHash(hash){
 const h=String(hash||'');
 if(!h.startsWith('#admin-train?'))return '';
 const params=new URLSearchParams(h.slice('#admin-train?'.length));
 const source=params.get('sheet');
 if(!source||source.length>1024||params.getAll('sheet').length!==1)return '';
 try{return trainSheetExportUrl(source)}catch{return ''}
}
// Private setup links may contain proposed alias-to-canonical-name mappings.
 // They become local links only after officer confirmation and exact registry resolution.
export function trainLinksFromHash(hash){
 if(!trainSourceFromHash(hash))return [];
 const params=new URLSearchParams(String(hash).slice('#admin-train?'.length));
 const raw=params.get('links');
 if(!raw||raw.length>2000||params.getAll('links').length!==1)return [];
 try{
  const entries=JSON.parse(raw);
  if(!Array.isArray(entries)||entries.length>20)return [];
  if(!entries.every(x=>Array.isArray(x)&&x.length===2&&x.every(y=>typeof y==='string'&&y.trim()&&y.length<=160)))return [];
  if(new Set(entries.map(x=>normalize(x[0]))).size!==entries.length)return [];
  return entries;
 }catch{return []}
}
export function resolveSetupLinks(entries,members){
 const result=Object.create(null),issues=[];
 for(const [alias,name] of entries){
  const verifiedAlias=(m,v)=>(m.aliases||[]).some(a=>a&&normalize(a.alias)===normalize(v)&&(a.verified===true||a.verified===1||a.confirmed===true||a.confirmed===1)&&a.verified!==false&&a.verified!==0&&a.confirmed!==false&&a.confirmed!==0);
  const found=members.filter(m=>m.id&&(normalize(m.name)===normalize(name)||verifiedAlias(m,name)));
  const exact=members.filter(m=>normalize(m.name)===normalize(alias)||verifiedAlias(m,alias));
  if(found.length!==1||exact.some(m=>m.id!==found[0]?.id)){issues.push(alias);continue}
  result[normalize(alias)]=found[0].id;
 }
 return {links:result,issues};
}
export function parseTrainCsv(text){
 if(typeof text!=='string'||text.length>2_000_000)throw Error('Invalid or oversized CSV.');
 text=text.replace(/^\uFEFF/,'');
 const table=[];let row=[],cell='',quoted=false,closed=false;
 const finishCell=()=>{row.push(cell);cell='';closed=false};
 const finishRow=()=>{finishCell();table.push(row);row=[]};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else cell+=c;continue}
  if(c==='"'&&!cell&&!closed){quoted=true;continue}
  if(c===','){finishCell();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finishRow();continue}
  if(closed||c==='"')throw Error('Malformed CSV quoting.');
  cell+=c;
 }
 if(quoted)throw Error('Unclosed CSV field.');
 if(cell||row.length||closed)finishRow();
 const head=table.shift()?.map(normalize);
 if(!head||head[1]!=='date'||head[2]!=='train no. 1 (r4)'||head[3]!=='train no. 2 (r3)'||head[4]!=='notes')throw Error('Wrong tab or changed columns. Select Train Conductor Overview.');
 const result=[],seen=new Set();
 for(const r of table){
  if(!r.some(s=>s.trim()))continue;
  const [day,date,one='',two='',notes='']=r.map(s=>s.trim());
  if(!iso(date)||seen.has(date))throw Error('Invalid or duplicate date in source: '+String(date));
  if(day&&normalize(day)!==normalize(weekdaysShort[dow(date)]))throw Error('Weekday/date mismatch: '+date);
  if(one.length>160||two.length>160||notes.length>2000||r.slice(5).some(s=>s.trim()))throw Error('Unexpected cells: '+date);
  seen.add(date);result.push({date,one,two,notes});
 }
 if(!result.length)throw Error('No timetable rows received.');
 return result.sort((a,b)=>a.date.localeCompare(b.date));
}
export function buildTrainTimetable({rows,members=[],history=[],today,absences=[],aliasCoverageComplete=true,confirmedNames={},vsWeeks=[],donationWeeks=[],protocolEvents=[],protocolAvailable=false,vipHistory=null,diceResults=null,donationMinimum=null,trends=null,warObservations=[]}){
 if(!iso(today))throw Error('Invalid alliance date.');
 const ids=new Map(members.filter(m=>m.id).map(m=>[m.id,m]));
 const names=new Map(),compactNames=new Map();
 const compact=v=>normalize(v).replace(/[^\p{L}\p{N}\p{M}]/gu,'');
 const addKey=(map,key,id)=>{if(!key)return;if(!map.has(key))map.set(key,new Set());map.get(key).add(id)};
 function add(name,id){
  const k=normalize(name);if(!k||!ids.has(id))return;
  addKey(names,k,id);addKey(compactNames,compact(name),id);
 }
 for(const m of members){
  add(m.name,m.id);
  for(const a of m.aliases||[]){if(a&&typeof a==='object'&&(a.verified===true||a.verified===1||a.confirmed===true||a.confirmed===1)&&a.verified!==false&&a.verified!==0&&a.confirmed!==false&&a.confirmed!==0)add(a.alias,m.id)}
 }
 // Only explicit permanent-ID links from the existing train history may add
 // alternative spellings; never infer a member from substring or edit distance.
 for(const h of history)if(h.linked===true&&h.member_id&&h.original_name)add(h.original_name,h.member_id);
 const resolve=source=>{
  const key=normalize(source),found=names.get(key),shape=compact(source);
  const local=Object.hasOwn(confirmedNames,key)?confirmedNames[key]:null;
  const formatted=shape.length>=3?compactNames.get(shape):null;
  // Exact names and confirmed aliases win; a verified local decision may
  // disambiguate a collision but may never override an unambiguous exact ID.
  const selected=ids.has(local);
  const linked=found?.size===1?[...found][0]:found?.size>1?(selected&&found.has(local)?local:null):
   formatted?.size===1?[...formatted][0]:formatted?.size>1?(selected&&formatted.has(local)?local:null):selected?local:null;
  const member=linked?ids.get(linked):null;
  const suggestions=new Set([...(found||[]),...(formatted||[])]);
  if(!member&&shape.length>=3){
   const parts=normalize(source).split(/[^\p{L}\p{N}\p{M}]+/u).filter(x=>x.length>=3);
   for(const [k,values] of compactNames)
    if(k.startsWith(shape)||shape.startsWith(k)&&k.length>=3||parts.length>=2&&parts.every(x=>k.includes(x)))for(const id of values)suggestions.add(id);
  }
  return {source,member:member||null,localOnly:!!member&&selected&&linked===local&&found?.size!==1&&formatted?.size!==1,identity:!source?'open':member?'linked':found?.size>1||formatted?.size>1?'ambiguous':'unresolved',suggestions:[...suggestions].map(id=>ids.get(id)).filter(Boolean)};

 };
 const activeOfficers=members.filter(m=>m.rank==='R4'&&m.status==='active');
 const size=activeOfficers.length;
 // Keep the original anchor for short plans. A repeated new cycle supersedes it.
 const duties=rows.filter(r=>r.date>=TRAIN_START&&dow(r.date)!==0).sort((a,b)=>a.date.localeCompare(b.date))
  .map(r=>({date:r.date,...resolve(r.one)}));
 const complete=list=>size>0&&list.length===size&&list.every((x,i)=>x.member?.rank==='R4'&&x.member.status==='active'&&
  (!i||x.date===addTrainDays(list[i-1].date,dow(list[i-1].date)===6?2:1)))&&new Set(list.map(x=>x.member.id)).size===size;
 let anchors=duties.slice(0,size);
 if(anchors[0]?.date!==TRAIN_START||!complete(anchors))anchors=[];
 for(let i=0;size&&i+2*size<=duties.length&&duties[i].date<=today;i++){
  const cycle=duties.slice(i,i+size),repeat=duties.slice(i+size,i+size*2);
  if(complete(cycle)&&complete(repeat)&&repeat[0].date===addTrainDays(cycle.at(-1).date,dow(cycle.at(-1).date)===6?2:1)&&
    cycle.every((x,j)=>x.member.id===repeat[j].member.id))anchors=cycle;
 }
 if(!anchors.length&&size){
  const next=duties.filter(d=>d.date>=today).slice(0,size);
  if(complete(next))anchors=next;
 }
 const rotationValid=anchors.length>0;
 const plannedIds=new Set(duties.filter(d=>d.date>=today&&d.date<=addTrainDays(today,27)).map(d=>d.member?.id));
 const officersWithoutDuty=activeOfficers.filter(m=>!plannedIds.has(m.id));
 const r5s=members.filter(m=>m.rank==='R5'&&m.status==='active');
 function expected(date){
  if(dow(date)===0)return r5s.length===1?r5s[0]:null;
  if(!rotationValid||date<anchors[0].date)return null;
  let n=0;for(let d=anchors[0].date;d<date;d=addTrainDays(d,1))if(dow(d)!==0)n++;
  return anchors[n%anchors.length].member;
 }
 const mapped=rows.map(r=>({...r,slots:[resolve(r.one),resolve(r.two)]}));
 // Database assignments retain their slot and identity even if a sheet row
 // is missing. Legacy records without a slot refer to the first train.
 const byRow=new Map(mapped.map(r=>[r.date,r]));
 for(const h of history){
  const slot=[1,2].includes(h.slot)?h.slot:iso(h.date)&&h.date<TRAIN_START?1:null;
  if(!slot||!iso(h.date)||!h.linked||!ids.has(h.member_id)||!['planned','confirmed','assigned','completed','cancelled'].includes(h.status))continue;
  let row=byRow.get(h.date);
  if(!row){
   if(h.status==='cancelled')continue;
   row={date:h.date,one:'',two:'',notes:'',slots:[resolve(''),resolve('')]};
   mapped.push(row);byRow.set(h.date,row);
  }
  const old=row.slots[slot-1],member=ids.get(h.member_id);
  row.slots[slot-1]=h.status==='cancelled'?resolve(''):{...resolve(member.name),member,identity:'linked',localOnly:false,officerStatus:h.status,sheetName:old.source,sheetMemberId:old.member?.id||null};
 }
 mapped.sort((a,b)=>a.date.localeCompare(b.date));
 const plannedById=new Map();
 for(const r of mapped)for(const slot of r.slots){
  if(!slot.member)continue;
  if(!plannedById.has(slot.member.id))plannedById.set(slot.member.id,new Set());
  plannedById.get(slot.member.id).add(r.date);
 }
 const doneById=new Map();
 for(const h of history)if(h.status==='completed'&&h.linked===true&&h.member_id&&iso(h.date)){
  if(!doneById.has(h.member_id))doneById.set(h.member_id,new Set());
  doneById.get(h.member_id).add(h.date);
 }
 function previous(dates,date){
  return [...(dates||[])].filter(d=>d<date).sort().at(-1)||null;
 }
 function cooldown(date,id){
  const last=previous(doneById.get(id),date),assigned=previous(plannedById.get(id),date);
  const recent=d=>!!d&&(dateMs(date)-dateMs(d))/DAY<14;
  return {last,assigned,recordedRides:[...(doneById.get(id)||[])].filter(d=>d<date).length,knownAssignments:new Set([...(doneById.get(id)||[]),...(plannedById.get(id)||[])].filter(d=>d<date)).size,completedBlocked:recent(last),sheetBlocked:recent(assigned)};
 }
 const mappedByDate=new Map(mapped.map(r=>[r.date,r]));
 const appointments=protocolEvents.filter(p=>p.event==='train_leader_appointed'&&iso(String(p.game_timestamp||'').slice(0,10)));
 const byAppointmentDate=new Map();
 for(const p of appointments){
  const date=p.game_timestamp.slice(0,10);
  if(!byAppointmentDate.has(date))byAppointmentDate.set(date,[]);
  byAppointmentDate.get(date).push(p);
 }
 function enrich(date){
  const r=mappedByDate.get(date),monday=dow(date)===0,officer=expected(date);
  const slots=(r?.slots||[resolve(''),resolve('')]).map((s,i)=>{
   const warnings=[],member=s.member,role=monday?'R5':i===0?'R4':'R3';
   if(s.source&&!member)warnings.push(s.identity==='ambiguous'?'Ambiguous ID':'Unresolved ID');
   if(member&&date>=today&&(member.status!=='active'||member.rank!==role))warnings.push('Current rank/status differs from '+role);
   if(member&&date>=today&&absences.some(a=>a.member_id===member.id&&a.start_date<=date&&a.end_date>=date))warnings.push('Absent');
   if(i===1&&!monday&&member){
    const c=cooldown(date,member.id);
    if(c.completedBlocked)warnings.push('14-day recorded ride restriction: '+c.last);
    else if(c.sheetBlocked)warnings.push('Recent known assignment: '+c.assigned+' (not completion proof)');
    if(r?.slots[0].member?.id===member.id)warnings.push('Same conductor in both slots');
   }
   if((i===0||monday)&&member&&officer&&member.id!==officer.id)warnings.push('Rotation differs — verify swap');
   return {...s,role,warnings,expected:i===0||monday?officer:null};
  });
  const legacy=history.filter(h=>h.date===date&&h.status!=='cancelled');
  const conflicts=legacy.filter(h=>h.member_id&&slots.every(s=>s.member?.id!==h.member_id)&&slots.some(s=>s.source));
  const logs=(byAppointmentDate.get(date)||[]).map(p=>({
   timestamp:p.game_timestamp,name:ids.get(p.member_id)?.name||p.name||'Unknown',member_id:p.member_id||null,
   matchedSlots:slots.flatMap((s,i)=>p.member_id&&s.member?.id===p.member_id?[i+1]:[])
  }));
  return {date,theme:trainTheme(date),slots,vips:(vipHistory||[]).filter(v=>v.ride_date===date&&v.vip_status==='selected'&&v.vip_member_id).map(v=>({slot:v.slot,name:v.vip_name||ids.get(v.vip_member_id)?.name||'?'})),notes:r?.notes||'',hasSource:!!r,legacyConflicts:conflicts.length,logs};
 }
 const upcoming=Array.from({length:7},(_,i)=>enrich(addTrainDays(today,i)));
 const past=mapped.filter(r=>r.date<today).map(r=>enrich(r.date)).reverse();
 const rewards=rewardDays({history,vips:vipHistory,dice:diceResults,until:today});
 const sameDayVip=(id,date)=>vipHistory?.some(r=>r.ride_date===date&&r.vip_status==='selected'&&r.vip_member_id===id);
 const diceWin=(id,date)=>diceResults?.some(r=>r.ride_date===date&&r.winner_id===id);
 function eligibilityAt(date){
  const cutoff=addTrainDays(date,-14);
  const recentUnknown=mapped.some(r=>r.date<date&&r.date>cutoff&&r.slots.some(s=>s.source&&!s.member))||
   history.some(h=>h.status==='completed'&&h.date<date&&h.date>cutoff&&!h.member_id);
  const verified=aliasCoverageComplete&&!recentUnknown;
  const items=(verified&&dow(date)!==0?members:[]).filter(m=>m.rank==='R3'&&m.status==='active').map(m=>({...m,...cooldown(date,m.id),rewards:rewards(m.id)}))
   .filter(m=>!sameDayVip(m.id,date)&&(!diceWin(m.id,date)||trainTheme(date)==='Game Day')&&!m.completedBlocked&&!m.sheetBlocked&&!plannedById.get(m.id)?.has(date)&&!doneById.get(m.id)?.has(date)&&!absences.some(a=>a.member_id===m.id&&a.start_date<=date&&a.end_date>=date));
  return {verified,items};
 }
 const {verified:eligibilityVerified,items:eligible}=eligibilityAt(today);
 const reviewNames=new Map();
 for(const r of mapped.filter(r=>(r.date>=TRAIN_START||r.date>=addTrainDays(today,-14))&&r.date<=addTrainDays(today,21)))for(const slot of r.slots){
  if(slot.source&&(!slot.member||slot.localOnly)&&!reviewNames.has(normalize(slot.source)))reviewNames.set(normalize(slot.source),{source:slot.source,key:normalize(slot.source),suggestions:slot.suggestions,localId:slot.localOnly?slot.member.id:null});
 }
 const candidates=rankTrainCandidates({today,eligible,vsWeeks,donationWeeks,diceResults});
 const recommendations=recommendTrainCandidates({today,candidates,vsWeeks,donationWeeks,donationMinimum,trends,warObservations});
 const nextOpen=upcoming.slice(1).find(d=>d.hasSource&&dow(d.date)!==0&&!d.slots[1].source);
 let nextOpenRecommendation=null;
 if(nextOpen){
  const date=nextOpen.date,available=eligibilityAt(date);
  const ranking=rankTrainCandidates({today:date,eligible:available.items,vsWeeks,donationWeeks,diceResults});
  nextOpenRecommendation={date,eligibilityVerified:available.verified,candidates:ranking,recommendations:recommendTrainCandidates({today:date,candidates:ranking,vsWeeks,donationWeeks,donationMinimum,trends})};
 }

 const nextDuty=upcoming.slice(1).find(d=>dow(d.date)!==0);
 const nextSlot=nextDuty?.slots[0];
 const nextOfficer=nextSlot?.member?.rank==='R4'&&nextSlot.member.status==='active'?nextSlot.member:nextSlot?.source?null:nextSlot?.expected;
 const nextOfficerWarning=nextSlot?.warnings?.length?nextSlot.warnings.join(' · '):'';
 const vipOptions=rankTrainVips({members,absences,today,vipHistory,excludedIds:upcoming[0].slots.map(s=>s.member?.id).filter(Boolean)})
  .filter(m=>!diceWin(m.id,today)).map(m=>({...m,rewards:rewards(m.id)}))
  .sort((a,b)=>(a.vipCount??0)-(b.vipCount??0)||compareRewards(a,b));
 const coverage=Array.isArray(vipHistory);
 const unserved=members.filter(m=>m.status==='active'&&m.rank==='R3'&&!cooldown(today,m.id).knownAssignments&&!plannedById.get(m.id)?.has(today)&&!doneById.get(m.id)?.has(today)).map(m=>({...m,planned:false})).sort((a,b)=>a.name.localeCompare(b.name));
 const dutyDates=Array.from({length:56},(_,i)=>{
  const date=addTrainDays(today,i),slot=enrich(date).slots[0];
  return {date,source:slot.source,member:slot.member||(!slot.source?slot.expected:null),saved:!!slot.officerStatus,estimated:!slot.source};
 });
 const fairness=rankTrainVips({members,today,vipHistory}).map(m=>{
  const stats=cooldown(addTrainDays(today,1),m.id);
  return {...m,...stats,rewards:rewards(m.id),available:eligible.some(x=>x.id===m.id),review:trainReview({...m,...stats},today,vsWeeks,donationWeeks,donationMinimum)};
 });
 return {fairness,dutyDates,absent:absences,activeOfficers,officersWithoutDuty,leader:r5s.length===1?r5s[0]:null,unserved,upcoming,past,month:mapped.filter(r=>r.date.slice(0,7)===today.slice(0,7)).sort((a,b)=>a.date.localeCompare(b.date)).map(r=>enrich(r.date)),vipCoverage:coverage,eligibilityVerified,rotation:rotationValid?anchors.map(a=>a.member):[],eligible,candidates,recommendations,nextOpenRecommendation,warObservations:validWarObservations(warObservations,today,eligible),protocolAvailable,
  nextOfficer:nextOfficer||null,nextOfficerWarning,nextDutyDate:nextDuty?.date||null,vipOptions,identityReviews:[...reviewNames.values()],identityOptions:[...ids.values()].sort((a,b)=>a.name.localeCompare(b.name)),sourceCount:rows.length,
  unresolved:mapped.filter(r=>r.date>=TRAIN_START&&r.date<=addTrainDays(today,21)).flatMap(r=>r.slots).filter(s=>s.source&&!s.member).length};
}
export function rankTrainVips({members=[],absences=[],today,vipHistory=null,excludedIds=[]}){
 const dates=new Map();
 for(const row of vipHistory||[]){
  if(row.vip_status!=='selected'||!row.vip_member_id||!iso(row.ride_date)||row.ride_date>=today)continue;
  if(!dates.has(row.vip_member_id))dates.set(row.vip_member_id,new Set());
  dates.get(row.vip_member_id).add(row.ride_date);
 }
 return members.filter(m=>m.rank==='R3'&&m.status==='active'&&!excludedIds.includes(m.id)&&!absences.some(a=>a.member_id===m.id&&a.start_date<=today&&a.end_date>=today)).map(m=>{
  const recorded=[...(dates.get(m.id)||[])].sort();
  return {...m,vipCount:Array.isArray(vipHistory)?recorded.length:null,lastVip:recorded.at(-1)||null};
 }).sort((a,b)=>(a.vipCount??0)-(b.vipCount??0)||(a.lastVip||'').localeCompare(b.lastVip||'')||a.name.localeCompare(b.name));
}
export function candidateReason(candidate,ranking,recommendation=null){
 if(!candidate)return '';
 if(ranking?.kind==='game')return 'winning the recorded Dice Game';
 if(ranking?.theme==='War Hero'&&recommendation?.id===candidate.id){
  const observation=recommendation.evidence?.warObservation;
  return observation?observation.note:'';
 }
 if(ranking?.kind==='manual'&&ranking.theme==="Members' Day"&&recommendation?.id===candidate.id){
  const e=recommendation.evidence||{},facts=[];
  if(e.goalDays===6)facts.push('achieving all 6 VS daily goals in '+e.vsWeek);
  if(e.donationGoal===true)facts.push('your '+e.donations.toLocaleString('en-US')+' verified tech donations in '+e.donationWeek);
  return facts.join(' and ');
 }
 if(ranking?.kind!=='ranked'||ranking.provisional)return '';
 if(!Number.isSafeInteger(candidate.points)||candidate.points<0)return '';
 const points=candidate.points.toLocaleString('en-US');
 return ranking.theme==='VS Hero'?'your '+points+' verified VS points in '+ranking.sourceWeek:
 ranking.theme==='Donation King'?'your '+points+' verified alliance tech donations in '+ranking.sourceWeek:'';
}
export function trainHandover({next='',date='',checked=[],total=6,name='',vipNames=[],notes=''}={}){
 if(!next)return '';
 return '@'+next+' you are next'+(date?' ('+date+')':'')+'! '+checked.length+'/'+total+' R4 tasks checked locally.'+
 (name?' Member train draft: '+name+'.':'')+(vipNames.filter(Boolean).length?' VIP draft: '+vipNames.filter(Boolean).join(' / ')+'.':'')+
 (notes.trim()?' Notes: '+notes.trim():'')+' Please check the sheet and confirm in game.';
}
export function trainIsoWeek(date){
 if(!iso(date))throw Error('Invalid date');
 const d=new Date(dateMs(date));d.setUTCDate(d.getUTCDate()+3-((d.getUTCDay()+6)%7));
 const year=d.getUTCFullYear(),first=new Date(Date.UTC(year,0,1));
 return year+'-W'+String(Math.ceil(((d-first)/DAY+1)/7)).padStart(2,'0');
}
function vsTotal(p){
 const days=p.days||[];
 if(p.weekly_points_complete===false||days.length!==6||new Set(days.map(d=>d.weekday)).size!==6||
   !days.every(d=>Number.isInteger(d.weekday)&&d.weekday>=0&&d.weekday<6&&d.verified===true&&Number.isSafeInteger(d.points)&&d.points>=0))return null;
 const sum=days.reduce((a,d)=>a+d.points,0);
 return Number.isSafeInteger(sum)?sum:null;
}
export function rankTrainCandidates({today,eligible=[],vsWeeks=[],donationWeeks=[],diceResults=null}){
 const theme=trainTheme(today),week=trainIsoWeek(today);
 const base=[...eligible].sort((a,b)=>waitingSince(a).localeCompare(waitingSince(b))||(a.knownAssignments??a.recordedRides??0)-(b.knownAssignments??b.recordedRides??0)||a.name.localeCompare(b.name));
 if(theme==='Game Day'){
  const results=Array.isArray(diceResults)?diceResults.filter(r=>r.ride_date===today):[];
  if(results.length>1)return {theme,week,kind:'unavailable',items:[],reason:'Conflicting game results; check the recorded winner.'};
  if(results.length===1){
   const winner=base.find(m=>m.id===results[0].winner_id);
   return winner?{theme,week,kind:'game',items:[winner]}:{theme,week,kind:'unavailable',items:[],reason:'Recorded game winner is not cleared for Train 2. Check rank, availability and cooldown.'};
  }
  return {theme,week,kind:'manual',items:base,reason:'No game winner confirmed for this date. Check whether a game took place before choosing a Members Day candidate.'};
 }
 if(theme!=='Donation King'&&theme!=='VS Hero')return {theme,week,kind:'manual',items:base};
 const vs=theme==='VS Hero',weeks=vs?vsWeeks:donationWeeks;
 // VS Hero is this week, never silently substitute last week. Wednesday may
 // only have the previous Sunday's capture: label it as a reference, not live.
 const source=vs?weeks.find(w=>w.week===week):[...weeks].filter(w=>w.week<=week&&w.is_complete===true).sort((a,b)=>b.week.localeCompare(a.week))[0];
 if(!source)return {theme,week,kind:'unavailable',items:[],reason:'No verified ranking for the required week.'};
 const persons=(source.members||[]).filter(p=>p.former!==true);
 const ids=new Set(),ranks=[];let unknown=0;
 for(const p of persons){
  const points=vs?vsTotal(p):Number.isSafeInteger(p.points)&&p.points>=0?p.points:null;
  if(!p.id||ids.has(p.id)||points===null){unknown++;continue;}
  ids.add(p.id);ranks.push({id:p.id,points});
 }
 unknown+=vs?(source.missingMembers||[]).filter(p=>p.former!==true).length:0;
 if(vs&&Number.isInteger(source.scopeMembers)&&source.scopeMembers!==(source.members||[]).length+(source.missingMembers||[]).length)unknown++;
 if(vs&&Number.isInteger(source.unresolvedPlayerDays)&&source.unresolvedPlayerDays>0)unknown+=source.unresolvedPlayerDays;
 if(!vs&&Number.isInteger(source.active)&&source.active!==persons.length)unknown++;
 if(!vs&&Number.isInteger(source.unknown)&&source.unknown>0)unknown+=source.unknown;
 const sourceWeek=source.week,provisional=vs?source.state!=='final':sourceWeek!==week;
 // Incomplete rankings cannot establish actual alliance-wide top 20.
 if(!ranks.length||unknown>0||(!vs&&source.is_complete!==true))return {theme,week,sourceWeek,kind:'unavailable',items:[],reason:'Ranking is incomplete; check the in-game list.',unknown};
 ranks.sort((a,b)=>b.points-a.points||a.id.localeCompare(b.id));
 const top=new Map();let rank=0,previous=null;
 ranks.forEach((p,i)=>{if(p.points!==previous){rank=i+1;previous=p.points;}if(rank<=20)top.set(p.id,{rank,points:p.points});});
 return {theme,week,sourceWeek,provisional,kind:'ranked',items:base.filter(m=>top.has(m.id)).map(m=>({...m,...top.get(m.id),memberRank:m.rank})).sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name))};
}
// Recommendations never enlarge the eligible pool or turn a sheet plan into a ride.
function waitingSince(m){return [m.last,m.assigned].filter(iso).sort().at(-1)||'';}
function fairnessOrder(a,b){return waitingSince(a).localeCompare(waitingSince(b))||(a.knownAssignments??a.recordedRides??0)-(b.knownAssignments??b.recordedRides??0);}
function uniqueMember(week,id){
 const found=(week?.members||[]).filter(p=>p.id===id&&p.former!==true);
 return found.length===1?found[0]:null;
}
// Week-over-week cumulative kills are a proxy, never proof of a particular battle.
export function warKillEvidence(today,trends){
 const result=new Map(),latestWeek=trainIsoWeek(addTrainDays(today,-7)),priorWeek=trainIsoWeek(addTrainDays(today,-14));
 const snapshots=trends?.weeks||[],latest=snapshots.filter(w=>w.week===latestWeek),prior=snapshots.filter(w=>w.week===priorWeek);
 if(latest.length!==1||prior.length!==1)return result;
 const a=prior[0],b=latest[0],from=String(a.captured_at||'').slice(0,10),to=String(b.captured_at||'').slice(0,10);
 if(!iso(from)||!iso(to)||trainIsoWeek(from)!==priorWeek||trainIsoWeek(to)!==latestWeek||to>=today)return result;
 const days=(dateMs(to)-dateMs(from))/DAY;
 if(days<6||days>8)return result;
 for(const p of b.members||[]){
  if(!p.id||p.former===true||!Number.isSafeInteger(p.kills)||p.kills<0)continue;
  const before=uniqueMember(a,p.id),after=uniqueMember(b,p.id);
  if(!before||!after||!Number.isSafeInteger(before.kills)||before.kills<0||after.kills<before.kills)continue;
  result.set(p.id,{gain:after.kills-before.kills,from,to,week:latestWeek});
 }
 return result;
}
const warKinds={attack:'Attack participation',defense:'Defense / reinforcement',support:'Battlefield support',coordination:'War coordination'};
export function validWarObservations(rows,today,eligible){
 if(trainTheme(today)!=='War Hero'||!Array.isArray(rows))return [];
 const ids=new Set(eligible.map(m=>m.id)),seen=new Set(),out=[];
 for(const row of rows){
  if(!row||row.date!==today||!ids.has(row.memberId)||!Object.hasOwn(warKinds,row.kind)||typeof row.note!=='string'||!row.note.trim()||row.note.trim().length>240||seen.has(row.memberId))continue;
  seen.add(row.memberId);out.push({date:today,memberId:row.memberId,kind:row.kind,note:row.note.trim()});
 }
 return out;
}
export function applyWarObservation(model,observations){
 const date=model.upcoming[0].date,valid=validWarObservations(observations,date,model.eligible);
 const r=model.recommendations;
 if(trainTheme(date)!=='War Hero'||!r?.allItems)return model;
 const byId=new Map(valid.map(x=>[x.memberId,x]));
 const items=r.allItems.map(m=>({...m,evidence:{...m.evidence,warObservation:byId.get(m.id)||null}})).sort(warOrder);
 return {...model,warObservations:valid,recommendations:{...r,mode:valid.length?'war-observed':items.some(m=>m.evidence.killGain!==null)?'war-proxy':'war-review',allItems:items,items:items.slice(0,5)}};
}
function warOrder(a,b){
 const ae=a.evidence,be=b.evidence;
 const observed=Number(!!be.warObservation)-Number(!!ae.warObservation);
 if(observed)return observed;
 // Once a direct contribution is recorded, fairness takes priority over proxy metrics.
 if(ae.warObservation&&be.warObservation)return fairnessOrder(a,b)||a.name.localeCompare(b.name);
 const positive=Number(be.killGain>0)-Number(ae.killGain>0);
 if(positive)return positive;
 if(ae.killGain>0&&be.killGain>0&&ae.killGain!==be.killGain)return be.killGain-ae.killGain;
 return fairnessOrder(a,b)||a.name.localeCompare(b.name);
}

export function trainReview(m,today,weeks,donations,minimum){
 const totals=[],goals=[],tech=[];
 for(let i=1;i<=4;i++){
  const week=trainIsoWeek(addTrainDays(today,-7*i));
  const person=uniqueMember(weeks.find(w=>w.week===week&&w.state==='final'),m.id);
  const sum=person?vsTotal(person):null;
  totals.push(sum);
  if(sum!==null)goals.push(person.days.filter(d=>d.points>=3600000).length);
  const value=uniqueMember(donations.find(w=>w.week===week&&w.is_complete===true),m.id)?.points;
  if(Number.isSafeInteger(value)&&value>=0&&minimum>0)tech.push(Math.min(1,value/minimum));
 }
 const wait=waitingSince(m),days=wait?Math.max(0,(dateMs(today)-dateMs(wait))/DAY):null;
 const trend=totals[0]!==null&&totals[1]>0?totals[0]/totals[1]-1:null;
 const parts=[[25,days===null?null:Math.min(1,days/60)],[20,1/(1+(m.knownAssignments??m.recordedRides))],
  [20,goals.length?goals.reduce((a,b)=>a+b,0)/(6*goals.length):null],
  [15,tech.length?tech.reduce((a,b)=>a+b,0)/tech.length:null],
  [10,trend===null?null:Math.min(1,Math.max(0,.5+trend))]];
 const known=parts.filter(([,v])=>Number.isFinite(v)),weight=known.reduce((n,[w])=>n+w,0);
 return {days,trend,weeks:goals.length,hits:goals.reduce((a,b)=>a+b,0),weight,score:weight?Math.round(100*known.reduce((n,[w,v])=>n+w*v,0)/weight):null};
}
export function trainDutyPlan(model,start,order,swaps={}){
 if(!iso(start)||!order.length||new Set(order).size!==order.length)return [];
 let i=0;
 return Array.from({length:28},(_,n)=>{
  const date=addTrainDays(start,n),fixed=model.dutyDates.find(d=>d.date===date);
  const next=dow(date)===0?model.leader:order[i++%order.length];
  const locked=!!fixed?.saved||dow(date)===0;
  const person=locked?(fixed?.member||(!fixed?.source&&next)):swaps[date]||next;
  return {date,person,locked,source:fixed?.source,absent:!!person&&model.absent.some(a=>a.member_id===person.id&&a.start_date<=date&&a.end_date>=date)};
 });
}
export function dutyIcs(dates,alarm=false){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//RZSN//Train//EN'];
 for(const date of dates.filter(iso)){
  const day=date.replaceAll('-','');
  lines.push('BEGIN:VEVENT','UID:train-'+day+'@rzsn-home.github.io','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;VALUE=DATE:'+day,'DTEND;VALUE=DATE:'+addTrainDays(date,1).replaceAll('-',''),'SUMMARY:RZSN Train - '+trainTheme(date));
  if(alarm)lines.push('BEGIN:VALARM','TRIGGER:-PT6H','ACTION:DISPLAY','DESCRIPTION:RZSN Train');
  lines.push('END:VEVENT');
 }
 return [...lines,'END:VCALENDAR',''].join('\r\n');
}
export function trainMessage(kind,name,reason,style){
 const n=name.trim(),r=reason.trim();
 if(!n||kind==='praise'&&!r)return '';
 const lines={
 invitation:['Hi '+n+'! Are you available to run our second train today?','Heyy '+n+'! Would you like to drive our second train today? \u{1F495}','Hello '+n+', please confirm your availability for Train 2 today.','Hey '+n+', fancy a shift behind the controls today?','@'+n+' available for Train 2?'],
 praise:['Thank you @'+n+' for '+r+'! Enjoy your train!','Today\u2019s train goes to @'+n+' for '+r+'! So deserved \u{1F495}','Today we recognize @'+n+' for '+r+'.','All aboard! @'+n+' earned the conductor hat for '+r+'!','@'+n+' gets the train for '+r+'!'],
 vip:['Hi '+n+'! You are my VIP today.','Heyy '+n+', you\u2019re my VIP today! \u{1F495}','Hello '+n+', you are today\u2019s VIP.','VIP ticket for '+n+'!','@'+n+' VIP today!']};
 return (lines[kind]?.[style]||lines[kind]?.[0]||'')+(kind==='praise'?' Please donate 3 tickets when joining!':kind==='vip'?' Pick 2 wagons.':'');
}

export function recommendTrainCandidates({today,candidates,vsWeeks=[],donationWeeks=[],donationMinimum=null,trends=null,warObservations=[]}){
 const theme=trainTheme(today),week=trainIsoWeek(today);
 if(!candidates||candidates.kind==='unavailable'||theme==='R5 Day'||!candidates.items.length)return {items:[],mode:'unavailable'};
 const latestVs=[...vsWeeks].filter(w=>w.week<week&&w.state==='final').sort((a,b)=>b.week.localeCompare(a.week))[0];
 const latestDonation=[...donationWeeks].filter(w=>w.week<week&&w.is_complete===true).sort((a,b)=>b.week.localeCompare(a.week))[0];
 // Only the immediate previous week is a current Members Day reference.
 const prior=trainIsoWeek(addTrainDays(today,-7));
 const vs=latestVs?.week===prior?latestVs:null,donation=latestDonation?.week===prior?latestDonation:null;
 const war=theme==='War Hero',kills=war?warKillEvidence(today,trends):new Map();
 const observed=new Map(validWarObservations(warObservations,today,candidates.items).map(row=>[row.memberId,row]));
 const performance=m=>{
  const p=uniqueMember(vs,m.id),d=uniqueMember(donation,m.id);
  const total=p?vsTotal(p):null;
  const goalDays=total===null?null:p.days.filter(x=>x.points>=3600000).length;
  const donations=d&&Number.isSafeInteger(d.points)&&d.points>=0?d.points:null;
  const donationGoal=donations!==null&&Number.isSafeInteger(donationMinimum)&&donationMinimum>0?donations>=donationMinimum:null;
  const k=kills.get(m.id);
  return {vsWeek:total===null?null:vs.week,vsTotal:total,goalDays,donationWeek:donations===null?null:donation.week,donations,donationGoal,killGain:k?.gain??null,killFrom:k?.from??null,killTo:k?.to??null,warObservation:observed.get(m.id)||null};
 };
 const members=candidates.items.map(m=>({...m,evidence:performance(m),review:trainReview(m,today,vsWeeks,donationWeeks,donationMinimum)}));
 const manual=candidates.kind==='manual';
 const scored=members.length>0&&members.every(x=>x.review.weeks>=2&&x.review.weight>=60);
 const membersDay=theme==="Members' Day"||theme==='Game Day'&&manual;
 const sorted=members.sort((a,b)=>{
  if(candidates.kind==='ranked')return fairnessOrder(a,b)||a.rank-b.rank||a.name.localeCompare(b.name);
  if(candidates.kind==='game')return 0;
  if(war)return warOrder(a,b);
  // Positive evidence only; an unknown record is not a failure.
  if(membersDay&&manual){
   if(theme==="Members' Day"&&scored&&a.review.score!==b.review.score)return b.review.score-a.review.score;
   const goals=Number(b.evidence.goalDays===6)-Number(a.evidence.goalDays===6);
   if(goals)return goals;
   const donations=Number(b.evidence.donationGoal===true)-Number(a.evidence.donationGoal===true);
   if(donations)return donations;
   const balance=compareRewards(a,b);if(balance)return balance;
  }
  return fairnessOrder(a,b)||a.name.localeCompare(b.name);
 });
 const mode=candidates.kind==='game'?'winner':candidates.kind==='ranked'?(candidates.provisional?'reference':'ranked'):war?(observed.size?'war-observed':members.some(m=>m.evidence.killGain!==null)?'war-proxy':'war-review'):theme==='Game Day'?'game-review':'members';
 const allItems=sorted.map(m=>({...m,waitingSince:waitingSince(m)||null}));
 return {mode,scored,items:allItems.slice(0,5),...(war?{allItems}:{}),total:members.length};
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rules=[
 'Monday: both trains are R5 day. Tuesday–Sunday: Train 1 is the R4 on duty; Train 2 goes to an R3 member.',
 'Start trains between 08:00 and 20:00 Berlin time. 3 tickets per participant. A member must not have driven during the previous 14 days. Choose an R3 VIP for each train (2 wagons).',
 'Wednesday: top 20 weekly donations. Friday: game winner; if no game, Members’ Day. Saturday: War Hero. Sunday: top 20 VS or exceptional VS performance. Tuesday and Thursday: alliance contribution.',
 'Swaps must be agreed in R4 chat and recorded in Notes. Nobody receives an extra train.'
];
const checklist=['Start Train 1 early and select your VIP.','Choose and contact an eligible R3; send the member guide after their reply. If no reply, choose another online eligible member.','Hand over Train 2 after Train 1 departs.','Praise the member in alliance chat (@Name + their contribution).','Record both exact in-game names and any notes in the sheet.','Ping the next R4 in R4 chat.'];
export const copyTrainText=(kind,name='',next='',reason='')=>({
 guide:MEMBER_TRAIN_GUIDE,
 invitation:name?'Hi '+name+'! You have been chosen for today’s alliance train. Are you online and available to run it? 🚂':'',
 vip:name?'Hi '+name+'! You are my VIP today. You can choose 2 wagons and receive their rewards. 🚂':'',
 praise:name&&reason.trim()?'🚂 @'+name+' — thank you for '+reason.trim()+'! You are today’s member train conductor. All aboard!':'',
 next:next?'@'+next+' you’re next 🚂':''
})[kind]||'';
function recommendationHtml(model,english,state,preview=false){
 const r=model.recommendations,c=model.candidates;
 if(state.stale||!model.eligibilityVerified||!r?.items.length)return '<p class="native-muted">'+escape(state.stale?'Refresh failed; no current recommendation.':!model.eligibilityVerified?'Cooldown not verifiable; no recommendation.':c?.reason||'No eligible recommendation for this category.')+'</p>';
 const t=(de,en)=>english?en:de;
 const mode=r.mode;
 const notes={
  ranked:t('Top 20 zuerst gepr\u00fcft. Innerhalb der berechtigten Spieler: l\u00e4ngste Wartezeit, weniger bekannte Vergaben, dann Rang.','Top 20 checked first. Among eligible players: longest wait, fewer known assignments, then rank.'),
  reference:t('Referenzstand: erst aktuelle Rangliste im Spiel pr\u00fcfen.','Reference snapshot: verify the current ranking in game first.'),
  winner:t('Dokumentierter, berechtigter Dice-Gewinner.','Recorded eligible Dice winner.'),
  members:t('Best\u00e4tigte 6/6 VS-Tage zuerst, danach best\u00e4tigtes Spendenziel, Wartezeit und Fahrten.','Verified 6/6 VS goal days first, then verified donation goal, waiting time and rides.'),
  'war-observed':t('Vom R4 dokumentierte Kriegsbeiträge zuerst, dann Fairness. Kill-Zuwachs ist nur ein Wochenhinweis.','Officer-recorded war contributions first, then fairness. Kill gain is a weekly indicator only.'),
  'war-proxy':t('Vorauswahl nach Kill-Zuwachs der letzten zwei Wochenaufnahmen. Kein Nachweis der heutigen Kriegsleistung.','Shortlist by kill gain between the previous two weekly captures. Not proof of today\u2019s war contribution.'),
  'war-review':t('Keine verifizierte individuelle Kriegsleistung. Faire Vorauswahl; Kriegsbeitrag im Spiel pr\u00fcfen.','No verified individual war contribution. Fair shortlist; check war contribution in game.'),
  'game-review':t('Nur falls kein Spiel stattfand: Members Day. Gewinner vorher pr\u00fcfen.','Members Day only if no game took place. Check the winner first.')
 };
 const cards=r.items.map((m,i)=>{
  const e=m.evidence;
  const primary=c.theme==='War Hero'?(e.warObservation?warKinds[e.warObservation.kind]+': '+e.warObservation.note:e.killGain!==null?t('Wochen-Kill-Zuwachs: ','Weekly kill gain: ')+e.killGain.toLocaleString('en-US')+' ('+e.killFrom+' / '+e.killTo+')':t('Kein vergleichbarer Kill-Zuwachs erfasst','No comparable kill gain recorded')):c.kind==='ranked'?'#'+m.rank+' | '+m.points.toLocaleString('en-US')+(c.theme==='VS Hero'?' VS':' tech donations')+' | '+c.sourceWeek:
   c.kind==='game'?'Dice Game winner':e.goalDays!==null?e.goalDays+'/6 VS goal days | '+e.vsWeek:t('Keine vollst\u00e4ndigen VS-Daten der Vorwoche','No complete prior-week VS evidence');
  const facts=[primary];
  if(mode==='members'&&m.review?.weeks)facts.push(m.review.hits+'/'+(6*m.review.weeks)+' VS '+t('Zieltage','goal days')+' | '+m.review.score+'/100 ('+m.review.weight+'% '+t('Datenbasis','coverage')+')');
  if(c.theme==='War Hero'&&e.warObservation&&e.killGain!==null)facts.push('Weekly kill gain: '+e.killGain.toLocaleString('en-US')+' ('+e.killFrom+' / '+e.killTo+')');
  if(c.theme==='War Hero'&&e.warObservation)facts.push(t('R4-Beobachtung, lokal','Officer observation, local'));
  if(c.theme!=='War Hero'&&c.kind!=='ranked'&&e.vsTotal!==null)facts.push(e.vsTotal.toLocaleString('en-US')+' VS');
  if(c.theme!=='War Hero'&&c.theme!=='Donation King'&&e.donations!==null)facts.push(e.donations.toLocaleString('en-US')+' tech donations | '+e.donationWeek+(e.donationGoal===true?' | goal met':''));
  facts.push(m.waitingSince?t('Letzter bekannter Termin: ','Last known ride/assignment: ')+m.waitingSince:t('Kein fr\u00fcherer Termin dokumentiert','No prior date documented'));
  if(m.rewards?.recent!=null)facts.push(m.rewards.recent+t(' Belohnungstage in 8 Wochen',' reward days in 8 weeks'));
  facts.push((m.knownAssignments??m.recordedRides??0)+' '+t('bekannte Vergaben','known assignments'));
  return (i===3?'<details class="native-fold"><summary>'+t('Weitere Vorschlaege','More suggestions')+'</summary>':'')+'<article class="native-duty-recommendation" '+(preview?'data-train-preview-recommendation':'data-train-recommendation')+'><div><small>'+escape(i===0&&(['ranked','winner'].includes(mode)||mode==='war-observed'&&e.warObservation||mode==='members'&&(e.goalDays===6||e.donationGoal===true))?t('Erste Wahl','First choice'):t('Vorschlag','Suggestion')+' '+(i+1))+'</small><strong data-native-no-translate>'+escape(m.name)+'</strong><p>'+facts.map(f=>'<span>'+escape(f)+'</span>').join('')+'</p></div>'+(preview?'':'<button type="button" class="'+(i===0?'native-duty-primary':'')+'" data-train-use-member="'+escape(m.id)+'" aria-pressed="'+String(state.selectedMemberId===m.id)+'">'+(state.selectedMemberId===m.id?t('Ausgew\u00e4hlt','Selected draft'):t('Ausw\u00e4hlen','Choose'))+'</button>')+'</article>';
 }).join('')+(r.items.length>3?'</details>':'');
 return '<section class="native-duty-recommendations"><h4>'+(preview?t('Vorschau f\u00fcr ','Preview for ')+model.date:t('Wem den Zug geben?','Who should receive Train 2?'))+'</h4><p class="native-muted">'+escape(mode==='members'&&r.scored?t('Vier Wochen: Wartezeit 25, Fahrten 20, VS 20, Spenden 15, Entwicklung 10. Fehlende Werte bleiben offen.','Four weeks: wait 25, rides 20, VS 20, donations 15, growth 10. Missing data excluded.'):notes[mode]||'')+'</p>'+cards+'<p class="native-muted">'+(preview?t('Planungsvorschau, am Tag selbst neu pr\u00fcfen. Keine Zuweisung.','Planning preview; recheck on the day. No assignment.'):t('Nur Vorschl\u00e4ge. Online-Status und Beitrag im Spiel pr\u00fcfen. Keine automatische Vergabe.','Check availability in game. Choosing a player creates a draft.'))+'</p></section>';
}
function warObservationHtml(model,state,en){
 if(!model||model.candidates?.theme!=='War Hero'||!model.eligibilityVerified||state.stale||!model.eligible.length)return '';
 const t=(de,english)=>en?english:de;
 const rows=model.warObservations||[],selected=model.eligible.find(m=>m.id===(state.warMemberId||state.selectedMemberId)),existing=rows.find(r=>r.memberId===selected?.id);
 return '<details class="native-fold native-duty-war" '+(state.warEditorOpen?'open':'')+'><summary>'+t('Kriegsbeitrag bewerten','Record war contribution')+' | '+rows.length+' '+t('lokal dokumentiert','locally recorded')+'</summary><div class="native-fold-body"><p class="native-muted">'+t('Nur selbst beobachtete oder im Kampfbericht geprüfte Beiträge erfassen. Diese Bewertung ist ein Entwurf der aktuellen Sitzung und geht beim Neuladen verloren.','Record only personally observed or battle-report-checked contributions. This assessment is a draft for this session and is lost on reload.')+'</p><div class="native-duty-identity-editor"><label>'+t('Mitglied','Member')+'<select data-train-war-member><option value="">'+t('Mitglied auswählen','Choose member')+'</option>'+[...model.eligible].sort((a,b)=>a.name.localeCompare(b.name)).map(m=>'<option value="'+escape(m.id)+'" '+(m.id===selected?.id?'selected':'')+'>'+escape(m.name)+'</option>').join('')+'</select></label><label>'+t('Beitrag','Contribution')+'<select data-train-war-kind><option value="">'+t('Beitrag auswählen','Choose contribution')+'</option>'+Object.entries(warKinds).map(([k,v])=>'<option value="'+k+'" '+(existing?.kind===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>'+t('Konkreter Beitrag (Englisch für Zugnachricht)','Specific contribution (English for train message)')+'<input data-train-war-note maxlength="240" autocomplete="off" value="'+escape(existing?.note||'')+'" placeholder="reinforcing our frontline during the battle"></label></div><div class="native-row-actions"><button type="button" data-train-war-save>'+t('Beitrag bestätigen','Confirm contribution')+'</button><button type="button" data-train-war-remove>'+t('Bewertung entfernen','Remove assessment')+'</button></div><p data-train-war-status role="status" aria-live="polite"></p>'+rows.map(r=>'<p data-native-no-translate>'+escape(model.eligible.find(m=>m.id===r.memberId)?.name)+' | '+escape(warKinds[r.kind])+' | '+escape(r.note)+'</p>').join('')+'</div></details>';
}
function candidateHtml(model,english,state={}){
 const c=model.candidates;
 if(!c)return '';
 const heading=c.kind==='ranked'?'Top 20 · '+escape(c.sourceWeek):escape(c.theme);
 const note=state.stale?'Refresh failed; candidates are not cleared from stale data.':!model.eligibilityVerified?'Cooldown not verifiable — no clearance.':
  c.kind==='unavailable'?c.reason:c.provisional?'Reference snapshot only; confirm in game before selecting.':
  c.kind==='game'?'Recorded game winner; confirm availability in game.':c.kind==='manual'?(c.reason||'Choose based on today’s category and in-game availability.'):'Alliance-wide top 20 ranks (ties included), filtered by eligibility. Confirm in-game availability.';
 return '<section class="native-timetable-candidates"><h4>'+heading+'</h4><p class="native-muted">'+escape(note)+'</p>'+
  (model.eligibilityVerified&&c.items.length&&!state.stale?'<label>'+ (english?'Find eligible member':'Geeignetes Mitglied suchen')+'<input type="search" data-train-candidate-filter autocomplete="off" placeholder="Name"></label><div class="native-list" data-train-candidate-list>'+c.items.map(m=>'<div class="native-timetable-candidate" data-train-candidate-row><div><strong data-native-no-translate>'+escape(m.name)+'</strong><small>'+
   (c.kind==='ranked'?'#'+escape(m.rank)+' · '+escape(m.points.toLocaleString('en-US'))+' · ':'')+(english?'Known assignments: ':'Vergaben: ')+escape(m.knownAssignments??m.recordedRides??'?')+(english?' | Last assignment: ':' | Letzte Vergabe: ')+escape(waitingSince(m)||'—')+'</small></div><button type="button" data-train-use-member="'+escape(m.id)+'" aria-pressed="'+String(state.selectedMemberId===m.id)+'">'+(state.selectedMemberId===m.id?'Selected draft':'Choose &amp; prepare')+'</button></div>').join('')+'</div>':'<p class="native-muted">No cleared candidates in this view.</p>')+
  '</section>';
}
function rideButton(date,slot,label){
 if(!iso(date))return escape(label);
 return '<button class="oc-open-ride" type="button" data-oc-ride="'+escape(date)+'" data-oc-slot="'+slot+'"><bdi>'+escape(label)+'</bdi></button>';
}
function dayHtml(day,english,editable=false){
 const slotHtml=(s,i)=>'<div class="native-timetable-slot"><small>TRAIN '+(i+1)+' · '+s.role+'</small><strong data-native-no-translate>'+rideButton(day.date,i+1,s.source||s.expected?.name||day.date)+'</strong>'+
  (s.member?'<small data-native-no-translate>'+escape(s.member.name)+' · '+escape(s.member.rank)+(s.localOnly?' | '+(english?'Local link':'Lokal zugeordnet'):'')+'</small>':'')+
  (editable?'<button type="button" data-native-train="'+escape(day.date)+'" data-train-slot="'+(i+1)+'">'+(english?'Edit':'Bearbeiten')+'</button>':'')+
  (s.expected&&!s.source?'<small data-native-no-translate>Rotation: '+escape(s.expected.name)+'</small>':'')+
  (s.warnings.length?'<span class="native-timetable-warning">'+s.warnings.map(escape).join(' · ')+'</span>':'')+'</div>';
 return '<article class="native-timetable-day"><header><b>'+escape(day.date)+'</b><span>'+escape(day.theme)+'</span></header><div class="native-timetable-slots">'+day.slots.map(slotHtml).join('')+'</div>'+
  (day.vips||[]).map(v=>'<p data-native-no-translate>VIP'+(v.slot?' '+escape(v.slot):'')+' &middot; '+escape(v.name)+'</p>').join('')+
  (day.notes?'<p data-native-no-translate>'+escape(day.notes)+'</p>':'')+
  (day.legacyConflicts?'<p class="native-timetable-warning">'+(english?'Existing assignment differs; no automatic overwrite.':'Bestehender Eintrag weicht ab; keine automatische Überschreibung.')+'</p>':'')+
  (day.logs?.length?'<details class="native-fold"><summary>Alliance log appointments · '+day.logs.length+'</summary><div class="native-fold-body">'+day.logs.map(p=>'<p data-native-no-translate>'+escape(p.timestamp)+' · '+escape(p.name)+' · '+(p.matchedSlots.length===1?'Matches planned slot '+p.matchedSlots[0]:p.matchedSlots.length>1?'Both slots match; slot unknown':'No linked plan match')+'</p>').join('')+'<p class="native-muted">Appointments only — no proof of departure or completed ride.</p></div></details>':'')+
  (!day.hasSource?'<p class="native-muted">'+(english?'No source row.':'Keine Tabellenzeile.')+'</p>':'')+'</article>';
}
// Search only the in-memory authenticated roster. Never guess a selected ID.
export function trainIdentityChoices(review,members,query='',selected='',lang='en'){
 const needle=normalize(query),current=selected||review.localId||'';
 const suggestions=new Set((review.suggestions||[]).map(m=>m.id));
 const matches=members.filter(m=>m.id&&(m.id===current||(needle?normalize(m.name+' '+m.id).includes(needle):suggestions.has(m.id))));
 matches.sort((a,b)=>Number(b.id===current)-Number(a.id===current)||Number(suggestions.has(b.id))-Number(suggestions.has(a.id))||a.name.localeCompare(b.name));
 return '<option value="">'+(lang==='de'?'Mitglied auswählen':'Choose member')+'</option>'+matches.map(m=>'<option value="'+escape(m.id)+'" '+(current===m.id?'selected':'')+'>'+escape(m.name)+' | '+escape(m.rank||'?')+'</option>').join('');
}
function trainIdentityReviewHtml(model,state,lang){
 const en=lang!=='de',t=(de,english)=>en?english:de;
 const open=(model?.identityReviews||[]).filter(r=>!r.localId);
 const local=(model?.identityReviews||[]).filter(r=>r.localId);
 const editor=r=>'<div class="native-duty-identity-editor"><label>'+t('Mitglied suchen','Search member')+'<input type="search" data-train-identity-search aria-label="'+escape(t('Mitglied suchen','Search member'))+'" autocomplete="off" placeholder="'+escape(t('Spielername eingeben','Enter player name'))+'"></label><select data-train-identity-select aria-label="'+escape(t('Mitglied auswählen','Choose member'))+'">'+trainIdentityChoices(r,model.identityOptions,'','',lang)+'</select><button type="button" data-train-confirm-name="'+escape(r.key)+'">'+(state.registryWriteEnabled?t('Alias speichern','Save alias'):r.localId?t('Änderung speichern','Save change'):t('Lokal zuordnen','Link locally'))+'</button></div>';
 const row=r=>{
  const member=model.identityOptions.find(m=>m.id===r.localId);
  return '<div class="native-duty-identity-row" data-train-identity-row data-train-identity-key="'+escape(r.key)+'">'+
   (r.localId?'<details class="native-duty-local-edit"><summary><span data-native-no-translate>'+escape(r.source)+' → '+escape(member?.name||'')+'</span><small>'+t('Ändern','Edit')+'</small></summary>'+editor(r)+'</details>':'<strong data-native-no-translate>'+escape(r.source)+'</strong>'+editor(r))+'</div>';
 };
 return '<div class="native-duty-identity-status"><strong>'+open.length+' '+t('offene Namenszuordnungen','unresolved name links')+'</strong><small>'+local.length+' '+t('lokal bestätigt','confirmed locally')+'</small></div>'+
  (open.length?'<details class="native-fold native-duty-identity" open><summary>'+t('Offene Namen prüfen','Review unresolved names')+' | '+open.length+'</summary><div class="native-fold-body"><p class="native-muted">'+t('Nur sicher identische Spieler zuordnen. Suche auch nach früheren Namen in der Mitgliederakte.','Confirm only identical players. Check historical names in the member registry if needed.')+'</p>'+open.map(row).join('')+'</div></details>':'')+
  (local.length?'<details class="native-fold native-duty-identity native-duty-local-links"><summary>'+t('Bestätigte lokale Zuordnungen','Confirmed local links')+' | '+local.length+'</summary><div class="native-fold-body"><p class="native-muted">'+(state.registryWriteEnabled?t('Für die Mitgliederakte zusätzlich bestätigen.','Confirm separately to save in the member registry.'):t('Diese Namen sind bereits zugeordnet. Keine weitere Aktion nötig; gespeichert nur in diesem Browser für deinen Login.','These names are linked already. No further action needed; stored in this browser for your login only.'))+'</p>'+local.map(row).join('')+'</div></details>':'');
}

function dutyTools(state,t){
 const m=state.model;if(!m?.fairness)return '';
 const today=m.upcoming[0].date;
 const option=(id,label)=>'<option value="'+escape(id)+'">'+escape(label)+'</option>';
 const people=m.fairness.map(x=>{
  const filters=[!x.knownAssignments&&!x.assigned?'new':'',x.vipCount===0?'vip':'',x.review.days>=30?'30':'',x.review.days>=60?'60':'',x.available?'ready':'',x.review.days!==null&&x.review.days<14?'blocked':''].join(' ');
  return '<div class="rz-person" data-duty-person="'+escape(normalize(x.name))+'" data-tags="'+filters+'"><strong data-native-no-translate>'+escape(x.name)+'</strong><span>'+(x.knownAssignments??x.recordedRides)+' '+t('Vergaben','assignments')+' / '+(x.vipCount??'?')+' VIP</span><span>'+t('Letzte Vergabe ','Last assignment ')+escape(waitingSince(x)||'—')+' · VIP '+escape(x.lastVip||'—')+'</span><span>'+t('8 Wochen','8 weeks')+' · '+(x.rewards?.recent??'—')+t(' Tage',' days')+' · '+(x.rewards?.train??'—')+' T / '+(x.rewards?.vip??'—')+' VIP / '+(x.rewards?.dice??'—')+' Dice</span><small>'+(x.available?t('Vorauswahl','Shortlist pool'):!m.eligibilityVerified?t('Prüfung offen','Check pending'):t('Heute nicht im Pool','Outside pool'))+'</small></div>';
 }).join('');
 const officers=m.activeOfficers.map(x=>option(x.id,x.name)).join('');
 const current=m.rotation.length?m.rotation:m.activeOfficers;
 const mine=m.dutyDates.filter(d=>d.member&&(d.member.id===state.officerId||!state.officerId&&normalize(d.member.name)===normalize(state.officerName)));
 const next=mine[0];
 return '<details class="native-fold rz-fair"><summary>'+t('Fairness und Fahrten','Fairness and rides')+' · '+m.fairness.length+'</summary><div class="native-fold-body"><input type="search" data-duty-find placeholder="'+t('Spieler suchen','Search roster')+'"><select aria-label="Filter" data-duty-filter>'+
 [['','Alle R3','All R3'],['new','Ohne bekannte Vergabe','No known assignment'],['vip','Ohne erfassten VIP','No recorded VIP'],['30','30+ Tage','30+ days'],['60','60+ Tage','60+ days'],['ready','Vorauswahl','Shortlist pool'],['blocked','14-Tage-Sperre','14-day cooldown']].map(([key,de,en])=>option(key,t(de,en))).join('')+
 '</select><p>'+t('Wartezeit ab letzter Fahrt oder Planung. Fehlende Einträge sind kein Nachweis.','Wait since last ride or assignment. Records may be incomplete.')+' '+t('Bestätigte Fahrten, VIPs und Würfelsiege am selben Tag zählen zusammen einmal. Bei gleicher Leistung am Mitgliedertag oder gleicher VIP-Anzahl haben weniger Belohnungstage Vorrang.','Completed rides, VIPs and dice wins on the same day count once. Fewer reward days break ties on Members’ Day or equal VIP counts.')+'</p><div class="rz-scroll">'+people+'</div></div></details>'+
 '<details class="native-fold rz-plan"><summary>'+t('Mein Dienst & Rotation','My duty & rotation')+(next?' · '+next.date+(next.estimated?' *':''):'')+'</summary><div class="native-fold-body"><p>'+t('Nur namentlich eingetragene Dienste im Kalender. * Prognose.','Calendar includes named duties only. * Forecast.')+'</p><label>'+t('Kalender für','Calendar for')+'<select data-duty-who>'+option('','—')+officers+'</select></label><label><input type="checkbox" data-duty-alarm> '+t('Erinnerung am Vorabend','Remind me the previous evening')+'</label><button type="button" data-duty-export>Kalender (.ics)</button>'+
 '<h4>'+t('Vier Wochen planen','Plan four weeks')+'</h4><label>Start<input data-duty-start type="date" min="'+today+'" max="'+addTrainDays(today,28)+'" value="'+today+'"></label><p>'+t('Reihenfolge ab Start festlegen. Montag bleibt R5. Änderungen sind Entwürfe.','Choose order from start date. Monday stays R5. Changes are drafts.')+'</p><div data-duty-order>'+current.concat(m.activeOfficers.filter(x=>!current.some(c=>c.id===x.id))).map(x=>'<div class="rz-order"><label><input type="checkbox" checked value="'+escape(x.id)+'">'+escape(x.name)+'</label><button type="button" data-duty-move="-1" aria-label="Up">↑</button><button type="button" data-duty-move="1" aria-label="Down">↓</button></div>').join('')+'</div><button type="button" data-duty-preview>'+t('Vorschau & Vertretung','Preview & substitutes')+'</button><div class="rz-scroll" data-duty-grid></div><button type="button" data-duty-plan-copy>'+t('Entwurf kopieren','Copy draft')+'</button><p role="status" data-duty-feedback></p></div></details>';
}
export function trainTimetableHtml(state,lang='en'){
 const en=lang!=='de',t=(de,enText)=>en?enText:de;
 const model=state.model,today=model?.upcoming[0]?.date||state.today;
 const copy=officerCopy(lang);
 const driverStatus=status=>['completed','assigned','planned','cancelled'].includes(status)?copy(status):copy('unconfirmed');
 const day=model?.upcoming[0],monday=iso(today)&&dow(today)===0;
 const theme=iso(today)?trainTheme(today):'Alliance Train';
 const checked=state.checked||new Set();
 const selected=model?.candidates?.items.find(m=>m.id===state.selectedMemberId);
 const draftName=selected?.name??state.messageName??day?.slots[1]?.member?.name??'';
 const draftConductor=selected?.id||day?.slots[1]?.member?.id||'';
 const vipLabel=m=>m.name+(m.vipCount===null?'':' | '+m.vipCount+'\u00d7 VIP'+(m.lastVip?' | '+m.lastVip:''));
 const slot=(i)=>{
  const saved=state.savedVips?.[i+1];
  const canSave=state.vipSlots===2&&!!model&&!state.stale&&iso(today);
  const s=day?.slots[i],role=monday?'R5':i===0?'R4':'R3';
  const display=state.savedToday?.[i]?.driver||s?.member?.name||s?.source||s?.expected?.name||(model?t('Offen','Open'):t('Plan fehlt','No plan loaded'));
  const picks=!state.stale&&model?.vipCoverage&&!day.slots.some(x=>x.source&&!x.member)?model.vipOptions.filter(m=>m.id!==draftConductor&&normalize(m.name)!==normalize(draftName)&&!Object.values(state.vipDraft||{}).includes(m.id)).filter((m,j)=>j%2===i):[];
   const byReview=id=>model.fairness?.find(x=>x.id===id)?.review;
   const best=(metric)=>picks.filter(x=>Number.isFinite(metric(x))).sort((a,b)=>metric(b)-metric(a))[0];
   const shortlist=[];
   for(const [person,why] of [[picks[0],t('Selten VIP','Fewest VIPs')],[best(x=>byReview(x.id)?.weeks?byReview(x.id).score:null),t('Leistung','Performance')],[best(x=>byReview(x.id)?.trend>0?byReview(x.id).trend:null),t('Aufstieg','Growth')],...picks.map(x=>[x,t('Alternative','Alternative')])]){
    if(person&&!shortlist.some(x=>x.id===person.id)&&shortlist.length<3)shortlist.push({...person,why});
   }
  const record=state.savedToday?.[i];
  const label=record?.driver?driverStatus(record.status):s?.officerStatus?driverStatus(s.officerStatus):s?.localOnly?t('Lokal zugeordnet','Linked locally'):s?.member?t('Mitglied zugeordnet','Member linked'):s?.source?t('Zuordnung offen','Unlinked source name'):s?.expected?t('Rotationsvorschlag','Rotation suggestion'):t('Offen','Open');
  return '<article class="native-duty-train"><div class="native-duty-train-header"><span>TRAIN '+(i+1)+'</span><span class="native-duty-role">'+role+'</span></div>'+
   '<strong data-native-no-translate>'+rideButton(today,i+1,display)+'</strong>'+(display===label?'':'<small>'+label+'</small>')+(s?.member&&s.source!==s.member.name?'<small data-native-no-translate>Sheet: '+escape(s.source)+'</small>':'')+
   (i===1&&selected?'<small data-train-selected-label data-native-no-translate>Draft: '+escape(selected.name)+' (not saved)</small>':'')+(s?.warnings.length?'<p class="native-timetable-warning">'+s.warnings.map(escape).join(' · ')+'</p>':'')+
   (state.twoTrains&&iso(today)?'<button type="button" data-native-train="'+escape(today)+'" data-train-slot="'+(i+1)+'">'+t('Vergabe bearbeiten','Edit assignment')+'</button>':'')+
   (s?.sheetName&&s.sheetName!==s.source?'<small data-native-no-translate>Sheet: '+escape(s.sheetName)+'</small>':'')+
   '<details class="rz-vip"><summary>VIP '+(i+1)+' &middot; '+escape(model?.vipOptions.find(x=>x.id===state.vipDraft?.[i+1])?.name||saved?.vip_name||t('Auswahl','Choose'))+'</summary>'+
    (picks.length?'<div class="rz-vips"><b>'+t('VIP-Vorschl\u00e4ge','VIP suggestions')+'</b>'+shortlist.map(m=>'<button type="button" data-vip-pick="'+escape(m.id)+'" data-native-no-translate><span>'+escape(m.name)+'</span><small>'+m.why+'</small><small>'+m.vipCount+'\u00d7 VIP'+(m.rewards?.recent!=null?' · '+m.rewards.recent+t(' Tage / 8 W.',' days / 8 wks'):'')+'</small></button>').join('')+'</div>':'')+
   '<label>VIP · '+(canSave?t('Auswahl','Selection'):t('Entwurf f\u00fcr Nachricht','Message draft'))+'<select data-train-message-vip="'+(i+1)+'" aria-label="Train '+(i+1)+' VIP"><option value="">'+t('R3 auswählen','Choose R3')+'</option>'+
   (model?.vipOptions||[]).filter(m=>m.id!==draftConductor&&normalize(m.name)!==normalize(draftName)).map(m=>'<option value="'+escape(m.id)+'" data-name="'+escape(m.name)+'" '+(state.vipDraft?.[i+1]===m.id?'selected':'')+' '+(state.vipDraft?.[i===0?2:1]===m.id?'disabled':'')+'>'+escape(vipLabel(m))+'</option>').join('')+
   '</select></label>'+(canSave?'<button type="button" class="native-duty-primary" data-save-train-vip="'+(i+1)+'">'+t('VIP speichern','Save VIP')+'</button><small role="status" data-vip-feedback="'+(i+1)+'">'+(saved?.vip_member_id?t('Gespeichert: ','Saved: ')+escape(saved.vip_name):t('Nicht vergeben','Not assigned'))+'</small>':'')+'<button type="button" data-train-copy="vip" data-train-vip-slot="'+(i+1)+'" '+(!model?'disabled':'')+'>'+t('VIP-Nachricht kopieren','Copy VIP message')+'</button></details></article>';
 };
 const guide='<details class="native-fold"><summary>Train Guide for Members · English</summary><div class="native-fold-body"><p class="native-timetable-guide" data-native-no-translate>'+escape(MEMBER_TRAIN_GUIDE)+'</p></div></details>';
 let sheetLink='';try{if(state.source){const u=new URL(trainSheetExportUrl(state.source));u.pathname=u.pathname.replace(/\/export$/,'/edit');u.searchParams.delete('format');sheetLink=u.href;}}catch{}
 const connection='<div class="native-duty-source"><div><strong>'+t('Google-Tabelle','Google spreadsheet')+'</strong><small>'+escape(state.status||(model?t('Nur Planungsdaten, keine Fahrtbestätigung','Planning data only, not ride proof'):t('Einmal verbinden, danach automatisch laden.','Connect once; the plan then loads automatically.')))+'</small></div>'+
  '<button type="button" class="native-duty-primary" data-train-sheet-sync>'+t(model?'Aktualisieren':'Tabelle einlesen',model?'Refresh plan':'Load spreadsheet')+'</button>'+(sheetLink?'<a target="_blank" rel="noopener noreferrer" href="'+escape(sheetLink)+'">'+t('Tabelle öffnen','Open spreadsheet')+'</a>':'')+'</div>'+
  '<details class="native-fold native-duty-source-settings" '+(!state.source?'open':'')+'><summary>'+t('Tabellenverbindung','Spreadsheet connection')+'</summary><div class="native-fold-body"><label>Google Sheets · Train Conductor Overview<input data-train-sheet-url type="url" autocomplete="off" placeholder="https://docs.google.com/spreadsheets/d/…" value="'+escape(state.source||'')+'"></label><p class="native-muted">'+t('Die Allianz gibt den Standardlink vor. Änderungen hier gelten nur für diesen Browser.','Connection saved on this device. Changing the link here only overrides the alliance default in this browser.')+'</p></div></details>'+
  '<p data-train-sheet-status role="status" aria-live="polite"></p>';
 const review=model?trainIdentityReviewHtml(model,state,lang):'';
 const memberName=draftName;
 const nextName=state.messageNext||model?.nextOfficer?.name||'';
 const tasks='<div class="native-duty-check-heading"><h4>'+t('Dein Dienst heute','Today’s duty')+'</h4><span data-train-duty-count>'+checked.size+' / '+checklist.length+'</span></div><progress data-train-duty-progress max="'+checklist.length+'" value="'+checked.size+'" aria-label="Daily checklist progress"></progress><div class="native-timetable-checks">'+checklist.map((x,i)=>'<label class="native-check"><input type="checkbox" data-train-duty="'+i+'" '+(checked.has(i)?'checked':'')+'><span>'+escape(x)+'</span></label>').join('')+'</div><p class="native-muted">'+t('Checkliste bleibt in diesem Tab; keine Fahrtbestätigung.','Checklist stays in this tab; not ride confirmation.')+'</p>';
 const messages='<div class="native-duty-messages" data-native-no-translate><h4>'+t('Mitglied kontaktieren','Contact member')+'</h4><p data-train-selected-status class="native-muted">'+(selected?'Draft: '+escape(selected.name)+' (not saved)':'Choose a candidate or enter an exact name.')+'</p><label>'+t('Stil','Style')+'<select data-duty-style>'+['Friendly','Girly','Professional','Funny','Short'].map((x,i)=>'<option value="'+i+'" '+(state.style===i?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>Exact in-game name<input data-train-message-name autocomplete="off" value="'+escape(memberName)+'"></label><div class="native-row-actions"><button type="button" data-train-copy="invitation">Copy invitation</button><button type="button" data-train-copy="guide">Copy Member Guide</button></div><label>Contribution for praise<input data-train-message-reason autocomplete="off" value="'+escape(state.messageReason||'')+'"></label><button type="button" data-train-copy="praise">Copy praise</button><h4>'+t('Nächster R4','Next R4')+'</h4><label>Next R4 · '+escape(model?.nextDutyDate||'—')+'<input data-train-message-next autocomplete="off" value="'+escape(nextName)+'"></label>'+
  (model?.nextOfficerWarning?'<p class="native-timetable-warning">'+escape(model.nextOfficerWarning)+'</p>':'')+'<label>Handover notes (optional)<input data-train-message-notes autocomplete="off" value="'+escape(state.messageNotes||'')+'"></label><button type="button" data-train-copy="next">Copy R4 handover</button><button type="button" data-train-copy="summary">Copy daily draft for sheet</button><p data-train-copy-status role="status" aria-live="polite"></p><textarea data-train-copy-fallback readonly hidden rows="4"></textarea></div>';
 return '<section class="native-timetable native-duty-dashboard" data-native-train-timetable>'+
  '<div class="native-duty-heading"><div><span class="native-duty-kicker">RISING SUN · ALLIANCE TRAIN</span><h2>'+t('Heute','Today')+' \u00b7 '+escape(theme)+'</h2><p>'+escape(today||'—')+' · 08:00–20:00 '+t('Berliner Zeit · 3 Tickets pro Teilnehmer','Berlin time · 3 tickets per participant')+'</p></div><span class="native-duty-live">'+(state.stale?t('Aktualisierung fehlgeschlagen','Refresh failed'):t(model?'Plan eingelesen':'Nicht verbunden',model?'Plan loaded':'Not connected'))+'</span></div>'+
  '<div class="native-duty-slots">'+slot(0)+slot(1)+'</div>'+
  (state.twoTrains?'<div class="native-row-actions">'+(state.todayTools||'')+'</div>':'')+
  (model&&!model.eligibilityVerified?'<p class="native-timetable-warning">'+t('Sperrfrist unklar. Namen unten kontrollieren. Die Fairnessliste bleibt einsehbar.','Cooldown unclear. Check name links below. Fairness remains available.')+'</p>':'')+
   (model?.upcoming[1]?'<div class="rz-next">'+rideButton(model.upcoming[1].date,1,copy('nextTrain')+' · '+model.upcoming[1].date+' · '+(model.upcoming[1].slots[0].member?.name||model.upcoming[1].slots[0].source||model.upcoming[1].slots[0].expected?.name||copy('noDriver')))+'</div>':'')+
  (day?.notes?'<p class="native-duty-note" data-native-no-translate>Notes: '+escape(day.notes)+'</p>':'')+
  (model&&day?.legacyConflicts?'<p class="native-timetable-warning">'+t('Bestehender Datenbankeintrag weicht ab. Kein Überschreiben.','Existing database entry differs. No overwrite.')+'</p>':'')+
  (model&&!monday&&!day?.slots[1]?.source?'<div class="rz-second"><h3>'+t('Vorschl\u00e4ge f\u00fcr Zug 2','Train 2 suggestions')+'</h3>'+recommendationHtml(model,en,state)+'</div>':'')+
  warObservationHtml(model,state,en)+
  (model?.nextOpenRecommendation?'<details class="native-fold native-duty-next-preview" '+(monday||day?.slots[1]?.source?'open':'')+'><summary>'+t('N\u00e4chster freier Mitgliederzug','Next open member train')+' | '+escape(model.nextOpenRecommendation.date)+'</summary><div class="native-fold-body">'+recommendationHtml(model.nextOpenRecommendation,en,state,true)+'</div></details>':'')+
  (model?'<details class="native-fold native-duty-candidates"><summary>'+t('Kandidaten für Zug 2','Candidates for Train 2')+' · '+(model.candidates?.items?.length||0)+'</summary><div class="native-fold-body">'+((day?.slots[1]?.source&&!monday)?'<p class="native-muted">'+t('Zug 2 ist bereits eingetragen. Nur bei vereinbartem Wechsel neu ausw\u00e4hlen.','Train 2 already has a sheet entry. Choose an alternative only for an agreed swap.')+'</p>'+recommendationHtml(model,en,state):'')+candidateHtml(model,en,state)+'</div></details>':'')+
  (!model?connection:'')+'<p class="native-muted rz-sync-result" role="status">'+(state.syncNotice?escape(state.syncNotice):t('Die Tabellenvorschau speichert keine Fahrten.','The spreadsheet preview does not write to the database.'))+'</p>'+
   (model?.unserved?'<details class="native-fold rz-unserved"><summary>'+t('R3 ohne bekannte Vergabe','R3 without a known assignment')+' ('+model.unserved.length+')</summary><div class="native-fold-body"><p>'+t('Tabelle und Datenbank werden gemeinsam ausgewertet. Historie kann L\u00fccken haben.','Sheet and database are combined. History may be incomplete.')+'</p><div class="rz-names">'+model.unserved.map(m=>'<span data-native-no-translate>'+escape(m.name)+(m.planned?t(' (im Plan)',' (listed)'):'')+'</span>').join('')+'</div></div></details>':'')+
  dutyTools(state,t)+
   '<details class="native-fold rz-message" '+(selected?'open':'')+'><summary>'+t('Nachrichten und Weitergabe','Messages and handover')+'</summary><div class="native-fold-body">'+messages+
   '<button type="button" data-duty-sheet>'+t('Gespeicherte Fahrer kopieren (C und D)','Copy saved drivers (C and D)')+'</button></div></details>'+
   '<details class="native-fold rz-check"><summary>'+(state.shared?'R4 &middot; ':'')+t('Dienst und R4-Stand','Duty and R4 progress')+' <span data-duty-progress>'+checked.size+'/'+checklist.length+'</span></summary><div class="native-fold-body">'+tasks+
   '<pre class="rz-note" data-duty-share-text>'+escape(state.shared?.description||'')+'</pre><button type="button" data-duty-share>'+t('Stand als R4-Aufgabe teilen','Share as officer task')+'</button><p role="status" data-duty-share-status></p></div></details>'+
   (model?
  '<details class="native-fold rz-week"><summary>'+t('Rotation & nächste 6 Tage','Rotation & next 6 days')+'</summary><div class="native-fold-body native-list">'+
  (sheetLink?'<a target="_blank" rel="noopener noreferrer" href="'+escape(sheetLink)+'">'+t('R4 im Zugplan erg\u00e4nzen','Add R4 to timetable')+'</a>':'')+
  (model.officersWithoutDuty?.length?'<p class="native-timetable-warning">'+t('R4 ohne zugeordneten Dienst im 28-Tage-Plan · Reihenfolge prüfen','R4 without a linked duty in the 28-day plan · check order')+': <b data-native-no-translate>'+model.officersWithoutDuty.map(m=>escape(m.name)).join(', ')+'</b></p>':'')+
  (model.rotation.length?'<p data-native-no-translate>R4: '+model.rotation.map(x=>escape(x.name)).join(' → ')+'</p>':'<p class="native-timetable-warning">'+t('Rotation noch nicht eindeutig bestätigt.','Rotation not yet verified.')+'</p>')+
  '<p>'+t('Aktive R4 mit vollem Spielnamen in Zug 1 eintragen und aktualisieren. Zwei gleiche Runden sichern die Reihenfolge. Montag bleibt R5.','Enter new R4s in the sheet for two full cycles and link their names. Monday stays R5.')+'</p>'+
  model.upcoming.slice(1).map(d=>dayHtml(d,en,state.twoTrains)).join('')+'</div></details>'+
  '<details class="native-fold rz-month"><summary>'+t('Monatsplan','Monthly timetable')+' | '+escape(today.slice(0,7))+'</summary><div class="native-fold-body"><p class="native-muted">Spreadsheet assignments only; missing dates are not filled automatically.</p><div class="native-duty-month">'+(model.month||[]).map(d=>'<article class="native-duty-month-day"><b>'+escape(d.date.slice(8))+' '+escape(weekdaysShort[dow(d.date)])+'</b><small>'+escape(d.theme)+'</small>'+d.slots.map((slot,i)=>'<span data-native-no-translate>'+ (i+1)+': '+escape(slot.member?.name||slot.source||'Open')+'</span>').join('')+'</article>').join('')+'</div></div></details>'+
  '<details class="native-fold rz-history"><summary>'+t('Vergangener Tabellenplan','Past spreadsheet plan')+' · '+model.past.length+'</summary><div class="native-fold-body"><p class="native-muted">'+t('Planungen sind kein Fahrtbeleg.','Plans are not ride receipts.')+'</p><label>'+t('Name oder Datum','Name or date')+'<input type="search" data-train-sheet-filter autocomplete="off"></label><div data-train-sheet-past>'+model.past.map(d=>dayHtml(d,en)).join('')+'</div></div></details>'+
  (day?.logs?.length?'<details class="native-fold"><summary>Today’s alliance log appointments · '+day.logs.length+'</summary><div class="native-fold-body">'+day.logs.map(p=>'<p data-native-no-translate>'+escape(p.timestamp)+' · '+escape(p.name)+' · '+(p.matchedSlots.length===1?'Matches planned slot '+p.matchedSlots[0]:p.matchedSlots.length>1?'Both slots match; slot unknown':'No linked plan match')+'</p>').join('')+'<p class="native-muted">Appointments only — no proof of departure or completed ride.</p></div></details>':'')+
  '<p class="native-muted">'+(model.protocolAvailable?'Alliance log read; appointment dates as recorded in game.':'Alliance log currently unavailable; no reconciliation claim.')+'</p>':'<p class="native-muted">'+t('Nach dem Einlesen erscheinen Tagesfahrer, Kandidaten und Wochenplan hier.','Load the spreadsheet to see conductors, candidates and the weekly plan here.')+'</p>')+
  review+(model?connection:'')+guide+'<details class="native-fold"><summary>'+t('Regeln & Wochenthemen','Rules & weekly themes')+'</summary><div class="native-fold-body" data-native-no-translate><ul>'+rules.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ul></div></details></section>';
}
export function filterTrainCandidates(host,value){
 const needle=normalize(value);
 for(const row of host.querySelectorAll('[data-train-candidate-row]'))row.hidden=!normalize(row.textContent).includes(needle);
}
export function filterTrainPlan(host,value){
 const needle=normalize(value);
 for(const row of host.querySelectorAll('[data-train-sheet-past] .native-timetable-day'))row.hidden=!normalize(row.textContent).includes(needle);
}
export async function fetchTrainSheet(source,fetcher=globalThis.fetch){
 const response=await fetcher(trainSheetExportUrl(source),{credentials:'omit',cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Google Sheets unavailable (HTTP '+response.status+').');
 if(!/text\/csv|application\/csv/i.test(response.headers.get('content-type')||''))throw Error('Google did not return CSV. Check access and tab.');
 return parseTrainCsv(await response.text());
}

export async function persistTrainVip(request,date,slot,member_id,expected_revision){
 if(!iso(date)||![1,2].includes(slot))throw Error('Invalid slot');
 const receipt=await request('/api/train-vip',{method:'POST',body:{date,slot,member_id,expected_revision}});
 if(!receipt?.ok||receipt.slot!==slot||receipt.date!==date||receipt.member_id!==member_id||receipt.revision!==expected_revision+1)throw Error('VIP receipt mismatch');
 const fresh=await request('/api/train-manager');
 const found=fresh.vip_passengers?.filter(v=>v.ride_date===date&&v.slot===slot);
 if(fresh.today!==date||found?.length!==1||found[0].vip_revision!==receipt.revision||found[0].vip_member_id!==member_id)throw Error('VIP readback mismatch');
 return fresh;
}
export async function syncTrainAssignments({rows,source,trains,role,request,live}){
 const result={verified:0,review:[],enabled:false};
 if(!['R4','R5'].includes(role)||trains.train_slots!==2||!trains.sheet_url||!Array.isArray(trains.history)||!Array.isArray(trains.train_identities)||!iso(trains.today)||trainSheetExportUrl(source)!==trainSheetExportUrl(trains.sheet_url))return result;
 result.enabled=true;
 const names=new Map();
 for(const m of trains.train_identities){
  for(const name of [m.name,...(m.aliases||[]).filter(a=>a.verified===true||a.verified===1).map(a=>a.alias)]){
   const key=normalize(name);
   if(!key)continue;
   if(!names.has(key))names.set(key,new Map());
   names.get(key).set(m.id,m);
  }
 }
 const pending=[];
 for(const {date,one,two} of rows){
  if(!iso(date)||date<TRAIN_START||date>trains.today)continue;
  const monday=dow(date)===0;
  const picks=[one,two].map(label=>{const ids=names.get(normalize(label));return ids?.size===1?[...ids.values()][0]:null});
  for(const slot of [1,2]){
   if(!(slot===1?one:two))continue;
   const key=date+' #'+slot,m=picks[slot-1],saved=trains.history.filter(h=>h.date===date&&(h.slot||1)===slot);
   if(saved.length){
    const shape=v=>normalize(v).replace(/\s/g,'');
    const printed=shape(slot===1?one:two);
    const sameSpacingVariant=!m&&printed===shape(saved[0].driver)&&trains.train_identities.filter(x=>shape(x.name)===printed).length===1&&trains.train_identities.some(x=>x.id===saved[0].member_id&&shape(x.name)===printed);
    if(saved.length!==1||(!sameSpacingVariant&&(!m||saved[0].member_id!==m.id))||saved[0].status==='cancelled')result.review.push(key);
    continue;
   }
   if(!m?.id||m.status!=='active'||m.rank!==(monday?'R5':slot===1?'R4':'R3')||(!monday&&(picks[2-slot]?.id===m.id||trains.history.some(h=>h.date===date&&h.member_id===m.id)))||
      (trains.absences||[]).some(a=>a.member_id===m.id&&a.start_date<=date&&a.end_date>=date)){result.review.push(key);continue}
   pending.push({date,slot,member_id:m.id,status:'planned',expected_revision:0,note:'Alliance spreadsheet import (unconfirmed)'});
  }
 }
 if(!pending.length)return result;
 for(const body of pending){
  if(!live())return result;
  try{await request('/api/train-assignments',{method:'POST',body})}catch{break}
 }
 if(!live())return result;
 const fresh=await request('/api/train-manager');
 if(!Array.isArray(fresh.history)||fresh.today!==trains.today)throw Error('Refresh required');
 for(const b of pending){
  const found=fresh.history.filter(h=>h.date===b.date&&h.slot===b.slot);
  if(found.length===1&&found[0].member_id===b.member_id&&found[0].linked&&found[0].revision===1&&found[0].assignment_status==='planned')result.verified++;
  else result.review.push(b.date+' #'+b.slot);
 }
 result.fresh=fresh;
 return result;
}
