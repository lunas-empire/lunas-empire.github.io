import {officerCopy} from './officer-copy.js';
import {officerStatus,statusLabel} from './officer-data-status.js';
import {derivedVsWeekTotal} from './native-vs-overview.js';
import {officerLocale} from './native-admin-i18n.js';

const list=rows=>Array.isArray(rows)?rows:[];
const number=x=>Number.isSafeInteger(x)&&x>=0;
const seen=status=>['confirmed','corrected'].includes(status);
const keyFor=(date,slot)=>date+'|'+(slot===2?2:1);
const byDate=field=>(a,b)=>String(b[field]).localeCompare(String(a[field]))||(a.slot||1)-(b.slot||1);

// /member/:id only includes the first train. Merge the permitted timetable by
// stable ID, service date and slot, never by display name or date alone.
export function memberRides(person,trains,id,isTracked=()=>true){
 const merged=(personal,roster,date,owner,filter=()=>true)=>{
  const items=new Map();
  for(const entry of list(personal)){
   if(entry[date]&&(!entry[owner]||entry[owner]===id))items.set(keyFor(entry[date],entry.slot),entry);
  }
  for(const entry of list(roster)){
   if(!entry[date])continue;
   const key=keyFor(entry[date],entry.slot);
   if(entry[owner]===id)items.set(key,entry);
   else if(entry[owner]||entry.status==='cancelled'||entry.vip_status==='unassigned')items.delete(key);
  }
  return [...items.values()].filter(filter).sort(byDate(date));
 };
 return {
  rides:merged(person.rides,trains?.history,'date','member_id'),
  vipRides:merged(person.vip_rides,trains?.vip_passengers,'ride_date','vip_member_id',
    row=>isTracked(row.ride_date)&&row.vip_status!=='unassigned'),
  ridesKnown:Array.isArray(person.rides)||Array.isArray(trains?.history),
  vipKnown:Array.isArray(person.vip_rides)||Array.isArray(trains?.vip_passengers)
 };
}

export function vsMeasurement(week,days){
 const computed=derivedVsWeekTotal(days);
 const provisional=week?.in_game_final===false||week?.state!=='final'||week.weekly_points_complete===false;
 const conflict=new Set(list(days).map(d=>d.weekday)).size!==list(days).length;
 const disputed=conflict||list(days).some(d=>d.verified===false||['inferred','disputed','conflict','unverified'].includes(d.quality));
 const status=officerStatus(computed.partial,{conflict:disputed,pending:!computed.complete&&computed.partial!==null,
  confirmed:computed.complete,applied:computed.complete&&list(days).some(d=>d.quality==='corrected')});
 return {...computed,status,provisional,period:week?.week,days};
}

// Donation snapshots must be comparable in time as well as belong to one member.
// The intelligence endpoint provides its checked delta. Member snapshots carry
// only the capture date, so use the existing seven-day window with DST tolerance.
export function canCompare(item,old,key){
 if(!old||item.provisional||old.provisional||!seen(item.status)||!seen(old.status))return false;
 if(key==='vs')return item.complete&&old.complete;
 if(Object.hasOwn(item,'delta'))return Number.isSafeInteger(item.delta)&&item.previous_week===old.period&&item.value-old.value===item.delta;
 const elapsed=Date.parse(item.captured_at)-Date.parse(old.captured_at);
 return Number.isFinite(elapsed)&&Math.abs(elapsed-7*86400000)<=2*3600000;
}
export function donationMeasure(weeks,id,period){
 const items=list(weeks).filter(w=>w.week<=period).sort(byDate('week')).flatMap(week=>{
  const matches=list(week.members).filter(m=>m.id===id);
  if(!matches.length)return [];
  const row=matches[0];
  const value=matches.length===1&&row.status!=='unknown'&&number(row.points)?row.points:null;
  return [{period:week.week,value,delta:row.delta??null,previous_week:row.previous_week,
   captured_at:week.captured_at,snapshot_id:matches.length===1&&(row.snapshot_id||week.snapshot_id),
   status:officerStatus(value,{...row,confirmed:value!==null,conflict:matches.length!==1||row.conflict})}];
 });
 return {key:'donations',items,period};
}

