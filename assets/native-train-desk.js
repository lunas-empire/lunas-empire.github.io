// One workspace for the existing /admin train area. No officer state leaves this session.
import {trainCopy} from './train-desk-copy.js';
import {trainLedger,saveTrainChange,dayGap,monday,validDay} from './train-ledger.js';
import {addTrainDays,buildTrainTimetable,copyTrainText} from './native-train-timetable.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const name=s=>'<bdi>'+esc(s)+'</bdi>';
const attrs=(date,slot)=>' data-date="'+esc(date)+'" data-slot="'+slot+'"';
const symbols={
 train:'M6 4Q12 1 18 4V15Q18 17 16 17H8Q6 17 6 15ZM6 10H18M9 13.5h.2M15 13.5h.2M9 17l-4 5m10-5 4 5M7 20h10',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
 vip:'m3 6 5 5 4-7 4 7 5-5-2 11H5ZM6 20h12',
 letter:'M3 5h18v14H3zM3 6l9 7 9-7',
 gear:'M9 3h6l.6 2.4 2 .9 2.2-.8 2.2 4-1.9 1.7v2.1l1.9 1.4-2.2 4-2.3-.9-1.9.9-.6 2.3H9l-.6-2.3-2-.9-2.2.9L2 15l1.9-1.7v-2.2L2 9.5l2.2-4 2.2.8 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 close:'m6 6 12 12M6 18 18 6',back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.5',tick:'m5 12 5 5L20 6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'
};
const icon=k=>'<svg class="td-icon td-i-'+k+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[k]+'"/></svg>';
const btn=(action,body,extra='',cls='')=>'<button type="button" class="'+cls+'" data-td="'+action+'"'+extra+'>'+body+'</button>';
const aria=x=>' aria-label="'+esc(x)+'"';
const opt=(v,label,selected)=>'<option value="'+esc(v)+'"'+(selected===v?' selected':'')+'>'+esc(label)+'</option>';
const keyText=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/\s+/gu,'');
const empty=()=>({view:'today',filters:{},size:20});
const statusKey=item=>item.row?.assignment_status==='completed'&&item.status==='assigned'?'waitProof':item.status;
const stateKeys=new Set(['assigned','planned','cancelled','completed','suggestion','open','waitProof']);
const themeKeys={"Members' Day":'membersDay','Members Day':'membersDay','R5 Day':'rankDay','Donation King':'donationDay','Game Day':'gameDay','War Hero':'warDay','VS Hero':'vsDay'};
const copyTheme=(theme,t)=>themeKeys[theme]?t(themeKeys[theme]):theme;

