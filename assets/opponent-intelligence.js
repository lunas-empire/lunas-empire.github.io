import {trainIsoWeek} from './native-train-timetable.js';
import {duelCopy} from './native-duel-league-i18n.js';
import {opponentForm,snapshotForm,weekDates,updateDraft,newOpponentPayload,validLwHeader,sha256} from './opponent-entry.js';
import {opponentCopy} from './opponent-intelligence-i18n.js';
import {LOCALES} from './i18n.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const list=value=>Array.isArray(value)?value:[];
const metrics=['power','hero_power','army_power','total_troops','drone','kills','hq','vip','t1_power','t2_power','t3_power','t4_power','gorilla_power'];
const metricLabels={power:'Power',hero_power:'Hero Power',army_power:'Army Power',total_troops:'Total Troops',drone:'Drone',kills:'Kills',hq:'HQ',vip:'VIP',t1_power:'T1 Power',t2_power:'T2 Power',t3_power:'T3 Power',t4_power:'T4 Power',gorilla_power:'Gorilla Power'};
const textFields=['Profession','Shield','Left / away',...['T1','T2','T3','T4'].flatMap(t=>[t+' type',t+' heroes'])];
const text=(copy,key,values={})=>Object.entries(values).reduce((result,[name,value])=>result.replace('{'+name+'}',String(value??copy.unknown)),copy[key]);
const format=(value,locale)=>Number.isFinite(value)?new Intl.NumberFormat(locale).format(value):null;
const delta=(own,opponent,locale)=>own?.median===null||opponent?.median===null?'':format(opponent.median-own.median,locale);
const fieldValue=(row,key,locale,copy)=>{
 const value=row?.values?.[key],formatted=metrics.includes(key)?format(value,locale):value;
 return formatted===null||formatted===undefined||formatted===''?'<span title="'+esc(copy.notCaptured)+'">—</span>':'<span data-native-no-translate>'+esc(formatted)+'</span>';
};
export function comparisonTable(comparison,copy,locale,metric){
 const row=comparison?.metrics?.[metric];if(!row)return '';
 const cell=(side,key)=>format(side?.[key],locale)??'<span title="'+esc(copy.notCaptured)+'">—</span>';
 const coverage=side=>format(side?.verified,locale)??'0';
 return '<div class="native-opponent-table-wrap"><table class="native-opponent-table"><caption>'+esc(metricLabels[metric])+'</caption><thead><tr><th scope="col">'+esc(copy.opponentSide)+'</th><th scope="col">'+esc(copy.coverage)+'</th><th scope="col">'+esc(copy.median)+'</th><th scope="col">P25</th><th scope="col">P75</th><th scope="col">Min</th><th scope="col">Max</th></tr></thead><tbody>'+
  [['own',copy.own],['opponent',copy.opponentSide]].map(([key,label])=>'<tr><th scope="row">'+esc(label)+'</th><td>'+coverage(row[key])+'</td>'+['median','p25','p75','min','max'].map(field=>'<td>'+cell(row[key],field)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
  (delta(row.own,row.opponent,locale)?'<p class="native-opponent-delta"><strong>'+esc(copy.difference)+':</strong> '+esc(delta(row.own,row.opponent,locale))+' <span class="native-muted">'+esc(copy.opponentSide)+' − '+esc(copy.own)+'</span></p>':'');
}
function rankedRows(rows,metric,limit){
 const ranked=list(rows).filter(row=>Number.isSafeInteger(row.values?.[metric])).sort((a,b)=>b.values[metric]-a.values[metric]||a.source_row-b.source_row);
 return limit==='all'?ranked:ranked.slice(0,Number(limit));
}
function playerDetails(row,copy,locale){
 return '<dl class="native-opponent-player-details">'+[...metrics,...textFields].map(key=>'<div><dt>'+esc(metricLabels[key]||key)+'</dt><dd>'+fieldValue(row,key,locale,copy)+'</dd></div>').join('')+'</dl>';
}
export function playerList(rows,side,metric,limit,copy,locale,canCompare){
 const ranked=rankedRows(rows,metric,limit);
 if(!ranked.length)return '<p class="native-muted">'+esc(copy.notCaptured)+'</p>';
 return '<ol class="native-opponent-top native-opponent-player-list">'+ranked.map((row,index)=>'<li><details class="native-opponent-player"><summary><span class="native-opponent-player-rank">'+esc(index+1)+'</span><span class="native-opponent-player-name" data-native-no-translate><strong>'+esc(row.source_name)+'</strong><small>'+esc(row.source_rank||copy.unknown)+'</small></span><b>'+esc(format(row.values[metric],locale))+'</b></summary><div class="native-opponent-player-body"><h4>'+esc(copy.playerDetails)+'</h4>'+playerDetails(row,copy,locale)+(canCompare?'<button type="button" data-native-opponent-compare="'+esc(side)+'" data-native-opponent-row="'+esc(row.source_row)+'">'+esc(copy.comparePlayer)+'</button>':'')+'</div></details></li>').join('')+'</ol>';
}
function squads(rows,copy){
 const counts=new Map();for(const row of list(rows)){const value=row.values?.['T1 type'];if(value)counts.set(value,(counts.get(value)||0)+1)}
 const entries=[...counts].sort((a,b)=>b[1]-a[1]);if(!entries.length)return '<p class="native-muted">'+esc(copy.notCaptured)+'</p>';
 return '<div class="native-opponent-squads">'+entries.map(([name,count])=>'<div><span data-native-no-translate>'+esc(name)+'</span><div class="native-trend-track" aria-hidden="true"><i style="width:'+Math.round(count/list(rows).length*100)+'%"></i></div><strong>'+count+'</strong></div>').join('')+'</div>';
}
function evolution(data,copy,locale){
 const current=data.selected,options=data.snapshots.filter(item=>item.match_id===current?.id||item.match_id===current?.match_id).filter(item=>item.id!==current?.id);
 if(!current||!options.length)return '';
 return '<section class="native-opponent-evolution"><h3>'+esc(copy.evolution)+'</h3><label>'+esc(copy.compareWith)+'<select data-native-opponent-previous><option value="">'+esc(copy.current)+'</option>'+options.map(item=>'<option value="'+esc(item.id)+'" '+(data.evolution?.snapshot?.id===item.id?'selected':'')+'>'+esc(item.report_date)+'</option>').join('')+'</select></label>'+(data.evolution?comparisonTable(data.evolution.comparison,copy,locale,'power'):'')+'</section>';
}
function personSelect(side,rows,selected,copy,locale){
 const collator=new Intl.Collator(locale,{numeric:true,sensitivity:'base'}),ordered=[...rows].sort((a,b)=>collator.compare(a.source_name,b.source_name)||a.source_row-b.source_row);
 return '<label>'+esc(side==='own'?copy.own:copy.opponentSide)+'<select data-native-opponent-compare-'+side+'>'+ordered.map(row=>'<option value="'+esc(row.source_row)+'" '+(row.source_row===selected?'selected':'')+'>'+esc(row.source_name)+'</option>').join('')+'</select></label>';
}
export function personComparison(data,compare,copy,locale){
 if(!compare)return '';
 const own=list(data.ownRows).find(row=>row.source_row===compare.ownRow),opponent=list(data.opponentRows).find(row=>row.source_row===compare.opponentRow);
 if(!own||!opponent)return '';
 const rows=[...metrics,...textFields].map(key=>{
  const a=own.values?.[key],b=opponent.values?.[key],difference=metrics.includes(key)&&Number.isSafeInteger(a)&&Number.isSafeInteger(b)?format(b-a,locale):null;
  return '<tr><th scope="row">'+esc(metricLabels[key]||key)+'</th><td>'+fieldValue(own,key,locale,copy)+'</td><td>'+fieldValue(opponent,key,locale,copy)+'</td><td>'+(difference===null?'—':esc(difference))+'</td></tr>';
 }).join('');
 return '<section id="native-opponent-person-comparison" class="native-opponent-person-comparison"><h3>'+esc(copy.comparePlayer)+'</h3><div class="native-opponent-person-selects">'+personSelect('own',list(data.ownRows),own.source_row,copy,locale)+personSelect('opponent',list(data.opponentRows),opponent.source_row,copy,locale)+'</div><div class="native-opponent-table-wrap"><table class="native-opponent-table native-opponent-person-table"><thead><tr><th scope="col">'+esc(copy.metric)+'</th><th scope="col">'+esc(copy.own)+'</th><th scope="col">'+esc(copy.opponentSide)+'</th><th scope="col">'+esc(copy.difference)+'</th></tr></thead><tbody>'+rows+'</tbody></table></div><p class="native-muted">'+esc(copy.opponentSide)+' − '+esc(copy.own)+'</p></section>';
}
export function renderOpponentIntelligence(data={},options={}){
 const language=options.language||'de',copy=opponentCopy(language),locale=LOCALES[language]||LOCALES.de,metric=metrics.includes(options.metric)?options.metric:'power',limit=['10','15','20','30','50','all'].includes(String(options.limit))?String(options.limit):'10';
 const matches=list(options.allMatches||data.matches),snapshots=list(data.snapshots),selected=data.selected,ownRows=list(data.ownRows),opponentRows=list(data.opponentRows);
 const today=options.today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 const currentMatch=list(data.matches).find(match=>match.id===selected?.match_id)||list(data.matches)[0];
 const create=options.canCreate!==true?'':opponentForm({today,week:options.missingWeek,matches,language,esc,expanded:!matches.length||!!options.missingWeek});
 const upload=snapshotForm(currentMatch,{today,language,esc,expanded:!!currentMatch&&!selected&&
  (options.showUpload!==false||currentMatch.iso_week===trainIsoWeek(today))});
 const limitOptions=['10','15','20','30','50','all'].map(value=>'<option value="'+value+'" '+(value===limit?'selected':'')+'>'+(value==='all'?esc(copy.all):value)+'</option>').join('');
 return '<div class="native-opponent-intel" data-native-no-translate lang="'+esc(language)+'" dir="'+(language==='ar'?'rtl':'ltr')+'"><div class="native-row native-data-heading"><div><h2>'+esc(copy.title)+'</h2></div><button type="button" data-native-opponent-reload>'+esc(copy.reload)+'</button></div>'+
  '<p data-native-opponent-status role="status" aria-live="polite"></p>'+create+
  (matches.length?'<div class="native-opponent-controls"><label>'+esc(copy.week)+'<select data-native-opponent-week>'+(!currentMatch?'<option disabled selected>—</option>':'')+matches.map(match=>'<option value="'+esc(match.iso_week)+'" '+(match.iso_week===(selected?.iso_week||currentMatch?.iso_week)?'selected':'')+'>'+esc(match.iso_week)+' · '+esc(match.alliance_tag)+'</option>').join('')+'</select></label>'+
  (snapshots.length?'<label>'+esc(copy.snapshot)+'<select data-native-opponent-snapshot>'+snapshots.map(item=>'<option value="'+esc(item.id)+'" '+(item.id===selected?.id?'selected':'')+'>'+esc(item.report_date)+' · '+esc(item.row_count)+' '+esc(copy.players)+'</option>').join('')+'</select></label>':'')+'</div>':'')+
  upload+(!matches.length&&!create?'<p class="native-evidence-note">'+esc(copy.noMatch)+'</p><button type="button" data-officer-tab="duelLeague">'+esc(duelCopy(language).title)+'</button>':'')+
  (!selected?'':'<section class="native-opponent-current"><div class="native-row"><div><h3 data-native-no-translate>'+esc(selected.alliance_name)+' ['+esc(selected.alliance_tag)+'] · S'+esc(selected.server_number??copy.unknown)+'</h3><p class="native-muted">'+esc(text(copy,'dates',{own:data.ownBatch?.report_date,opponent:selected.report_date}))+'</p></div><button type="button" data-native-opponent-original>'+esc(copy.download)+'</button></div><p class="native-evidence-note">'+esc(copy.noPrediction)+'</p><div class="native-opponent-analysis-controls"><label>'+esc(copy.metric)+'<select data-native-opponent-metric>'+metrics.map(key=>'<option value="'+key+'" '+(key===metric?'selected':'')+'>'+esc(metricLabels[key])+'</option>').join('')+'</select></label><label>'+esc(copy.topN)+'<select data-native-opponent-limit>'+limitOptions+'</select></label></div>'+comparisonTable(data.comparison,copy,locale,metric)+
   '<section class="native-opponent-player-rankings"><div class="native-opponent-player-columns"><section><h3>'+esc(copy.own)+'</h3>'+(ownRows.length?playerList(ownRows,'own',metric,limit,copy,locale,opponentRows.length>0):'<p class="native-muted">'+esc(copy.noOwnPlayers)+'</p>')+'</section><section><h3>'+esc(copy.opponentSide)+'</h3>'+playerList(opponentRows,'opponent',metric,limit,copy,locale,ownRows.length>0)+'</section></div></section>'+
   personComparison(data,options.compare,copy,locale)+'<div class="native-opponent-analysis"><section><h3>'+esc(copy.own)+' · '+esc(copy.squads)+'</h3>'+squads(ownRows,copy)+'</section><section><h3>'+esc(copy.opponentSide)+' · '+esc(copy.squads)+'</h3>'+squads(opponentRows,copy)+'</section></div></section>'+evolution(data,copy,locale))+
  (snapshots.length?'<details class="native-fold native-opponent-history"><summary><span>'+esc(copy.history)+'</span><b>'+snapshots.length+'</b></summary><div class="native-fold-body"><div class="native-opponent-history-list">'+snapshots.map(item=>'<button type="button" data-native-opponent-open="'+esc(item.id)+'" '+(item.id===selected?.id?'aria-current="true"':'')+'><strong data-native-no-translate>'+esc(item.iso_week)+' · '+esc(item.alliance_tag)+'</strong><span>'+esc(item.report_date)+'</span><small>'+esc(item.row_count)+' '+esc(copy.players)+'</small></button>').join('')+'</div></div></details>':'')+'</div>';
}
export function createOpponentIntelligenceController({root,api,language='de',today,onMatches}={}){
 if(!root||!api)throw new TypeError('Opponent root and API are required');
 const copy=opponentCopy(language),duel=duelCopy(language);
 const date=()=>today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 const state={week:null,metric:'power',limit:'10',compare:null};
 let data={},allMatches=[],busy=false;
 const draw=()=>{
  root.innerHTML=renderOpponentIntelligence(data,{language,allMatches,...state,today:date(),
   missingWeek:!data.matches?.length?state.week:null,canCreate:typeof api.create==='function'&&data.can_register_opponent===true});
  updateDraft(root.querySelector('[data-native-opponent-create]'),allMatches,date(),language);
 };
 const lock=value=>{
  busy=value;
  root.setAttribute('aria-busy',String(value));
  const content=root.querySelector('.native-opponent-intel');
  if(content)content.inert=value;
 };
 const remember=matches=>{
  const byWeek=new Map(allMatches.map(m=>[m.iso_week,m]));
  for(const item of list(matches))byWeek.set(item.iso_week,item);
  allMatches=[...byWeek.values()].sort((a,b)=>b.iso_week.localeCompare(a.iso_week));
 };
 const apply=(result,week,showUpload=true)=>{
  if(!Array.isArray(result?.matches)||!Array.isArray(result.snapshots))throw Error(copy.readError);
  const matches=result.matches.filter(m=>m.iso_week===week);
  const selected=result.selected?.iso_week===week?result.selected:null;
  if(selected&&selected.match_id!==matches[0]?.id)throw Error(copy.changed);
  data={...result,matches,selected,snapshots:result.snapshots.filter(item=>item.iso_week===week)};
  remember(matches);state.week=week;state.compare=null;state.showUpload=showUpload;
  onMatches?.(allMatches,week);draw();
 };
 const load=async({week=state.week,snapshot=null,previous=null,refresh=false}={})=>{
  if(busy)return;
  lock(true);
  try{
   // A search result can open a specific week before the selector has been populated.
   const scope=week&&(refresh||!allMatches.length)&&!snapshot&&!previous?null:week;
   const result=await api.read({week:scope,snapshot,previous});
   if(!root.isConnected)return;
   if(!Array.isArray(result?.matches)||!Array.isArray(result.snapshots))throw Error(copy.readError);
   if(!scope)allMatches=[];
   remember(result.matches);
   const current=trainIsoWeek(date());
   const target=week||(allMatches.some(m=>m.iso_week===current)?current:allMatches[0]?.iso_week)||null;
   // A previous week's snapshot may be newer than the last available report
   // for this match. The active week always decides the upload target.
   if(!scope&&target&&result.selected?.iso_week!==target&&(week||result.snapshots.some(s=>s.iso_week===target))){
    const scoped=await api.read({week:target});if(root.isConnected)apply(scoped,target);
   }else apply(result,target,!!week||target===current);
  }catch(error){
   if(root.isConnected)root.innerHTML='<p class="native-error" role="alert">'+esc(error.message||copy.readError)+'</p><button type="button" data-native-opponent-reload>'+esc(copy.reload)+'</button>';
  }finally{lock(false)}
 };
 const message=(text,focus)=>{
  const region=root.querySelector('[data-native-opponent-status]');
  region.textContent=text;
  if(focus){
   const el=root.querySelector(focus);
   el?.focus({preventScroll:true});region.scrollIntoView?.({block:'nearest'});
  }
 };
 root.addEventListener('input',event=>{
  if(busy)return;
  const form=event.target.closest('form');
  if(!form)return;
  if(event.target.name==='iso_week'&&form.matches('[data-native-opponent-create]'))updateDraft(form,allMatches,date(),language);
  if(form.matches('[data-native-opponent-upload]')&&['csv','report_date'].includes(event.target.name))form.elements.confirmed.checked=false;
 });
 root.addEventListener('click',async event=>{
  if(busy)return;
  const existing=event.target.closest?.('[data-oc-existing-week]');
  if(existing){
   await load({week:existing.dataset.ocExistingWeek});
   const form=root.querySelector('.native-opponent-add');
   if(form){form.open=true;form.querySelector('input[type=date]')?.focus();}
   return;
  }
  const open=event.target.closest?.('[data-native-opponent-open]');if(open){await load({week:state.week,snapshot:open.dataset.nativeOpponentOpen});return}
  if(event.target.closest?.('[data-native-opponent-reload]')){await load({refresh:true});return}
  const compare=event.target.closest?.('[data-native-opponent-compare]');
  if(compare){
   const side=compare.dataset.nativeOpponentCompare,row=Number(compare.dataset.nativeOpponentRow),own=rankedRows(data.ownRows,state.metric,'all'),opponent=rankedRows(data.opponentRows,state.metric,'all');
   state.compare={ownRow:side==='own'?row:state.compare?.ownRow??own[0]?.source_row,opponentRow:side==='opponent'?row:state.compare?.opponentRow??opponent[0]?.source_row};
   if(Number.isSafeInteger(state.compare.ownRow)&&Number.isSafeInteger(state.compare.opponentRow)){draw();root.querySelector('#native-opponent-person-comparison')?.scrollIntoView?.({block:'start'})}return;
  }
  const original=event.target.closest?.('[data-native-opponent-original]');if(original&&data.selected){original.disabled=true;try{const result=await api.original(data.selected.id),hash=await sha256(result.bytes);if(hash!==result.sha256)throw Error('SHA mismatch');const url=URL.createObjectURL(new Blob([result.bytes],{type:'text/csv;charset=utf-8'})),anchor=root.ownerDocument.createElement('a');anchor.href=url;anchor.download='opponent-lw.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(error){root.querySelector('[data-native-opponent-status]').textContent=error.message}finally{original.disabled=false}}
 });
 root.addEventListener('change',async event=>{
  if(busy)return;
  if(event.target.name==='iso_week'&&event.target.closest('[data-native-opponent-create]'))updateDraft(event.target.form,allMatches,date(),language);
  if(['csv','report_date'].includes(event.target.name)&&event.target.closest('[data-native-opponent-upload]'))event.target.form.elements.confirmed.checked=false;
  if(event.target.matches('[data-native-opponent-metric]')){state.metric=event.target.value;draw();return}
  if(event.target.matches('[data-native-opponent-limit]')){state.limit=event.target.value;draw();return}
  if(event.target.matches('[data-native-opponent-compare-own]')){state.compare={...state.compare,ownRow:Number(event.target.value)};draw();return}
  if(event.target.matches('[data-native-opponent-compare-opponent]')){state.compare={...state.compare,opponentRow:Number(event.target.value)};draw();return}
  if(event.target.matches('[data-native-opponent-week]'))await load({week:event.target.value});
  if(event.target.matches('[data-native-opponent-snapshot]'))await load({snapshot:event.target.value});
  if(event.target.matches('[data-native-opponent-previous]'))await load({snapshot:data.selected?.id,previous:event.target.value||null});
 });
 root.addEventListener('submit',async event=>{
  const form=event.target.closest?.('[data-native-opponent-create],[data-native-opponent-upload]');
  if(!form)return;
  event.preventDefault();
  if(busy||!root.isConnected)return;
  const create=form.matches('[data-native-opponent-create]');
  const fields=form.elements,feedback=form.querySelector('[role=status]'),button=form.querySelector('button[type=submit]');
  if(button.disabled)return;
  if(create&&(!api.create||data.can_register_opponent!==true||form.querySelector('[data-oc-fields]').disabled))return;
  let sent=false,received=false,week;
  root.querySelector('[data-native-opponent-status]').textContent='';
  feedback.textContent=duel.saving;button.disabled=true;lock(true);
  try{
   if(create){
    const payload=newOpponentPayload(form,language);
    week=payload.iso_week;
    if(allMatches.some(m=>m.iso_week===week))throw Error(copy.exists);
    sent=true;
    const receipt=await api.create(payload);
    if(!root.isConnected)return;
    received=true;
    if(!receipt?.ok||!receipt.match_id||receipt.revision!==1||receipt.league_id!==null)throw Error(copy.checkSave);
    const result=await api.read({week});
    if(!root.isConnected)return;
    const saved=list(result?.matches).find(row=>row.iso_week===week);
    if(saved?.id!==receipt.match_id||saved.alliance_tag!==payload.opponent.tag||
       saved.alliance_name!==payload.opponent.name||saved.server_number!==payload.opponent.server_number||
       saved.status!==payload.status)throw Error(copy.checkSave);
    apply(result,week);
    const fold=root.querySelector('.native-opponent-add');
    if(fold)fold.open=true;
    message('['+saved.alliance_tag+'] · '+week+' · '+duel.saved,'.native-opponent-add summary');
   }else{
    const match=data.matches?.[0],file=fields.csv.files?.[0],reportDate=fields.report_date.value;
    week=state.week;
    const range=weekDates(week);
    if(!match?.id||match.iso_week!==week||match.id!==fields.match_id.value)throw Error(copy.changed);
    if(!range||!reportDate||reportDate<range.start||reportDate>range.end)throw Error(copy.dateOutside);
    if(!fields.confirmed.checked)throw Error(copy.confirm);
    if(!file?.size||file.size>262144)throw Error(copy.invalidCsv+' · 256 KiB');
    const bytes=await file.arrayBuffer();
    if(bytes.byteLength!==file.size||!validLwHeader(bytes))throw Error(copy.invalidCsv+' · '+copy.csvHint);
    const checksum=await sha256(bytes);
    if(!root.isConnected||!form.isConnected)return;
    sent=true;
    const receipt=await api.upload(bytes,{matchId:match.id,reportDate,confirmed:true});
    if(!root.isConnected)return;
    received=true;
    const verified=item=>item?.id==='opponent-lw-'+checksum&&item.sha256===checksum&&item.match_id===match.id&&
     item.report_date===reportDate&&item.iso_week===week&&Number.isInteger(item.row_count)&&item.row_count>0;
    if(!verified(receipt?.selected))throw Error(copy.checkSave);
    const reread=await api.read({week,snapshot:receipt.selected.id});
    if(!root.isConnected)return;
    if(!verified(reread?.selected)||reread.selected.row_count!==receipt.selected.row_count||
       list(reread.opponentRows).length!==receipt.selected.row_count)throw Error(copy.checkSave);
    fields.csv.value='';
    apply(reread,week);
    message(receipt.reused?copy.reused:copy.uploadSuccess,'[data-native-opponent-snapshot]');
   }
  }catch(error){
   if(!root.isConnected)return;
   const uncertain=sent&&(received||!error.status||error.status>=500);
   if(uncertain||error.status===409){
    // A write might have succeeded. Offer a scoped read before any retry.
    for(const field of form.querySelectorAll('input,select'))field.disabled=true;
    feedback.textContent=uncertain?copy.checkSave:copy.changed+' '+(error.message||'');
    const reload=root.ownerDocument.createElement('button');
    reload.type='button';reload.dataset.ocExistingWeek=week;reload.textContent=copy.reload+' · '+week;
    feedback.append(' ',reload);
   }else{
    feedback.textContent=error.message||duel.writeError;
    button.disabled=false;
   }
  }finally{lock(false)}
 });
 return{load};
}