export function profileMeasures(person,journeys,day){
 const vs=list(person.weeks).slice().sort(byDate('week')).map(week=>vsMeasurement(week,list(person.days).filter(d=>d.week===week.week)));
 const gifts=list(person.stats).filter(x=>x.metric==='donations_weekly').slice().sort(byDate('captured_at')).map(row=>{
  const value=number(row.value)?row.value:null;
  return {...row,value,period:row.week||String(row.captured_at||'').slice(0,10),status:officerStatus(value,row)};
 });
 const trip=(key,items,known,date)=>({
  key,value:known?items.length:null,status:known?'confirmed':'unavailable',period:items[0]?.[date],items
 });
 const current=vs[0],gift=gifts[0];
 return [
  {key:'vs',value:current?.partial??null,period:current?.period,status:current?.status||'missing',
    provisional:current?.provisional,count:current?.confirmed,items:vs},
  {key:'donations',value:gift?.value??null,period:gift?.period,status:gift?.status||'missing',items:gifts},
  trip('train',journeys.rides.filter(row=>(row.status==='completed'||row.assignment_status==='completed')&&row.date<=day),journeys.ridesKnown,'date'),
  trip('vip',journeys.vipRides.filter(row=>row.ride_date<=day&&row.vip_status!=='cancelled'),journeys.vipKnown,'ride_date')
 ];
}
export const metricLabel=(key,t)=>key==='vs'?'VS':key==='vip'?'VIP':key==='train'?t('rides'):t(key);
export function formatPeriod(value,documentRef){
 if(!/^\d{4}-\d\d-\d\d$/.test(value))return String(value??'');
 const date=new Date(value+'T12:00Z');
 if(!Number.isFinite(date.getTime()))return '—';
 return new Intl.DateTimeFormat(officerLocale(documentRef),{dateStyle:'short',timeZone:'UTC'}).format(date);
}
export function profileTiles(rows,{lang,doc,esc,format}){
 const t=officerCopy(lang);
 return '<div class="oc-measures" data-native-no-translate>'+rows.map(item=>{
  const state=item.provisional&&seen(item.status)?'provisional':item.status;
  const period=formatPeriod(item.period,doc);
  return `<button type="button" class="oc-measure" data-oc-metric="${item.key}" aria-haspopup="dialog">
   <span>${esc(metricLabel(item.key,t))}<span class="oc-arrow" aria-hidden="true">›</span></span>
   <strong dir="auto">${format(item.value)}</strong>
   <small>${esc(period||'—')}${item.count!=null?' · '+item.count+'/6':''}</small>
   ${statusLabel(state,lang)}</button>`;
 }).join('')+'</div>';
}

export function profileMeasureDetail(item,member,{lang,doc,esc,format}){
 const t=officerCopy(lang);
 const label=metricLabel(item.key,t);
 const body=item.items.map((row,i)=>{
  if(item.key==='train'||item.key==='vip'){
   const date=row.ride_date||row.date;
   return `<button type="button" class="oc-item" data-oc-ride="${esc(date)}" data-oc-slot="${row.slot===2?2:1}">
    <time datetime="${esc(date)}">${esc(formatPeriod(date,doc))}</time>
    <b>${item.key==='vip'?'VIP':t('driver')} · ${row.slot===2?2:1} ›</b></button>`;
  }
  const old=item.items.slice(i+1).find(x=>x.period!==row.period);
  const vs=item.key==='vs';
  const value=vs?row.partial:row.value,prior=vs?old?.total:old?.value;
  const comparable=number(value)&&number(prior)&&canCompare(row,old,item.key);
  const date=String(row.captured_at||'').slice(0,10);
  const source=vs?list(row.days).map(day=>{
   const date=day.played_on||String(Number(day.weekday)+1)+'/6';
   return `<button type="button" class="oc-item" data-native-vs-image="${esc([row.period,member.id,day.weekday].join('|'))}">
     <span>${esc(formatPeriod(date,doc))}</span><b>${format(day.verified===true||day.verified!==false&&['observed','corrected'].includes(day.quality)?day.points:null)} ↗</b></button>`;
  }).join(''):row.snapshot_id&&member.id?
   `<button type="button" class="oc-item" data-native-stat-evidence="${esc([row.snapshot_id,member.id,'donations_weekly'].join('|'))}">${t('original')} ↗</button>`:'';
  return `<section class="oc-period">
    <strong>${esc(row.period||'—')} · ${format(value)}${vs?' · '+row.confirmed+'/6':''}</strong>
    <div>${statusLabel(row.status,lang)} ${row.provisional?statusLabel('provisional',lang):''}</div>
    ${comparable?'<p>Δ '+esc(old.period)+' · '+(value>prior?'+':'')+format(value-prior)+'</p>':''}
    ${source||date?'<details><summary>'+t('source')+(date?' · '+esc(formatPeriod(date,doc)):'')+'</summary>'+source+'</details>':''}
    ${row.period&&(!item.inline||i>0)&&/^\d{4}-W\d\d$/.test(row.period)?'<button type="button" data-oc-panel="'+item.key+'" data-oc-week="'+esc(row.period)+'">'+label+' · '+esc(row.period)+' ›</button>':''}
   </section>`;
 }).join('');
 return {title:label,subtitle:member.name,body:body||statusLabel(item.value===0?'confirmed':item.status,lang)+(item.value===0?' · 0':'')};
}

export function mountOfficerDetail(target,model,lang,esc,close){
 const doc=target.ownerDocument;
 const dialog=doc.createElement('dialog');
 dialog.className='oc-detail';
 dialog.setAttribute('aria-labelledby','oc-detail-title');

 dialog.innerHTML=`<header data-native-no-translate><div>${model.subtitle?'<small><bdi>'+esc(model.subtitle)+'</bdi></small>':''}
  <h2 id="oc-detail-title">${esc(model.title)}</h2></div>
  <button type="button" data-oc-close aria-label="${officerCopy(lang)('close')}">×</button></header>
  <div class="oc-detail-body" data-native-no-translate>${model.body}</div>`;
 target.append(dialog);
 dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
 dialog.addEventListener('click',event=>{
  if(event.target===dialog||event.target.closest('[data-oc-close]'))close();
 });
 if(typeof dialog.showModal==='function')dialog.showModal();
 else dialog.open=true;
 dialog.querySelector('[data-oc-close]').focus({preventScroll:true});
 return dialog;
}