export function bindTrainDesk(root,state,lang,api){
 const doc=root.ownerDocument,win=doc.defaultView,t=trainCopy(lang);
 const data=api.manager;
 if(!data||!validDay(data.today))return;
 const today=data.today;
 let current=state.screen??=empty();
 const model=state.stale?null:state.model;
 const fallback=()=>buildTrainTimetable({today,rows:[],members:data.train_identities||data.members||[],
  history:data.history||[],vipHistory:data.vip_passengers||null,absences:data.absences||[],diceResults:api.dice,aliasCoverageComplete:false});
 const ledger=trainLedger(data,api.dice,model||fallback(),api.roster);
 const complete=Array.isArray(data.history)&&!data.summary_only&&
   (data.vip_slots!==2||Array.isArray(data.vip_passengers)&&Array.isArray(api.dice));
 const canEdit=complete&&['R4','R5'].includes(api.role);
 const fmt=(date,full=false)=>new Intl.DateTimeFormat(lang,{timeZone:'UTC',weekday:full?'short':undefined,day:'numeric',month:'short',year:date.slice(0,4)!==today.slice(0,4)?'numeric':undefined}).format(new Date(date+'T12:00Z'));
 const number=v=>Number.isFinite(v)?v.toLocaleString(lang):'—';
 const when=d=>d?'<time datetime="'+esc(d)+'">'+esc(fmt(d))+'</time>':'—';
 const elapsed=n=>n==null?'—':new Intl.NumberFormat(lang,{style:'unit',unit:'day',unitDisplay:'short'}).format(n);
 const rideTitle=slot=>t('one')+' '+slot;
 const original=[...root.children];
 const $=s=>root.querySelector(s);
 const section=(tag,cls)=>{const el=doc.createElement(tag);el.className=cls;return el};
 const odd=state.trainView==='team'||state.trainView==='handover'?state.trainView:null;
 if(odd){current.view='today';current.layer=odd}
 root.classList.add('td-board');
 root.dataset.sheet=state.stale?'error':model?'ready':'idle';

 const nav=section('nav','td-nav');
 nav.setAttribute('aria-label',t('train'));nav.dataset.nativeNoTranslate='';
 nav.innerHTML=['today','plan','history'].map(view=>btn('nav',t(view==='today'?view:view==='plan'?'planNav':'histNav'),' data-train-view="'+view+'"')).join('')+
   btn('settings',icon('gear'),aria(t('settings'))+' title="'+esc(t('settings'))+'"','td-square');
 const note=section('div','td-notice');note.setAttribute('role','status');
 const panels={},sheets={};
 root.append(nav,note);
 for(const id of ['today','plan','history','settings']){
  const panel=panels[id]=section('section','td-page');panel.dataset.trainPanel=id;root.append(panel);
 }
 const dialog=section('dialog','td-dialog');
 dialog.setAttribute('aria-labelledby','td-title');
 dialog.innerHTML='<header><h2 id="td-title"></h2>'+btn('close',icon('close'),aria(t('close')),'td-square')+'</header><div class="td-body"></div><footer class="td-footer" hidden></footer>';
 root.append(dialog);
 const body=$('.td-body'),footer=$('.td-footer');
 for(const id of ['main','team','handover','dice','tools']){
  sheets[id]=section('div','td-sheet td-pane-'+id);sheets[id].hidden=true;body.append(sheets[id]);
 }
 const plan=section('div','td-plan');panels.plan.append(plan);
 const history=section('div','td-history');panels.history.append(history);
 for(const el of [note,plan,panels.today,sheets.main,footer,$('.td-dialog>header'),...(state.twoTrains?[history]:[])])el.dataset.nativeNoTranslate='';
 const settings=panels.settings;
 settings.innerHTML='<h3>'+t('settings')+'</h3>';
 const group=(title,container=settings)=>{
  const el=section('details','td-group');
  el.innerHTML='<summary>'+title+'</summary><div class="td-tools"></div>';container.append(el);
  return el.lastElementChild;
 };
 const connection=group(t('sheetLink')),rotation=group(t('duty')),identity=group(t('aliasesCheck')),technical=group(t('logs')),rules=group(t('rules'));
 const report=group(t('fair'),panels.history);
 const morePlan=group(t('details'),panels.plan);
 const editor=api.editor;
 if(editor)sheets.dice.append(editor);
 // Place every specialist tool once. No secondary tabs or mirrored history.
 for(const el of original){
  if(el.matches('.rz-message,.rz-check,.rz-note,[data-duty-share],[data-duty-share-status]'))sheets.handover.append(el);
  else if(el.matches('.rz-second,.native-duty-war,.native-duty-candidates,.rz-unserved'))sheets.team.append(el);
  else if(el.matches('.native-duty-source,.native-duty-source-settings,[data-train-sheet-status],.rz-sync-result,.native-duty-live')){
   if(el.matches('.native-duty-live')||el.matches('.rz-sync-result')&&(!state.syncNotice||state.syncNotice===t('preview')))el.hidden=true;
   connection.append(el);
  }
  else if(el.matches('.native-duty-identity,.native-duty-identity-status,.native-duty-local-links'))identity.append(el);
  else if(el.matches('.rz-month,.native-duty-next-preview'))morePlan.append(el);
  else if(el.matches('.rz-plan,.rz-week'))rotation.append(el);
  else if(el.matches('.rz-fair'))report.append(el);
  else if(el.matches('.native-row-actions'))sheets.handover.append(el);
  else if(el.matches('.native-fold')&&!el.querySelector('[data-duty-person]')&&el.querySelector('.native-timetable-guide,ul'))rules.append(el);
  else technical.append(el);
 }

 const sourceSettings=connection.querySelector('.native-duty-source-settings');
 if(sourceSettings){
  const summary=sourceSettings.querySelector('summary');
  summary.textContent='Google Sheets · '+t('edit');
  const desc=sourceSettings.querySelector('p.native-muted');if(desc)desc.textContent=t('localSheet');
  const box=sourceSettings.querySelector('.native-fold-body');
  box.insertAdjacentHTML('beforeend',btn('applySource',t('linkApply'),'','td-secondary')+
   (data.sheet_url?btn('defaultSource',t('defaultLink'),'','td-secondary'):''));
  if(state.sourceError)sourceSettings.open=true;
  const refresh=connection.querySelector('[data-train-sheet-sync]');
  refresh.textContent=t('refresh');
  const link=connection.querySelector('a');
  if(link)link.textContent=t('openSheet');
  if(state.sourceError)connection.querySelector('[data-train-sheet-url]').value=state.sourceError;
 }
 if(state.reopenSource||state.sourceError){
  connection.parentNode.open=true;delete state.reopenSource;
 }
 if(model&&canEdit&&state.allowImport){
  const button=doc.createElement('button');button.type='button';button.className='td-secondary';
  button.dataset.trainSheetImport='';button.textContent=t('importPlan');connection.append(button);
 }
 const checklist=sheets.handover.querySelector('.rz-check'),contact=sheets.handover.querySelector('.rz-message');
 if(checklist){
  sheets.handover.prepend(checklist);
  checklist.querySelector('.native-duty-check-heading')?.setAttribute('hidden','');
 }
 if(contact){
  contact.querySelector('summary').textContent=t('contact');
  contact.querySelector('h4')?.remove();
 }
 if(state.twoTrains){
  const status=technical.querySelector(':scope > p.native-muted');
  if(status)status.remove();
  const open=listSafe(data.appointments).filter(x=>x.status==='appointed_not_completed');
  if(open.length){
   const log=section('div','td-audit-list');
   log.innerHTML=open.map(x=>validDay(x.date)?btn('ride',when(x.date)+' · '+name(x.name||t('personUnknown'))+' ›',attrs(x.date,1),'td-secondary'):'').join('');
   technical.prepend(log);
  }
  if(!identity.querySelector('[data-train-identity-search],.native-duty-identity,.native-duty-local-links'))identity.querySelector('.native-duty-identity-status')?.remove();
 }
 const named=api.extras;
 if(named){
  for(const entry of [...named.children]){
   if(entry.matches('.native-train-rotation'))rotation.prepend(entry);
   else if(entry.matches('.native-train-unlinked'))identity.append(entry);
   else if(entry.matches('#native-reward-fairness-body,.native-train-highlights'))report.append(entry);
   else if(entry.matches('.native-train-history'))history.append(entry);
   else if(entry.matches('.native-train-week,.native-train-future,.native-train-unresolved,.native-train-compat'))morePlan.append(entry);
   else technical.append(entry);
  }
 }
 for(const block of [identity,morePlan,technical,report,rules])if(!block.children.length)block.parentNode.hidden=true;
 const setNote=(text,error=false)=>{note.textContent=text;note.classList.toggle('td-warning',error)};
 const alertText=(text,action='settings')=>btn(action,icon('info')+'<span>'+esc(text)+'</span>'+icon('next'),'','td-alert');
 function summary(day){
  const flags=day.slots.filter(r=>r.conflict).length;
  const needs=!complete?t('incomplete'):state.stale?t('sourceOffline'):flags?t('compareData'):model?.identityReviews?.some(x=>!x.localId)?t('aliasesCheck'):state.syncIssues?t('pending'):'';
  return '<header class="td-intro"><div><h2>'+esc(fmt(day.date,true))+'</h2><span>'+esc(copyTheme(day.theme,t))+'</span></div>'+
   '<div><small>'+t('assignee')+(day.estimate?' · '+t('suggestion'):'')+'</small><strong>'+name(day.duty||t('open'))+'</strong></div></header>'+
   (needs?alertText(needs,!complete?'refresh':flags&&!state.stale?'review':'needs'):'');
 }
 const prepared=state.prepared??=new Set();
 const messageKey=item=>[item.date,item.slot,item.driverId,item.passenger,item.row?.revision,item.vip?.vip_revision].join(':');
 function card(item,day){
  const {slot,date,status,driverId,passenger,VIP,canVip}=item;
  const meta=attrs(date,slot),driver=item.name||(status!=='cancelled'&&item.proposal)||'';
  const label=t(stateKeys.has(statusKey(item))?statusKey(item):'unconfirmed');
  const copied=date===today&&prepared.has(messageKey(item))&&status!=='completed'&&item.row?.assignment_status!=='completed';
  const op=slot===1&&day.attestation?'protocol':!driverId?'driver':canVip&&!passenger?'vip':copied?'attest':'message';
  const action={protocol:'checked',attest:'attest',driver:'selectDriver',vip:'selectVip',message:'compose'}[op];
  function person(field,title,value,kind){
   const line=icon(kind)+'<span>'+title+'</span><strong>'+name(value||t('open'))+'</strong>'+icon('next');
   return btn(field,line,meta+aria(rideTitle(slot)+' · '+title+' · '+(value||t('open'))),'td-person'+(value?'':' td-empty'));
  }
  const main=!canEdit||item.duplicate||item.former||item.row?.linked===false?'ride':op;
  const aux=main==='message'?'ride':'message',auxTitle=main==='message'?t('details'):t('message');
  return `<article class="td-ticket" data-td-card="${slot}">
    <header><h3>${icon('train')}${rideTitle(slot)}</h3><span class="td-state" data-state="${esc(status)}">${status==='completed'?icon('tick'):''}${label}</span></header>
    ${person('driver',t('driver'),driver,'person')}
    ${canVip?person('vip','VIP',VIP||(item.vip?.vip_status==='unassigned'?t('vacant'):''),'vip'):''}
    <div class="td-actions">${btn(main,main==='ride'?t('details'):t(action),meta,'td-main')}
    ${btn(aux,icon(aux==='ride'?'info':'letter'),meta+aria(auxTitle+' · '+rideTitle(slot))+' title="'+esc(auxTitle)+'"','td-square')}
    ${main!=='ride'&&aux!=='ride'?btn('ride',icon('info'),meta+aria(t('details')+' · '+rideTitle(slot)),'td-square'):''}</div></article>`;
 }
 function todayHtml(){
  const date=current.date||today,day=ledger.day(date),next=ledger.day(addTrainDays(date,1));
  const other=date!==today;
  return (other?btn('nav',icon('back')+t('planNav'),' data-return-plan','td-back'):'')+summary(day)+
   '<div class="td-pair">'+day.slots.map(item=>card(item,day)).join('')+'</div>'+
   (!other?btn('day','<span>'+t('tomorrow')+' · '+esc(fmt(next.date))+'</span><strong>'+name(next.duty||t('open'))+'</strong>'+icon('next'),' data-date="'+next.date+'"','td-tomorrow rz-next'):'')+
   '<div class="td-minor">'+btn('dice','Dice Game'+(day.dice?' · '+name(day.dice.winner_name):''),attrs(date,1))+
   (!other?btn('handover',t('handover')+' <span data-td-check>'+state.checked.size+'/6</span>'):'')+'</div>';
 }
 function weekHtml(){
  const start=current.week||monday(today);
  const end=addTrainDays(start,6);
  return '<div class="td-week-head">'+btn('prev',icon('back'),aria(t('prevWeek')),'td-square')+
   '<strong>'+esc(fmt(start))+' – '+esc(fmt(end))+'</strong>'+btn('next',icon('next'),aria(t('nextWeek')),'td-square')+'</div>'+
   (start===monday(today)?'':btn('now',t('today'),'','td-back'))+
   '<div class="td-week">'+Array.from({length:7},(_,i)=>{
    const date=addTrainDays(start,i),day=ledger.day(date);
    return btn('day','<span><b>'+esc(fmt(date,true))+'</b> · '+esc(copyTheme(day.theme,t))+'</span><span class="td-owner">'+name(day.duty||t('open'))+(day.estimate?' · '+t('suggestion'):'')+'</span>'+
     day.slots.map(x=>'<span class="td-week-person"><b>'+x.slot+'</b>'+name(x.name||(x.status!=='cancelled'&&x.proposal)||t('open'))+'<small>'+(x.conflict?t('pending'):x.status==='open'?'':t(stateKeys.has(statusKey(x))?statusKey(x):'unconfirmed'))+(x.canVip&&!x.passenger?(x.status==='open'?'':' · ')+'VIP '+t('open'):'')+'</small></span>').join(''),
     ' data-date="'+date+'"'+(date===today?' aria-current="date"':''),'td-day');
   }).join('')+'</div>';
 }

 function eventList(entries){
  return entries.map(x=>{
   const tag=x.kind==='archive'?t('rides'):x.kind==='record'?t('logEntry'):x.kind==='dice'?'Dice Game':x.kind==='vip'?'VIP '+x.slot:x.kind==='sheet'?t('sheetOnly')+' '+x.slot:rideTitle(x.slot);
   const desc=x.kind==='dice'?x.row.roll_value??'':x.kind==='vip'?x.status==='selected'?t('assigned'):t('vacant'):
     t(stateKeys.has(statusKey({row:x.row,status:x.status}))?statusKey({row:x.row,status:x.status}):'unconfirmed');
   const linked=x.id&&ledger.names.get(x.id);
   const who=name(x.name||t('personUnknown'))+(x.archiveIndex!=null||linked&&['former','archived'].includes(linked.status)?'<small>'+esc(t('formerShort'))+'</small>':'');
   if(x.archiveIndex!=null)return btn('archive','<span>'+who+'</span>'+when(x.date),' data-member="'+x.archiveIndex+'"','td-event td-archive');
   return '<div class="td-event">'+(x.id?btn('person',who,' data-member="'+esc(x.id)+'"','td-name'):'<span>'+who+'</span>')+
    btn(x.kind==='dice'?'dice':'ride','<span>'+when(x.date)+' · '+tag+'</span><small>'+esc(desc)+'</small>'+icon('next'),
     attrs(x.date,x.slot||1)+(x.kind==='record'?'':x.kind==='dice'?' data-native-dice-date="'+x.date+'"':' data-oc-ride="'+x.date+'" data-oc-slot="'+x.slot+'"'),'td-record')+'</div>';
  }).join('')||'<p class="td-sub">'+t('noResults')+'</p>';
 }
 function filtered(){
  const f=current.filters;
  return ledger.events.filter(x=>(!f.member||x.search.includes(keyText(f.member)))&&(!f.date||x.date===f.date)&&
    (!f.start||x.date>=f.start)&&(!f.end||x.date<=f.end)&&(!f.slot||x.slot===Number(f.slot))&&
    (!f.kind||x.kind===f.kind||x.kind==='archive'&&f.kind==='driver')&&(!f.status||x.status===f.status)&&
    (!f.former||x.archiveIndex!=null||['former','archived'].includes(x.person?.status)));
 }
 function results(){
  const entries=filtered();
  history.querySelector('[data-native-history-count]').textContent=number(entries.length);
  history.querySelector('.native-train-history-list').innerHTML=eventList(entries.slice(0,current.size))+
    (entries.length>current.size?btn('more',t('moreResults'),'','td-secondary'):'');
 }
 function historyHtml(){
  const f=current.filters;
  const select=(k,label,options)=>'<label>'+label+'<select data-history="'+k+'">'+opt('',t('all'),f[k])+options.map(([id,text])=>opt(id,text,f[k])).join('')+'</select></label>';
  const date=(k,title)=>'<label>'+title+'<input type="date" data-history="'+k+'" '+(k==='date'?'id="native-train-history-date"':'')+' value="'+esc(f[k])+'"></label>';
  const expanded=Object.keys(f).some(k=>k!=='member'&&f[k]);
  history.innerHTML=`<details class="native-train-history td-log" open><summary hidden>${t('histNav')}</summary>
   <div class="td-query"><label>${icon('search')}<input type="search" data-history="member" id="native-train-history-member" autocomplete="off" placeholder="${esc(t('findMember'))}" aria-label="${esc(t('findMember'))}" value="${esc(f.member)}"></label>${btn('reset',icon('close'),aria(t('clear')),'td-square')}</div>
   <details class="td-group td-filters" ${expanded?'open':''}><summary>${t('filter')} <b data-native-history-count aria-live="polite"></b></summary>
   <div class="td-filter-grid">${date('date',t('date'))}${select('kind',t('role'),[['driver',t('driver')],['vip','VIP'],['dice','Dice Game'],['sheet',t('sheetOnly')],['record',t('logEntry')]])}
   ${date('start',t('from'))}${date('end',t('until'))}
   ${select('slot',t('one'),[['1','1'],['2','2']])}${select('status',t('kind'),['completed','planned','assigned','cancelled'].map(k=>[k,t(k)]))}
   <label class="td-checkbox"><input type="checkbox" data-history="former" ${f.former?'checked':''}>${t('former')}</label></div></details>
   <div class="native-train-history-list"></div></details>`;
  results();
 }
 function individual(id){
  const stats=ledger.stats(id),m=ledger.names.get(id);
  const measure=(k,v)=>'<div><dt>'+esc(k)+'</dt><dd>'+v+'</dd></div>';
  return '<dl class="td-numbers">'+measure(t('last'),when(stats.last))+
   measure(t('rides')+' · '+t('confirmed'),number(stats.rides))+measure(t('lastVip'),when(stats.lastVip))+
   measure('VIP · '+t('rewards'),number(stats.vipCount))+measure(t('sinceRide'),esc(elapsed(stats.days)))+
   (stats.review?.weeks?measure(t('fair'),number(stats.review.score)):'')+'</dl>'+
   (m&&['former','archived'].includes(m.status)?'<p>'+t('former')+'</p>':'')+eventList(stats.events);
 }
 const pickerFields=(kind,slot)=>kind==='vip'?['lastVip','vipCount','VIP '+slot]:['last','rides',t('rides')];
 let choices=[];
 function explanation(m,item,isVip){
  if(m.blocked)return t(m.blocked);
  if(m.reason==='cooldown')return t('cooldown')+(m.recentDate?' · '+t('lastBooked')+' '+fmt(m.recentDate):'');
  if(isVip)return '';
  if(item.proposedId===m.id)return t('samePlan');
  if(m.rotation&&item.rank!=='R3')return t('duty');
  const ev=m.metric,parts=[];
  if(current.date===today||!current.date){
   if(ev?.warObservation)parts.push(ev.warObservation.note);
   if(Number.isFinite(ev?.killGain))parts.push(t('kills')+' +'+number(ev.killGain));
   if(Number.isFinite(ev?.goalDays))parts.push('VS '+ev.goalDays+'/6');
   if(Number.isFinite(ev?.donations))parts.push(t('donations')+' '+number(ev.donations));
  }
  if(Number.isFinite(m.points))parts.push((m.reference?t('provisional')+' · ':'')+number(m.points));
  if(item.rank==='R3'&&ledger.day(item.date).dice?.winner_id===m.id)parts.push('Dice Game');
  if(m.recommended&&!parts.length&&m.last)parts.push(t('pick')+' · '+elapsed(m.days));
  return parts.join(' · ');
 }
 function candidateList(){
  const {kind,slot,date,query,mode,choice}=current;
  const vip=kind==='vip',item=ledger.day(date).slots[slot-1],target=$('[data-td-choices]');
  if(!target||!item)return;
  const [last,total,label]=pickerFields(kind,slot);
  const people=choices.filter(m=>(!query||m.search.includes(keyText(query)))&&(query||
    (mode==='pick'?m.recommended:mode==='never'?m[total]===0&&!m.blocked:!m.blocked)));
  if(mode==='waiting')people.sort((a,b)=>(a[last]||'').localeCompare(b[last]||'')||a.name.localeCompare(b.name));
  const content=people.slice(0,current.limit||12).map(m=>{
   const reason=explanation(m,item,vip);
   const facts=m[total]===0&&!vip?t('never'):(m[last]?t(last)+' '+fmt(m[last]):t(last)+' —')+' · '+(vip?'VIP':label)+' '+number(m[total]);
   return '<div class="td-candidate">'+btn('pick','<strong>'+name(m.name)+'</strong><span>'+esc(facts)+'</span>'+
    (reason?'<small>'+esc(reason)+'</small>':'')+(choice===m.id?icon('tick'):''),
    ' data-id="'+esc(m.id)+'" aria-pressed="'+(choice===m.id)+'"'+(m.blocked?' disabled':''),'td-option')+
    btn('person',icon('info'),' data-member="'+esc(m.id)+'"'+aria(t('history')+' · '+m.name),'td-square')+'</div>';
  }).join('');
  target.innerHTML=(content||'<p class="td-sub">'+t('noResults')+'</p>')+
   (people.length>(current.limit||12)?btn('morePeople',t('moreResults'),'','td-secondary'):'');
  updateSave();
 }
 function updateSave(){
  const submit=footer.querySelector('[data-td="save"]');if(!submit)return;
  const selected=choices.find(x=>x.id===current.choice);
  const item=ledger.day(current.date).slots[current.slot-1];
  const vip=current.kind==='vip',previous=vip?item.passenger:item.driverId;
  const same=previous===current.choice&&(!vip&&current.note===String(item.row?.note||'')||vip);
  const needsCheck=!!selected&&!vip&&(item.conflict||selected.reason==='cooldown'||item.proposal&&item.proposedId!==selected.id);
  const confirm=footer.querySelector('[data-td-confirm]');
  if(confirm)confirm.parentElement.hidden=!needsCheck;
  submit.disabled=!selected||!!selected.blocked||same||(needsCheck&&!confirm?.checked)||!!state.saving||!!current.refreshRequired;
  footer.querySelector('output').innerHTML=selected?name(selected.name):'';
 }
 function action(label,content=''){
  footer.hidden=false;footer.innerHTML=content+'<p class="td-error" role="alert"></p>'+btn('save',label,'','td-main');
 }
 function picker(item,kind){
  const vip=kind==='vip';
  current.kind=kind;
  const prev=vip?item.vip:item.row;
  current.revision??=prev?(vip?prev.vip_revision:prev.revision):0;
  current.note??=item.row?.note||'';
  current.choice??=vip?item.passenger:item.driverId;
  choices=ledger.candidates(item.date,item.slot,kind);
  current.mode??=choices.some(p=>p.recommended)?'pick':'allAvail';
  const options=['pick','waiting',...(!vip?['never']:[]),'allAvail'];
  sheets.main.innerHTML=`<div class="td-picker">
    <label class="td-search">${icon('search')}<input type="search" autocomplete="off" data-td-input="query" placeholder="${esc(t('findMember'))}" aria-label="${esc(t('findMember'))}" value="${esc(current.query)}"></label>
    <div class="td-sort"><select data-td-input="mode" aria-label="${esc(t('filter'))}">${options.map(s=>opt(s,t(vip&&s==='pick'?'byVip':s),current.mode)).join('')}</select>
    <b>${vip?(item.date>='2026-12-22'?'VIP · R3':'VIP'):esc(item.rank||t('driver'))}</b></div>
    ${item.proposal&&!vip&&!item.driverId?'<p class="td-sub">'+t('sheetOnly')+' · '+name(item.proposal)+'</p>':''}
    <div data-td-choices></div>
    ${!vip?'<label>'+t('note')+'<input data-td-input="note" maxlength="300" value="'+esc(current.note)+'"></label>':''}
    ${!vip&&item.slot===2&&item.date===today&&model?btn('team',t('fair')+' ›','','td-secondary'):''}
    ${vip&&item.passenger?btn('removeVip',t('removeVip'),'','td-danger'):!vip&&item.driverId?btn('cancel',t('revoke'),'','td-danger'):''}
   </div>`;
  action(t(vip?'saveVip':'store'),'<output></output><label class="td-checkbox" hidden><input type="checkbox" data-td-confirm>'+t('confirmSwap')+'</label>');
  candidateList();
 }

 function message(day,item){
  const who=item.driverId&&item.name||'',vip=item.passenger&&item.VIP||'';
  const lines=[rideTitle(item.slot)+' · '+item.date,t('driver')+' · '+(who||t('notSaved')),'VIP · '+(vip||t('notSaved'))];
  const options=[['summary',t('savedOnly'),lines.join('\n')]];
  if(who){
   options.push(['invitation',t('invite'),copyTrainText('invitation',who)]);
   if(state.selectedMemberId===item.driverId&&state.messageReason)options.push(['praise',t('praise'),copyTrainText('praise',who,'',state.messageReason)]);
  }
  if(vip)options.push(['vip','VIP',copyTrainText('vip',vip)]);
  options.push(['guide',t('trainGuide'),copyTrainText('guide')]);
  const active=options.find(x=>x[0]===current.template)||options[0];
  const sheet=sheets.main;
  sheet.innerHTML='<label>'+t('message')+'<select data-td-input="template">'+options.map(x=>opt(x[0],x[1],active[0])).join('')+'</select></label>'+
   '<textarea rows="7" maxlength="16000" data-td-input="draft"'+aria(t('message'))+'>'+esc(current.draft??active[2])+'</textarea>'+
   '<p role="status" data-td-copied></p>'+btn('copy',t('copyText'),'','td-main')+
   (day.date===today?btn('handover',t('handover')+' · '+t('tasks')+' ›','','td-secondary'):'');
 }
 function rideInfo(day,item){
  const controls=[],confirmed=item.status==='completed';
  const person=(id,title,display)=>'<div class="td-facts"><small>'+title+'</small>'+
   (id?btn('person',name(display)+' ›',' data-member="'+esc(id)+'"','td-name'):'<strong>'+name(display||t('vacant'))+'</strong>')+'</div>';
  if(canEdit&&!item.duplicate&&!item.former){
   const correction=confirmed&&item.slot===1&&item.row?.source!=='operator_attested_protocol';
   if((correction||!confirmed&&(item.row?.linked===false||item.date<'2026-12-09'||!state.twoTrains))&&item.date>='2026-01-01')
    controls.push(btn('legacy',t('edit')+' · '+t('driver'),'','td-secondary'));
   else if(!confirmed&&item.date>='2026-01-01')controls.push(btn('driver',t('edit')+' · '+t('driver'),'','td-secondary'));
   if(item.canVip)controls.push(btn('vip',t('edit')+' · VIP','','td-secondary'));
   if(item.slot===1&&day.attestation)controls.push(btn('protocol',t('checked'),'','td-main'));
   else if(item.driverId&&!confirmed&&item.date<=today&&item.row?.assignment_status!=='completed')controls.push(btn('attest',t('attest'),'','td-main'));
   if(item.driverId&&!confirmed)controls.push(btn('cancel',t('revoke'),'','td-danger'));
  }
  const status=t(stateKeys.has(statusKey(item))?statusKey(item):'unconfirmed');
  const log=listSafe(data.appointments).filter(x=>x.date===item.date&&(!item.driverId||x.member_id===item.driverId));
  return '<p class="td-sub">'+status+'</p>'+person(item.driverId,t('driver'),item.name)+(item.canVip?person(item.passenger,'VIP',item.VIP||(item.vip?.vip_status==='unassigned'?t('vacant'):t('unknown'))):'')+
   (item.proposal&&(!item.driverId||item.proposedId!==item.driverId)?'<p>'+t('sheetOnly')+' · '+name(item.proposal)+'</p>':'')+
   (item.conflict?'<p class="td-warning">'+t('conflict')+'</p>':'')+
   (item.former?'<p>'+t('former')+'</p>':'')+
   (item.row?.note?'<p>'+esc(item.row.note)+'</p>':'')+
   controls.join('')+btn('message',t('compose'),'','td-secondary')+
   '<details class="td-group"><summary>'+t('source')+'</summary><div>'+
   (item.row?.original_name?'<p>'+t('original')+' · '+name(item.row.original_name)+'</p>':'')+
   (day.projected?.notes?'<p>'+esc(day.projected.notes)+'</p>':'')+
   (item.plan?.warnings||[]).map(w=>'<p>'+esc(w.startsWith('Rotation differs')?t('rotationCheck')+' · '+(item.plan.expected?.name||''):w)+'</p>').join('')+
   log.map(r=>'<p>'+t('logs')+' · '+esc(r.appointed_at)+' · '+name(r.name)+' · '+t(r.status==='completed'?'confirmed':'unconfirmed')+'</p>').join('')+
   '<p>'+esc(item.date)+' · '+esc(item.row?.source||t('unknown'))+'</p></div></details>';
 }
 function closeModal(){
  if(dialog.open)dialog.close?.();
  dialog.removeAttribute('open');dialog.hidden=true;
  sheets.main.replaceChildren();footer.replaceChildren();
  if(api.editor)api.editor.replaceChildren();
  current.layer=null;
 }
 function displayLayer(){
  const {layer}=current,date=current.date||today,slot=current.slot||1;
  if(!layer){closeModal();return}
  const day=ledger.day(date),item=day.slots[slot-1];
  if(!item){closeModal();return}
  for(const el of Object.values(sheets))el.hidden=true;
  let active=sheets.main,title=rideTitle(slot)+' · '+fmt(date);
  sheets.main.replaceChildren();footer.hidden=true;footer.replaceChildren();
  if(layer==='handover'||layer==='team'){
   active=sheets[layer];title=t(layer==='team'?'fair':layer);
   if(layer==='handover'){
    if(contact)contact.open=!!state.selectedMemberId;
    if(checklist)checklist.open=!state.selectedMemberId;
   }else{
    const detail=active.querySelector('.native-duty-candidates');
    if(detail)detail.open=true;
   }
  }else if(layer==='dice'||layer==='legacy'){
   active=sheets.dice;title=(layer==='dice'?'Dice Game':rideTitle(slot))+' · '+fmt(date);
   if(layer==='dice')api.diceEditor(date);else api.oldEditor(date,slot);
  }else if(layer==='driver'||layer==='vip'){
   title=(layer==='driver'?t('selectDriver'):t('selectVip'))+' · '+rideTitle(slot);
   picker(item,layer);
  }else if(layer==='preview'){
   title=t('message');
   sheets.main.innerHTML='<textarea rows="9" data-td-input="draft"'+aria(title)+'>'+esc(current.draft)+'</textarea>'+
    '<p role="status" data-td-copied></p>'+btn('copy',t('copyText'),'','td-main');
  }else if(layer==='message'){
   title=t('message')+' · '+rideTitle(slot);message(day,item);
  }else if(layer==='archive'){
   const archived=ledger.archive[Number(current.member)];
   title=archived?.label||t('former');
   const dates=archived?.dates||[];
   sheets.main.innerHTML='<p>'+t('former')+'</p><p>'+t('rides')+' · '+number(dates.length)+'</p>'+
    dates.map(d=>'<p class="td-facts">'+when(d)+'</p>').join('');
  }else if(layer==='person'){
   title=ledger.names.get(current.member)?.name||t('history');
   sheets.main.innerHTML=individual(current.member);
  }else if(['cancel','attest','protocol','removeVip'].includes(layer)){
   const isVip=layer==='removeVip';
   const label=t(({cancel:'revoke',attest:'attest',protocol:'checked',removeVip:'removeVip'})[layer]);
   current.choice=isVip?null:layer==='protocol'?day.attestation?.member_id:item.driverId;
   current.kind=isVip?'vip':layer;
   current.revision=isVip?item.vip?.vip_revision:item.row?.revision??0;
   sheets.main.innerHTML='<h3>'+label+'</h3><p>'+esc(date)+' · '+name(isVip?item.VIP:layer==='protocol'?day.attestation?.name:item.name)+'</p>'+
    (layer==='attest'?'<p>'+t('attestInfo')+'</p>':layer==='protocol'?'<p>'+esc(day.attestation?.appointed_at)+'</p><label class="td-checkbox"><input type="checkbox" data-td-proof>'+t('attestProof')+'</label>':'');
   action(label);
   if(layer==='protocol')footer.querySelector('button').disabled=true;
  }else sheets.main.innerHTML=rideInfo(day,item);
  if(current.refreshRequired&&!footer.hidden){
   footer.querySelector('[data-td=save]').disabled=true;
   footer.querySelector('.td-error').innerHTML=t('unverifiedWrite')+btn('refresh',t('refresh'),'','td-secondary');
  }
  active.hidden=false;$('#td-title').textContent=title;
  dialog.hidden=false;
  if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','')}
  body.scrollTop=current.y||0;
  $('.td-dialog header button').focus({preventScroll:true});
 }
 function display(){
  state.trainView=current.view;
  root.dataset.activeView=current.view;
  for(const [id,p] of Object.entries(panels))p.hidden=id!==current.view;
  const activeView=current.view==='today'&&current.date&&current.date!==today?'plan':current.view;
  for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String((b.dataset.trainView||'settings')===activeView));
  if(current.view==='today')panels.today.innerHTML=todayHtml();
  if(current.view==='plan')plan.innerHTML=weekHtml();
  if(current.view==='history'){
   if(state.twoTrains)historyHtml();
   const fold=history.querySelector('.native-train-history');
   if(fold)fold.open=true;
  }
  displayLayer();
 }
 function move(next,button,record=true){
  if(state.saving)return;
  if(dialog.open)current.y=body.scrollTop;
  if(record)api.push(button);
  current=state.screen={...next};
  if(!current.layer)setNote('');
  display();
  if(!current.layer){
   if(nav.getBoundingClientRect().top<0)nav.scrollIntoView?.({block:'start'});
   if(button&&!button.isConnected)nav.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  }
 }
 function pane(layer,button,options={}){
  const slot=Number(options.slot||current.slot||1);
  const date=options.date||current.date||today;
  const item=ledger.day(date).slots[slot-1];
  if(!item)return;
  if(layer==='driver'&&(!canEdit||item.duplicate||item.former||item.status==='completed'||item.row?.linked===false))layer='ride';
  if(layer==='legacy'&&(item.former||item.duplicate||!canEdit||date<'2026-01-01'||item.status==='completed'&&(slot!==1||item.row?.source==='operator_attested_protocol')))layer='ride';
  if(layer==='driver'&&(!state.twoTrains||date<'2026-12-09'))layer='legacy';
  if(layer==='vip'&&(!canEdit||item.duplicate||item.former||!item.canVip))layer='ride';
  const next={view:current.view,filters:current.filters,size:current.size,week:current.week,layer,slot,date,member:options.member};
  if(layer==='driver'&&slot===2&&date===today&&state.selectedMemberId)next.choice=state.selectedMemberId;
  move(next,button,!!button);
 }
 function back(){
  if(state.saving)return;
  if(current.layer&&api.back())return;
  current.layer=null;closeModal();
 }
 dialog.addEventListener('cancel',ev=>{ev.preventDefault();back()});
 dialog.addEventListener('click',ev=>{if(ev.target===dialog&&ev.clientX&&ev.clientY){
  const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)back();
 }});
 async function save(button){
  if(!canEdit||state.saving||state.importing||current.refreshRequired||button.disabled||!current.layer||!api.live())return;
  const {date,slot,kind,choice:id,note:comment,revision}=current;
  const alert=footer.querySelector('.td-error');
  button.disabled=true;state.saving=true;
  const allowed=()=>root.isConnected&&api.live();
  try{
   const fresh=await saveTrainChange({request:api.request,role:api.role,data,ledger,date,slot,kind,id,note:comment,revision,live:allowed});
   if(!allowed())return;
   const lookup=fresh.history?.find(r=>r.date===date&&(r.slot||1)===slot);
   const text=kind==='attest'&&lookup?.status==='assigned'?t('waitProof'):t('verifiedWrite');
   current=state.screen={view:current.view,filters:current.filters,size:current.size,week:current.week,date:current.view==='today'&&date!==today?date:undefined};
   await api.saved(fresh,text);
  }catch(err){
   if(!allowed())return;
   current.refreshRequired=true;
   alert.textContent=err.status===403?t('readOnly'):err.status===409||err.message==='conflict'?t('changedElsewhere'):t('unverifiedWrite');
   alert.insertAdjacentHTML('beforeend',btn('refresh',t('refresh'),'','td-secondary'));
  }finally{state.saving=false}
 }
 function filterInput(ev){
  const el=ev.target,f=el.dataset.history,k=el.dataset.tdInput;
  if(f){
   setNote('');
   ev.stopPropagation();current.filters[f]=el.type==='checkbox'?el.checked:el.value;
   if(f==='date'&&el.value){current.filters.start=current.filters.end='';for(const field of ['start','end'])history.querySelector('[data-history="'+field+'"]').value=''}
   if((f==='start'||f==='end')&&el.value){current.filters.date='';history.querySelector('#native-train-history-date').value=''}
   current.size=20;results();
  }
  if(k){
   current[k]=el.value;
   if(k==='query'||k==='mode'){
    current.limit=12;
    current.choice=null;
    if(k==='mode'){$('[data-td-input="query"]').value='';current.query=''}
    candidateList();
   }else if(k==='template'){delete current.draft;message(ledger.day(current.date),ledger.day(current.date).slots[current.slot-1])}
   else if(k==='note')updateSave();
  }
  if(el.hasAttribute('data-td-confirm'))updateSave();
  if(el.hasAttribute('data-td-proof'))footer.querySelector('button').disabled=!el.checked||!!current.refreshRequired;
 }
 root.addEventListener('input',filterInput);
 root.addEventListener('change',ev=>{if(ev.target.dataset.history)ev.stopPropagation()});

 root.addEventListener('click',async ev=>{
  const b=ev.target.closest?.('[data-td]');if(!b||b.disabled)return;
  ev.preventDefault();ev.stopPropagation();
  if(state.saving||state.importing)return;
  const {td:id,date,member,slot}=b.dataset;
  if(id==='nav'||id==='settings'){
   const view=id==='settings'?'settings':b.dataset.trainView||'plan';
   move({...empty(),view,week:current.week},b,ev.isTrusted);return;
  }
  if(id==='close'){back();return}
  if(id==='review'){
   const day=ledger.day(current.date||today),item=day.slots.find(x=>x.conflict);
   if(item){pane('ride',b,{date:day.date,slot:item.slot});return}
  }
  if(id==='needs'||id==='review'){
   move({...empty(),view:'settings'},b);
   const area=id==='review'||model?.identityReviews?.some(r=>!r.localId)?identity:connection;
   const dest=area.parentElement.hidden?connection:area;
   dest.parentElement.open=true;dest.querySelectorAll('details.native-duty-identity').forEach(el=>{el.open=true});
   dest.parentElement.scrollIntoView?.({block:'nearest'});return;
  }
  if(id==='prev'||id==='next'||id==='now'){
   move({...empty(),view:'plan',week:id==='now'?monday(today):addTrainDays(current.week||monday(today),id==='prev'?-7:7)},b);return;
  }
  if(id==='day'){move({...empty(),date,week:monday(date)},b);return}
  if(id==='pick'){
   current.choice=b.dataset.id;
   const check=$('[data-td-confirm]');if(check)check.checked=false;
   for(const option of root.querySelectorAll('[data-td=pick]')){
    option.setAttribute('aria-pressed',String(option===b));
    option.querySelector('.td-i-tick')?.remove();
   }
   b.insertAdjacentHTML('beforeend',icon('tick'));updateSave();return;
  }
  if(id==='save'){await save(b);return}
  if(id==='refresh'){await api.refresh(b);return}
  if(id==='applySource'||id==='defaultSource'){
   const field=$('[data-train-sheet-url]');
   if(id==='defaultSource')field.value=data.sheet_url;
   if(!field.value.trim()||!field.reportValidity()){field.focus();return}
   state.useDefault=id==='defaultSource';
   $('[data-train-sheet-sync]').click();return;
  }
  if(id==='morePeople'){current.limit=(current.limit||12)+20;candidateList();return}
  if(id==='more'){current.size+=20;results();return}
  if(id==='reset'){current.filters={};current.size=20;historyHtml();return}
  if(id==='copy'){
   const input=$('[data-td-input=draft]'),status=$('[data-td-copied]');
   try{
    if(!input.value.trim())throw Error();
    const chosen=current;
    await win.navigator.clipboard.writeText(input.value);
    if(chosen!==current||!api.live())return;
    status.textContent=t('copied');
    if(current.layer==='message'&&(!current.template||current.template==='summary')){
     const item=ledger.day(current.date).slots[current.slot-1];
     if(item)prepared.add(messageKey(item));
    }
   }catch{input.focus();input.select();status.textContent=t('selectCopy')}
   return;
  }
  pane(id,b,{date,member,slot});
 });
 root.desk={
  restore(screen){current=state.screen=screen?structuredClone(screen):empty();display()},
  open:pane,update:setNote,
  preview(text,button){move({...current,layer:'preview',y:0,draft:text},button)},
  jump(view,date,slot){
   current=state.screen={...empty(),view:['history','vip','rewards'].includes(view)||date?'history':view==='plan'?'plan':'today'};
   if(view==='vip')current.filters.kind='vip';
   if(date)current.filters.date=date;
   if(view==='team'||view==='handover')current.layer=view;
   display();
   if(view==='rewards')report.parentNode.open=true;
  }
 };
 display();
 if(state.notice){setNote(state.notice);delete state.notice}
}
function listSafe(value){return Array.isArray(value)?value:[]}
