import {OFFICER_AREAS,officerLabel,officerIcon} from './officer-navigation.js';
import {officerCopy} from './officer-copy.js';
import {readinessMetrics} from './officer-readiness.js';
import {icon} from './icons.js';

const terms={
  members:'spielerakte spieler player players roster members profil profile akte speileraktive spieleraktiv',
  registry:'archiv archive ehemalig former rank ranks rang',watch:'zuordnung reconciliation',readiness:'bereitschaft readiness',
  absences:'abwesenheit absence away vertretung',donations:'spende spenden donation donations gifts',
  vs:'vs vps vs-punkte duell duel score punkte',train:'zug züge zuge trains train zugfahrten vip',
  diplomacy:'diplomacy diplomatie',duelLeague:'league liga',events:'termine kalender events calendar',
  reviews:'ocr prüfung prüffall prueffall review reviews cases zuordnung korrektur',tasks:'aufgaben tasks',
  activity:'protokoll log history',access:'code login zugang passwort password',dataQuality:'qualität quality',
  requirements:'minimum mindestanforderungen limits target settings einstellungen regeln',
  lwImport:'lw import csv',opponentIntel:'gegner opponent gegneranalyse',allianceAnalysis:'allianzanalyse alliance analysis',
  weeklyReport:'wochenbericht wochenberichte weekly report r4-bericht',allianceTrends:'entwicklung trends',
};
const list=x=>Array.isArray(x)?x:[];
const norm=value=>String(value??'').normalize('NFKC').toLowerCase()
  .replace(/[\u200b-\u200f\ufeff]/gu,'').replace(/\s+/gu,' ').trim();
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/gu,'').replace(/ß/g,'ss').normalize('NFC');
const period=week=>String(week).replace(/^(\d{4})-W(\d\d)$/,'$1-W$2 W$2 KW$2 KW $2 Week $2');
const verified=value=>value===1||value===true;
function aliases(m){
  // The train identity snapshot marks confirmed rows explicitly. Do not index OCR candidates.
  return list(m.aliases).filter(a=>a&&a.verified!==false&&a.verified!==0&&a.confirmed!==false&&a.confirmed!==0&&
    (verified(a.verified)||verified(a.confirmed))).map(a=>a.alias).filter(Boolean);
}
export function searchRecords(data={},language='de'){
  const t=officerCopy(language);
  const items=[];
  function add(key,label,context,words,action,score=95,also=[]){
    if(!label)return;
    const title=norm(label),alias=also.map(norm);
    items.push({key,label:String(label),context,action,score,title,alias,
      words:fold(norm(words)),haystack:fold(norm([label,...also,context,words].join(' ')))});
  }
  for(const [area,panels] of Object.entries(OFFICER_AREAS)){
    for(const panel of panels) {
      const words=[terms[panel],t(area),panel==='requirements'?t('settings'):''].join(' ');
      add('fn:'+panel,officerLabel(panel,t),t(area),words,{panel});
    }
  }
  add('fn:vip',t('history')+' · VIP',t('train'),'vip vip-historie vip-verlauf',{panel:'train',jump:'vip'});
  for(const [panel,jump,label,extra] of [
    ['train','team',t('team'),'candidate rotation team'],['train','plan',t('plan'),'schedule fahrplan'],
    ['train','handover',t('handover'),'dienst message kopieren ics'],['train','history',t('history'),'vip archiv'],
    ['members','compare',t('compare'),'cohort gruppenvergleich'],['vs','vsHistory',t('history'),'longterm trend'],
    ['donations','donationHistory',t('history'),'spendenverlauf'],['train','rewards',t('rewards'),'vip fairness'],
    ['events','insights',t('reports'),'insights'],['members','former',t('former'),'archived former archiviert']
  ])add('jump:'+jump,label,officerLabel(panel,t),extra+' '+terms[panel],{panel,jump},90);
  for(const metric of readinessMetrics){
    const label=/^t[1-4]_power$/.test(metric)?metric.slice(0,2).toUpperCase()+' · '+t('power'):
      ['vip','hq'].includes(metric)?metric.toUpperCase():t(metric);
    add('metric:'+metric,label,t('readiness'),metric.replaceAll('_',' ')+' '+terms.readiness,{panel:'readiness',metric});
  }
  const trains=data.trains||{};
  const identities=trains.train_identities?.members||trains.train_identities;
  const players=new Map();
  for(const m of [...list(data.ops?.members),...list(identities),...list(data.members)]){
    if(!m?.id||!m.name)continue;
    const prior=players.get(m.id);
    players.set(m.id,{...prior,...m,names:[...new Set([...(prior?.names||[]),...aliases(m)])]});
  }
  for(const m of players.values()){
    const former=['former','archived','inactive'].includes(m.lifecycle||m.status);
    add('member:'+m.id,m.name,[m.rank,former?t('archive'):t('profile')].filter(Boolean).join(' · '),
      former?'archiv ehemalig former':'',{panel:'members',member:m.id},100,m.names);
  }
  const vips=list(trains.vip_passengers);
  const passengers=new Map(vips.map(v=>[v.ride_date+'|'+(v.slot||1),v]));
  const rides=new Map();
  const validDate=date=>/^\d{4}-\d\d-\d\d$/.test(date);
  for(const trip of list(trains.calendar))if(validDate(trip.date)){
    rides.set(trip.date+'|1',{...trip,...trip.entry,slot:1});
    if(trip.second)rides.set(trip.date+'|2',{date:trip.date,type:trip.type,...trip.second,slot:2});
  }
  for(const trip of list(trains.history))if(validDate(trip.date))rides.set(trip.date+'|'+(trip.slot||1),trip);
  for(const vip of vips)if(validDate(vip.ride_date)&&!rides.has(vip.ride_date+'|'+(vip.slot||1)))rides.set(vip.ride_date+'|'+(vip.slot||1),{date:vip.ride_date,slot:vip.slot||1});
  for(const [key,trip] of rides){
    const slot=trip.slot||1, date=trip.date;
    const vip=passengers.get(key);
    const when=date.split('-').reverse().join('.');
    const label=[t('train')+' · '+slot,trip.driver,vip?.vip_name?'VIP · '+vip.vip_name:''].filter(Boolean).join(' · ');
    add('trip:'+key,date,label,[when,trip.type,t('driver'),'zug train',vip?.vip_name?'VIP':''].join(' '),{panel:'train',date,slot},92);
  }
  for(const [panel,source] of [['vs',data.vs],['donations',data.donations]]){
    const weeks=new Set([...list(source?.weeks).map(w=>w.week),data.alerts?.[panel]?.week].filter(Boolean));
    for(const week of weeks)add(panel+':'+week,week,officerLabel(panel,t),period(week)+' '+terms[panel],{panel,week},92);
  }
  for(const match of list(data.opponents?.matches)){
    if(match.iso_week&&match.alliance_tag)add('opponent:'+match.id,match.alliance_tag,t('opponentIntel')+' · '+match.iso_week,
      [period(match.iso_week),terms.opponentIntel,match.alliance_name,match.server_number&&'S'+match.server_number].filter(Boolean).join(' '),{panel:'opponentIntel',week:match.iso_week},95);
  }
  for(const item of list(data.reviews)){
    if(!item.id||item.status&&item.status!=='open'&&item.status!=='pending')continue;
    add('review:'+item.id,item.source_name||t('unknown'),[t('reviews'),item.context?.date||item.week].filter(Boolean).join(' · '),
      [t('pending'),item.metric,item.kind,item.category,terms.reviews].join(' '),{panel:'reviews',review:item.id},93);
  }
  for(const task of list(data.ops?.tasks)){
    if(!task.id||['done','completed','cancelled'].includes(task.status))continue;
    add('task:'+task.id,task.title,[t('tasks'),task.due_date].filter(Boolean).join(' · '),terms.tasks,{panel:'tasks',record:task.id},92);
  }
  for(const entry of list(data.ops?.events)){
    const label=({marshall_guard:'Marshall Guard',zombie_siege:'Zombie Siege',desert_storm:'Desert Storm'})[entry.event_type];
    if(entry.id&&label&&validDate(entry.event_date))add('event:'+entry.id,label,entry.event_date+' · '+t('events'),terms.events,{panel:'events',record:entry.id},92);
  }
  return items;
}
export function searchOfficer(records,query){
  const exact=norm(query);
  if(!exact)return [];
  const needle=fold(exact),parts=needle.split(' ');
  const results=[];
  for(const row of records){
    let rank=0;
    if(row.title===exact)rank=row.score;
    else if(row.key==='fn:vip'&&exact==='vip')rank=95;
    else if(row.alias.includes(exact))rank=98;
    else if(needle==='zug'&&row.action.panel==='access')continue;
    else if(fold(row.title).startsWith(needle)||row.alias.some(a=>fold(a).startsWith(needle)))rank=85;
    else if(row.words.split(' ').includes(needle))rank=80;
    else if(fold(row.title).includes(needle)||row.alias.some(a=>fold(a).includes(needle)))rank=70;
    else if(parts.every(part=>row.haystack.includes(part)))rank=50;
    if(rank)results.push({row,rank});
  }
  return results.sort((a,b)=>b.rank-a.rank||b.row.score-a.row.score).map(match=>match.row);
}

