import {officerCopy} from './officer-copy.js';

const datePlus=(day,count)=>{const date=new Date(day+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+count);return date.toISOString().slice(0,10)};
const protocolDate=item=>String(item.scheduled_server_time||item.game_timestamp||'').slice(0,10);
const finalOutcome=outcome=>['completed','failed','cancelled'].includes(outcome);

export function buildOperationsCalendar(operations={},trains={},days=14){
 const today=trains.today||operations.today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 const byDate=new Map();
 const add=(date,kind,item)=>{
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(date))return;
  if(!byDate.has(date))byDate.set(date,[]);
  byDate.get(date).push({kind,...item});
 };
 const saved=new Map((trains.history||[]).map(r=>[r.date+'|'+(r.slot||1),r]));
 const vips=new Map((trains.vip_passengers||[]).map(r=>[r.ride_date+'|'+(r.slot||1),r]));
 for(const slot of trains.calendar||[]){
  if(slot.date>datePlus(today,days))continue;
  const seats=trains.train_slots===2&&slot.date>='2026-12-09'?[1,2]:[1];
  for(const seat of seats){
   const key=slot.date+'|'+seat;
   const trip=saved.get(key)||(seat===1?slot.entry:slot.second);
   const vip=vips.get(key);
   if(seat===2&&!trip&&!vip)continue;
   const absent=(seat===1&&slot.unavailable_driver===true)||!!trip?.member_id&&(operations.absences||[]).some(a=>a.member_id===trip.member_id&&a.start_date<=slot.date&&a.end_date>=slot.date);
   add(slot.date,'train',{date:slot.date,slot:seat,type:slot.type,driver:trip?.driver||null,status:trip?.status||'open',
    vip:vip?.vip_name||trip?.vip_name||null,absent,id:trip||vip?slot.date:null});
  }
 }
  for(const event of operations.events||[]){
  if(event.event_date>datePlus(today,days))continue;
  add(event.event_date,'event',{date:event.event_date,type:event.event_type,outcome:event.outcome,level:event.level,id:event.id});
 }
  for(const item of operations.protocolEvents||[]){
  const date=protocolDate(item);if(date>datePlus(today,days))continue;
  add(date,'protocol',{date,event:item.event,level:item.level,status:'observation'});
 }
  const dates=[...byDate.keys()].sort();
 const absences=(operations.absences||[]).filter(item=>!item.substitute_id&&item.start_date<=datePlus(today,days)&&item.end_date>=today);
 return dates.map(date=>({date,items:byDate.get(date),absences:absences.filter(item=>item.start_date<=date&&item.end_date>=date),
  overdue:date<today&&byDate.get(date).some(item=>(item.kind==='train'&&['open','planned','assigned'].includes(item.status))||
   (item.kind==='event'&&!finalOutcome(item.outcome)))}));
}

export function renderOperationsCalendar(operations,trains,{language='de',esc=String,days=14}={}){
 const en=language!=='de',text=(de,english)=>en?english:de,e=esc,t=officerCopy(language);
 const today=trains.today||operations.today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 const rows=buildOperationsCalendar(operations,trains,days);
 const status=item=>{
  if(item.kind==='protocol')return text('Beobachtung · kein Abschluss','Observation · not completed');
  if(item.kind==='train')return item.absent?text('Fahrer abwesend','Driver absent'):
    t(['open','assigned','completed','planned','cancelled'].includes(item.status)?item.status:'pending');
  return t(({scheduled:'planned',completed:'finished',cancelled:'cancelled',failed:'failed'})[item.outcome]||'unconfirmed');
 };
 const itemHtml=item=>{
  const label=item.kind==='train'?t('ride')+' '+item.slot+' · '+(item.type||''):
   ({marshall_guard:'Marshall Guard',zombie_siege:'Zombie Siege',desert_storm:'Desert Storm'})[item.type]||item.event||item.type;
  return '<div class="native-operations-item"><span><strong>'+e(label)+'</strong><small>'+e(status(item))+'</small></span><span>'+e(item.driver||'')+
   (item.vip?'<small>VIP: '+e(item.vip)+'</small>':'')+(item.level!=null?'<small>Level '+e(item.level)+'</small>':'')+'</span>'+
   (item.kind==='train'&&item.id?'<button type="button" data-oc-ride="'+e(item.id)+'" data-oc-slot="'+item.slot+'">'+text('Zug öffnen','Open train')+'</button>':
    item.kind==='event'&&item.id?'<button type="button" data-oc-record="'+e(item.id)+'">'+text('Eintrag öffnen','Open record')+'</button>':'')+'</div>';
 };
 const dayHtml=day=>'<section class="native-operations-day'+(day.overdue?' is-overdue':'')+'"><h4>'+e(day.date)+(day.overdue?'<small> · '+text('Nachweis fällig','Proof overdue')+'</small>':'')+'</h4>'+day.items.map(itemHtml).join('')+
  (day.absences.length?'<p class="native-operations-absence">'+day.absences.length+text(' Abwesenheit(en) ohne Ersatz',' absence(s) without substitute')+'</p>':'')+'</section>';
 const previous=rows.filter(day=>day.date<today).reverse(),due=previous.filter(day=>day.overdue).length;
 return '<details class="native-fold native-operations-calendar"><summary><span>'+text('Einsatzkalender','Operations calendar')+'</span><small>'+text('Nächste '+days+' Tage und fällige Nachweise','Next '+days+' days and overdue proofs')+'</small></summary><div class="native-fold-body">'+
  (previous.length?'<details class="native-fold"><summary>'+t('history')+' · '+previous.length+(due?' · '+due+' '+t('pending'):'')+'</summary>'+previous.map(dayHtml).join('')+'</details>':'')+
  (rows.length?rows.filter(d=>d.date>=today).map(dayHtml).join(''):'<p class="native-muted">'+text('Keine geplanten Einsätze im gewählten Zeitraum.','No planned operations in the selected period.')+'</p>')+
  '<p class="native-muted">'+text('Ernennungen und Reservierungen bleiben Beobachtungen; Abschlüsse nur mit echtem Beleg.','Appointments and reservations remain observations; completion only with actual evidence.')+'</p></div></details>';
}