export function searchMarkup(lang,visible){
  const t=officerCopy(lang);
  return `<section id="oc-search" class="oc-search" role="search" data-native-no-translate${visible?'':' hidden'}>
    <div class="oc-search-line">${icon('search')}<input type="search" autocomplete="off" spellcheck="false" id="oc-query"
      aria-label="${t('search')}" placeholder="${t('player')}, VS, VIP, ${t('reports')}…" aria-controls="oc-results">
      <button type="button" aria-label="${t('clear')}" data-oc-clear hidden>×</button></div>
    <div id="oc-results" hidden></div></section>`;
}

// This UI never sends the query. Only existing authenticated, read-only collection
// endpoints are allowed. Nothing entered here is saved to a URL, log or disk.
export function bindOfficerSearch({workspace,lang,getData,load,select,escape,initial='',limit=8,changed}){
  const t=officerCopy(lang);
  const box=workspace.querySelector('#oc-search');
  const input=box.querySelector('input'),results=box.querySelector('#oc-results');
  const clear=box.querySelector('[data-oc-clear]');
  const documentRef=workspace.ownerDocument;
  let timer,epoch=0,rows=[],pending=false,partial=false;
  function paint(){
    if(!box.isConnected)return;
    const query=input.value.trim();
    results.hidden=clear.hidden=!query;
    workspace.toggleAttribute('data-searching',!!query);
    if(!query){results.replaceChildren();rows=[];return;}
    rows=searchOfficer(searchRecords(getData(),lang),query);
    const message=pending?t('finding'):!rows.length?t('noResults'):String(rows.length);
    results.innerHTML=`<p role="status">${message} · ${t('loadedOnly')}${partial?' · '+t('partial'):''}</p>`+
      rows.slice(0,limit).map(({label,context,action},i)=>`<button type="button" data-oc-result="${i}">
      ${officerIcon(action.panel)}<span><bdi>${escape(label)}</bdi>${context&&context!==label?'<small>'+escape(context)+'</small>':''}</span><span class="oc-arrow" aria-hidden="true">›</span></button>`).join('')+
      (rows.length>limit?`<button type="button" data-oc-more>${t('moreResults')}</button>`:'');
  }
  function update(reset=true){
    const stamp=++epoch;
    clearTimeout(timer);
    if(reset)limit=8;
    const query=input.value.trim();
    changed(input.value,limit);
    const lookup=[...query].length>=2;
    pending=lookup;partial=false;paint();
    if(lookup)timer=setTimeout(async()=>{
      if(!box.isConnected||stamp!==epoch)return;
      const failed=await load(query);
      if(!box.isConnected||stamp!==epoch)return;
      const focused=documentRef.activeElement?.dataset.ocResult;
      const previous=rows[focused]?.key;
      pending=false;partial=failed;paint();
      if(previous){
        const index=rows.findIndex(x=>x.key===previous);
        (results.querySelector('[data-oc-result="'+index+'"]')||input).focus({preventScroll:true});
      }
    },180);
  }
  input.addEventListener('input',()=>update());
  box.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button===clear){input.value='';update();input.focus();return;}
    if(button.hasAttribute('data-oc-more')){
      const start=limit;limit+=8;changed(input.value,limit);paint();results.querySelector('[data-oc-result="'+start+'"]')?.focus();return;
    }
    const match=rows[button.dataset.ocResult];if(match){epoch++;clearTimeout(timer);select(match.action,button);}
  });
  box.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      event.preventDefault();event.stopPropagation();
      if(input.value){input.value='';update();input.focus();}
      else if(workspace.dataset.area!=='overview'){box.hidden=true;workspace.querySelector('[data-oc-find]').focus();}
      return;
    }
    const buttons=[...results.querySelectorAll('button')];
    if(event.key==='Enter'&&event.target===input&&buttons.length&&!event.isComposing){event.preventDefault();buttons[0].click();return;}
    if(!['ArrowDown','ArrowUp'].includes(event.key))return;
    event.preventDefault();
    const ix=buttons.indexOf(event.target)+(event.key==='ArrowDown'?1:-1);
    (buttons[ix]||input).focus();
  });
  input.value=initial;
  if(initial){box.hidden=false;update(false);}
  workspace.querySelector('[data-oc-find]').onclick=()=>{box.hidden=false;input.focus();input.scrollIntoView?.({block:'nearest'});};
  return {paint,cancel:()=>{epoch++;clearTimeout(timer);}};
}

// Deduplicate across keystrokes, never across sessions. A failed collection
// stays retryable. Full weekly series are only needed for a period search.
export function createOfficerIndex(request,read,expired){
  const inflight=new Map(),records={};
  async function load(query){
    const data=read();
    const jobs=[];
    const get=(key,path,shape)=>{
      if(data[key]!=null||records[key]!=null)return;
      if(!inflight.has(key))inflight.set(key,request('/api/'+path,{signal:globalThis.AbortSignal?.timeout?.(10000)})
        .then(value=>{
          const items=shape(value);
          if(items==null)throw Error('Missing collection');
          records[key]=items;
        }).finally(()=>inflight.delete(key)));
      jobs.push(inflight.get(key));
    };
    const array=rows=>Array.isArray(rows)?rows:null;
    const series=source=>Array.isArray(source?.weeks)?{weeks:source.weeks.map(({week})=>({week}))}:null;
    get('members','members',array);
    if(!data.trains)get('trains','train-manager?summary=1',source=>source?.calendar||source?.history?source:null);
    if(!data.ops)get('ops','operations',source=>Array.isArray(source?.tasks)?source:null);
    if(data.summary?.reviews!==0)get('reviews','reviews?status=open',array);
    get('opponents','opponent-intelligence',source=>Array.isArray(source?.matches)?{matches:source.matches}:null);
    if(/\d{1,4}/u.test(query)){
      get('vs','vs-intelligence',series);
      get('donations','donations-intelligence',series);
    }
    const result=await Promise.allSettled(jobs);
    if(result.some(entry=>entry.reason?.status===401))expired();
    return result.some(entry=>entry.status==='rejected');
  }
  return {load,records};
}
