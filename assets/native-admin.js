import {memberRides,donationMeasure,profileMeasures,profileTiles,profileMeasureDetail,rideDetail,recordDetail,mountOfficerDetail,vsMeasurement} from './officer-details.js';
import {officerCopy} from './officer-copy.js';
import {OFFICER_PANELS,localAreas,officerArea,officerNavigation,officerMenu,officerStrip,officerHub,officerIcon,createOfficerTrail,officerPosition,restoreOfficerPosition} from './officer-navigation.js';
import {searchMarkup,bindOfficerSearch,createOfficerIndex} from './officer-search.js';
import {statusLabel,measurementStatus,asCount} from './officer-data-status.js';
/** Native Luna officer workspace. Private data is held only in a live memory token. */
import {ALLIANCE_CONFIG} from './config.js';
import {icon} from './icons.js';
import {localizeOfficerTree,officerLanguage,officerLocale,translateOfficerText} from './native-admin-i18n.js';
import {officerPriorities,officerPlan} from './officer-cockpit.js';
import {memberSignals,renderActionCenter,buildActionCenter,renderMemberSignals} from './officer-action-center.js';
import {buildAllianceTrendSeries,renderAllianceTrends} from './officer-alliance-trends.js';
import {renderCohortCompare,playerSeries,playerChart} from './officer-cohort-compare.js';
import {renderReadiness} from './officer-readiness.js';
import {renderEventInsights} from './officer-event-insights.js';
import {renderRewardFairness,rewardDays} from './officer-reward-fairness.js';
import {buildWeeklyReport} from './officer-weekly-report.js';
import {renderWeekLeaders} from './officer-week-leaders.js';
import {renderOperationsCalendar} from './officer-operations-calendar.js';
import {renderDataQuality,captureStatus} from './officer-data-quality.js';
import {createStatEvidenceViewer} from './native-stat-evidence.js';
import {renderEvidenceRow} from './native-evidence-row.js';
import {renderVsOverview,renderVsLongTermReport,renderVsHistory,buildVsLongTermReport,vsLongTermReportText,derivedVsWeekTotal,enrichVsWeeks} from './native-vs-overview.js';
import {donationReportText,renderDonationHistory} from './officer-reports.js';
import {createDuelLeagueController,normalizeDuelLeague} from './native-duel-league.js';
import {createOpponentIntelligenceController} from './opponent-intelligence.js';
import {createAllianceAnalysisController} from './alliance-analysis.js';
import {diceHistory} from './dice-winners.js';
import {formerArchiveFromTrain} from './former-train-archive.js';
import {renderImpactWarnings} from './native-impact-warnings.js';
import {trainCopy} from './train-desk-copy.js';
import {bindTrainDesk} from './native-train-desk.js';
import {trainIsoWeek,syncTrainAssignments,trainDutyPlan,dutyIcs,trainMessage,buildTrainTimetable,trainTheme,trainTimetableHtml,fetchTrainSheet,copyTrainText,filterTrainPlan,trainSheetExportUrl,trainSourceFromHash,trainLinksFromHash,resolveSetupLinks,filterTrainCandidates,candidateReason,trainHandover,trainIdentityChoices,applyWarObservation,validWarObservations} from './native-train-timetable.js';
const apiBase=ALLIANCE_CONFIG.commandCenterEmbedUrl.replace('/?embed=1','');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
let sessionToken='',officer=null,panel='overview',cache={},pageLimit=20,historyLimit=20,activityLimit=30,registryFilter='all',activityCategory='all',activityGroupBy='type';
let sessionGeneration=0;
const registryCompletions=new Map();
let registryLoadTicket=0;
let duelLeagueController=null;
let trainHistoryFilters={member:'',date:''},trainHistoryExpanded=false;
let searchControl,activeTrail,navigationTicket=0;
const autoPreview=new WeakSet();
async function readTrainPlan(source,reuse=false){
 const key=trainSheetExportUrl(source),prev=cache.trainPreview;
 if(reuse&&prev?.key===key&&Date.now()-prev.at<60000)return prev.read;
 const read=fetchTrainSheet(source);
 cache.trainPreview={key,at:Date.now(),read};
 read.catch(()=>{if(cache.trainPreview?.read===read)delete cache.trainPreview});
 return read;
}
let stopTrainClock;
export function clearOfficer(){stopTrainClock?.();searchControl?.cancel();searchControl=null;activeTrail?.destroy();activeTrail=null;pendingTrainSource='';pendingTrainLinks=[];clearSourceImages();sessionGeneration++;registryCompletions.clear();registryLoadTicket++;statViewer.close();clearReviewImages();duelLeagueController?.destroy();duelLeagueController=null;sessionToken='';officer=null;cache={};panel='overview';pageLimit=20;historyLimit=20;trainHistoryFilters={member:'',date:''};trainHistoryExpanded=false;activityLimit=30;registryFilter='all';activityCategory='all';activityGroupBy='type';}
function expireOfficer(){
 const mount=activeTrail?.mount;
 clearOfficer();
 if(mount?.isConnected)void renderNativeAdmin(mount,{expired:true});
}
export const hasOfficer=()=>Boolean(sessionToken);
const canManageSite=()=>officer?.role==='R5'||(officer?.role==='R4'&&officer?.siteOwner===true);
async function request(path,options={}){
 const generation=sessionGeneration;
 const headers={'Accept':'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(sessionToken?{'Authorization':'Bearer '+sessionToken}:{})};
 const response=await fetch(apiBase+path,{...(options.signal?{signal:options.signal}:{}),method:options.method||'GET',headers,body:options.body?JSON.stringify(options.body):undefined,mode:'cors',credentials:'omit',cache:'no-store'});
 let result;try{result=await response.json()}catch{if(response.ok)throw Error('Die Cloudflare-API antwortet nicht korrekt.');result={}}
 if(generation!==sessionGeneration)throw Error('Sitzung abgelaufen.');
 if(!response.ok){if(response.status===401&&path!=='/api/native-login'&&generation===sessionGeneration)expireOfficer();throw Object.assign(Error(result?.error||'HTTP '+response.status),{status:response.status})}
 return result;
}
async function binaryRequest(path,{method='GET',body,headers={},raw=false}={}){
 const generation=sessionGeneration;
 const response=await fetch(apiBase+path,{method,headers:{'Accept':method==='GET'?'image/*':'application/json',...(sessionToken?{'Authorization':'Bearer '+sessionToken}:{}),...headers},body,mode:'cors',credentials:'omit',cache:'no-store'});
 if(generation!==sessionGeneration)throw Error('Sitzung abgelaufen.');
 if(!response.ok){
  let message='HTTP '+response.status;
  try{const result=await response.clone().json();message=result.error||message}catch{}
  if(response.status===401&&generation===sessionGeneration)expireOfficer();
  throw Object.assign(Error(message),{status:response.status});
 }
 return raw?response:method==='GET'?response.blob():response.json();
}
const statViewer=createStatEvidenceViewer({request,getToken:()=>sessionToken,apiBase,
 loadMembers:()=>request('/api/identity-options?include_former=1'),
 onApplied:async()=>{cache.vs=enrichVsWeeks(await request('/api/vs-intelligence?fresh=1'));const target=document.querySelector('#native-admin-content');if(target)await renderVs(target)}});
const statEvidenceKey=(snapshot,member,metric)=>snapshot&&member&&['power','kills','donations_weekly'].includes(metric)?String(snapshot)+'|'+member+'|'+metric:'';
const statValueButton=(value,snapshot,member,metric)=>{
 const key=statEvidenceKey(snapshot,member,metric);
 return key?'<button type="button" class="native-stat-value-link" data-native-stat-evidence="'+e(key)+'" title="Originalbild zum Spielerwert ansehen">'+numberText(value)+' <small aria-hidden="true">↗</small></button>':numberText(value);
};
const options=(members,value='')=>'<option value="">Nicht besetzt</option>'+members.map(m=>'<option value="'+e(m.id)+'" '+(m.id===value?'selected':'')+'>'+e(m.name)+' · '+e(m.rank)+'</option>').join('');
function scrollOfficerTop(mount){
 const win=mount.ownerDocument.defaultView;
 if(win?.matchMedia?.('(max-width:959px)').matches)win.scrollTo({top:0,behavior:'instant'});
 else mount.scrollIntoView?.({block:'start',behavior:'auto'});
}
function cards(items){return '<div class="native-cards">'+items.map(([name,value,sub])=>'<article><small>'+e(name)+'</small><strong>'+e(value)+'</strong><span>'+e(sub||'')+'</span></article>').join('')+'</div>'}

async function officerSources(target, sources){
 const generation=sessionGeneration;
 const de=officerLanguage(target.ownerDocument)==='de';
 const results=await Promise.allSettled(sources.map(async ([path,,,transform])=>{
  const data=await request('/api/'+path,{signal:globalThis.AbortSignal?.timeout?.(12000)});
  if(data==null)throw Error('Missing response');
  return transform?transform(data):data;
 }));
 const expired=results.find(r=>r.reason?.status===401);
 if(expired){
  if(target.isConnected&&!sessionToken){
   const root=target.closest('.cc-workspace')?.parentElement;
   if(root){await renderNativeAdmin(root);return}
  }
  throw expired.reason;
 }
 if(!target.isConnected)return;
 if(generation!==sessionGeneration||!sessionToken){
  target.textContent=de?'Sitzung abgelaufen. Bitte erneut anmelden.':'Session expired. Please sign in again.';
  return;
 }
 const missing=results.flatMap((r,i)=>r.status==='rejected'?[sources[i][de?1:2]]:[]);
 const label=missing.length?(de?'Nicht verfügbar · ':'Unavailable · ')+missing.join(', '):'';
 const notice=label?'<div role="status" class="cc-notice"><span>'+e(label)+'</span><button type="button" data-native-refresh>'+ (de?'Erneut laden':'Retry')+'</button></div>':'';
 return {values:results.map(r=>r.value),notice,label};
}

function searchData(){
 const data={...cache.index?.records};
 for(const [key,value] of Object.entries({
  trains:cache.trains||cache.archivedTrains||cache.initialTrains,
  ops:cache.ops||cache.initialOps,reviews:cache.reviews,members:cache.members,opponents:cache.opponents,
  vs:cache.vs,donations:cache.donations||cache.vsGifts,alerts:cache.alerts,summary:cache.summary,
 }))if(value!=null)data[key]=value;
 return data;
}
function loadOfficerIndex(query){
 if(!sessionToken||!['R4','R5'].includes(officer?.role))return true;
 const mount=activeTrail?.mount;
 cache.index??=createOfficerIndex(request,searchData,()=>{
  if(!sessionToken&&mount?.querySelector('.oc-workspace'))void renderNativeAdmin(mount,{expired:true});
 });
 return cache.index.load(query);
}

const viewFields=['queryText','querySize','memberQuery','cohortOpen','vsView','donationView','allianceTrendWeek',
 'allianceTrendRange','weekLeaderMetric','readinessMetric','sourceReviewDefaults','rewardRange','lwBatchId'];
let pageKey=0;
function detailOptions(target){
 const doc=target.ownerDocument,lang=officerLanguage(doc);
 const formatter=new Intl.NumberFormat(officerLocale(doc));
 return {lang,doc,esc:e,format:value=>Number.isSafeInteger(value)?formatter.format(value):'—'};
}
function dismissEvidence(target){
 statViewer.close(target);
 const review=target?.querySelector('dialog.oc-evidence');review?.close?.();review?.remove();
 target?.querySelector('#native-vs-evidence-viewer')?.remove();
 for(const [key,url] of reviewBlobUrls)if(key.startsWith('vs:')){URL.revokeObjectURL(url);reviewBlobUrls.delete(key)}
 delete cache.evidence;
}
function dismissDetails(target){
 dismissEvidence(target);
 const dialog=target?.querySelector('dialog.oc-detail');
 dialog?.close?.();dialog?.remove();delete cache.detail;
}
function closeTopLayer(target){
 if(activeTrail?.back())return;
 if(cache.evidence)dismissEvidence(target);else dismissDetails(target);
}
function reviewProofUrl(key){
 if(sourceImages.has(key))return key;
 return reviewBlobUrls.get(key);
}
function openReviewProof(host,proof){
 const url=reviewProofUrl(proof.key);
 if(!url?.startsWith('blob:'))return;
 const t=officerCopy(officerLanguage(host.ownerDocument)),dialog=host.ownerDocument.createElement('dialog');
 dialog.className='oc-evidence';dialog.setAttribute('aria-label',t('original'));dialog.setAttribute('data-native-no-translate','');
 dialog.innerHTML=`<header><button type="button" data-oc-zoom aria-pressed="false">${t('zoom')}</button>
  <button type="button" data-oc-proof-close autofocus>${t('close')}</button></header>
  <div class="oc-evidence-pan" tabindex="0"><figure><img alt="${t('original')}" draggable="false"></figure></div>`;
 dialog.querySelector('img').src=url;
 if(Number.isFinite(proof.marker)&&proof.marker>=0&&proof.marker<100){
  const line=host.ownerDocument.createElement('span');line.className='native-source-marker';line.style.top=proof.marker+'%';
  line.setAttribute('aria-label',t('line'));dialog.querySelector('figure').append(line);
 }
 const zoom=dialog.querySelector('[data-oc-zoom]'),pan=dialog.querySelector('.oc-evidence-pan');
 zoom.onclick=()=>{
  const enlarged=dialog.classList.toggle('oc-enlarged');
  zoom.setAttribute('aria-pressed',String(enlarged));zoom.textContent=t(enlarged?'fit':'zoom');
  if(enlarged&&Number.isFinite(proof.marker))pan.scrollTop=pan.querySelector('figure').offsetHeight*proof.marker/100-pan.clientHeight/2;
 };
 dialog.querySelector('[data-oc-proof-close]').onclick=()=>closeTopLayer(host);
 dialog.addEventListener('cancel',event=>{event.preventDefault();closeTopLayer(host)});
 host.append(dialog);
 if(dialog.showModal)dialog.showModal();else dialog.open=true;
}
async function inspectEvidence(target,proof,button){
 if(!sessionToken||!target?.isConnected)return;
 if(proof.kind==='review'&&!reviewProofUrl(proof.key))return;
 if(button&&!cache.evidence)activeTrail?.push(button);
 dismissEvidence(target);
 const host=target.querySelector('.oc-detail')||target;
 cache.evidence=proof;
 if(proof.kind==='review')openReviewProof(host,proof);
 if(proof.kind==='stat')await statViewer.open(host,proof.key);
 if(proof.kind==='weekly')await statViewer.openArchive(host,proof.key);
 if(proof.kind==='vs')await openVsScreenshot(host,proof.key);
}
function showOfficerDetail(target,spec,button){
 if(!sessionToken||!target?.isConnected)return;
 const options=detailOptions(target);
 let model;
 if(spec.kind==='metric'){
  const p=cache.currentProfile;
  const item=p?.measures.find(row=>row.key===spec.key);
  if(!item||p.member.id!==spec.id)return;
  model=profileMeasureDetail(item,p.member,options);
 }
 if(spec.kind==='donations'){
  const weeks=cache.donations?.weeks||[];
  const member=weeks.find(w=>w.week===spec.week)?.members?.find(m=>m.id===spec.id);
  if(member){
   const item=donationMeasure(weeks,member.id,spec.week);
   model=profileMeasureDetail({...item,inline:true},member,options);
  }
 }
 if(spec.kind==='record'&&spec.area===panel)model=recordDetail(cache.ops,spec,options);
 if(spec.kind==='ride'&&isIsoTrainDate(spec.date)){
  model=rideDetail(cache.trains,cache.trainSheet,spec,{...options,tracked:vipTrackingDate,
    absent:(id,date)=>memberAbsentOn(id,date,cache.trains?.absences||[])});
 }
 if(!model)return;
 if(button)activeTrail?.push(button);
 dismissDetails(target);
 cache.detail=spec;
 mountOfficerDetail(target,model,options.lang,e,()=>closeTopLayer(target));
}
async function restoreLayers(mount,saved){
 const target=mount.querySelector('#native-admin-content');
 if(!target||!sessionToken)return;
 if(cache.evidence)dismissEvidence(target);
 if(panel==='train'&&target.querySelector('.td-board')?.desk){
  const sameDay=saved.trainDay===cache.trains?.today;
  const screen=sameDay?saved.trainScreen:null;
  target.querySelector('.td-board').desk.restore(screen&&saved.trainVersion!==cache.trainVersion?{...screen,layer:null}:screen);
 }else if(panel==='train'&&saved.trainView&&saved.trainView!==cache.trainSheet?.trainView){
  target.querySelector('[data-train-view="'+saved.trainView+'"]')?.click();
 }
 if(cache.detailEditor){
  const editor=target.querySelector('#native-train-form,#native-form');
  if(editor){editor.dataset.ticket=String(Number(editor.dataset.ticket||0)+1);editor.replaceChildren();}
  delete cache.detailEditor;
 }
 if(JSON.stringify(saved.detail)!==JSON.stringify(cache.detail)){
  dismissDetails(target);
  if(saved.detail)showOfficerDetail(target,saved.detail);
 }
 if(saved.evidence)await inspectEvidence(target,saved.evidence);
 if(target.isConnected)restoreOfficerPosition(mount,saved.position);
}

function attachTrail(mount){
 if(activeTrail?.mount===mount)return;
 activeTrail?.destroy();
 activeTrail=createOfficerTrail(mount,from=>({
   action:{...cache.route,panel},position:officerPosition(mount,from),
   pageKey,detail:cache.detail,evidence:cache.evidence,
   fields:structuredClone(Object.fromEntries(viewFields.map(field=>[field,cache[field]]))),
   registryFilter,activityCategory,activityGroupBy,pageLimit,activityLimit,historyLimit,
   trainHistoryFilters:{...trainHistoryFilters},trainHistoryExpanded,trainView:cache.trainSheet?.trainView,trainScreen:panel==='train'&&cache.trainSheet?.screen?structuredClone(cache.trainSheet.screen):null,
   trainDay:panel==='train'?cache.trains?.today:null,trainVersion:cache.trainVersion
 }),state=>state.pageKey===pageKey?restoreLayers(mount,state):navigateOfficer(mount,state.action,null,state));
}

function revealOfficerItem(element){
 if(!element)return;
 for(let node=element;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
 const focus=element.matches('details')?element.querySelector('summary'):element;
 if(!focus)return;
 if(!focus.matches('input,button,summary,select,[tabindex]'))focus.tabIndex=-1;
 focus.focus({preventScroll:true});focus.scrollIntoView?.({block:'start'});
}

async function officerDestination(target,action,restoring=false){
 const find=selector=>target.querySelector(selector);
 const {member,week,jump,review,record}=action;
 if(member&&panel==='members'){
  await showPerson(target,member);
  if(!restoring&&target.isConnected)revealOfficerItem(find('#native-person'));
  return;
 }
 if(week&&['vs','donations'].includes(panel)&&!restoring){
  const picker=find(panel==='vs'?'#native-vs-week':'#native-donation-week');
  if(picker&&[...picker.options].some(o=>o.value===week)){
   picker.value=week;
   if(panel==='vs')renderVs(target);else renderDonations(target);
  }else if(picker){
   target.insertAdjacentHTML('afterbegin','<p class="cc-notice" role="status" data-native-no-translate>'+e(week)+' · '+officerCopy(officerLanguage(target.ownerDocument))('unavailable')+'</p>');
  }
 }
 if(action.category&&!restoring&&(!week||find(panel==='vs'?'#native-vs-week':'#native-donation-week')?.value===week)){
  if(panel==='donations'&&cache.donationView){cache.donationView.category=action.category;renderDonations(target,'');revealOfficerItem(find('#native-donation-results-title'));}
  if(panel==='vs'&&cache.vsView){
    if(Number.isInteger(action.day)&&action.day>=0&&action.day<6)cache.vsView.day=action.day;
    cache.vsView.category=action.category;cache.vsView.openGroups=[action.category];renderVs(target);revealOfficerItem(find('#native-vs-results-title'));
   }
 }
 if(panel==='reviews'&&review&&find('#review-list-native')){
  renderReviews(target,'',review);
  const card=[...target.querySelectorAll('[data-review-id]')].find(x=>x.dataset.reviewId===String(review));
  if(card)revealOfficerItem(card);
  else target.insertAdjacentHTML('afterbegin',statusLabel('unavailable',officerLanguage(target.ownerDocument)));
 }
 if(record&&!restoring&&['tasks','events','absences'].includes(panel)){
  const element=[...target.querySelectorAll('[data-oc-record]')].find(x=>x.dataset.ocRecord===String(record));
  if(element)revealOfficerItem(element);
  showOfficerDetail(target,{kind:'record',area:panel,id:record});
 }
 if(panel==='train'&&!restoring){
  const desk=find('.td-board')?.desk;
  const date=isIsoTrainDate(action.date)?action.date:'';
  if(desk&&(date||['plan','team','handover','history','vip','rewards'].includes(jump))){
   desk.jump(jump,date,action.slot);
   if(date)showOfficerDetail(target,{kind:'ride',date,slot:action.slot===2?2:1});
  }
 }
 if(jump==='compare'&&!cache.cohortOpen)find('[data-native-cohort-open]')?.click();
 const selector={former:'.native-members-archive',vsHistory:'.native-vs-longterm-fold',
   donationHistory:'.native-donation-history',insights:'#native-event-insight-body',
   rewards:'#native-reward-fairness-body'}[jump];

 if(selector)revealOfficerItem(find(selector+' details')||find(selector));
}

async function navigateOfficer(mount,action,button=null,saved=null){
 if(!sessionToken||!['R4','R5'].includes(officer?.role)||!OFFICER_PANELS.includes(action.panel))return false;
 const generation=sessionGeneration;
 const ticket=++navigationTicket;
 if(!saved)activeTrail?.push(button);
 const sameRoster=panel==='members'&&action.panel==='members'&&!!action.member&&!saved&&!cache.queryText;
 panel=action.panel;
 cache.route=action;
 if(saved){
  Object.assign(cache,structuredClone(saved.fields));
  ({registryFilter,activityCategory,activityGroupBy,pageLimit,activityLimit,historyLimit,trainHistoryFilters,trainHistoryExpanded}=saved);
 }else{
  cache.queryText='';cache.querySize=8;
  if(action.metric)cache.readinessMetric=action.metric;
   if(panel==='allianceTrends'&&action.week)cache.allianceTrendWeek=action.week;
   if(panel==='lwImport')cache.lwBatchId=action.batchId;
   if(panel==='reviews')cache.sourceReviewDefaults=action.sourceFilter;
  if(action.week||action.category){
   if(panel==='vs')cache.vsView=null;
   if(panel==='donations')cache.donationView=null;
  }
 }
 if(!sameRoster)await view(mount);else pageKey++;
 const target=mount.querySelector('#native-admin-content');
 const live=()=>generation===sessionGeneration&&ticket===navigationTicket&&target?.isConnected;
 if(!live())return false;
 if(!saved&&!sameRoster){scrollOfficerTop(mount);target.focus({preventScroll:true});}
 await officerDestination(target,action,!!saved);
 if(!live())return false;
 if(saved)await restoreLayers(mount,saved);
 return true;
}

async function view(mount,{registrySnapshot=null}={}){
 stopTrainClock?.();
 pageKey++;
 dismissDetails(mount);delete cache.currentProfile;
 clearSourceImages();
 clearReviewImages();
 duelLeagueController?.destroy();duelLeagueController=null;

 const language=officerLanguage(mount.ownerDocument);
 const ui=(de,en)=>language==='de'?de:en;
 searchControl?.cancel();
 if(!sessionToken||!['R4','R5'].includes(officer?.role))return;
 const t=officerCopy(language);
 attachTrail(mount);
 const header=officerStrip(language,officer,e,panel);
 mount.innerHTML='<section class="native-admin cc-workspace oc-workspace"><h1 class="sr-only">RZSN Command Center</h1>'+header+officerNavigation(panel,language,cache.compact)+
   searchMarkup(language,panel==='overview')+
   '<div class="native-admin-content" id="native-admin-content" tabindex="-1"><p role="status">Daten werden geladen …</p></div></section>';
 const workspace=mount.querySelector('.cc-workspace');
 workspace.dataset.area=officerArea(panel);
 workspace.dataset.panel=panel;
 workspace.querySelector('.native-return-link').hidden=!!mount.ownerDocument.querySelector('.site-header .brand[href="#home"]');
 workspace.querySelector('[data-oc-menu]').onclick=()=>officerMenu(workspace,!workspace.hasAttribute('data-menu-open'),true);
 workspace.onkeydown=event=>{
   if(event.key==='Escape'&&workspace.hasAttribute('data-menu-open'))officerMenu(workspace,false,true);
 };
 searchControl=bindOfficerSearch({workspace,lang:language,escape:e,
   getData:searchData,
   load:loadOfficerIndex,initial:cache.queryText||'',limit:cache.querySize||8,
   changed:(text,size)=>{cache.queryText=text;cache.querySize=size;},
   select:(action,button)=>navigateOfficer(mount,action,button),
 });

 const compact=()=>{
  workspace.classList.toggle('cc-compact',!!cache.compact);
  for(const tab of workspace.querySelectorAll('.native-primary-tab'))tab.title=tab.textContent.trim();
 };
 compact();
 workspace.querySelector('.cc-collapse').onclick=event=>{
  cache.compact=!cache.compact;compact();
  event.currentTarget.textContent=cache.compact?'»':'«';
  event.currentTarget.setAttribute('aria-expanded',String(!cache.compact));
 };
 const active=mount.querySelector('.native-admin-subnav [aria-current]');
 if(active)active.parentElement.scrollLeft=active.offsetLeft-(active.parentElement.clientWidth-active.offsetWidth)/2;
 const target=mount.querySelector('#native-admin-content');
 try{
  if(localAreas.includes(panel)){
   target.innerHTML=officerHub(panel,language);
  }else if(panel==='overview'){
    const loaded=await officerSources(target,[
     ['overview','Allianz','Alliance'],['operations','Aufgaben & Termine','Tasks & events'],
     ['train-manager?summary=1','Züge','Trains'],['officer-alerts','Leistung','Results']
    ]);
    if(!loaded)return;
    const {values:[summary={},ops={},trains={},alerts],notice}=loaded;
    cache.ops=cache.initialOps=loaded.values[1];cache.trains=cache.initialTrains=loaded.values[2];cache.alerts=alerts;
    cache.summary=loaded.values[0];
    searchControl?.paint();
   const day=trains.today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const plan=officerPlan(ops,officer,day,trains.history||[]);

   const days=(trains.calendar||[]).filter(x=>x.date>=day);
   const todayTrain=days.find(x=>x.date===day);
   const tomorrowTrain=days.find(x=>x.date>day);
   const trainLine=slot=>slot?(slot.entry?.driver
    ? e(slot.entry.driver)+' · '+e(slot.entry.status||'Unbestätigt')
    : 'Fahrer noch nicht eingetragen'):'Kein Eintrag im Wochenplan';
   const enUi=officerLanguage(target.ownerDocument)!=='de';
   const word=(de,en)=>enUi?en:de;
   const alertCount=(obj,key)=>asCount(obj?.[key]);
   const vsAlert=alertCount(alerts?.vs,'confirmed_repeated_low');
   const donationAlert=alertCount(alerts?.donations,'confirmed_below');
   const dateText=new Intl.DateTimeFormat(officerLocale(target.ownerDocument),{timeZone:'UTC',dateStyle:'short'}).format(new Date(day+'T12:00Z'));
   const todayType=todayTrain?.type||word('Nicht geplant','Not scheduled');
   const nextDate=tomorrowTrain?.date?tomorrowTrain.date.split('-').reverse().join('.'):'—';
   const nextType=tomorrowTrain?.type||word('Kein nächster Zug bekannt','No upcoming train listed');
     const coverHtml=(plan,allow)=>plan.conflicts.length?'<section class="cc-brief"><button type="button" data-native-action="absences-open">'+ui('Vertretung · nächste 7 Tage','Cover · next 7 days')+' ›</button>'+
    plan.conflicts.map(a=>'<p><b data-native-no-translate>'+e(a.name)+'</b> · '+e(a.from)+' – '+e(a.until)+'<br>'+
     (a.existing&&!a.blocked?ui('Vertretung','Cover')+' · '+e(a.existing):
     (a.blocked?ui('Vertretung abwesend','Cover absent')+' · ':'')+(allow&&a.suggestion?ui('Vorschlag','Suggestion')+' · '+e(a.suggestion):ui('Vertretung prüfen','Check cover')))+'</p>').join('')+'</section>':'';

   const saved=n=>(trains.history||[]).find(x=>x.date===day&&(x.slot||1)===n&&x.status!=='cancelled');
    const personal=(trains.history||[]).filter(x=>x.date>=day&&x.slot===1&&x.status!=='cancelled'&&(plan.id&&x.member_id===plan.id)).sort((a,b)=>a.date.localeCompare(b.date))[0];
   const trainRows=(slots=[],duty=personal)=>{
     const vips=trains.vip_passengers||[];
     const line=[1,2].map(n=>{
      const db=saved(n),plan=slots[n-1],vip=vips.find(v=>v.ride_date===day&&v.slot===n&&v.vip_member_id);
      const driver=db?.driver||plan?.member?.name||plan?.source;
      const conflict=db?.member_id&&((plan?.member?.id&&db.member_id!==plan.member.id)||
       (plan?.sheetMemberId&&plan.sheetMemberId!==db.member_id));
      const absent=loaded.values[1]&&(ops.absences||[]).some(a=>a.member_id&&a.member_id===(db?.member_id||plan?.member?.id)&&a.start_date<=day&&a.end_date>=day);
      const status=conflict?word('Plan abweichend','Plan differs'):absent?word('Abwesend','Absent'):!db&&driver?word('Nur Plan','Plan only'):'';
      return '<div class="cc-ride"><b>T'+n+'</b><div class="cc-driver">'+(driver?'<span data-native-no-translate>'+e(driver)+'</span>':word('Fahrer offen','Driver needed'))+(status?'<em>'+status+'</em>':'')+'</div>'+
       (trains.vip_slots===2?'<div class="cc-vip'+(vip?'':' cc-open')+'">'+(vip?'VIP · '+e(vip.vip_name||'—'):word('VIP offen','VIP open'))+'</div>':'')+'</div>';
     }).join('');
     return '<div class="cc-rides">'+line+'</div>'+(duty?'<small>'+word('Dein Dienst','Your duty')+' · '+e(duty.date)+'</small>':'');
    };
   function startRides(slots=[]){
    if(!loaded.values[2])return [];
    const count=trains.train_slots===2?2:todayTrain?1:0;
    return Array.from({length:count},(_,i)=>{
     const slot=i+1;
     const db=saved(slot)||(slot===1&&todayTrain?.entry?.status!=='cancelled'?todayTrain?.entry:null);
     const sheet=slots[i];
     const who=db?.member_id||sheet?.member?.id;
     const driver=db?.driver||sheet?.member?.name||sheet?.source;
     const conflict=!!db?.member_id&&[sheet?.member?.id,sheet?.sheetMemberId].some(id=>id&&db.member_id!==id);
     const absent=slot===1&&todayTrain?.unavailable_driver||who&&(ops.absences||[]).some(a=>a.member_id===who&&a.start_date<=day&&a.end_date>=day);
     const issue=!driver?'noDriver':conflict||db?.linked===false||!db&&!sheet?.member?'pending':absent?'away':null;
     return {issue,slot};
    });
   }
   function priorityHtml(slots=[],failed=false){
    const priorities=officerPriorities({day,plan,summary,alerts,rides:startRides(slots)});
    const partial=failed||notice||[summary.active,summary.reviews,vsAlert,donationAlert].some(n=>asCount(n)===null)||
      !Array.isArray(ops.tasks)||!Array.isArray(ops.absences)||!Array.isArray(trains.history)||!Array.isArray(trains.calendar);
    const message=partial?statusLabel('partial',language):!priorities.length?t('noPriority'):'';
    return '<h3>'+t('focus')+'</h3>'+priorities.map(item=>
     '<button type="button" class="oc-action" data-native-action="'+item.key+'"'+
      ['record','week','category','slot','date'].map(name=>item[name]?' data-oc-'+name+'="'+e(item[name])+'"':'').join('')+'>'+
      '<span>'+t(item.label)+'</span><bdi>'+e(item.context)+'</bdi><span class="oc-arrow" aria-hidden="true">›</span></button>').join('')+
     (message?'<p role="status">'+message+'</p>':'');
   }
   const shortcuts=[
    ['member-find','members','profile'],['train-today','train','trainVip'],['vs-open','vs','duel'],['donations-open','donations','donations']
   ].map(([action,topic,label])=>'<button type="button" data-native-action="'+action+'">'+officerIcon(topic)+'<span>'+t(label)+'</span></button>').join('');
   target.innerHTML='<div class="native-dashboard oc-dashboard">'+
    '<header class="oc-heading" data-native-no-translate><h2>'+t('today')+' <time datetime="'+e(day)+'">'+e(dateText)+'</time></h2>'+
      '<button type="button" data-officer-tab="members">'+t('active')+' · '+e(asCount(summary.active)??'—')+'</button>'+
      '<button type="button" data-native-refresh class="cc-refresh" aria-label="'+t('refresh')+'" title="'+t('refresh')+'">↻</button></header>'+
    '<nav class="oc-shortcuts" aria-label="'+t('shortcuts')+'" data-native-no-translate>'+shortcuts+'</nav>'+notice+
    '<section class="oc-priorities" data-native-no-translate>'+priorityHtml()+'</section>'+
    (ops.warnings?.length?renderImpactWarnings(ops.warnings,language):'')+
    '<details class="oc-summary"><summary data-native-no-translate>'+t('details')+' · '+t('today')+'</summary>'+
    (loaded.values[2]?'<div class="native-command-train-text"><strong>'+e(todayType)+'</strong>'+
      (trains.train_slots===2?trainRows():'<span>'+trainLine(todayTrain)+'</span>')+'</div>'+
      '<button type="button" class="oc-next" data-officer-tab="train" data-officer-jump="plan">'+t('nextTrain')+' · '+e(nextDate)+' · '+e(nextType)+' ›</button>':'')+
    coverHtml(plan,Array.isArray(trains.history)&&!trains.sheet_url)+
    '<div class="oc-indicators" data-native-no-translate>'+
    [['vs-open','vsLow',vsAlert],['donations-open','giftsLow',donationAlert],['review-open','reviews',asCount(summary.reviews)]].map(
     ([key,label,value])=>'<button type="button" data-native-action="'+key+'">'+t(label)+' <b>'+e(value??'—')+'</b></button>').join('')+
    '</div><div class="cc-snapshot" aria-live="polite"></div></details></div>';
    const snapshot=target.querySelector('.cc-snapshot');
    const ticket=sessionGeneration;
    if(snapshot)request('/api/data-quality?summary=1',{signal:globalThis.AbortSignal?.timeout?.(9000)}).then(data=>{
     if(!snapshot.isConnected||ticket!==sessionGeneration)return;
     const src=data.sources||{};
     snapshot.innerHTML='<button data-officer-tab="dataQuality">'+ui('Datenqualität','Data quality')+' ›</button><div>'+
      [['VS',src.vs?.week],[ui('Profile','Profiles'),src.profile?.week],['LW',src.lw?.report_date]].map(([label,date])=>'<span>'+label+'<b>'+e(date||'—')+'</b></span>').join('')+'</div>';
    }).catch(err=>{
     if(err.status===401&&snapshot.isConnected&&!sessionToken){void renderNativeAdmin(mount);return}
     if(snapshot.isConnected&&ticket===sessionGeneration)snapshot.innerHTML='<button data-officer-tab="dataQuality">'+ui('Datenstand prüfen','Check data status')+' ›</button>'});

   if(trains.train_slots===2&&trains.sheet_url){
     const summaryNode=target.querySelector('.native-command-train-text'),generation=sessionGeneration;
     let source=cache.trainSheet?.source||trains.sheet_url;
    try{source=target.ownerDocument.defaultView.localStorage.getItem('rzsn-train-source:device')||source}catch{}
     readTrainPlan(source,true).then(rows=>{
      if(generation!==sessionGeneration||!summaryNode?.isConnected||panel!=='overview')return;
      const registry=trains.train_identities;
      const members=Array.isArray(registry)?registry:registry?.members||trains.members||[];
      const model=buildTrainTimetable({today:day,rows,members,history:trains.history||[],absences:trains.absences||[]});
      const slots=model.upcoming[0].slots;
      const cover=target.querySelector('.cc-brief');
      if(cover){
       const named=model.upcoming.filter(d=>d.slots[0]?.member).map(d=>({date:d.date,slot:1,member_id:d.slots[0].member.id}));
       const checked=officerPlan(ops,officer,day,[...(trains.history||[]),...named]);
       const unclear=model.upcoming.some(d=>d.slots[0]?.source&&!d.slots[0].member||d.slots[0].sheetName&&d.slots[0].sheetMemberId!==d.slots[0].member?.id);
       cover.outerHTML=coverHtml(checked,!unclear&&Array.isArray(trains.history));
      }
      const mine=model.dutyDates.find(d=>!d.estimated&&d.member&&(plan.id&&d.member.id===plan.id));
      summaryNode.innerHTML='<small>'+word('Zugplanung','Train plan')+'</small><strong>'+e(trainTheme(day))+'</strong>'+trainRows(slots,mine||personal);
      target.querySelector('.oc-priorities').innerHTML=priorityHtml(slots);
     }).catch(()=>{
      if(!summaryNode?.isConnected)return;
      summaryNode.append(' · '+word('Tabelle nicht erreichbar, Datenbankstand angezeigt','Sheet offline, showing database records'));
      target.querySelector('.oc-priorities').innerHTML=priorityHtml([],true);
     });
    }
   }else if(panel==='requirements'){
   await loadRequirements(target);
  }else if(panel==='access'){
   const generation=sessionGeneration;
   const access=await request('/api/officer-access');
   if(!target.isConnected||panel!=='access'||generation!==sessionGeneration)return;
   const managed=canManageSite();
   const registry=managed?await request('/api/member-registry').catch(()=>null):null;
   if(!target.isConnected||panel!=='access'||generation!==sessionGeneration)return;
   cache.registry=registry;
   if(!Array.isArray(access?.accounts))throw Error(t('unavailable'));
   cache.access={accounts:access.accounts.filter(a=>managed||isOwnAccount(a))};
   renderAccess(target);
  }else if(panel==='registry'){
   if(registrySnapshot)cache.registry=registrySnapshot;
   else{
    const generation=sessionGeneration,ticket=++registryLoadTicket;
    const [registry,archivedTrains]=await Promise.all([request('/api/member-registry'),request('/api/train-manager').catch(()=>null)]);
    if(generation!==sessionGeneration||ticket!==registryLoadTicket||panel!=='registry'||!target.isConnected)return;
    cache.registry=registry;cache.archivedTrains=archivedTrains;
    await formerArchiveFromTrain(cache.archivedTrains,cache.registry.members);
    if(generation!==sessionGeneration||ticket!==registryLoadTicket||panel!=='registry'||!target.isConnected)return;
   }
   const historicalArchive=historicalFormerRegistryEntries(cache.archivedTrains?.archivedFormerTrainDrivers||[],cache.registry.members);
   target.innerHTML='<div class="native-row"><h2>Mitgliederverwaltung</h2><button type="button" data-native-member-create>+ Mitglied anlegen</button><input id="registry-search" type="search" placeholder="Spieler suchen"></div>'+
    '<nav class="native-status-filter" aria-label="Mitgliederstatus">'+[['all','Alle'],['active','Aktiv'],['former','Archiv'],['blacklist','Blacklist']].map(([key,label])=>
    '<button type="button" data-native-registry-filter="'+key+'" aria-pressed="'+(registryFilter===key?'true':'false')+'">'+label+'</button>').join('')+'</nav>'+
    '<div data-registry-counts>'+cards([['Aktiv',cache.registry.counts.active],['Archiv',Number(cache.registry.counts.former||0)+historicalArchive.length],['Blacklist',cache.registry.counts.blacklisted]])+'</div>'+
    '<div id="registry-list"></div><div id="registry-form"></div>';renderRegistry(target,'');
  }else if(panel==='watch'){
   target.innerHTML='<div class="native-row"><div><h2>Mitglieder-Abgleich</h2><p class="native-muted">VS- und Stärke-Aufnahmen vergleichen. Kein automatischer Austritt und keine automatische Blacklist.</p></div></div><div id="native-watch-list" role="region" aria-label="Mitglieder zum Prüfen"></div>';
   try{[cache.watch,cache.archiveEligibility]=await Promise.all([request('/api/membership-watch'),request('/api/archive-eligibility').catch(()=>null)]);renderMembershipWatch(target)}
   catch(error){
    target.querySelector('#native-watch-list').innerHTML=
     '<p class="native-evidence-note" role="status">Die automatische Erkennung wird erst nach dem geschützten Cloudflare-Update freigeschaltet. Die bestehende manuelle Mitgliederverwaltung funktioniert weiterhin.</p>';
   }
  }else if(panel==='diplomacy'){
   target.innerHTML='<div class="native-row"><div><h2>Allianz-Diplomatie</h2><p class="native-muted">Private Offiziersnotizen, keine automatischen Ingame-Verträge oder Aktionen.</p></div><button type="button" data-native-diplomacy-new>+ Allianz</button></div>'+
    '<label class="native-ios-search">Allianz suchen<input type="search" id="native-diplomacy-search" placeholder="Tag, Name oder Server" autocomplete="off"></label>'+
    '<div id="native-diplomacy-form"></div><div id="native-diplomacy-list"></div>';
   try{cache.diplomacy=await request('/api/diplomacy');renderDiplomacy(target)}
   catch(error){
    const newButton=target.querySelector('[data-native-diplomacy-new]');if(newButton)newButton.disabled=true;
    target.querySelector('#native-diplomacy-list').innerHTML='<p class="native-evidence-note" role="status">Das private Diplomatiebuch ist vorbereitet, aber auf Cloudflare-Staging noch nicht aktiviert. Es wurden keine Bündnisse oder Zusagen gespeichert.</p>';
   }
  }else if(panel==='lwImport'){
   await initLwImport(target);
  }else if(panel==='activity'){
   cache.activity=await request('/api/activity?limit=500');
   target.innerHTML='<div class="native-audit-head"><h2 data-native-no-translate>'+t('activity')+'</h2></div>'+
    '<div id="activity-filters"></div><div id="activity-list"></div>';renderActivity(target,'');
  }else if(panel==='reviews'){
   const generation=sessionGeneration,live=()=>target.isConnected&&panel==='reviews'&&generation===sessionGeneration;
   const [cases,members,session]=await Promise.all([
    request('/api/reviews?status=open'),
    request('/api/identity-options?include_former=1').catch(()=>[]),
    request('/api/session').catch(()=>({reviewWritesEnabled:false}))
   ]);
   if(!live())return;
   cache.reviewWritesEnabled=session?.reviewWritesEnabled===true&&['R4','R5'].includes(officer?.role);
   cache.reviews=cases;cache.reviewMembers=Array.isArray(members)?members:members.members||[];
   const profileMetrics=['power','kills','donations_weekly'].filter(metric=>cases.some(x=>x.kind==='profile'&&x.metric===metric));
   const profileCaptures=Object.fromEntries(await Promise.all(profileMetrics.map(async metric=>{
    try {const rows=await request('/api/profile-captures?metric='+metric);return [metric,Array.isArray(rows)?rows:[]]}
    catch{return [metric,[]]}
   })));
   if(!live())return;cache.profileCaptures=profileCaptures;
   const batches=[...new Set(cache.reviews.map(x=>x.source_batch).filter(Boolean))].sort();
   const withEvidence=cache.reviews.filter(x=>Boolean(x.evidence_sha)).length;
   const withoutEvidence=cache.reviews.length-withEvidence;
   target.innerHTML='<div class="native-review-search-head"><h2 data-native-no-translate>'+t('reviews')+'</h2><label>Spieler oder Fall suchen<input id="review-search-native" type="search" autocomplete="off"></label></div>'+
    (!cache.reviewWritesEnabled?'<p class="native-evidence-note" role="status">'+t('reviews')+' · '+t('readOnly')+'</p>':'')+
    '<details class="native-fold native-review-filter-fold"><summary>Filter</summary><div class="native-fold-body native-row"><label>Bildstatus <select id="review-image-native"><option value="all">Alle Fälle ('+cache.reviews.length+')</option><option value="with">'+t('imageReady')+' ('+withEvidence+')</option><option value="without">'+t('imageMissing')+' ('+withoutEvidence+')</option></select></label>'+
     '<label>Quelle <select id="review-batch-native"><option value="">Alle Wochen und Profile</option>'+batches.map(b=>'<option value="'+e(b)+'">'+e(b)+'</option>').join('')+'</select></label>'+
     '<label>Prüftyp <select id="review-kind-native"><option value="">Alle</option><option value="lw_import">LW Import</option><option value="vs_day">VS-Tageswert</option><option value="identity">Identität</option><option value="profile">Profilwert</option></select></label></div></details>'+
    '<p id="native-review-finished" role="status" aria-live="polite"></p><div id="review-list-native"></div>';renderReviews(target,'');
   const sources=mount.ownerDocument.createElement('section');sources.id='native-source-reviews';target.append(sources);
   initSourceReviews(sources);
   const pending=mount.ownerDocument.createElement('section');target.insertBefore(pending,sources);void initPendingReviews(pending);
  }else if(panel==='readiness'){
   cache.readiness=await request('/api/readiness');readinessView(target);
  }else if(panel==='members'){
    const [list,trains]=await Promise.all([request('/api/members'),request('/api/train-manager').catch(()=>null)]);
    cache.members=list;cache.archivedTrains=trains;
    cache.membersArchive=await formerArchiveFromTrain(trains,list);cache.archivedTrains=trains;
    cache.membersArchiveAvailable=Boolean(trains);
   target.innerHTML='<div class="native-row"><h2>Allianzmitglieder</h2><div class="native-row-actions"><button type="button" data-native-cohort-open>Gruppen vergleichen</button><input id="native-member-search" type="search" aria-label="Spieler suchen" placeholder="Spieler suchen" autocomplete="off"></div></div>'+
    '<div id="native-cohort-compare"></div><div id="native-member-list"></div>';
   target.querySelector('#native-member-search').value=cache.memberQuery||'';
   renderMembers(target,cache.memberQuery||'');if(cache.cohortOpen)cohortView(target);
  }else if(panel==='vs'){
   const source=await officerSources(target,[['vs-intelligence','VS','VS'],['overview','Übersicht','Overview'],
    ['operations','Abwesenheiten','Absences'],['donations-intelligence','Spenden','Donations']]);
   if(!source)return;
   const [data,summary,operations,gifts]=source.values;cache.ops=operations;cache.vsGifts=gifts;
   if(!data){target.innerHTML=source.notice;return}
   cache.vs=enrichVsWeeks(data);cache.overview=summary;
   target.innerHTML='<div class="native-vs-week-toolbar"><h2>VS</h2><label>'+(officerLanguage(target.ownerDocument)==='de'?'Woche':'Week')+
    ' <select id="native-vs-week">'+data.weeks.map(w=>'<option value="'+e(w.week)+'">'+e(w.week)+'</option>').join('')+'</select></label></div>'+
    '<input type="search" id="native-vs-search" aria-label="Spieler suchen" placeholder="Spieler suchen" autocomplete="off"><div id="native-vs-body"></div>';
   if(data.weeks.some(w=>w.week===cache.vsView?.week)){
    target.querySelector('#native-vs-week').value=cache.vsView.week;
    target.querySelector('#native-vs-search').value=cache.vsView.query||'';
   }
   renderVs(target);target.insertAdjacentHTML('afterbegin',source.notice);
  }else if(panel==='duelLeague'){
   target.innerHTML='<div id="native-duel-league-root"></div>';
   const root=target.querySelector('#native-duel-league-root');
   duelLeagueController=createDuelLeagueController({root,language:officerLanguage(target.ownerDocument),api:{
    read:()=>request('/api/duel-league'),
    saveMatch:body=>request('/api/duel-league/match',{method:'POST',body}),
    saveLeagueSnapshot:body=>request('/api/duel-league/league-snapshot',{method:'POST',body}),
    loadEvidence:id=>binaryRequest('/api/duel-league/evidence/'+encodeURIComponent(id)+'/image')
   }});
   await duelLeagueController.load();
  }else if(panel==='opponentIntel'){
   target.innerHTML='<div id="native-opponent-intelligence-root"></div>';
   const controller=createOpponentIntelligenceController({root:target.querySelector('#native-opponent-intelligence-root'),language:officerLanguage(target.ownerDocument),
    onMatches:(matches,week)=>{
     if(!target.isConnected||!sessionToken||panel!=='opponentIntel')return;
     cache.opponents={matches};
     cache.route={panel,week};
    },api:{
    create:body=>request('/api/duel-league/match',{method:'POST',body}),
    read:({week,snapshot,previous})=>request('/api/opponent-intelligence'+new URLSearchParams(Object.fromEntries(Object.entries({week:week||'',snapshot:snapshot||'',previous:previous||''}).filter(([,value])=>value))).toString().replace(/^/,'?')),
    upload:(bytes,{matchId,reportDate,confirmed})=>binaryRequest('/api/opponent-intelligence?'+new URLSearchParams({match_id:matchId,report_date:reportDate,confirmed:confirmed?'1':'0'}),{method:'POST',body:bytes,headers:{'Content-Type':'text/csv'}}),
    original:async id=>{const response=await binaryRequest('/api/opponent-intelligence/'+encodeURIComponent(id)+'/original',{raw:true,headers:{Accept:'text/csv'}});return{bytes:await response.arrayBuffer(),sha256:response.headers.get('X-Evidence-SHA256')}}
   }});
   await controller.load({week:cache.route?.panel==='opponentIntel'?cache.route.week:undefined});
  }else if(panel==='allianceAnalysis'){
   target.innerHTML='<div id="native-alliance-analysis-root"></div>';
   const controller=createAllianceAnalysisController({root:target.querySelector('#native-alliance-analysis-root'),language:officerLanguage(target.ownerDocument),api:{
    read:({snapshot,previous,compare})=>request('/api/alliance-analysis'+new URLSearchParams(Object.fromEntries(Object.entries({snapshot:snapshot||'',previous:previous||'',compare:compare||''}).filter(([,value])=>value))).toString().replace(/^/,'?')),
    request:body=>request('/api/alliance-analysis/request',{method:'POST',body}),
    upload:(bytes,{requestId,reportDate,confirmed})=>binaryRequest('/api/alliance-analysis/upload?'+new URLSearchParams({request_id:requestId,report_date:reportDate,confirmed:confirmed?'1':'0'}),{method:'POST',body:bytes,headers:{'Content-Type':'text/csv'}})
   }});
   await controller.load();
  }else if(panel==='donations'){
   cache.donations=await request('/api/donations-intelligence');
   target.innerHTML='<div class="native-row native-data-heading"><div><h2>Allianzspenden</h2></div>'+
    '<label>Aufnahmewoche<select id="native-donation-week">'+(cache.donations.weeks||[]).map(w=>'<option value="'+e(w.week)+'">'+e(w.week)+'</option>').join('')+'</select></label></div>'+
    '<div id="native-donations-body"></div>';
   if(cache.donations.weeks?.some(w=>w.week===cache.donationView?.week))target.querySelector('#native-donation-week').value=cache.donationView.week;
   renderDonations(target);
  }else if(panel==='allianceTrends'){
   [cache.allianceTrends,cache.vs,cache.donations]=await Promise.all([cache.allianceTrends?Promise.resolve(cache.allianceTrends):request('/api/alliance-trends'),cache.vs?Promise.resolve(cache.vs):request('/api/vs-intelligence').then(enrichVsWeeks),cache.donations?Promise.resolve(cache.donations):request('/api/donations-intelligence')]);
   allianceTrendsView(target);
  }else if(panel==='weeklyReport'){
   const report=await officerSources(target,[
    ['alliance-trends','Entwicklung','Trends'],['vs-intelligence','VS','VS',enrichVsWeeks],
    ['donations-intelligence','Spenden','Donations'],['readiness','Bereitschaft','Readiness'],
    ['event-insights','Events','Events'],['train-manager','Züge','Trains'],['train-dice','Würfel','Dice'],
    ['members','Mitglieder','Members'],['operations','Aufgaben','Tasks'],['overview','Übersicht','Overview'],
    ['duel-league','Duell','Duel',normalizeDuelLeague]
   ]);
   if(!report)return;
   const [trends,vs,donations,readiness,eventInsights,trains,dice,members,operations,overview,duel]=report.values;
   cache.allianceTrends=trends;cache.vs=vs;cache.donations=donations;
   weeklyReportView(target,{trends,vs,donations,readiness,eventInsights,trains,dice,members,operations,overview,duel,missing:report.label});
   target.insertAdjacentHTML('afterbegin',report.notice);
  }else if(panel==='train'){
   const ticket=pageKey;
   const [trains,dice]=await Promise.all([request('/api/train-manager'),request('/api/train-dice').catch(()=>null)]);
   if(ticket!==pageKey||!target.isConnected||panel!=='train')return;
   const roster=trains.train_identities;
   const [people,rotation]=await Promise.all([
    Array.isArray(roster)&&roster.length&&roster.every(m=>m.id&&m.status&&m.rank)?roster:request('/api/members').catch(()=>[]),
    trains.rotation?.revision!=null?trains.rotation:request('/api/train-rotation').catch(()=>null)]);
   if(ticket!==pageKey||!target.isConnected||panel!=='train')return;
   cache.trains=trains;cache.dice=dice;cache.diceMembers=people;cache.rotation=rotation;
   await formerArchiveFromTrain(trains,people);
   if(ticket!==pageKey||!target.isConnected||panel!=='train')return;
   if(cache.trainSheet){
    if(cache.trainSheet.today!==trains.today)cache.trainSheet=null;
    else{cache.trainSheet.trainView='today';cache.trainSheet.screen=null;cache.trainSheet.saving=false;refreshTrainModel(cache.trainSheet)}
   }
   target.innerHTML='<div id="native-train-body"></div>';renderTrain(target);
   const sync=target.querySelector('[data-train-sheet-sync]');
   if(cache.trainSheet?.source&&sync){autoPreview.add(sync);sync.click();}
  }else if(['tasks','absences','events'].includes(panel)){
   const result=await officerSources(target,[['operations','Allianz','Alliance'],...(panel==='events'?
    [['train-manager','Züge','Trains'],['event-insights','Ereignisse','Event insights']]:[])]);
   if(!result)return;
   [cache.ops,cache.trains,cache.eventInsights]=result.values;
   if(!cache.ops||!Array.isArray(cache.ops[panel])||!Array.isArray(cache.ops.members)){
    target.innerHTML=result.notice||statusLabel('unavailable',officerLanguage(target.ownerDocument));return;
   }
   const warnings=cache.ops.warnings;
   target.innerHTML='<div class="native-row"><h2>'+({tasks:'Admin-Aufgaben',absences:'Abwesenheiten & Vertretung',events:'Allianz-Events'}[panel])+'</h2><button data-native-new="'+panel+'">+ Eintragen</button></div>'+result.notice+
    (warnings?.length?renderImpactWarnings(warnings,officerLanguage(target.ownerDocument)):'')+'<div id="native-form"></div><div id="native-records"></div>';
   renderRecords(target);
  }else if(panel==='dataQuality'){
   const sources=await officerSources(target,[['data-quality','Datenqualität','Data quality'],['operations','Mitglieder','Members'],
    ['alliance-trends','Profile','Profiles'],['vs-intelligence','VS','VS']]);
   if(!sources)return;
   const [quality,ops,trends,vs]=sources.values;
   if(!quality){target.innerHTML=sources.notice;return}
   cache.dataQuality=quality;cache.ops=ops;
   target.innerHTML='<div class="native-row"><h2 data-native-no-translate>'+t('dataQuality')+'</h2><button data-native-refresh>'+t('refresh')+'</button></div><div id="native-data-quality-body">'+sources.notice+renderDataQuality(quality,ops,{language,esc:e,numberText})+captureStatus(quality,trends,vs,{language,esc:e})+'</div>';
  }
 }catch(err){target.innerHTML='<p class="native-error" role="alert">'+e(err.message)+'</p><button data-native-refresh>Erneut laden</button>'}
}
function allianceTrendsView(target){
 const current=cache.allianceTrendRange||'all',options=[['previous','Vorherige Aufnahme'],['2','2 Wochen'],['4','4 Wochen'],['5','5 Wochen'],['all','Alle']];
 const selectedWeek=cache.allianceTrendWeek||cache.vs?.weeks?.at(-1)?.week||cache.allianceTrends?.weeks?.[0]?.week;
 const vsWeek=(cache.vs?.weeks||[]).find(week=>week.week===selectedWeek),donationWeek=(cache.donations?.weeks||[]).find(week=>week.week===selectedWeek);
 const previous=items=>{const ordered=[...(items||[])].sort((a,b)=>a.week.localeCompare(b.week)),index=ordered.findIndex(week=>week.week===selectedWeek);return index>0?ordered[index-1]:null};
 const previousVsWeek=previous(cache.vs?.weeks),previousDonationWeek=previous(cache.donations?.weeks);
 target.innerHTML='<div class="native-row native-data-heading"><div><h2>Allianz-Entwicklung</h2><p class="native-muted">Bestätigte Werte, faire Vergleiche und sichtbare Datenabdeckung.</p></div><label>Zeitraum<select id="native-alliance-trend-range">'+options.map(([value,label])=>'<option value="'+value+'" '+(value===current?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div><div id="native-alliance-trends-body">'+
  renderAllianceTrends(cache.allianceTrends,cache.vs,{range:current,selectedWeek,language:officerLanguage(target.ownerDocument),esc:e,numberText})+'</div><div id="native-week-leaders-body">'+
  renderWeekLeaders(vsWeek,donationWeek,{metric:cache.weekLeaderMetric||'combined',trends:cache.allianceTrends,selectedWeek,previousVsWeek,previousDonationWeek,language:officerLanguage(target.ownerDocument),esc:e,numberText})+'</div>';
}
function readinessView(target){
 const language=officerLanguage(target.ownerDocument),t=officerCopy(language);
 target.innerHTML='<div data-native-no-translate class="native-row native-data-heading"><h2>'+t('readiness')+'</h2><button type="button" data-native-action="member-find">'+t('findMember')+' ›</button></div><div id="native-readiness-body" data-native-no-translate>'+
  renderReadiness(cache.readiness,{metric:cache.readinessMetric||'power',language,esc:e})+'</div>';
}
function weeklyReportView(target,data){
 const {lang,format}=detailOptions(target),t=officerCopy(lang);
 const last=buildAllianceTrendSeries(data.trends||{},data.vs||{},'previous').at(-1);
 const week=last?.week,vs=data.vs?.weeks?.find(x=>x.week===week),donations=data.donations?.weeks?.find(x=>x.week===week);
 const line=(key,label,yes,count,unknown)=>{
  const present=Number.isSafeInteger(yes)&&Number.isSafeInteger(count)&&yes>=0&&count>0&&yes<=count;
  const summary=present?format(yes)+' / '+format(count)+' · '+t('met'):t('missing');
  return '<button type="button" class="oc-report-link" data-oc-panel="'+key+'" data-oc-week="'+e(week)+'">'+
   '<strong>'+label+' ›</strong><span>'+summary+'</span>'+(unknown>0?'<small>'+format(unknown)+' · '+t('unknown')+'</small>':'')+'</button>';
 };
 cache.weeklyReportText=(data.missing?data.missing+"\n\n":"")+buildWeeklyReport(data,{language:lang});
 target.innerHTML='<div class="native-row native-data-heading"><h2 data-native-no-translate>'+t('weeklyReport')+(week?' · <bdi>'+e(week)+'</bdi>':'')+'</h2></div>'+
  (week?'<div class="oc-report-links" data-native-no-translate>'+
    (vs?line('vs','VS',last.vs.met,last.vs.confirmed,last.vs.unknown):'')+
    (donations?line('donations',t('donations'),donations.met,donations.verified,donations.unknown):'')+'</div>':statusLabel('missing',lang))+
  '<div class="native-row-actions"><button type="button" class="native-game-primary" data-native-weekly-report-copy>Bericht kopieren</button>'+
   (week?'<button type="button" data-native-weekly-report-details data-week="'+e(week)+'">Details & Top 10</button>':'')+'</div>'+
  '<section class="native-weekly-report"><span role="status" aria-live="polite"></span><textarea class="native-weekly-report-fallback" readonly hidden aria-label="Berichtstext zum manuellen Kopieren"></textarea>'+
  '<details class="native-fold" '+(!week?'open':'')+'><summary data-native-no-translate>'+t('fullReport')+'</summary><pre id="native-weekly-report-text" tabindex="0"></pre></details></section>';
 target.querySelector('#native-weekly-report-text').textContent=cache.weeklyReportText;
}
function eventInsightsView(target){
 const host=target.querySelector('#native-event-insight-body');if(!host)return;
 if(!cache.eventInsights){host.innerHTML=statusLabel('unavailable',officerLanguage(target.ownerDocument));return;}
 host.innerHTML=renderEventInsights(cache.eventInsights,{type:cache.eventInsightType||'all',range:cache.eventInsightRange||'all',language:officerLanguage(target.ownerDocument),esc:e,numberText});
}
function rewardFairnessView(target){
 const host=target.querySelector('#native-reward-fairness-body');if(!host)return;
 const membersOpen=host.querySelector('.native-reward-members')?.open===true;
 host.innerHTML=renderRewardFairness(cache.trains,cache.dice,cache.diceMembers,{sort:cache.rewardSort||'vip',language:officerLanguage(target.ownerDocument),esc:e,numberText});
 if(membersOpen)host.querySelector('.native-reward-members').open=true;
}
function cohortView(target){
 const host=target.querySelector('#native-cohort-compare');if(!host)return;
 const pickerOpen=host.querySelector('.native-cohort-picker')?.open===true;
 cache.cohort||={A:[],B:[],query:'',sort:'name'};
 host.innerHTML=renderCohortCompare({members:cache.members,vs:cache.vs,donations:cache.donations},cache.cohort,{language:officerLanguage(target.ownerDocument),esc:e,numberText});
 if(pickerOpen)host.querySelector('.native-cohort-picker').open=true;
}
const rankOrder=['R5','R4','R3','R2','R1','Ungeklärt'];
const metricNames={power:'Stärke',kills:'Kills',donations_weekly:'Wöchentliche Spenden',tech_donations:'Forschungsspenden'};
const metricQuality={observed:'Abgelesen',corrected:'Manuell bestätigt',inferred:'Geschätzt',
 unknown:'Nicht geprüft',missing:'Fehlt'};
const numberText=value=>typeof value==='number'&&Number.isSafeInteger(value)?
 value.toLocaleString('de-DE'):'—';
export function profileMetricChanges(stats){
 const groups=new Map();
 for(const row of Array.isArray(stats)?stats:[]){
  if(!row||!['observed','corrected'].includes(row.quality)||!Number.isSafeInteger(row.value)||!row.captured_at)continue;
  if(!groups.has(row.metric))groups.set(row.metric,[]);
  const group=groups.get(row.metric);
  if(!group.some(x=>x.captured_at===row.captured_at))group.push(row);
 }
 return [...groups.entries()].map(([metric,records])=>{
  records.sort((a,b)=>String(b.captured_at).localeCompare(String(a.captured_at)));
  const latest=records[0],previous=records[1]||null;
  return {metric,label:metricNames[metric]||metric.replaceAll('_',' '),value:latest.value,
   date:String(latest.captured_at).slice(0,10),quality:latest.quality,
   previous:previous?.value??null,previousDate:previous?String(previous.captured_at).slice(0,10):null,
   first:records.at(-1)?.value??null,firstDate:String(records.at(-1)?.captured_at||'').slice(0,10),
   count:records.length,deltaSinceFirst:records.length>1?latest.value-records.at(-1).value:null,
   delta:previous?latest.value-previous.value:null};
 });
}
function renderMembers(target,query=''){
 const host=target.querySelector('#native-member-list');if(!host)return;
 const lang=officerLanguage(target.ownerDocument),tr=k=>e(translateOfficerText(k,lang));
 const records=Array.isArray(cache.members)?cache.members:[];
 const text=String(query).trim().toLocaleLowerCase('de-DE');
 const isFormer=m=>['former','archived','inactive'].includes(String(m.lifecycle||m.status||'').toLowerCase());
 const list=records.filter(m=>String(m.name||'').toLocaleLowerCase('de-DE').includes(text));
 const active=list.filter(m=>!isFormer(m)),realFormer=list.filter(isFormer);
 const historical=(cache.membersArchive||[]).filter(x=>String(x.name).toLocaleLowerCase('de-DE').includes(text));
 const opened=new Set([...host.querySelectorAll('details.native-rank-group[open]')].map(x=>x.dataset.rank));
 const initial=!host.querySelector('.native-rank-group');
 const firstRank=rankOrder.find(rank=>active.some(m=>(rankOrder.includes(m.rank)?m.rank:'Ungeklärt')===rank));
 const rankGroups=rankOrder.map(rank=>{
  const group=active.filter(m=>(rankOrder.includes(m.rank)?m.rank:'Ungeklärt')===rank)
   .sort((a,b)=>String(a.name).localeCompare(String(b.name),'de',{sensitivity:'base'}));
  if(!group.length)return '';
  const open=text.length>0||opened.has(rank)||(initial&&rank===firstRank);
  const rows=group.map(m=>{
   const missing=lang==='de'?'nicht erfasst':'\u2014';
   const strength=Number.isSafeInteger(m.power)?numberText(m.power):missing;
   const kills=Number.isSafeInteger(m.kills)?numberText(m.kills):missing;
   const provenance='St\u00e4rke: '+(m.power_source||'keine best\u00e4tigte Quelle')+' / '+(m.power_date||'ohne Datum')+
    ' \u00b7 Kills: '+(m.kills_source||'keine best\u00e4tigte Quelle')+' / '+(m.kills_date||'ohne Datum');
   return '<button type="button" data-native-member="'+e(m.id)+'">'+
    '<span class="native-rank-tag">'+e(m.rank||'?')+'</span><span><strong>'+e(m.name)+'</strong>'+
    '<small title="'+e(provenance)+'">'+tr('St\u00e4rke')+' '+strength+' \u00b7 '+tr('Kills')+' '+kills+'</small></span><span class="native-member-open" aria-hidden="true">'+(lang==='de'?'Profil \u2192':lang==='en'?'Profile \u2192':'\u2192')+'</span></button>';
  }).join('');
  return '<details class="native-rank-group" data-rank="'+e(rank)+'" '+(open?'open':'')+'>'+
   '<summary><span class="native-rank-tag">'+e(rank)+'</span><strong>'+e(rank==='Ungeklärt'?'Rang ungeklärt':'Rang '+rank)+'</strong>'+
   '<span class="native-rank-count">'+group.length+' Spieler</span></summary>'+
   '<div class="native-list native-rank-members">'+rows+'</div></details>';
 }).join('');
 const archiveEntries=mergeFormerMemberRows(realFormer,historical);
 const archiveRows=archiveEntries.map(entry=>entry.kind==='member'?(
  '<button type="button" data-native-member="'+e(entry.value.id)+'">'+
   '<span class="native-rank-tag">A</span><span><strong>'+e(entry.value.name)+'</strong>'+
   '<small>'+tr('Bestehende Spielerakte')+' · '+e(entry.value.rank||tr('Rang unbekannt'))+'</small></span>'+
   '<span class="native-member-open" aria-hidden="true">Profil →</span></button>'
 ):'<div class="native-member-archive-record native-archive-row">'+
  '<span class="native-rank-tag" aria-hidden="true">A</span><span><strong>'+e(entry.value.name)+'</strong>'+
  '<small>'+tr('Zugfahrt')+' · '+entry.value.ride_count+'×'+
  (entry.value.dates.length?' · '+e(entry.value.dates.join(', ')):'')+'</small></span></div>').join('');
 const archiveCount=archiveEntries.length;
 const archiveOpen=text.length>0||opened.has('Archiv')||(!active.length&&archiveCount>0);
 const archive=archiveCount?'<details class="native-rank-group native-members-archive" data-rank="Archiv" '+(archiveOpen?'open':'')+'>'+
  '<summary><span class="native-rank-tag">'+tr('Archiv')+'</span><strong>'+tr('Ehemalige Mitglieder')+'</strong>'+
   '<span class="native-rank-count">'+archiveCount+' '+tr('Einträge')+'</span></summary>'+
  '<div class="native-list native-rank-members">'+archiveRows+'</div></details>':'';
 const unavailable=!cache.membersArchiveAvailable?'<p class="native-evidence-note" role="status">'+tr('Historische Zugbelege momentan nicht erreichbar. Die vorhandenen Mitglieder werden weiter angezeigt.')+'</p>':'';
 host.innerHTML='<p class="native-muted">'+(archiveCount?((active.length+archiveCount)+' '+tr('Einträge')+(text?' '+tr('gefunden'):' · '+tr('nach Rang und Archiv gruppiert'))):(list.length+' Spieler'+(text?' für „'+e(query)+'“ gefunden':' · nach Allianzrang gruppiert')) )+'</p>'+
  unavailable+'<div class="native-member-folds">'+(rankGroups+archive||'<p class="native-muted">Keine Spieler gefunden.</p>')+'</div>'+
  '<div id="native-person"></div>';
}
function deltaLabel(n){
 if(n===null)return 'Kein bestätigter Vergleich';
 return (n>0?'+':'')+numberText(n)+' seit der vorherigen Aufnahme';
}
function renderMemberAliases(details,aliases,notice=''){
 if(!details)return;
 const rows=Array.isArray(aliases)?aliases:[];
 details.querySelector('[data-native-alias-count]').textContent=String(rows.length);
 details.querySelector('[data-native-alias-list]').innerHTML=rows.length?
  '<ul>'+rows.map(item=>'<li data-native-no-translate>'+e(item.alias)+'</li>').join('')+'</ul>':
  '<p class="native-muted">Noch keine früheren Spielernamen bestätigt.</p>';
 const status=details.querySelector('[data-native-alias-status]');
 status.textContent=notice;
}
async function loadMemberAliases(details,id){
 const requestId=String(Number(details.dataset.nativeAliasRequest||0)+1);
 details.dataset.nativeAliasRequest=requestId;
 try{
  const result=await request('/api/member/'+encodeURIComponent(id)+'/aliases');
  if(details.isConnected&&details.dataset.nativeAliasRequest===requestId)renderMemberAliases(details,result.aliases);
 }catch{
  if(details.isConnected&&details.dataset.nativeAliasRequest===requestId)details.querySelector('[data-native-alias-status]').textContent='Frühere Spielernamen konnten nicht geladen werden. Bitte Profil neu öffnen.';
 }
}
const lwMetrics=[['power','Power'],['drone','Drone'],['kills','Kills'],['hq','HQ'],['vs_results','VS-Ergebnisse'],['donations_weekly','Wochenspenden']];
const lwValue=value=>Number.isSafeInteger(value)?numberText(value):'nicht erfasst';
const lwCardValue=value=>Number.isSafeInteger(value)?new Intl.NumberFormat('de-DE',{notation:'compact',maximumFractionDigits:2}).format(value):'nicht erfasst';
// Compare only independently captured, confirmed values. Missing is not zero.
const validMetricPoints=(points,metric)=>points.filter(p=>Number.isSafeInteger(p?.values?.[metric]));
const signedMetricValue=value=>(value>0?'+':'')+numberText(value);
const metricPercent=(delta,base)=>base===0?'Prozent nicht berechenbar (Basis 0)':
 (delta>0?'+':'')+new Intl.NumberFormat('de-DE',{maximumFractionDigits:4}).format(delta/base*100)+' %';
export function latestActualMetricChange(points,metric){
 const measured=validMetricPoints(points,metric),latest=measured.at(-1)||null;
 if(!latest)return {latest:null,previous:null,changeDate:null,delta:null,text:'Noch kein best\u00e4tigter Wert',unchangedSince:null};
 if(measured.length===1)return {latest,previous:null,changeDate:null,delta:null,text:'Noch kein Vergleich',unchangedSince:null};
 let start=measured.length-1;
 while(start>0&&measured[start-1].values[metric]===latest.values[metric])start--;
 if(start===0)return {latest,previous:null,changeDate:null,delta:null,text:'Bisher keine \u00c4nderung',unchangedSince:measured[0].report_date};
 const previous=measured[start-1],delta=latest.values[metric]-previous.values[metric];
 return {latest,previous,changeDate:measured[start].report_date,delta,
  text:signedMetricValue(delta)+' / '+metricPercent(delta,previous.values[metric])+' \u00b7 '+measured[start].report_date,
  unchangedSince:start<measured.length-1?measured[start].report_date:null};
}
export function renderMetricPointDetail(points,memberId,metric,date){
 const known=validMetricPoints(points,metric),point=known.find(p=>p.report_date===date);
 if(!point)return '<p class="native-muted">Kein best\u00e4tigter Messwert f\u00fcr diesen Punkt.</p>';
 const i=known.indexOf(point),before=i>0?known[i-1]:null;
 const delta=before?point.values[metric]-before.values[metric]:null;
 const comparison=before?'Gegen\u00fcber '+before.report_date+': '+signedMetricValue(delta)+' / '+metricPercent(delta,before.values[metric]):'Erster belegter Wert';
 return '<div class="native-lw-selected-reading"><div><strong>'+e(point.report_date)+' \u00b7 '+lwValue(point.values[metric])+'</strong><span>'+e(point.source)+'</span></div>'+
  '<p>'+e(comparison)+'</p><div class="native-lw-selected-evidence">'+unifiedPointEvidence(point,memberId,metric)+'</div></div>';
}
// Sunday rows are scoped by /api/member/:id; reject explicit foreign IDs as well.
// Calendar dates stay date-only: an LW report has no measured time of day.
export function buildUnifiedMetricTimeline(data,memberId,metric,sundayStats=[],weeks=[],days=[]){
 const candidates=[];
 if(metric==='vs_results')return weeks.filter(w=>/^20\d{2}-W\d{2}$/.test(w.week)).map(w=>{
  const rows=days.filter(d=>d.week===w.week&&(d.member_id==null||d.member_id===memberId)&&Number.isInteger(Number(d.weekday))&&Number(d.weekday)>=0&&Number(d.weekday)<6);
  const total=derivedVsWeekTotal(rows.map(d=>['observed','corrected'].includes(d.quality)?d:{...d,verified:false}));
  const value=w.state==='final'&&total.complete?total.total:null;
  return {report_date:w.week,value,values:{[metric]:value},source:'VS · '+(value===null?'Vorläufig / unvollständig':'Final'),quality:'observed',sources:[],vsDays:rows};
 }).sort((a,b)=>a.report_date.localeCompare(b.report_date));
 for(const row of Array.isArray(sundayStats)?sundayStats:[]){
  if(!['power','kills','donations_weekly'].includes(metric)||row.metric!==metric||(row.member_id!=null&&row.member_id!==memberId))continue;
  if(!['observed','corrected'].includes(row.quality))continue;
  const value=Number.isSafeInteger(row.value)&&row.value>=0?row.value:null;
  if(metric!=='donations_weekly'&&value===null)continue;
  candidates.push({...row,value,report_date:metric==='donations_weekly'?row.week:String(row.captured_at||'').slice(0,10),source:'Sonntagsprofil',priority:row.quality==='corrected'?3:2});
 }
 for(const row of metric==='donations_weekly'?[]:data?.snapshots||[]){
  if(row.member_id!==memberId||!row.applied_at)continue;
  const value=row.values?.[metric];
  candidates.push({...row,value:Number.isSafeInteger(value)&&value>=0?value:null,source:'LW Import',quality:'applied',priority:1});
 }
 const dates=new Map();
 for(const row of candidates){
  if(!(metric==='donations_weekly'?/^20\d{2}-W\d{2}$/:/^\d{4}-\d{2}-\d{2}$/).test(row.report_date))continue;
  if(!dates.has(row.report_date))dates.set(row.report_date,[]);
  dates.get(row.report_date).push(row);
 }
 return [...dates].sort(([a],[b])=>a.localeCompare(b)).map(([date,sources])=>{
  // Valid corrected Sunday > observed Sunday > applied LW. Never average cumulative values.
  sources.sort((a,b)=>Number(Number.isSafeInteger(b.value))-Number(Number.isSafeInteger(a.value))||b.priority-a.priority||String(b.captured_at||b.applied_at).localeCompare(String(a.captured_at||a.applied_at)));
  const chosen=sources[0];
  return {...chosen,report_date:date,values:{[metric]:chosen.value},sources,discrepancy:new Set(sources.filter(s=>Number.isSafeInteger(s.value)).map(s=>s.value)).size>1};
 });
}
function unifiedPointEvidence(point,memberId,metric){
 if(metric==='vs_results')return point.vsDays.map(d=>'<button type="button" data-native-vs-image="'+e(point.report_date+'|'+memberId+'|'+d.weekday)+'">'+e(['Mo','Di','Mi','Do','Fr','Sa'][d.weekday]||'?')+' / Beleg</button>').join('');
 const sourceText=s=>s.source+' · '+(metricQuality[s.quality]||'Übernommen')+' · '+(s.captured_at||s.report_date);
 return '<small>'+e(sourceText(point))+'</small>'+(point.discrepancy?'<strong role="note">Abweichende Quellenwerte · Quellenpriorität angewendet</strong>':'')+
  '<details><summary>Messwerte &amp; Belege · '+point.sources.length+'</summary>'+point.sources.map(s=>'<p>'+e(sourceText(s))+' · '+(s.source==='Sonntagsprofil'?statValueButton(s.value,s.snapshot_id,memberId,metric):lwValue(s.value))+(s.source==='LW Import'?'<br>'+e('Batch '+s.batch_id+' · Quellzeile '+s.source_row+' · SHA256 '+s.sha256+' · Übernommen: '+s.applied_at):'')+'</p>').join('')+'</details>';
}
/* Hallmark · pre-emit critique: P4 H4 E4 S5 R5 V4. Existing Luna tokens and profile hierarchy. */
export function renderLwProfile(data,memberId,metric='power',range='5',sundayStats=[],weeks=[],days=[],selectedPointDate=null){
 const snapshots=(data?.snapshots||[]).filter(s=>s.member_id===memberId&&s.applied_at).slice().sort((a,b)=>a.report_date.localeCompare(b.report_date)||a.applied_at.localeCompare(b.applied_at));
 const timelines=Object.fromEntries(lwMetrics.map(([key])=>[key,buildUnifiedMetricTimeline(data,memberId,key,sundayStats,weeks,days)]));
 const latest=snapshots.at(-1);
 const selected=timelines[metric]||timelines.power;
 if(!['1','4','5','all'].includes(String(range)))range='5';
 if(!lwMetrics.some(([key])=>key===metric))metric='power';
 const title=lwMetrics.find(([key])=>key===metric)[1];
 const recentChange=key=>latestActualMetricChange(timelines[key],key);
 let html='<section class="native-lw-profile" aria-label="Werte &amp; Entwicklung">';
 if(!latest)html+='<p>Noch keine LW-Werte freigegeben. LW-exklusive Werte sind nicht erfasst.</p><button type="button" data-officer-tab="lwImport">LW Import \u00f6ffnen</button>';
 html+='<div class="native-lw-kpis">'+lwMetrics.map(([key,label])=>{
  const change=recentChange(key),current=change.latest;
  return '<button type="button" class="native-profile-metric-card" data-lw-kpi="'+key+'" aria-pressed="'+(metric===key)+'" title="'+e(label+': '+lwValue(current?.value))+'"><small>'+label+'</small><strong title="'+e(lwValue(current?.value))+'">'+lwCardValue(current?.value)+'</strong><span class="native-lw-card-change">'+e(change.text)+'</span>'+
   (change.unchangedSince?'<small class="native-lw-card-stable">Seit '+e(change.unchangedSince)+' unver\u00e4ndert</small>':'')+
   '<small class="native-lw-card-date">Stand '+e(current?.report_date||'nicht erfasst')+'</small></button>';
 }).join('')+'</div>';
 const reports=timelines[metric];
 const points=range==='all'?reports:reports.slice(-Number(range)),known=points.map(p=>p.values[metric]).filter(Number.isSafeInteger);
 const min=known.length?Math.min(...known):null,max=known.length?Math.max(...known):null;
 const x=i=>points.length>1?20+i*560/(points.length-1):300,y=v=>max===min?80:140-(v-min)*120/(max-min);
 let paths=[],segment=[];
 points.forEach((p,i)=>{const value=p.values[metric];if(Number.isSafeInteger(value))segment.push(x(i)+','+y(value));else if(segment.length){paths.push(segment);segment=[]}});if(segment.length)paths.push(segment);
 const recent=recentChange(metric);
 const selectedDate=points.some(p=>p.report_date===selectedPointDate&&Number.isSafeInteger(p.values?.[metric]))?selectedPointDate:validMetricPoints(points,metric).at(-1)?.report_date||null;
 const previousValid=validMetricPoints(reports,metric);
 const first=previousValid[0],current=previousValid.at(-1);
 const totalChange=first&&current&&first!==current?(current.values[metric]-first.values[metric]):null;
 html+='<div class="native-lw-chart"><div class="native-lw-toolbar"><label>Zeitpunkte <select data-lw-range>'+[['1','1'],['4','4'],['5','5'],['all','Alle']].map(([value,label])=>'<option value="'+value+'" '+(String(range)===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label></div>'+
  '<p class="native-lw-recent-change"><strong>Letzte tats\u00e4chliche \u00c4nderung:</strong> '+e(recent.text)+'</p>'+
  (recent.unchangedSince?'<p class="native-lw-stable-note">Seit '+e(recent.unchangedSince)+' unver\u00e4ndert \u00b7 letzter belegter Stand '+e(recent.latest.report_date)+'</p>':'')+
  (totalChange!==null?'<p class="native-muted native-lw-total-change">Gesamt seit '+e(first.report_date)+': '+e(signedMetricValue(totalChange))+' / '+e(metricPercent(totalChange,first.values[metric]))+'</p>':'')+
  '<h5>'+e(title)+' \u00b7 Verlauf</h5><p>'+(!known.length?'Messwerte nicht erfasst':known.length===1?'Ein belegter Wert':'Eigene Skala \u00b7 '+lwValue(min)+' bis '+lwValue(max))+'</p>'+
  (metric==='donations_weekly'?'<p>W\u00f6chentliche Allianz-Tech-Spenden / Sonntagsprofil</p>':'')+'<p>'+(['vs_results','donations_weekly'].includes(metric)?'ISO-Woche / kategorische Zeitpunkte':'Berichtsdatum / kategorische Zeitpunkte')+'</p>'+
  '<svg viewBox="0 0 600 190" role="group" aria-label="'+e(title)+' \u00b7 ausw\u00e4hlbare Messpunkte">'+(known.length?'<text x="20" y="12">'+lwValue(max)+'</text><text x="20" y="180">'+lwValue(min)+'</text>':'')+paths.filter(p=>p.length>1).map(p=>'<polyline points="'+p.join(' ')+'"/>').join('')+
  points.map((p,i)=>Number.isSafeInteger(p.values[metric])?'<g tabindex="0" role="button" aria-pressed="'+(selectedDate===p.report_date)+'" aria-label="'+e(p.report_date+' \u00b7 '+title+' '+lwValue(p.values[metric])+' \u00b7 Details anzeigen')+'" data-lw-point="'+e(p.report_date)+'" class="native-lw-interactive-point'+(selectedDate===p.report_date?' is-selected':'')+'"><rect x="'+Math.max(0,Math.min(480,x(i)-60))+'" y="'+Math.max(0,Math.min(70,y(p.values[metric])-60))+'" width="120" height="120" fill="transparent"/><circle cx="'+x(i)+'" cy="'+y(p.values[metric])+'" r="5"/><title>'+e(p.report_date+' \u00b7 '+title+': '+lwValue(p.values[metric])+' \u00b7 '+p.source)+'</title></g>':'').join('')+
  (points.length?'<text x="20" y="165">'+e(points[0].report_date)+'</text><text x="580" y="165" text-anchor="end">'+e(points.at(-1).report_date)+'</text>':'')+'</svg>'+
  '<div class="native-lw-point-detail" data-lw-point-detail aria-live="polite">'+renderMetricPointDetail(reports,memberId,metric,selectedDate)+'</div>'+
  '<details class="native-lw-all-points"><summary>Alle '+points.length+' Zeitpunkte anzeigen</summary><ol class="native-lw-points">'+points.map(p=>'<li><button type="button" data-lw-point-list="'+e(p.report_date)+'" '+(Number.isSafeInteger(p.values[metric])?'':'disabled')+'><time>'+e(p.report_date)+'</time> / '+e(title)+': '+lwValue(p.values[metric])+'</button></li>').join('')+'</ol></details></div>';
 html+='<details class="native-fold" data-oc-source><summary>Quelle</summary><div class="native-fold-body">'+
  '<p class="native-muted" data-native-no-translate>member_id: '+e(memberId)+'</p>'+
  '<p class="native-lw-summary">'+snapshots.length+' übernommene LW-Berichte · Sonntagsprofil &amp; LW Import</p></div></details>';
 if(!latest)return html+'</section>';
 html+='<details class="native-fold"><summary>Profil &amp; Allianz</summary><div class="native-fold-body">HQ: '+lwValue(latest.values.hq)+' / VIP: '+lwValue(latest.values.vip)+' · Profession: '+e(latest.values.Profession??'nicht erfasst')+' · Coords: '+e(latest.values.Coords??'nicht erfasst')+'<br>Schild: '+e(latest.values.Shield??'nicht erfasst')+' / Abwesenheit (Quelle): '+e(latest.values['Left / away']??'nicht erfasst')+'</div></details>';
 html+='<details class="native-fold"><summary>Teams T1–T4</summary><div class="native-fold-body native-lw-teams">'+[1,2,3,4].map(n=>'<section><h5>T'+n+'</h5><p>Power: '+lwValue(latest.values['t'+n+'_power'])+'</p><p>Type: '+e(latest.values['T'+n+' type']??'nicht erfasst')+'</p><p>Heroes: '+e(latest.values['T'+n+' heroes']??'nicht erfasst')+'</p></section>').join('')+'</div></details>';
 return html+'<details class="native-fold"><summary>Originalquelle · '+snapshots.length+'</summary><div class="native-fold-body">'+snapshots.slice().reverse().map(p=>'<p data-native-no-translate>LW Import · '+e(p.report_date)+' · member_id '+e(p.member_id)+'<br>Batch '+e(p.batch_id)+' · Quellzeile '+e(p.source_row)+'<br>SHA256 '+e(p.sha256)+'<br>Übernommen: '+e(p.applied_at)+' · Review: '+e(p.resolved_at??'nicht erfasst')+'<br>Reviewer: '+e(p.reviewer??p.reviewed_by??p.resolved_by??p.applied_by??'nicht erfasst')+'</p>').join('')+'</div></details></section>';
}

export function renderMembershipEvents(events=[],language='de'){
 const t=officerCopy(language);
 const state=value=>value==='active'?t('active'):value==='former'?t('formerShort'):!value||value==='none'?'—':e(value);
 const rows=events.map(item=>{
  const label=item.event==='joined'?t('memberJoined'):item.event==='left'?t('memberLeft'):t('history');
  return '<details data-native-no-translate><summary><time>'+e(item.recorded_at)+'</time> · '+label+' · '+state(item.previous)+' → '+state(item.current)+'</summary>'+
   '<p>'+t('source')+' · '+e(item.event)+' · '+e(item.previous)+' → '+e(item.current)+'</p></details>';
 });
 return '<h4>'+t('history')+'</h4><div class="native-profile-timeline">'+(rows.join('')||'<p>'+(language==='de'?'Keine Mitgliedschaftsereignisse übermittelt.':t('missing'))+'</p>')+'</div>';
}
export async function loadMemberActivity(holder,id,fetchHistory=request){
 const lang=officerLanguage(holder.ownerDocument),t=officerCopy(lang);
 holder.textContent=lang==='de'?'Änderungen werden geladen …':t('finding');
 try{
  const response=await fetchHistory('/api/activity?limit=100&member_id='+encodeURIComponent(id));
  const history=response.filter(item=>item.member_id==null||item.member_id===id);
  if(!holder.isConnected)return;
  holder.innerHTML='<h4>'+t('activity')+'</h4>'+(history.length?history.map(item=>{
   const title=item.action==='rank_update'||item.action==='rank'?t('rankUpdate'):auditCategoryName(auditCategory(item),t);
   return '<details data-native-no-translate><summary><bdi>'+e(item.actor||t('unknown'))+'</bdi> · '+e(title)+' · '+e(formatOfficerTime(item.at))+'</summary>'+
    '<p>'+t('source')+' · '+e(item.action)+'</p></details>';
  }).join(''):'<p>'+(lang==='de'?'Keine Verwaltungsänderungen zu dieser Spieler-ID übermittelt.':t('missing'))+'</p>');
 }catch{if(holder.isConnected)holder.textContent=lang==='de'?'Verwaltungsprotokoll konnte nicht geladen werden. Über Änderungen anzeigen erneut versuchen.':t('unavailable')+' · '+t('retry')}
}

async function initLwImport(target){
 const t=officerCopy(officerLanguage(target.ownerDocument));
 target.innerHTML=`<section class="native-lw-import"><h2>LW Import</h2><p data-native-no-translate>${t('csvNote')}</p>
  <form data-lw-upload class="native-row" data-native-no-translate><label>${t('reportDate')}<input type="date" name="report_date" required></label>
   <label class="native-lw-file">${t('csvFile')}<input type="file" name="csv" accept=".csv,text/csv" required></label>
   <button class="native-game-primary">${t('preview')}</button></form>
  <p data-lw-status role="status" aria-live="polite"></p><div data-lw-batches></div><div data-lw-batch></div></section>`;
 const generation=sessionGeneration,live=()=>target.isConnected&&panel==='lwImport'&&generation===sessionGeneration;
 const status=target.querySelector('[data-lw-status]'),form=target.querySelector('[data-lw-upload]');
 let requestId=0;
 const show=(batch,ticket)=>{
  if(!live()||ticket!==requestId)return;
  if(!batch?.id||!Array.isArray(batch.rows))throw Error(t('unavailable'));
  cache.lwBatchId=batch.id;
  renderLwBatch(target.querySelector('[data-lw-batch]'),batch,()=>live()&&ticket===requestId);
 };
 form.addEventListener('submit',async event=>{
  event.preventDefault();const file=form.elements.csv.files?.[0];if(!file)return;
  if(file.size>262144){status.textContent='LW Import: Dateigrenze 256 KiB';return}
  const date=form.elements.report_date.value,button=form.querySelector('button'),ticket=++requestId;button.disabled=true;status.textContent=t('finding');
  try{
   const bytes=await file.arrayBuffer();form.elements.csv.value=''; // Do not retain or share the original filename.
   const batch=await binaryRequest('/api/lw-import?report_date='+encodeURIComponent(date),{method:'POST',body:bytes,headers:{'Content-Type':'text/csv'}});
   if(!live()||ticket!==requestId)return;show(batch,ticket);status.textContent=t(batch.reused?'priorImports':'csvStored');
  }catch(error){if(live())status.textContent=error.message}finally{if(live())button.disabled=false}
 });
 try{
  const result=await request('/api/lw-import');if(!live())return;
  const host=target.querySelector('[data-lw-batches]');
  const sorted=[...result.batches].sort((a,b)=>String(b.report_date||'').localeCompare(String(a.report_date||''))||String(b.created_at||'').localeCompare(String(a.created_at||'')));
  const entry=b=>`<button type="button" data-lw-batch-id="${e(b.id)}">${e(b.report_date)} · ${t('rows')} ${e(b.row_count??b.rows?.length??'—')}</button>`;
  host.innerHTML=`<div data-native-no-translate><h3>${t('priorImports')}</h3>${sorted.length?entry(sorted[0]):t('noResults')}
   ${sorted.length>1?'<details class="native-fold"><summary>'+t('moreResults')+'</summary><div class="native-fold-body">'+sorted.slice(1).map(entry).join('')+'</div></details>':''}</div>`;
  async function load(id,button){
   const ticket=++requestId;
   if(button)button.disabled=true;
   status.textContent=t('finding');
   try{
    const batch=await request('/api/lw-import/'+encodeURIComponent(id));
    if(!live()||ticket!==requestId)return;
    if(batch.id!==id)throw Error(t('unavailable'));
    show(batch,ticket);status.textContent='';
    if(button){const list=host.querySelector('details');if(list)list.open=false;revealOfficerItem(target.querySelector('[data-lw-batch] h3'))}
   }catch(error){if(live()&&ticket===requestId)status.textContent=error.message}
   finally{if(button)button.disabled=false}
  }
  host.addEventListener('click',event=>{const button=event.target.closest('[data-lw-batch-id]');if(button)void load(button.dataset.lwBatchId,button)});
  if(cache.lwBatchId&&!requestId)await load(cache.lwBatchId);
 }catch(error){if(live())status.textContent='LW Import: '+error.message}
}
const lwGroups={unmatched:'personUnknown',matched:'linked',applied:'applied',blocked:'blocked'};
export function renderLwGroups(batch,t=officerCopy('de')){
 const key=r=>r.applied_at?'applied':r.match_state==='blocked'?'blocked':r.match_state==='matched'?'matched':'unmatched';
 return Object.entries(lwGroups).map(([group,label])=>{
  const rows=batch.rows.filter(r=>key(r)===group).sort((a,b)=>a.source_row-b.source_row);
  return `<details class="native-fold native-lw-group" data-lw-group="${group}">
   <summary>${t(label)} <span data-lw-visible>${rows.length}</span></summary>
   <div class="native-fold-body">${rows.map(r=>`<details class="native-fold" data-lw-row="${e(r.source_row)}" data-search="${e((r.source_name+' '+(r.member_id??'')).normalize('NFC').toLowerCase())}">
    <summary>${t('line')} ${e(r.source_row)} · <bdi data-native-no-translate>${e(r.source_name)}</bdi></summary>
    <div class="native-fold-body">${r.errors?.length?'<p role="status">'+e(r.errors.join(' / '))+'</p>':''}
     ${r.member_id&&['matched','applied'].includes(group)?`<button type="button" class="oc-action-link" data-native-member="${e(r.member_id)}">${t('profile')} ›</button>`:''}
     ${lwSourceFields(r.source,t)}
     ${r.member_id?`<details class="oc-origin"><summary>${t('evidence')}</summary><p data-native-no-translate>member_id · ${e(r.member_id)}</p></details>`:''}
     ${!r.applied_at&&['unmatched','ambiguous'].includes(r.match_state)&&r.review_status==='open'?'<div data-lw-identity></div>':''}
    </div></details>`).join('')||t('noResults')}</div></details>`;
 }).join('');
}
function renderLwBatch(host,batch,live){
 const t=officerCopy(officerLanguage(host.ownerDocument));
 const sourceCount=batch.row_count??batch.rows.length,overCapacity=sourceCount>100;
 const eligible=batch.rows.filter(r=>r.match_state==='matched'&&!r.applied_at);
 const counts={matched:eligible.length,unmatched:batch.rows.filter(r=>!r.applied_at&&['unmatched','ambiguous'].includes(r.match_state)).length,blocked:batch.rows.filter(r=>!r.applied_at&&r.match_state==='blocked').length,applied:batch.rows.filter(r=>r.applied_at).length};
 host.innerHTML=`<h3>LW Import · ${e(batch.report_date)}</h3>
  <p data-native-no-translate>${t('rows')} · ${e(sourceCount)} &nbsp; ${t('pending')} · ${counts.unmatched} &nbsp; ${t('linked')} · ${counts.matched} &nbsp; ${t('applied')} · ${counts.applied} &nbsp; ${t('blocked')} · ${counts.blocked}</p>
  ${overCapacity?`<p role="status" data-lw-capacity-warning class="native-evidence-note" data-native-no-translate>${t('rows')} · ${e(sourceCount)}. ${t('overLimit')}</p>`:''}
  <details class="native-fold"><summary>${t('evidence')}</summary><div class="native-fold-body">
   <p data-native-no-translate>${e(batch.id)}<br>SHA256 ${e(batch.sha256)}</p>
   <button type="button" data-lw-original>${t('original')} · CSV</button></div></details>
  <details class="native-fold" data-lw-roster><summary>${t('rosterCheck')}</summary>
   <div class="native-fold-body"><p>${t('rosterNote')}</p><button type="button" data-lw-roster-load${overCapacity?' disabled':''}>${t('preview')}</button>
   <div data-lw-roster-preview></div><p data-lw-roster-result role="status" aria-live="polite"></p></div></details>
  <div class="native-row" data-native-no-translate>
   <label>${t('findMember')}<input type="search" data-lw-search id="oc-lw-search" autocomplete="off"></label>
   <label>${t('filter')}<select data-lw-filter id="oc-lw-filter"><option value="">${t('all')}</option>
    ${Object.entries(lwGroups).map(([k,label])=>`<option value="${k}">${t(label)}</option>`).join('')}</select></label>
  </div>
  <p data-lw-empty hidden role="status">${t('noResults')}</p>
  <div class="native-lw-rows">${renderLwGroups(batch,t)}</div>
  <details class="native-fold"><summary>${t('applyRows')}</summary><form data-lw-apply data-native-no-translate>
   <button type="button" data-lw-select-all>${t('selectRows')}</button><button type="button" data-lw-deselect-all>${t('unselect')}</button>
   <p data-lw-selected role="status" aria-live="polite">${t('selected')} · 0</p>
   <div class="native-lw-selection">${eligible.map(r=>`<label><input type="checkbox" name="row" value="${e(r.source_row)}"> ${t('line')} ${e(r.source_row)} · <bdi>${e(r.source_name)}</bdi></label>`).join('')}</div>
   <label>${t('reason')}<input name="reason" required minlength="8" maxlength="500"></label>
   <label><input type="checkbox" name="reviewed" required> ${t('checkedCSV')}</label>
   <button${!eligible.length?' disabled':''}>${t('applyRows')}</button>
  </form></details>
  <p data-lw-result role="status" aria-live="polite"></p>
  <button type="button" class="oc-action-link" data-officer-tab="reviews">${t('reviews')} ›</button>`;
 const filter=()=>{const term=host.querySelector('[data-lw-search]').value.normalize('NFC').toLowerCase(),state=host.querySelector('[data-lw-filter]').value;host.querySelectorAll('[data-lw-group]').forEach(group=>{let count=0;group.querySelectorAll('[data-lw-row]').forEach(row=>{row.hidden=!row.dataset.search.includes(term);if(!row.hidden)count++});group.hidden=Boolean(state&&state!==group.dataset.lwGroup)||!count;group.querySelector('[data-lw-visible]').textContent=count});host.querySelector('[data-lw-empty]').hidden=[...host.querySelectorAll('[data-lw-group]')].some(g=>!g.hidden)};
 host.querySelector('[data-lw-search]').addEventListener('input',filter);host.querySelector('[data-lw-filter]').addEventListener('change',filter);
 if(!overCapacity)initLwRoster(host,batch,live);
 let optionsPromise;
 host.querySelectorAll('[data-lw-row]').forEach(card=>card.addEventListener('toggle',async()=>{
  const mount=card.querySelector('[data-lw-identity]');if(!card.open||!mount||mount.dataset.loaded)return;mount.dataset.loaded='1';mount.textContent='Mitglieder werden geladen ...';
  try{
   const [data,session]=await(optionsPromise??=Promise.all([request('/api/identity-options?include_former=1'),request('/api/session')]));
   if(!live()||!mount.isConnected)return;
   cache.reviewWritesEnabled=session?.reviewWritesEnabled===true&&['R4','R5'].includes(officer?.role);
   const members=Array.isArray(data)?data:data?.members||[];
   if(!cache.reviewWritesEnabled||!members.length){mount.textContent=t('readOnly');return}
   const row=batch.rows.find(r=>String(r.source_row)===card.dataset.lwRow);
   mount.innerHTML=lwIdentityForm(members,t,true)+'<p data-lw-identity-result role="status" aria-live="polite"></p>';
   bindLwIdentity(mount.querySelector('form'),members,{id:row.review_id,batchId:batch.id,row:row.source_row,sha256:batch.sha256,date:batch.report_date},mount.querySelector('[data-lw-identity-result]'),reread=>{
    renderLwBatch(host,reread,live);
    const feedback=host.querySelector('[data-lw-result]');feedback.textContent=t('separateLW');
    revealOfficerItem(feedback);
   });
  }catch(error){if(live()){mount.textContent=error.message;delete mount.dataset.loaded;optionsPromise=null}}
 }));
 host.querySelector('[data-lw-original]').addEventListener('click',async event=>{
  const button=event.currentTarget,message=host.querySelector('[data-lw-result]');button.disabled=true;
  try{
   const response=await binaryRequest('/api/lw-import/'+batch.id+'/original',{raw:true,headers:{Accept:'text/csv'}}),bytes=await response.arrayBuffer();
   const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
   if(!live())return;if(sha!==batch.sha256)throw Error('LW Import: Original-Prüfsumme stimmt nicht überein');
   const blobUrl=URL.createObjectURL(new Blob([bytes],{type:'text/csv;charset=utf-8'})),anchor=host.ownerDocument.createElement('a');
   anchor.href=blobUrl;anchor.download='LW Import.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(blobUrl),1000);
   message.textContent='LW Import: Original-Prüfsumme bestätigt.';
  }catch(error){if(live())message.textContent=error.message}finally{if(live())button.disabled=false}
 });
 const applyForm=host.querySelector('[data-lw-apply]');
 const selectionStatus=()=>{applyForm.elements.reviewed.checked=false;host.querySelector('[data-lw-selected]').textContent=t('selected')+' · '+applyForm.querySelectorAll('[name=row]:checked').length};
 for(const [selector,checked] of [['[data-lw-select-all]',true],['[data-lw-deselect-all]',false]]){
  host.querySelector(selector).addEventListener('click',()=>{applyForm.querySelectorAll('[name=row]').forEach(input=>{input.checked=checked});selectionStatus()});
 }
 applyForm.addEventListener('change',event=>{if(event.target.name==='row')selectionStatus()});
 host.querySelector('[data-lw-apply]').addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,rows=[...form.querySelectorAll('[name=row]:checked')].map(x=>Number(x.value)),message=host.querySelector('[data-lw-result]');
  if(!rows.length){message.textContent='Quellzeilen auswählen.';return}
  const body={rows,sha256:batch.sha256,revision:batch.revision,reason:form.elements.reason.value,reviewed:form.elements.reviewed.checked};
  if(!form.elements.reviewed.checked||form.elements.reason.value.trim().length<8){message.textContent='Quellprüfung und mindestens acht Zeichen Begründung erforderlich.';return}
  const button=form.querySelector('button:not([type=button])');
  if(!live()||button.disabled||!['R4','R5'].includes(officer?.role)||rows.some(n=>!eligible.some(r=>r.member_id&&r.source_row===n))||new Set(rows).size!==rows.length)return;
  form.querySelectorAll('input,button').forEach(el=>{el.disabled=true});message.textContent=t('finding');
  try{
   const receipt=await request('/api/lw-import/'+batch.id+'/apply',{method:'POST',body});
   const reread=await request('/api/lw-import/'+batch.id);if(!live())return;
   if(!receipt.ok||receipt.batch_id!==batch.id||receipt.sha256!==batch.sha256||reread.id!==batch.id||reread.report_date!==batch.report_date||reread.sha256!==batch.sha256||rows.some(n=>{const expected=batch.rows.find(r=>r.source_row===n),actual=reread.rows.find(r=>r.source_row===n);return !actual?.applied_at||actual.review_status!=='approved'||actual.member_id!==expected.member_id}))throw Error('LW Import: Quittung oder Rücklesekontrolle unvollständig. Neu laden.');
   renderLwBatch(host,reread,live);host.querySelector('[data-lw-result]').textContent=t('verifiedWrite')+' · '+t('rows')+' '+rows.length;
  }catch(error){if(live()){
   message.textContent=error.message;
   if([400,422].includes(error.status))form.querySelectorAll('input,button').forEach(el=>{el.disabled=false});
   else message.textContent+=' '+t('unverifiedWrite');
  }}
 });
}
function initLwRoster(host,batch,live){
 if(batch.roster_gate){initCurrentLwRoster(host,batch,live);return}
 const load=host.querySelector('[data-lw-roster-load]'),mount=host.querySelector('[data-lw-roster-preview]'),message=host.querySelector('[data-lw-roster-result]');
 const current=()=>live()&&load.isConnected;
 const path='/api/lw-import/'+batch.id+'/roster-reconcile';
 const checkRegistry=(registry,receipt)=>{
  const active=registry.members.filter(m=>m.lifecycle==='active').map(m=>m.id).sort();
  return registry.counts.active===98&&active.length===98&&JSON.stringify(active)===JSON.stringify([...receipt.active_ids].sort())&&receipt.member_ids.every(id=>registry.members.some(m=>m.id===id&&m.lifecycle==='former'));
 };
 const show=preview=>{
  if(preview.batch_id!==batch.id||preview.sha256!==batch.sha256)throw Error('Bestandsquelle stimmt nicht mit dem geladenen Batch überein.');
  mount.innerHTML='<p>Aktuell '+e(preview.active_count)+' aktive Mitglieder · Bericht '+e(preview.report_date)+'</p><p data-native-no-translate style="overflow-wrap:anywhere">SHA256 '+e(preview.sha256)+'</p>';
  if(preview.reconciled){
   message.textContent='Bestandsabgleich bestätigt und erneut gelesen: '+preview.active_count+' aktive Mitglieder.';
   if(preview.manual_creation_enabled&&preview.active_count===98&&preview.unmatched?.length===1)showCreate(preview);
   else mount.insertAdjacentHTML('beforeend','<p>'+e((preview.blockers||[]).join(' '))+'</p>');
   return;
  }
  mount.insertAdjacentHTML('beforeend','<form data-lw-roster-confirm><fieldset><legend>Fehlende IDs einzeln prüfen</legend>'+preview.candidates.map(m=>'<label><input type="checkbox" name="candidate" value="'+e(m.id)+'"> <span data-native-no-translate>'+e(m.name)+' · '+e(m.id)+' · '+e(m.rank)+'</span></label>').join('')+'</fieldset><label><input type="checkbox" name="source_checked" required> FULL CURRENT ROSTER: Originalquelle, SHA und vollständigen aktuellen Mitgliederbestand geprüft</label><label>Prüfbegründung<input name="reason" required minlength="8" maxlength="500"></label><p>'+e((preview.blockers||[]).join(' '))+'</p><button '+(!preview.ready?'disabled':'')+'>Geprüfte fehlende Mitglieder archivieren</button></form>');
  const form=mount.querySelector('form');
  form.addEventListener('submit',async event=>{
   event.preventDefault();const ids=[...form.querySelectorAll('[name=candidate]:checked')].map(x=>x.value),button=form.querySelector('button');
   if(!preview.ready||ids.length!==7||!form.elements.source_checked.checked||form.elements.reason.value.trim().length<8){message.textContent='Sieben IDs, FULL CURRENT ROSTER und Prüfbegründung ausdrücklich bestätigen.';return}
   button.disabled=true;message.textContent='Bestandsabgleich und Rücklesekontrolle …';
   try{
    const receipt=await request(path,{method:'POST',body:{sha256:preview.sha256,revision:preview.revision,membership_revision:preview.membership_revision,member_ids:ids,source_checked:true,full_current_roster:true,reason:form.elements.reason.value}});
    if(!current())return;
    const reread=await request(path);if(!current())return;
    const registry=await request('/api/member-registry');if(!current())return;
    if(!receipt.ok||receipt.sha256!==preview.sha256||receipt.active_count!==98||!reread.reconciled||!reread.manual_creation_enabled||!checkRegistry(registry,receipt))throw Error('Quittung oder Bestands-Rücklesekontrolle unvollständig; neu laden.');
    cache.registry=registry;show(reread);
   }catch(error){if(current()){message.textContent=error.message;button.disabled=false}}
  });
 };
 const showCreate=preview=>{
  const source=preview.unmatched[0];
  mount.insertAdjacentHTML('beforeend','<form data-lw-manual-create><p>Offene Quellzeile '+e(source.source_row)+': neue Identität manuell prüfen. Keine historischen Messwerte oder automatische Zuordnung.</p><label>Exakter Quellname<input name="player_name" required maxlength="80" value="'+e(source.source_name)+'" readonly data-native-no-translate></label><label>Bestätigten Rang prüfen (CSV: '+e(source.source_rank??source.rank)+')<select name="rank" required>'+['R1','R2','R3','R4','R5'].map(rank=>'<option '+(rank===source.rank?'selected':'')+'>'+rank+'</option>').join('')+'</select></label><label>Prüfbegründung<input name="reason" required minlength="8" maxlength="500"></label><label><input name="source_checked" type="checkbox" required> Neue Identität, exakten Namen und bestätigten Rang geprüft; CSV-Quellrang darf abweichen; keine bestehende oder archivierte Person</label><button>Mitglied manuell anlegen</button></form>');
  const form=mount.querySelector('[data-lw-manual-create]');
  form.addEventListener('change',event=>{if(event.target.name==='rank')form.elements.source_checked.checked=false});
  form.addEventListener('submit',async event=>{
   event.preventDefault();const button=form.querySelector('button');
   if(button.disabled)return;
   const expectedRank=form.elements.rank.value,sourceRank=source.source_rank??source.rank;
   if(!form.elements.source_checked.checked||form.elements.reason.value.trim().length<8){message.textContent='Neue Identität und bestätigten Rang mit Begründung prüfen.';return}
   button.disabled=true;
   try{
    const latest=await request(path);if(!current())return;
    if(!latest.manual_creation_enabled||latest.active_count!==98||latest.sha256!==preview.sha256)throw Error('Bestand geändert; manuelle Neuanlage erneut prüfen.');
    const created=await request('/api/member-registry/create',{method:'POST',body:{name:source.source_name,rank:expectedRank,reason:form.elements.reason.value,source_rank:sourceRank,rank_confirmation_source:expectedRank!==sourceRank?'verified_user_correction':'officer_checked_csv_rank',officer_reviewed:form.elements.source_checked.checked}});if(!current())return;
    const registry=await request('/api/member-registry');if(!current())return;
    const reread=await request('/api/lw-import/'+batch.id);if(!current())return;
    const member=registry.members.find(m=>m.id===created.member_id),row=reread.rows.find(r=>r.source_row===source.source_row);
    if(!created.ok||!member||member.rank!==expectedRank||(created.rank!==undefined&&created.rank!==expectedRank)||member.name!==source.source_name||member.lifecycle!=='active'||registry.counts.active!==99||registry.members.filter(m=>m.lifecycle==='active').length!==99||row?.member_id||row?.applied_at)throw Error('Neuanlage nicht vollständig rückbestätigt; neu laden, nicht erneut anlegen.');
    cache.registry=registry;renderLwBatch(host,reread,live);
    host.querySelector('[data-lw-result]').textContent='99 aktive Mitglieder bestätigt. Neue member_id: '+created.member_id+'. Jetzt Quellzeile ausdrücklich dieser ID zuordnen und Werte separat freigeben. Keine Werte automatisch übernommen.';
   }catch(error){if(current()){message.textContent=error.message;message.append(' Bei möglichem HTTP-Erfolg zuerst Bestand neu laden.')}}
  });
 };
 load.addEventListener('click',async()=>{
  load.disabled=true;message.textContent='Geschützte Bestandsvorschau wird geladen …';
  try{const preview=await request(path);if(!current())return;message.textContent='';show(preview)}
  catch(error){if(current())message.textContent=error.message}
  finally{if(current())load.disabled=false}
 });
}
// Review one complete current source against exact permanent IDs before reconciliation.
function initCurrentLwRoster(host,batch,live){
 const load=host.querySelector('[data-lw-roster-load]'),mount=host.querySelector('[data-lw-roster-preview]'),message=host.querySelector('[data-lw-roster-result]');
 const path='/api/lw-import/'+batch.id;
 const current=()=>live()&&load.isConnected;
 load.addEventListener('click',async()=>{
  load.disabled=true;message.textContent='Bestand und Quellrevision werden neu geladen …';
  try{
   const fresh=await request(path);if(!current())return;
   if(fresh.id!==batch.id||fresh.sha256!==batch.sha256)throw Error('Bestandsquelle stimmt nicht überein.');
   const r=fresh.reconciliation,gate=fresh.roster_gate,active=fresh.roster_state?.active_ids;
   if(!r||!gate||!Array.isArray(active))throw Error('Bestandsvorschau nicht verfügbar.');
   const ids=fresh.rows.map(row=>row.member_id),archived=r.archived.map(m=>m.id),returned=r.reactivated.map(m=>m.id);
   const sameIds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&new Set(a).size===a.length&&new Set(b).size===b.length&&JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
   const ready=gate.officer_attestation?.supported===true&&gate.officer_attestation.endpoint===path+'/reconcile'&&
    fresh.rows.length===fresh.row_count&&ids.every(Boolean)&&new Set(ids).size===ids.length&&
    sameIds(archived,active.filter(id=>!ids.includes(id)))&&sameIds(returned,ids.filter(id=>!active.includes(id)))&&
    !r.unmatched.length&&!r.blocked.length&&fresh.rows.every(row=>row.match_state==='matched'&&!row.errors?.length)&&
    !gate.blockers.some(b=>['superseded_source','ambiguous_identity','blocked_identity','unresolved_identity'].includes(b));
   mount.innerHTML='<p>'+active.length+' aktive Mitglieder · '+fresh.row_count+' Quellzeilen · '+r.archived.length+' Archivierungen · '+r.reactivated.length+' Rückkehrer · '+r.unmatched.length+' ungeklärt</p>'+
    '<p>Die vollständige aktuelle CSV bestimmt den Bestand. Fehlende aktive IDs werden archiviert, Rückkehrer behalten ihre alte ID. Geschichte und Messwerte bleiben erhalten.</p>'+
    '<details><summary>Archivierungen: '+archived.length+'</summary><ul data-native-no-translate>'+r.archived.map(m=>'<li>'+e(m.id)+' · '+e(m.name)+' · '+e(m.rank)+'</li>').join('')+'</ul></details>'+
    '<details><summary>Rückkehrer: '+returned.length+'</summary><ul data-native-no-translate>'+r.reactivated.map(m=>'<li>'+e(m.id)+' · '+e(m.name)+'</li>').join('')+'</ul></details>'+
    '<details><summary>Optionale CSV-Rangänderungen: '+(r.rank_changes||[]).length+'</summary><ul data-native-no-translate>'+(r.rank_changes||[]).map(m=>'<li>'+e(m.member_id)+' · '+e(m.name)+' · '+e(m.previous_rank)+' → '+e(m.rank)+'</li>').join('')+'</ul></details>'+
    '<ul data-native-no-translate>'+r.renamed.map(m=>'<li>'+e(m.member_id)+' · '+e(m.previous_name)+' → '+e(m.name)+'</li>').join('')+'</ul>'+
    '<form data-lw-current-roster><label><input type="checkbox" name="sync_ranks"> Ränge R1–R5 aus CSV Rank übernehmen und vorhandene Rang-Overrides ersetzen</label><label><input type="checkbox" name="checked" required> Vollständigen aktuellen Bestand, Original-SHA, alle Identitäten und obige Archiv-/Rückkehr-/Rangliste geprüft</label><label>Prüfbegründung<input name="reason" required minlength="8" maxlength="500"></label><button '+(!ready||fresh.reconciliation_receipt?'disabled':'')+'>Geprüften aktuellen Bestand bestätigen</button></form>';
   message.textContent=fresh.reconciliation_receipt?'Bestandsabgleich bereits quittiert; keine erneute Übernahme.':ready?'Vorschau geladen. Noch keine Daten geändert.':'Zuerst alle Identitäten im nativen Review klären. Unerwartete Bestandsänderungen bleiben gesperrt.';
   const form=mount.querySelector('form');
   form.elements.sync_ranks.addEventListener('change',()=>{form.elements.checked.checked=false});
   form.addEventListener('submit',async event=>{
    event.preventDefault();if(!ready||!form.elements.checked.checked||form.elements.reason.value.trim().length<8)return;
    const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;
    try{
     const syncRanks=form.elements.sync_ranks.checked;
     if(syncRanks&&fresh.rows.some(row=>!/^R[1-5]$/.test(row.source?.Rank)))throw Error('Jede CSV-Zeile benötigt einen gültigen Rang R1–R5.');
     const reason=form.elements.reason.value.trim();
     const receipt=await request(path+'/reconcile',{method:'POST',body:{sha256:fresh.sha256,source_revision:fresh.revision,registry_revision:gate.registry_revision,member_count:fresh.row_count,full_roster_attested:true,new_members:[],sync_ranks:syncRanks,reason}});
     if(!current())return;
     const reread=await request(path);if(!current())return;
     const registry=await request('/api/member-registry');if(!current())return;
     const result=receipt.result,saved=reread.reconciliation_receipt;
     if(receipt.ok!==true||result?.created!==0||result.archived!==archived.length||result.reactivated!==returned.length||result.active!==ids.length||result.source_sha256!==fresh.sha256||result.reason!==reason||result.sync_ranks!==syncRanks||
      !saved||saved.receipt_id!==receipt.receipt_id||JSON.stringify(saved.result)!==JSON.stringify(result)||reread.id!==fresh.id||reread.sha256!==fresh.sha256||reread.rows.length!==fresh.row_count||reread.counts.applied!==fresh.row_count||
      !sameIds(result.targets?.map(row=>row.member_id),ids)||!sameIds(result.archived_ids,archived)||
      reread.rows.some(row=>!row.applied_at||!fresh.rows.some(old=>old.source_row===row.source_row&&old.member_id===row.member_id))||
      !sameIds(reread.roster_state?.active_ids,ids)||!sameIds(registry.members?.filter(m=>m.lifecycle==='active').map(m=>m.id),ids)||
      archived.some(id=>!registry.members.some(m=>m.id===id&&m.lifecycle==='former'&&m.rank===r.archived.find(old=>old.id===id).rank))||
      syncRanks&&fresh.rows.some(row=>!result.targets.some(m=>m.member_id===row.member_id&&m.rank===row.source.Rank)||!reread.roster_state?.active_ranks?.some(m=>m.member_id===row.member_id&&m.rank===row.source.Rank)||!registry.members.some(m=>m.id===row.member_id&&m.rank===row.source.Rank)))throw Error('Quittung oder Bestands-Rücklesekontrolle unvollständig. Batch neu laden; nicht erneut senden.');
     cache.registry=registry;renderLwBatch(host,reread,live);host.querySelector('[data-lw-result]').textContent='Bestandsabgleich quittiert und erneut gelesen: '+fresh.row_count+' bestehende IDs, '+archived.length+' archiviert, '+returned.length+' reaktiviert'+(syncRanks?', CSV-Ränge bestätigt':'')+'.';
    }catch(error){if(current())message.textContent=error.message+' Vor erneutem Senden Batch neu laden.'}
   });
  }catch(error){if(current())message.textContent=error.message}
  finally{if(current())load.disabled=false}
 });
}
async function initPendingReviews(host){
 const generation=sessionGeneration,live=()=>host.isConnected&&panel==='reviews'&&generation===sessionGeneration;
 const c=officerCopy(officerLanguage(host.ownerDocument));
 host.innerHTML=`<details class="native-fold" open><summary>${c('sourceCases')}</summary>
  <div class="native-fold-body"><p data-pending-status role="status" aria-live="polite">${c('finding')}</p>
  <div data-pending-queues></div><button type="button" data-pending-reload>${c('refresh')}</button></div></details>`;
 const status=host.querySelector('[data-pending-status]'),list=host.querySelector('[data-pending-queues]');
 const reload=host.querySelector('[data-pending-reload]');let loading=false,opening=false;
 const reveal=id=>{
  const target=host.closest('#native-admin-content');
  if(!cache.reviews.some(item=>item.id===id))throw Error(c('unavailable')+' · '+c('retry'));
  target.querySelector('#review-search-native').value='';
  for(const [selector,value] of [['#review-image-native','all'],['#review-kind-native',''],['#review-batch-native','']])target.querySelector(selector).value=value;
  // Bring the returned case onto the first page without rendering the entire queue.
  historyLimit=20;renderReviews(target,'',id);
  const card=[...target.querySelectorAll('[data-review-id]')].find(node=>node.dataset.reviewId===id);
  if(!card)throw Error(c('unavailable')+' · '+c('retry'));
  host.querySelectorAll('details').forEach(fold=>{fold.open=false});
  card.open=true;card.querySelector('summary').focus({preventScroll:true});card.scrollIntoView({behavior:'smooth',block:'start'});
  return card;
 };
 const load=async()=>{
  if(!live()||loading||opening)return;loading=true;reload.disabled=true;
  try{
   const result=await request('/api/reviews/pending');if(!live())return;
   const titles={donations:c('weekGifts'),vs_days:c('playerDays'),identities:c('personUnknown'),lw_import:'LW Import'};
   list.replaceChildren();
   for(const [key,queue] of Object.entries(result.queues||{})){
    const section=host.ownerDocument.createElement('details');section.className='native-fold';
    section.innerHTML='<summary>'+e(titles[key]||key)+' · '+(queue.available&&Number.isInteger(queue.count)?e(queue.count):c('unavailable'))+'</summary><div class="native-fold-body"></div>';
    const body=section.querySelector('div');
    if(!queue.available)body.textContent=c('source')+' · '+c('unavailable');
    for(const item of queue.items||[]){
     const card=host.ownerDocument.createElement('details');card.className='native-fold';card.setAttribute('data-pending-item','');
     const writable=queue.available&&cache.reviewWritesEnabled&&['R4','R5'].includes(officer?.role)&&['donations','vs_days','identities'].includes(key);
     card.innerHTML=`<summary data-pending-inspect data-native-no-translate>
      <bdi>${e(item.source_name||c('unknown'))}</bdi> · ${e(item.week||c('history'))} · ${e(reviewMetric(item.metric,host.ownerDocument)||c('identity'))}</summary>
      <div class="native-fold-body">
      ${!writable?'<p>R4/R5 · '+c('readOnly')+'</p>':''}
      <div class="native-row">${writable?`<button type="button" data-pending-open>${c('openReview')}</button>`:''}
      <button type="button" data-pending-sources>${c('reviewSource')}</button></div>
      <p data-pending-message role="status" aria-live="polite"></p>
      <details class="oc-origin"><summary>${c('evidence')}</summary>${lwSourceFields(item,c)}</details></div>`;
     body.append(card);
     card.querySelector('[data-pending-sources]').addEventListener('click',()=>{
      const source=host.closest('#native-admin-content').querySelector('#native-source-reviews');
      const filters=source.querySelector('[data-source-filters]');
      filters.elements.week.value=item.week||'';
      filters.elements.kind.value=key==='donations'?'profile':key==='vs_days'?'vs':'';
      filters.elements.metric.value=item.metric||'';
      filters.requestSubmit();
      revealOfficerItem(filters.querySelector('input'));
     });
     const button=card.querySelector('[data-pending-open]'),message=card.querySelector('[data-pending-message]');let reviewId=null,busy=false;
     button?.addEventListener('click',async()=>{
      if(!live()||busy||opening||loading||!cache.reviewWritesEnabled||!['R4','R5'].includes(officer?.role))return;
      busy=true;opening=true;list.querySelectorAll('[data-pending-open]').forEach(control=>{control.disabled=true});reload.disabled=true;
      message.textContent=c('finding');
      try{
       if(!reviewId){
        const result=await request('/api/reviews/open',{method:'POST',body:{...item,queue:key}});if(!live())return;
        if(result.ok!==true||typeof result.review_id!=='string'||!result.review_id)throw Error(c('unverifiedWrite'));
        reviewId=result.review_id;
       }
       const cases=await request('/api/reviews?status=open');if(!live())return;
       if(!Array.isArray(cases))throw Error(c('retry'));
       cache.reviews=cases;const reviewCard=reveal(reviewId);
       message.textContent=c('reviewOpened');
       reviewCard.querySelector('.native-review-message').textContent=message.textContent;
       status.textContent=message.textContent;
       button.textContent=c('openReview');
      }catch(error){if(live()){
       message.textContent=c('unavailable')+' · '+error.message;
       status.textContent=message.textContent;button.textContent=c('retry');
      }}finally{busy=false;opening=false;if(live()){list.querySelectorAll('[data-pending-open]').forEach(control=>{control.disabled=false});reload.disabled=false}}
     });
    }
    list.append(section);
    if(cache.route?.pending===key)revealOfficerItem(section);
   }
   status.textContent=c('independent');
  }catch(error){if(live())status.textContent=c('unavailable')+' · '+error.message}
  finally{loading=false;if(live())reload.disabled=false}
 };
 host.querySelector('[data-pending-reload]').addEventListener('click',()=>void load());await load();
}
function lwSourceFields(source,t=officerCopy('de')){
 return '<dl class="native-lw-source" data-native-no-translate>'+Object.entries(source||{}).map(([key,value])=>'<div><dt>'+e(key)+'</dt><dd>'+e(value==null||value===''?t('missing'):value)+'</dd></div>').join('')+'</dl>';
}
function lwMemberOptions(members,t){
 const names=new Set(),duplicates=new Set();
 for(const m of members){
  const name=String(m.name||'').normalize('NFC').toLowerCase();
  if(names.has(name))duplicates.add(name);else names.add(name);
 }
 return '<option value="">'+t('choose')+'</option>'+members.filter(m=>m.id&&m.name).map(m=>{
  const label=[m.name,m.rank,m.status==='former'?t('archive'):'',...(m.aliases||[]),
    duplicates.has(m.name.normalize('NFC').toLowerCase())?m.id:''].filter(Boolean).join(' · ');
  return '<option data-native-no-translate value="'+e(m.id)+'">'+e(label)+'</option>';
 }).join('');
}
function lwIdentityForm(members,t,inline){
 return `<form ${inline?'data-lw-inline-review':'data-lw-review-form'} data-native-no-translate>
  <label>${t('findMember')}<input type="search" name="search" autocomplete="off"></label>
  <label>${t('identity')}<select name="member_id" required>${lwMemberOptions(members,t)}</select></label>
  <label>${t('reason')}<input name="reason" required minlength="8" maxlength="500"></label>
  <label class="native-check"><input name="checked" type="checkbox" required>${t('checkedCSV')}</label>
  <button type="submit">${t('decision')}</button>
 </form>`;
}
function bindLwIdentity(form,members,source,message,onSaved){
 const generation=sessionGeneration,live=()=>form.isConnected&&generation===sessionGeneration;
 const t=officerCopy(officerLanguage(form.ownerDocument)),select=form.elements.member_id,button=form.querySelector('button');
 const {id,batchId,sha256,row,date}=source;
 const checked=form.elements.checked;
 let awaiting=null,busy=false;
 select.addEventListener('change',()=>{checked.checked=false});
 form.elements.search.addEventListener('input',()=>{
  checked.checked=false;
  const term=form.elements.search.value.trim().normalize('NFC').toLowerCase();
  select.innerHTML=lwMemberOptions(members.filter(m=>[m.name,m.id,...(m.aliases||[])].join(' ').normalize('NFC').toLowerCase().includes(term)),t);
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!live()||busy||!['R4','R5'].includes(officer?.role)||cache.reviewWritesEnabled!==true||
     !id||!batchId||!Number.isSafeInteger(row)||row<1||!/^[a-f0-9]{64}$/i.test(sha256))return;
  const reason=form.elements.reason.value.trim();
  if(!awaiting&&(!select.value||!members.some(m=>m.id===select.value)||!checked.checked||reason.length<8||reason.length>500)){
   message.textContent=t('checkedCSV')+' · '+t('reason')+' ≥ 8';return;
  }
  busy=true;button.disabled=true;message.textContent=t('finding');
  let posting=false;
  try{
   if(!awaiting){
    awaiting=select.value;
    for(const field of form.querySelectorAll('input,select'))field.disabled=true;
    posting=true;
    const receipt=await request('/api/reviews/'+encodeURIComponent(id)+'/resolve',{method:'POST',
     body:{action:'approve',member_id:awaiting,reason,source_checked:true,sha256}});
    if(!live())return;
    posting=false;
    if(receipt?.ok!==true||receipt.review_id!==id||receipt.applied!==false||receipt.status!=='approved'||receipt.kind!=='lw_import')throw Error();
   }
   const readback=await request('/api/lw-import/'+encodeURIComponent(batchId));
   if(!live())return;
   const actual=readback.rows.filter(r=>r.source_row===row);
   if(readback.id!==batchId||readback.sha256!==sha256||readback.report_date!==date||actual.length!==1||
    actual[0].review_id!==id||actual[0].review_status!=='approved'||actual[0].member_id!==awaiting||
    actual[0].match_state!=='matched'||actual[0].applied_at)throw Error();
   onSaved(readback);
  }catch(error){
   if(!live())return;
   const rejected=posting&&error.status>=400&&error.status<500;
   if(rejected){
    awaiting=null;checked.checked=false;
    for(const field of form.querySelectorAll('input,select'))field.disabled=false;
   }
   message.textContent=rejected?t('unavailable')+' · '+error.status:t('unverifiedWrite');
   button.textContent=t(rejected?'decision':'verifyAgain');
   button.disabled=rejected&&[403,409].includes(error.status);
  }finally{busy=false}
 });
}
function lwReviewCard(item,writes,t){
 const c=item.context||{};
 return `<details class="native-review-card native-lw-review" data-review-id="${e(item.id)}" data-review-kind="lw_import" data-native-no-translate>
  <summary><strong><bdi>${e(item.source_name)}</bdi></strong> · LW Import · ${t('line')} ${e(c.source_row)}
   <small>${t(c.match_state==='blocked'?'blocked':'personUnknown')} · ${e(c.date)}</small></summary>
  <div class="native-review-body">
   <p>${e((c.errors||[]).join(' · '))}</p>${lwSourceFields(c.source,t)}
   <details class="native-fold"><summary>${t('evidence')}</summary><p>${e(c.batch_id)}<br>SHA256 ${e(c.sha256)}</p></details>
   ${writes&&c.match_state!=='blocked'&&cache.reviewMembers?.length?lwIdentityForm(cache.reviewMembers,t,false):'<p>'+t('readOnly')+'</p>'}
   <p class="native-review-message" role="status" aria-live="polite"></p></div></details>`;
}
function bindLwReviewCard(card){
 const form=card.querySelector('[data-lw-review-form]');if(!form)return;
 const item=cache.reviews.find(r=>r.id===card.dataset.reviewId),c=item.context;
 const message=card.querySelector('.native-review-message'),t=officerCopy(officerLanguage(card.ownerDocument));
 bindLwIdentity(form,cache.reviewMembers,{id:item.id,batchId:c.batch_id,row:c.source_row,sha256:c.sha256,date:c.date},message,()=>{
  cache.reviews=cache.reviews.filter(r=>r.id!==item.id);
  const target=card.closest('#native-admin-content');
  const feedback=target.querySelector('#native-review-finished');
  feedback.textContent=t('separateLW');
  renderReviews(target,target.querySelector('#review-search-native').value);
  revealOfficerItem(feedback);
 });
}
const formatWeeks=(language,value)=>new Intl.NumberFormat(language,{style:'unit',unit:'week',unitDisplay:'long'}).format(value);
function populatePlayerTrends(host,id,profile,day,away){
 const lang=officerLanguage(host.ownerDocument),copy=officerCopy(lang);
 const generation=sessionGeneration;
 // Reuse a single short-lived set of alliance readings while browsing profiles.
 const read=path=>request(path,{signal:globalThis.AbortSignal?.timeout?.(10000)}).catch(err=>{
  if(err.status===401&&host.isConnected&&!sessionToken){
   const mount=host.closest('.cc-workspace')?.parentElement;
   if(mount)void renderNativeAdmin(mount);
  }
  return null;
 });
 if(!cache.playerReadings||cache.playerReadings.expires<Date.now()){
  cache.playerReadings={expires:Date.now()+60000,read:Promise.all([
   read('/api/alliance-trends'),read('/api/vs-intelligence'),read('/api/donations-intelligence')
  ])};
 }
 const draw=(trends,vs,gifts,pending)=>{
  const size=Number(host.querySelector('[data-cc-span]').value);
  const metric=host.querySelector('[data-cc-metric]').value;
  const rows=playerSeries(id,profile,trends,vs,size);
  host.querySelector('.cc-plot').innerHTML=playerChart(rows,metric,lang);
  const status=host.querySelector('.cc-advice');
  if(pending){status.textContent=copy('finding');return}
  const signal=memberSignals(vs?.weeks||[],gifts,cache.ops,trainIsoWeek(day),size);
  const item=signal.rows.find(x=>x.id===id);
  const reasons={support:'signalSupport',up:'signalUp',down:'signalDown',top:'signalTop',steady:'signalSteady',review:'pending',new:'signalNew',absent:'away'};
  const repeated=item?.kind==='support'?' · '+copy('belowBoth')+' · '+formatWeeks(lang,item.repeated):'';
  const msg=profile.member?.status!=='active'?copy('history'):away?copy('away'):
   item?signal.week+' · '+copy(reasons[item.kind]||'pending')+(item.complete?' · '+item.met+'/6':'')+repeated:
   copy('readyNoDelta');
  status.textContent=msg+(!trends||!vs||!gifts?' · '+copy('partial'):'');
 };
 let values=[null,null,null,true];
 host.onchange=()=>draw(...values);
 draw(...values);
 cache.playerReadings.read.then(data=>{
  if(!host.isConnected||generation!==sessionGeneration)return;
  values=[...data,false];draw(...values);
 }).catch(()=>{if(host.isConnected)host.querySelector('.cc-advice').textContent=copy('readyNoDelta')});
}

async function showPerson(target,id){
 const node=target.querySelector('#native-person');if(!node)return;
 const generation=sessionGeneration,live=()=>node.isConnected&&generation===sessionGeneration&&node.dataset.loadingId===id;
 node.dataset.loadingId=id;
 node.innerHTML='<p role="status" class="native-muted">Spielerakte wird geladen …</p>';
 let p;
 try{p=await request('/api/member/'+encodeURIComponent(id))}
 catch(error){
  node.innerHTML='<p class="native-error" role="alert">Spielerakte konnte nicht geladen werden: '+e(error.message)+'</p>'+
   '<button type="button" data-native-member="'+e(id)+'">Erneut versuchen</button>';
  return;
 }
 if(!live())return;
 const member=p.member||{};
 if(member.id&&member.id!==id){
  node.innerHTML='<p role="alert">'+statusLabel('unavailable',officerLanguage(target.ownerDocument))+'</p>';return;
 }
 target.classList.add('oc-profile-open');
 const weeks=(p.weeks||[]).slice().sort((a,b)=>String(b.week).localeCompare(String(a.week)));
 // The roster is still in the DOM so search state and expanded ranks survive Back.
 const roster=target.querySelector('.native-member-folds');if(roster)roster.hidden=true;
 const searchRow=target.querySelector('.native-row');if(searchRow)searchRow.hidden=true;
 let absences=[];
 try{
  if(!cache.ops?.absences)cache.ops=await request('/api/operations');
  absences=(cache.ops.absences||[]).filter(a=>a.member_id===id);
 }catch{ /* Profile remains usable if operation permissions / endpoint are unavailable. */ }
 const now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 if(!live())return;
 const active=absences.filter(a=>a.start_date<=now&&a.end_date>=now);
 const attendance=absences.slice().sort((a,b)=>b.start_date.localeCompare(a.start_date)).slice(0,8);
 const weekdays=['Mo','Di','Mi','Do','Fr','Sa'];
 const weekSummary=weeks.length?'<div class="native-profile-weeks">'+weeks.map((w,i)=>{
  const days=(p.days||[]).filter(d=>d.week===w.week);
  const older=weeks[i+1]||null;
  const computed=vsMeasurement(w,days);
  const olderComputed=older?vsMeasurement(older,(p.days||[]).filter(d=>d.week===older.week)):null;
  const comparable=!computed.provisional&&olderComputed&&!olderComputed.provisional&&computed.complete&&olderComputed.complete;
  const weeklyDelta=comparable?computed.total-olderComputed.total:null;
  const totalLabel=computed.complete&&!computed.provisional?numberText(computed.total)+' Wochenpunkte':
   (computed.partial===null?'Keine bestätigten Tageswerte':'Teilstand '+numberText(computed.partial))+
   ' · '+computed.confirmed+'/6 bestätigt';
  return '<details class="native-profile-week"><summary><b>'+e(w.week)+'</b><span>'+e(totalLabel)+'</span>'+
   '<small>'+e(!computed.provisional&&computed.complete?'Finalisiert':'Vorläufig / unvollständig')+' · '+e(w.verified_goal_days??0)+'/'+e(w.verified_days??0)+' bestätigte Zieltage'+
   (w.uncertain_days?' · '+e(w.uncertain_days)+' unklar':'')+'</small>'+
   (weeklyDelta!==null?'<small class="native-week-change">'+(weeklyDelta>0?'+':'')+numberText(weeklyDelta)+' zum '+e(older.week)+'</small>':'')+'</summary>'+
   '<div class="native-profile-timeline"><div class="native-vs-weekly-proof"><span>'+
    (computed.complete?'Wochensumme aus 6 Tageswerten: '+numberText(computed.total):
    'Bestätigter Teilstand: '+(computed.partial===null?'—':numberText(computed.partial))+' · '+computed.confirmed+'/6')+
    '</span></div>'+days.map(day=>'<div><span>'+e(weekdays[day.weekday]||'?')+'</span><button type="button" class="native-vs-day-link" data-native-vs-image="'+e(w.week+'|'+id+'|'+day.weekday)+'" title="Privaten Screenshot öffnen"><b>'+
    (['observed','corrected'].includes(day.quality)&&day.points!==null?numberText(day.points):'Unbekannt')+
    '</b><small>'+e(day.quality||'nicht gelesen')+' · Bild ansehen</small></button></div>').join('')+'</div></details>';
 }).join('')+'</div>':
  '<p class="native-muted">Noch kein VS-Wochenverlauf vorhanden.</p>';
 const journeys=memberRides(p,cache.archivedTrains,id,vipTrackingDate);
 const {rides,vipKnown,vipRides}=journeys;
 const dice=(p.dice_wins||[]).slice().sort((a,b)=>b.ride_date.localeCompare(a.ride_date));
 const measures=profileMeasures(p,journeys,now);
 cache.currentProfile={member:{...member,id},measures};
 const language=officerLanguage(target.ownerDocument),copy=officerCopy(language);
 const rewards=rewardDays({history:journeys.ridesKnown?rides.map(x=>({...x,member_id:x.member_id??id})):null,
  vips:vipKnown?vipRides.map(x=>({...x,vip_member_id:x.vip_member_id??id,vip_status:x.vip_status??'selected'})):null,
  dice:p.dice_wins?.map(x=>({...x,winner_id:x.winner_id??id})),until:now})(id);
 const rewardNames={train:copy('Zug'),vip:'VIP',dice:'Dice'};
 const rewardLog='<details class="cc-benefits" data-native-no-translate><summary>'+copy('daysEarned')+' · '+formatWeeks(language,8)+' · '+(rewards.recent??'—')+'</summary>'+
  '<p>'+copy('daysNote')+'</p>'+
  rewards.events.map(([date,kinds])=>'<p><time>'+e(date)+'</time> · '+[...kinds].map(k=>rewardNames[k]).join(' + ')+'</p>').join('')+'</details>';
 const achievements=p.achievements||[];
 const line=(date,detail,sub)=>'<div><time>'+e(date)+'</time><b>'+e(detail)+'</b><small>'+e(sub||'')+'</small></div>';
 const vipCard='<details class="native-profile-metric-card" data-native-profile-vip><summary><small>VIP-Fahrgast</small><strong>'+(vipKnown?vipRides.length:'—')+'</strong><span>VIP-Fahrten · getrennt von Fahrer & 1. Platz</span></summary><div class="native-profile-timeline">'+(vipRides.length?vipRides.map(x=>line(x.ride_date,'VIP-Fahrgast · '+(x.slot||1),'Erfassung ab 11.11.2026')).join(''):vipKnown?'<p>Keine bestätigte VIP-Fahrt</p>':'<p>VIP-Verlauf unbekannt / nicht verfügbar.</p>')+'</div></details>';
 const historyCards='<div class="native-profile-metrics native-player-history-cards">'+
  '<details class="native-profile-metric-card"><summary><small>Zugfahrten</small><strong>'+(measures[2].value??'—')+'</strong><span>Bestätigte Fahrten</span><em>Alle '+rides.length+' Einträge ansehen ›</em></summary>'+
   '<div class="native-profile-timeline">'+(rides.length?rides.map(x=>line(x.date,x.type||'Zug',x.status||'')).join(''):'<p>Keine zugeordneten Fahrten</p>')+'</div></details>'+
  '<details class="native-profile-metric-card"><summary><small>Dice Game</small><strong>'+(Array.isArray(p.dice_wins)?dice.length:'—')+'</strong><span>Gewonnene Ziehungen</span><em>Gewinne anzeigen ›</em></summary>'+
   '<div class="native-profile-timeline">'+(dice.length?dice.map(x=>line(x.ride_date,'Dice Game gewonnen',x.roll_value===null?'Wurf unbekannt':'Wurf: '+x.roll_value)).join(''):'<p>Noch kein bestätigter Gewinn</p>')+'</div></details>'+vipCard+'</div>';
 const achievementHtml=achievements.length?'<details class="native-fold"><summary>Erfolge & Meilensteine · '+achievements.length+'</summary>'+
  '<div class="native-profile-timeline native-fold-body">'+achievements.map(a=>line(String(a.date).slice(0,10),a.title,
   a.delta!==null&&a.delta!==undefined?deltaLabel(a.delta):'Bestätigte VS-Leistung')).join('')+'</div></details>':
  '<p class="native-muted">Noch keine nachweisbaren Meilensteine (+100.000 Kills, +1 Mio. Stärke oder 6/6 VS).</p>';
 node.innerHTML='<section class="native-profile"><div class="native-profile-header">'+
  '<button type="button" class="native-back" data-native-member-close data-native-no-translate><span class="oc-arrow" aria-hidden="true">‹</span> '+copy('back')+'</button>'+
  '<span class="native-profile-rank" aria-label="Allianzrang">'+e(member.rank||'?')+'</span>'+
  '<div class="native-profile-identity" data-native-no-translate><span class="native-kicker">'+copy('profile')+' · '+copy(member.status==='active'?'active':member.status==='former'?'archive':'unclear')+'</span>'+
  '<h3><bdi>'+e(member.name||copy('unknown'))+'</bdi></h3><p>'+copy(member.state_source==='registry'?'Verwalteter Rang':'Letzter importierter Rang')+
  (member.blacklisted?' · '+copy('Blacklist'):'')+'</p></div></div>'+
  (active.length?'<p class="native-absence-warning" data-native-no-translate>'+copy('profileAway')+'</p>':'')+
  (member.source_difference?'<p class="native-evidence-note" data-native-no-translate>'+copy('rankSource')+' · '+e(member.imported_rank||copy('Rang unbekannt'))+' · '+
   e(member.source_status==='active'?copy('active'):member.source_status==='former'?copy('formerShort'):member.source_status||copy('unclear'))+'. '+copy('rankPriority')+'</p>':'')+
  profileTiles(measures,detailOptions(target))+
  '<div class="oc-profile-actions" data-native-no-translate>'+
   '<button type="button" data-native-add-absence="'+e(id)+'">+ '+copy('absence')+'</button>'+
   '<button type="button" data-native-manage="'+e(id)+'">'+copy('administration')+' ›</button>'+
   '<button type="button" data-oc-history>'+copy('history')+' ›</button></div>'+
  '<div id="native-person-absence-form"></div><div id="registry-form"></div>'+
  rewardLog+
  '<section class="cc-player-trends" data-native-no-translate><h4>'+copy('trend')+'</h4><div class="cc-switch">'+
   '<select data-cc-metric aria-label="'+copy('metric')+'"><option value="power">'+copy('power')+'</option><option value="kills">'+copy('kills')+'</option><option value="vs">VS</option><option value="donations_weekly">'+copy('weekGifts')+'</option></select>'+
   '<select data-cc-span aria-label="'+copy('period')+'"><option value="4">'+formatWeeks(language,4)+'</option><option value="8">'+formatWeeks(language,8)+'</option></select></div>'+
   '<div class="cc-plot"></div><p class="cc-advice" role="status"></p></section>'+
  '<details class="native-fold native-member-aliases" data-native-alias-member="'+e(id)+'"><summary><span>Frühere Spielernamen</span> · <span data-native-alias-count>…</span></summary>'+
   '<div class="native-fold-body"><div data-native-alias-list><p class="native-muted">Frühere Spielernamen werden geladen …</p></div>'+
   '<p role="status" aria-live="polite" data-native-alias-status></p>'+
   (['R4','R5'].includes(officer?.role)?'<button type="button" data-native-alias-open>+ Name bestätigen</button>'+
    '<form class="native-alias-form" data-native-alias-form hidden><label>Früherer Spielername (genaue Schreibweise)<input name="alias" required maxlength="80" autocomplete="off"></label>'+
    '<label>Begründung / Quelle<input name="reason" required minlength="8" maxlength="300" autocomplete="off"></label>'+
    '<label class="native-alias-ack"><input name="ack" type="checkbox" required> Ich habe die historische Schreibweise anhand einer Quelle geprüft.</label>'+
    '<div class="native-alias-actions"><button type="submit">Namen bestätigen</button><button type="button" data-native-alias-cancel>Abbrechen</button></div></form>':'')+
   '</div></details>'+
  '<details class="native-fold oc-lw-values"><summary>Werte &amp; Entwicklung</summary>'+
   '<div data-lw-profile>'+renderLwProfile(p.lw_import,id,'power','5',p.stats||[],p.weeks||[],p.days||[])+'</div></details>'+
  '<details class="native-fold"><summary>VS-Erfolge & Wochen · '+weeks.length+'</summary>'+
   '<div class="native-fold-body">'+weekSummary+'</div></details>'+
  '<details class="native-fold"><summary>Züge &amp; Dice Game</summary>'+historyCards+'</details>'+
  (achievements.length?achievementHtml:'<details class="native-fold"><summary>Persönliche Erfolge</summary>'+achievementHtml+'</details>')+
  '<section class="native-person-absence"><div class="native-inline-heading"><h4>Abwesenheit</h4>'+
   '</div>'+
   (attendance.length?'<div class="native-person-absence-list">'+attendance.map(a=>
     '<p><b>'+e(a.start_date)+' – '+e(a.end_date)+'</b>'+
     (a.note?' · '+e(a.note):'')+'</p>').join('')+'</div>':
     '<p class="native-muted">Keine Abwesenheit eingetragen.</p>')+
   '</section>'+
  '<details class="native-fold" data-native-member-history><summary>Verwaltung & Protokoll</summary>'+
   '<div class="native-fold-body"><div class="native-profile-actions">'+

    '<button type="button" data-native-member-log="'+e(id)+'">Änderungen anzeigen</button></div>'+
  (member.registry_updated_by?'<p class="native-muted">Letzte Rang-/Statusänderung: '+e(member.registry_updated_by)+' · '+e(formatOfficerTime(member.registry_updated_at))+'</p>':'')+
    renderMembershipEvents(p.events||[],language)+ '<div id="native-person-log" role="status" aria-live="polite">Verwaltungsprotokoll wird beim \u00f6ffnen geladen.</div></div></details></section>';
 populatePlayerTrends(node.querySelector('.cc-player-trends'),id,p,now,active.length>0);
 node.querySelector('[data-native-member-history]').addEventListener('toggle',event=>{if(event.target.open&&!event.target.dataset.loaded){event.target.dataset.loaded='true';loadMemberActivity(node.querySelector('#native-person-log'),id)}});
 node.scrollIntoView?.({behavior:'auto',block:'start'});
 const lwHost=node.querySelector('[data-lw-profile]');
 let selectedPointDate=null;
 const selectLwPoint=(pointDate)=>{
  const metric=lwHost.querySelector('[data-lw-kpi][aria-pressed=true]')?.dataset.lwKpi||'power';
  const points=buildUnifiedMetricTimeline(p.lw_import,id,metric,p.stats||[],p.weeks||[],p.days||[]);
  if(!points.some(point=>point.report_date===pointDate&&Number.isSafeInteger(point.values[metric])))return;
  selectedPointDate=pointDate;
  for(const marker of lwHost.querySelectorAll('[data-lw-point],[data-lw-point-list]')){
   const selected=(marker.dataset.lwPoint||marker.dataset.lwPointList)===pointDate;
   marker.classList.toggle('is-selected',selected);
   marker.setAttribute('aria-pressed',String(selected));
  }
  const holder=lwHost.querySelector('[data-lw-point-detail]');
  if(holder)holder.innerHTML=renderMetricPointDetail(points,id,metric,pointDate);
 };
 const updateLw=(metric,range,focus)=>{
  const opened=[...lwHost.querySelectorAll('details')].map(fold=>fold.open);
  lwHost.innerHTML=renderLwProfile(p.lw_import,id,metric,range,p.stats||[],p.weeks||[],p.days||[],selectedPointDate);
  lwHost.querySelectorAll('details').forEach((fold,i)=>{fold.open=opened[i]||false});
  selectedPointDate=lwHost.querySelector('[data-lw-point][aria-pressed=true]')?.dataset.lwPoint||null;
  lwHost.querySelector(focus)?.focus({preventScroll:true});
 };
 lwHost?.addEventListener('click',event=>{
  const point=event.target.closest('[data-lw-point],[data-lw-point-list]');
  if(point){selectLwPoint(point.dataset.lwPoint||point.dataset.lwPointList);return}
  const button=event.target.closest('[data-lw-kpi]');if(!button)return;
  if(button.dataset.lwKpi!==lwHost.querySelector('[data-lw-kpi][aria-pressed=true]')?.dataset.lwKpi)selectedPointDate=null;
  updateLw(button.dataset.lwKpi,lwHost.querySelector('[data-lw-range]')?.value||'5','[data-lw-kpi="'+button.dataset.lwKpi+'"]');
 });
 lwHost?.addEventListener('keydown',event=>{
  const point=event.target.closest('[data-lw-point]');
  if(!point||!['Enter',' '].includes(event.key))return;
  event.preventDefault();selectLwPoint(point.dataset.lwPoint);
 });
 lwHost?.addEventListener('change',event=>{
  if(!event.target.matches('[data-lw-range]'))return;
  updateLw(lwHost.querySelector('[data-lw-kpi][aria-pressed=true]').dataset.lwKpi,event.target.value,'[data-lw-range]');
 });
 await loadMemberAliases(node.querySelector('.native-member-aliases'),id);
}
function showVsEvidenceUpload(area,key,message,source=null){
 area.innerHTML='<p class="native-evidence-note">'+e(message)+'</p>'+
  (source?'<p class="native-review-source" data-native-no-translate>'+e(source.member_name||'')+' · '+e(source.source_name||'')+' · OCR: '+e(source.source_value??'unbekannt')+
   (Number.isInteger(source.row_y)?' · Y: '+e(source.row_y):'')+
   (source.sha256?' · SHA-256: '+e(source.sha256):'')+'</p>':'')+
  '<form id="native-vs-evidence-upload" data-key="'+e(key)+'" data-expected-sha="'+e(source?.sha256||'')+'">'+
  '<label>Originalaufnahme (PNG/JPG/WebP)<input type="file" name="image" accept="image/png,image/jpeg,image/webp" required></label>'+
  '<label>Begründung / sichtbare Spielerzeile<input type="text" name="reason" required minlength="8" maxlength="300"></label>'+
  '<button type="submit">Originalbild privat zuordnen</button>'+
  '<p role="status" class="native-vs-evidence-upload-result"></p></form>';
}
async function openVsScreenshot(target,key){
 const matched=/^(20\d{2}-W\d{2})\|([a-zA-Z0-9-]{1,80})\|([0-6])$/.exec(String(key));
 if(!matched)return;
 const [,week,memberId,weekday]=matched;
 target.querySelector('#native-vs-evidence-viewer')?.remove();
 const host=target.ownerDocument.createElement('section');
 host.id='native-vs-evidence-viewer';
 host.className='native-vs-evidence-backdrop';
 host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');
 host.setAttribute('aria-label','Privater Originalbeleg zum VS-Wert');
 host.innerHTML='<div class="native-vs-evidence-panel native-stat-evidence-panel">'+
  '<div class="native-row"><h3>'+(weekday==='6'?'Wochenbeleg prüfen':'Original-Screenshot · <span>'+trainWeekdays[Number(weekday)]+'</span>')+' · '+e(week)+'</h3>'+
  '<button type="button" data-native-vs-image-close aria-label="Bild schließen">Schließen ✕</button></div>'+
  '<p class="native-muted">Geschützter Originalbeleg; nur für angemeldete Offiziere.</p>'+
  '<div id="native-vs-evidence-image" class="native-stat-image" role="status">'+(weekday==='6'?'Wochenbeleg wird geprüft …':'Quellzeile wird ermittelt …')+'</div></div>';
 target.append(host);
 const area=host.querySelector('#native-vs-evidence-image');
 host.querySelector('[data-native-vs-image-close]')?.focus();
 const sourcePath='/api/vs-source/'+encodeURIComponent(week)+'/'+encodeURIComponent(memberId)+'/'+weekday;
 let source=null;
 try{
  if(weekday!=='6'){
   const info=await request(sourcePath);
   if(!host.isConnected)return;
   source=info.source?{...info.source,member_name:info.member_name}:null;
   if(source&&!source.image_available){
    showVsEvidenceUpload(area,key,'Die richtige Spielerzeile wurde gefunden, aber das Originalbild ist noch nicht im privaten Archiv verfügbar. Es wird kein anderer Screenshot angezeigt.',source);
    return;
   }
  }
  let fetchPath=weekday==='6'
   ?'/api/vs-week/'+encodeURIComponent(week)+'/'+encodeURIComponent(memberId)+'/evidence'
   :source?sourcePath+'/image':
    '/api/vs-days/'+encodeURIComponent(week)+'/'+encodeURIComponent(memberId)+'/'+weekday+'/evidence';
  const response=await fetch(apiBase+fetchPath,{
   headers:{Authorization:'Bearer '+sessionToken,Accept:'image/png,image/jpeg,image/webp'},
   mode:'cors',credentials:'omit',cache:'no-store'
  });
  if(!host.isConnected)return;
  if(response.ok){
   const mime=(response.headers.get('Content-Type')||'').split(';')[0];
   if(!['image/png','image/jpeg','image/webp'].includes(mime))throw Error('Ungültiger Bildinhalt');
   const blob=await response.blob();
   if(blob.size<50||blob.size>950000)throw Error('Originalbildgröße ungültig');
   if(source){
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))]
     .map(v=>v.toString(16).padStart(2,'0')).join('');
    if(hash!==source.sha256)throw Error('Das Originalbild stimmt nicht mit der gespeicherten Quelle überein');
   }
   if(!host.isConnected)return;
   const urlKey='vs:'+key,previous=reviewBlobUrls.get(urlKey);
   if(previous)URL.revokeObjectURL(previous);
   const objectUrl=URL.createObjectURL(blob);
   reviewBlobUrls.set(urlKey,objectUrl);
   renderEvidenceRow(area,objectUrl,source?{
    row_y:source.row_y,source_name:source.source_name,
    member_name:source.member_name,
    source_value:source.source_value
   }:null,'Private Originalaufnahme zum ausgewählten VS-Wert',()=>host.isConnected);
   if(source)area.insertAdjacentHTML('beforeend',
    '<p class="native-evidence-note">Exakte Spielerzeile aus dem ursprünglichen VS-OCR-Import. '+
    'Bild und gespeicherte Punktzahl per Prüfsumme abgeglichen. '+
    (source.visually_checked?'Zusätzlich visuell bestätigt.':'OCR-Herkunft, keine gesonderte Officer-Abnahme.')+'</p>');
   return;
  }
  const problem=await response.json().catch(()=>({}));
  if(response.status!==404)throw Error(problem.error||'Privates Bild nicht abrufbar');
  const weeklyCount=cache.vs?.weeks?.find(w=>w.week===week)?.weekly_screenshot_count;
  const unavailable=weekday==='6'
   ?weeklyCount===0
     ?'Für diese Woche wurde kein Wochenranglisten-Screenshot archiviert. Der gespeicherte Wochenpunktestand ist kein Bildbeleg. Bitte die passende Originalaufnahme nachtragen.'
     :weeklyCount>0
      ?'Wochenranglistenbilder sind archiviert, jedoch keines diesem Spielerwert eindeutig zugeordnet. Original prüfen und gezielt nachtragen.'
      :'Noch kein verifizierter Wochenranglisten-Beleg mit diesem Spielerwert verknüpft. Passendes Originalbild nachtragen.'
   :'Kein eindeutig zugeordneter Original-Screenshot für diesen Spielerwert. Kein beliebiges Bild dieser Rangliste wird angezeigt.';
  showVsEvidenceUpload(area,key,unavailable,source);
 }catch(error){if(host.isConnected)area.textContent='Originalbeleg konnte nicht geöffnet werden: '+error.message}
}

async function submitVsScreenshot(form,target){
 const key=form.dataset.key,matched=/^(20\d{2}-W\d{2})\|([a-zA-Z0-9-]{1,80})\|([0-6])$/.exec(String(key));
 if(!matched)return;
 const file=form.elements.namedItem('image')?.files?.[0],reason=form.elements.namedItem('reason')?.value||'';
 const message=form.querySelector('.native-vs-evidence-upload-result'),button=form.querySelector('[type=submit]');
 if(!file||file.size<50||file.size>950000||!['image/png','image/jpeg','image/webp'].includes(file.type)){
  message.textContent='Bildformat ungültig oder über 950 KB';return;
 }
 if(reason.trim().length<8){message.textContent='Bitte die sichtbare Spielerzeile und den Wert begründen.';return}
 button.disabled=true;
 try{
  const expected=form.dataset.expectedSha;
  const hash=await evidenceHash(file);
  if(expected&&hash!==expected)throw Error('Ausgewähltes Bild stimmt nicht mit der gespeicherten Quellen-Prüfsumme überein');
  const path=matched[3]==='6'?'/api/vs-week/'+matched[1]+'/'+matched[2]+'/evidence':
   '/api/vs-days/'+matched[1]+'/'+matched[2]+'/'+matched[3]+'/evidence';
  const response=await fetch(apiBase+path,{
   method:'PUT',mode:'cors',credentials:'omit',cache:'no-store',
   headers:{Authorization:'Bearer '+sessionToken,'Content-Type':file.type,'X-Evidence-Reason':encodeURIComponent(reason)},
   body:file});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.error||'Screenshot konnte nicht gespeichert werden');
  if(result.sha256&&result.sha256!==hash)throw Error('Gespeichertes Bild hat eine andere Prüfsumme. Bitte erneut laden und prüfen.');
  await openVsScreenshot(target,key);
 }catch(error){message.textContent='Nicht gespeichert: '+error.message;button.disabled=false}
}
function editProfileAbsence(target,id){
 const host=target.querySelector('#native-person-absence-form');if(!host)return;
 const roster=cache.ops?.members||[];
 const leaderPool=roster.filter(x=>['R3','R4','R5'].includes(x.rank)&&x.id!==id);
 host.innerHTML='<form id="native-record-save" class="native-form native-absence-form" data-kind="absences" data-profile-id="'+e(id)+'">'+
  '<h4>Abwesenheit erfassen</h4><input type="hidden" name="member_id" value="'+e(id)+'">'+
  '<label>Von<input type="date" name="start_date" required></label>'+
  '<label>Bis<input type="date" name="end_date" required></label>'+
  '<label>Vertretung (optional)<select name="substitute_id">'+options(leaderPool)+'</select></label>'+
  '<label>Notiz (optional)<input name="note" maxlength="300" placeholder="Nur was für die Planung notwendig ist"></label>'+
  '<button type="submit" class="native-game-primary">Abwesenheit speichern</button>'+
  '<button type="button" data-native-form-reload hidden>Aktuellen Stand laden</button>'+
  '<p id="native-form-message" role="status"></p></form>';
 host.querySelector('[name=start_date]')?.focus();
}



const ruleKeys=['vs_daily_minimum','donation_weekly_minimum','min_active_vs_days','low_vs_day_warning_count','shield_reminder_saturday'];
function completeRules(cfg){
 return Number.isSafeInteger(cfg?.revision)&&cfg.revision>0&&cfg.revision<=1000000&&
  ruleKeys.slice(0,4).every((key,i)=>Number.isSafeInteger(cfg[key])&&cfg[key]>=0&&cfg[key]<=[100000000,1000000,6,6][i])&&
  typeof cfg.shield_reminder_saturday==='boolean';
}
async function loadRequirements(target){
 const generation=sessionGeneration;
 const cfg=await request('/api/alliance-requirements');
 if(generation!==sessionGeneration||!target.isConnected||panel!=='requirements')return;
 cache.requirements=cfg;
 renderRequirements(target);
}
function renderRequirements(target){
 const cfg=cache.requirements||{};
 const {lang,format}=detailOptions(target),t=officerCopy(lang);
 const editable=completeRules(cfg)&&['R4','R5'].includes(officer?.role);
 const labels=['dailyGoal','weeklyGoal','activeDays','lowDays','shieldReminder'];
 const facts=ruleKeys.map((key,i)=>{
  const raw=cfg[key];
  const shown=typeof raw==='boolean'?translateOfficerText(raw?'Ja':'Nein',lang):Number.isSafeInteger(raw)?format(raw):t('missing');
  const label=(i===0?'VS · ':i===1?t('donations')+' · ':'')+t(labels[i]);
  return editable?`<button type="button" class="oc-rule" data-oc-rule="${key}"><span>${label}</span><b>${e(shown)}</b><span aria-hidden="true">›</span></button>`:
    `<div class="oc-rule"><span>${label}</span><b>${e(shown)}</b></div>`;
 }).join('');
 const summary=`<div class="native-requirements-intro"><h2>Allianzregeln & Mindestwerte</h2>
  <p data-native-no-translate>${t('revision')} ${Number.isSafeInteger(cfg.revision)?e(cfg.revision):'—'} · ${cfg.updated_at?e(formatOfficerTime(cfg.updated_at)):t('unknown')}</p>
  <div data-native-no-translate>${facts}</div></div>`;
 if(!editable){
  target.innerHTML=summary+`<p role="status" class="cc-notice" data-native-no-translate>${t('partial')} · ${t('readOnly')}</p><button type="button" data-native-refresh>${t('retry')}</button>`;
  return;
 }
 const numeric=(name,value,min,max,step,help)=>'<label class="native-requirement-field"><span>'+e(name)+'</span>'+
  '<input type="number" required inputmode="numeric" name="'+e(step)+'" min="'+min+'" max="'+max+'" step="1" value="'+e(value)+'">'+
  '<small>'+e(help)+'</small></label>';
 target.innerHTML=summary+'<p id="native-requirements-message" role="status" aria-live="polite"></p>'+
  '<details class="native-fold oc-rule-edit"><summary data-native-no-translate>'+t('rulesEdit')+'</summary>'+
  '<form id="native-requirements-save" class="native-requirements-form" data-revision="'+e(cfg.revision)+'">'+
  '<section class="native-requirement-section"><h3>Verpflichtende Mindestpunkte</h3><div class="native-requirement-grid">'+
   numeric('VS-Duell · pro Tag',cfg.vs_daily_minimum,0,100000000,'vs_daily_minimum','Montag–Samstag')+
   numeric('Allianzspenden · pro Woche',cfg.donation_weekly_minimum,0,1000000,'donation_weekly_minimum','Nur bestätigte wöchentliche Spenden; nicht täglich')+
  '</div></section>'+
  '<section class="native-requirement-section"><h3>Aktivitäts-Hinweise</h3><div class="native-requirement-grid">'+
   numeric('Mindestens aktive VS-Tage',cfg.min_active_vs_days,0,6,'min_active_vs_days','Empfehlung: 5 von 6 · 0 deaktiviert; nur bestätigte Tageswerte')+
   numeric('Hinweis nach X Tagen unter VS-Ziel',cfg.low_vs_day_warning_count,0,6,'low_vs_day_warning_count','Empfehlung: 2 Tage · 0 deaktiviert; keine automatische Strafe')+
  '</div><label class="native-requirement-check"><input type="checkbox" name="shield_reminder_saturday" '+(cfg.shield_reminder_saturday?'checked':'')+'>'+
   '<span><strong>Samstag an den Schild erinnern</strong><small>Hinweis für Enemy Buster, kein behaupteter Nachweis eines tatsächlich aktiven Schilds.</small></span></label></section>'+
  '<section class="native-requirement-section"><h3>Änderung dokumentieren</h3><label>Grund der Änderung'+
   '<textarea name="reason" rows="2" minlength="8" maxlength="300" required placeholder="Weshalb gelten die neuen Mindestwerte?"></textarea></label>'+
   '<div class="native-row"><button type="submit" class="native-game-primary">Allianzregeln speichern</button>'+
   '<button type="button" data-native-requirements-reload>Neu laden</button></div>'+
   '<p data-rule-error role="alert"></p>'+
   '<p class="native-muted">Werte für das private Command Center. Keine automatische Bestrafung oder Änderung historischer Rohdaten.</p>'+
  '</section></form></details>'+
  '<details class="native-fold"><summary>Weitere sinnvolle Regeln – noch ohne automatische Bewertung</summary><div class="native-fold-body">'+
   '<p><b>Schildpflicht am Samstag:</b> sinnvoll, aber ohne echten Schild-Nachweis keine automatische Verletzung ausweisen.</p>'+
   '<p><b>Event-Teilnahme:</b> Siege, Guard und Desert Storm erst ab zuverlässig erfassten Teilnehmerlisten bewerten.</p>'+
   '<p><b>Abwesenheit:</b> vorher angekündigte Ausnahmen individuell berücksichtigen und niemals fehlendes OCR als 0 zählen.</p>'+
  '</div></details>';
 for(const item of target.querySelectorAll('[data-oc-rule]'))item.onclick=()=>{
  const editor=target.querySelector('.oc-rule-edit');editor.open=true;
  revealOfficerItem(editor.querySelector('[name="'+item.dataset.ocRule+'"]'));
 };
}
function renderDonations(target,query=null,focusSelector=''){
 const host=target.querySelector('#native-donations-body');if(!host)return;
 const weeks=cache.donations?.weeks||[];
 const week=weeks.find(w=>w.week===target.querySelector('#native-donation-week')?.value)||weeks[0];
 if(!week){host.innerHTML='<p class="native-muted">Noch keine wöchentlichen Allianzspenden importiert. Werte werden nicht geschätzt.</p>';return}
 if(cache.donationView?.week!==week.week)cache.donationView={week:week.week,category:'all',sort:'priority',query:'',limits:{},openGroups:['below']};
 const view=cache.donationView;
 if(query!==null){view.query=String(query);view.limits={}}
 const minimum=asCount(cache.donations?.minimum);
 const {lang,format}=detailOptions(target);
 const t=officerCopy(lang);
 const search=String(view.query||'').trim().toLocaleLowerCase('de-DE');
 const category=['all','below','unknown','met','verified'].includes(view.category)?view.category:'all';
 const groups=[['below','Unter Wochenziel'],['unknown','Wert nicht bestätigt'],['met','Wochenziel erreicht']];
 const visibleStates=category==='verified'?['below','met']:category==='all'?groups.map(([state])=>state):[category];
 const allMembers=(week.members||[]).filter(m=>String(m.name||'').toLocaleLowerCase('de-DE').includes(search));
 const members=allMembers.filter(m=>visibleStates.includes(m.status));
 const previousAvailable=weeks.some(w=>w.week!==week.week&&w.week<week.week);
 const rate=asCount(week.verified)>0&&asCount(week.met)!==null&&week.met<=week.verified?Math.round(100*week.met/week.verified):null;
 const compared=(week.members||[]).filter(m=>Number.isSafeInteger(m.delta));
 const previousWeek=compared[0]?.previous_week||null;
 const developmentHtml=compared.length?'<div class="native-donation-development" role="status">'+
  '<strong>Entwicklung'+(previousWeek?' zu '+e(previousWeek):'')+'</strong><span>'+
  compared.filter(m=>m.delta>0).length+' verbessert · '+compared.filter(m=>m.delta<0).length+' gesunken · '+
  compared.filter(m=>m.delta===0).length+' unverändert</span><small>Nur bestätigte Werte derselben ID</small></div>':'';
 const counts={all:Array.isArray(week.members)?week.members.length:'—',below:week.below??'—',unknown:week.unknown??'—',met:week.met??'—',verified:week.verified??'—'};
 const sortPlayers=list=>[...list].sort((a,b)=>{
  if(view.sort==='improvement'){
   const av=Number.isSafeInteger(a.delta)?a.delta:null,bv=Number.isSafeInteger(b.delta)?b.delta:null;
   return (av===null?(bv===null?0:1):bv===null?-1:bv-av)||String(a.name||'').localeCompare(String(b.name||''),'de');
  }
  if(view.sort==='points_desc')return (b.points??-1)-(a.points??-1)||String(a.name||'').localeCompare(String(b.name||''),'de');
  if(view.sort==='points_asc')return (a.points??Number.MAX_SAFE_INTEGER)-(b.points??Number.MAX_SAFE_INTEGER)||String(a.name||'').localeCompare(String(b.name||''),'de');
  if(view.sort==='name')return String(a.name||'').localeCompare(String(b.name||''),'de');
  if(view.sort==='rank')return (Number(String(b.rank||'').slice(1))||0)-(Number(String(a.rank||'').slice(1))||0)||String(a.name||'').localeCompare(String(b.name||''),'de');
  const priority={below:0,unknown:1,met:2};
  return (priority[a.status]??3)-(priority[b.status]??3)||String(a.name||'').localeCompare(String(b.name||''),'de');
 });
 const tile=(label,value,extra,state,bad=false)=>'<button type="button" class="native-vs-kpi native-donation-tile '+(state==='unknown'?'unknown':bad?'low':'perfect')+'" data-native-donation-category="'+state+'" aria-pressed="'+(category===state)+'" aria-controls="native-donation-results">'+
  '<span>'+e(label)+'</span><strong>'+e(value)+'</strong><small>'+e(extra)+'</small></button>';
 const person=m=>{
  const points=m.status==='unknown'?null:asCount(m.points);
  const proof=statEvidenceKey(m.snapshot_id||week.snapshot_id,m.id,'donations_weekly');
  const status=measurementStatus(points,{...m,confirmed:points!==null},lang);
  const amount=points===null?'—':format(points);
  const delta=Number.isSafeInteger(m.delta)&&m.previous_week&&points!==null?
   '<span>Δ '+e(m.previous_week)+' · '+(m.delta>0?'+':'')+format(m.delta)+'</span>':'';
  const difference=points!==null&&Number.isSafeInteger(m.difference)?
   '<span>'+t('weeklyGoal')+' · '+(m.difference>0?'+':'')+format(m.difference)+'</span>':'';
  return '<article class="native-donation-person native-donation-person-'+(['below','unknown','met'].includes(m.status)?m.status:'unknown')+'" data-native-no-translate>'+
   '<div class="native-donation-person-head">'+
    (m.id?'<button type="button" class="oc-name" data-native-member="'+e(m.id)+'"><strong><bdi>'+e(m.name)+'</bdi></strong> ›</button>':'<strong>'+e(m.name)+'</strong>')+
    '<small>'+e(m.rank||'?')+(m.former?' · '+t('archive'):'')+'</small>'+
    (m.id?'<button type="button" class="oc-amount" data-oc-donation="'+e(m.id)+'" aria-haspopup="dialog" aria-label="'+e(t('donations')+' · '+m.name+' · '+amount)+'">'+amount+' ›</button>':amount)+'</div>'+
    '<div class="oc-row-notes">'+status+difference+delta+
     (proof&&m.snapshot_id!==false&&points!==null?'<button type="button" class="native-stat-value-link" data-native-stat-evidence="'+e(proof)+'">'+t('source')+' ↗</button>':'')+
    '</div></article>';
 };
 const sortedMembers=sortPlayers(members),resultLimit=Math.max(10,Number(view.limits?.[category])||10),shownMembers=sortedMembers.slice(0,resultLimit);
 const existingSearch=target.querySelector('#native-donation-search');
 const focused=existingSearch===target.ownerDocument?.activeElement;
 const position=focused?existingSearch.selectionStart:null;
 const resultTitle={all:'Spieler nach Ergebnis',below:'Unter Wochenziel',unknown:'Wert nicht bestätigt',met:'Wochenziel erreicht',verified:'Bestätigte Werte'}[category];
 const capture=
  '<div class="native-capture-banner '+(week.captured_at?'is-dated':'is-undated')+'">'+
   '<div class="native-capture-banner-main"><small>DATENSTAND · SPENDEN '+e(week.week)+'</small>'+
    '<strong>'+(week.captured_at?'Screenshot-Aufnahme: '+e(formatOfficerTime(week.captured_at)):'Screenshot-Uhrzeit nicht erfasst')+'</strong>'+
    '<span>'+e(week.is_complete?'Vollständige Mitgliederaufnahme':'Teilaufnahme')+
    ' · Der Wert gilt nur zum Aufnahmezeitpunkt</span></div>'+
   '<span class="native-capture-state '+(week.is_complete?'is-final':'is-preliminary')+'">'+
    (week.is_complete?'Vollständig':'Teilaufnahme')+'</span></div>';
 host.innerHTML='<section class="native-vs-brief native-donation-summary" aria-label="Allianzspenden Wochenauswertung">'+
  '<div class="oc-scoreline" data-native-no-translate><span>'+t('weeklyGoal')+' · <b>'+format(minimum)+'</b></span>'+
  '<span>'+t('snapshot')+(week.is_complete===true?'':' · '+t('partial'))+'</span></div>'+
  '<div class="native-vs-kpis native-donation-tiles">'+tile('Zielquote',rate===null?'—':rate+'%','Von '+(week.verified??'—')+' bestätigten Werten','verified')+
   tile('Ziel erreicht',week.met,'Bestätigte Spieler','met')+
   tile('Unter Ziel',week.below,'Spieler anzeigen','below',true)+
   tile('Unbekannt',week.unknown,'Nicht als 0 gewertet','unknown')+'</div>'+
  developmentHtml+
  renderDonationHistory(weeks,week.week,{language:officerLanguage(target.ownerDocument),esc:e,numberText})+
  '<div class="native-vs-report-actions native-donation-report-actions"><button type="button" data-native-donation-copy-report>'+
   (officerLanguage(target.ownerDocument)==='en'?'Copy report':'Bericht kopieren')+'</button><span role="status" aria-live="polite"></span></div>'+
  '<textarea class="native-vs-report-fallback native-donation-report-fallback" readonly hidden aria-label="Berichtstext zum manuellen Kopieren"></textarea>'+
  '<details class="native-fold native-vs-single-insight"><summary>Hinweise & Datenbasis</summary><div class="native-fold-body">'+capture+'<p class="native-evidence-note">Werte gelten zum Zeitpunkt des Screenshots. '+format(week.verified)+'/'+format(week.active)+
   ' aktive Spieler mit bestätigten Wochenspenden. '+(previousAvailable||compared.length?
   'Vergleiche erscheinen nur bei zwei bestätigten Messpunkten.':
   'Bisher liegt nur eine verlässliche Wochenaufnahme vor – kein erfundener Vorwochenvergleich.')+'</p></div></details>'+
  '<section class="native-donation-results" id="native-donation-results" data-native-donation-matches="'+members.length+'">'+
   '<div class="native-intel-section-head"><h3 id="native-donation-results-title" tabindex="-1">'+e(resultTitle)+' · '+e(week.week)+'</h3>'+
    '<span>'+members.length+' Spieler</span></div>'+
   '<div class="native-vs-result-tools"><label><span>Sortieren nach</span><select id="native-donation-sort">'+
    [['priority','Ergebnis'],['improvement','Verbesserung zuerst'],['points_desc','Spenden: höchste zuerst'],['points_asc','Spenden: niedrigste zuerst'],['name','Name'],['rank','Allianzrang']].map(([value,label])=>'<option value="'+value+'" '+((view.sort||'priority')===value?'selected':'')+'>'+e(label)+'</option>').join('')+'</select></label>'+
    (category!=='all'?'<button type="button" data-native-donation-weekly>Wochenauswertung</button>':'')+'</div>'+
   '<nav class="native-vs-day-filters" aria-label="Spendenergebnisse">'+
    [['all','Alle'],['below','Unter Ziel'],['met','Ziel erreicht'],['unknown','Unbekannt'],['verified','Bestätigt']].map(([value,label])=>
     '<button type="button" data-native-donation-category="'+value+'" aria-pressed="'+(category===value)+'">'+e(label)+' <b>'+e(counts[value])+'</b></button>').join('')+'</nav>'+
   '<label class="native-ios-search">Spieler suchen<input id="native-donation-search" type="search" value="'+e(view.query||'')+'" placeholder="Mitglied oder Name" autocomplete="off"></label>'+
   '<div class="native-donation-groups native-vs-single-results"><div class="native-donation-group native-vs-single-group native-donation-'+category+'" data-native-donation-group="'+category+'">'+
    '<div class="native-vs-compact-list">'+shownMembers.map(person).join('')+'</div><div class="native-vs-group-footer"><span>'+shownMembers.length+' / '+sortedMembers.length+' Spieler</span>'+
    (shownMembers.length<sortedMembers.length?'<button type="button" data-native-donation-more-group="'+category+'">Weitere Spieler</button>':'')+'</div></div>'+
    (!members.length?'<p class="native-muted" data-native-donation-search-empty role="status">Keine Spieler gefunden.</p>':'')+'</div></section>'+
  '<details class="native-fold"><summary>So werden die Spenden bewertet</summary><div class="native-fold-body">'+
   '<p data-native-no-translate>'+t('weeklyGoal')+' · '+format(minimum)+'</p>'+
   '<p>Die Aufnahme stellt einen Zeitpunkt innerhalb der angegebenen Woche dar; eine noch nicht abgeschlossene Woche ist keine endgültige Leistungsbewertung. Es werden bewusst keine täglichen Spendenwerte erzeugt.</p></div></details></section>';
 localizeOfficerTree(host);
 if(focused){const input=target.querySelector('#native-donation-search');input.focus();if(position!==null)input.setSelectionRange(position,position)}
 else if(focusSelector)target.querySelector(focusSelector)?.focus({preventScroll:true});
}
function vsReportOptions(){
 return {range:cache.vsReportRange||'4',from:cache.vsReportFrom||null,to:cache.vsReportTo||null,sort:cache.vsReportSort||{}};
}
function refreshVsLongTerm(target,focusSelector=''){
 const section=target.querySelector('.native-vs-longterm-fold');if(!section)return;
 const wasOpen=section.open;
 const openGroups=new Set([...section.querySelectorAll('.native-vs-report-group[open]')].map(group=>group.className.match(/native-vs-report-(repeated|never|improved)/)?.[1]).filter(Boolean));
 const week=cache.vs.weeks.find(item=>item.week===cache.vsView?.week);
 section.outerHTML=renderVsLongTermReport(cache.vs.weeks,{...vsReportOptions(),language:officerLanguage(target.ownerDocument),esc:e,numberText,currentWeek:week});
 const updated=target.querySelector('.native-vs-longterm-fold');updated.open=wasOpen;
 for(const group of updated.querySelectorAll('.native-vs-report-group')){
  const key=group.className.match(/native-vs-report-(repeated|never|improved)/)?.[1];if(openGroups.has(key))group.open=true;
 }
 if(focusSelector)updated.querySelector(focusSelector)?.focus({preventScroll:true});
}
function renderVs(target){
 const week=cache.vs?.weeks?.find(w=>w.week===target.querySelector('#native-vs-week')?.value)||cache.vs?.weeks?.[0];
 const host=target.querySelector('#native-vs-body');
 if(!host)return;
 if(!week){host.innerHTML='<p class="native-muted">Noch keine VS-Woche importiert.</p>';return}
 const policy=cache.vs.policy||{};
 if(cache.vsView?.week!==week.week)target.querySelector('#native-vs-search').value='';
 if(cache.vsView?.week!==week.week)cache.vsView={week:week.week,day:-1,category:'all',sort:cache.vsView?.sort||'priority',query:'',limits:{},openGroups:[]};
 const {lang,format}=detailOptions(target);
 const t=officerCopy(lang);
 const enUi=lang!=='de';
 const layout=renderVsOverview(week,policy,{esc:e,numberText,formatTime:formatOfficerTime,language:officerLanguage(target.ownerDocument),view:cache.vsView});
 if(week.weeklyFallback&&!layout.dayTiles&&!layout.groupsHtml){
  host.innerHTML='<section class="native-vs-brief native-vs-v39" aria-label="'+(enUi?'Alliance duel weekly top 20':'VS-Wochenrang 1–20')+'">'+layout.freshness+layout.fallbackHtml+'</section>';
  return;
 }
 const lowWarnings=(week.members||[]).filter(x=>x.repeatedLowDays).length;
 const participationWarnings=(week.members||[]).filter(x=>x.participationStatus==='below').length;
 const reviewCount=cache.overview?.reviews;
 const repeatCount=Number.isSafeInteger(week.priority)?week.priority:lowWarnings;
 const notices=[
  repeatCount>0?(enUi?repeatCount+' members repeatedly below the daily goal.':repeatCount+' Spieler wiederholt unter dem Tagesziel.'):null,
  participationWarnings>0?(enUi?participationWarnings+' members have too few active days with complete data.':participationWarnings+' Spieler mit zu wenigen aktiven Tagen bei vollständiger Erfassung.'):null,
  policy.shield_reminder_saturday?(enUi?'Saturday shield: remind manually; not automatically verified.':'Samstag: Schildpflicht manuell erinnern (nicht automatisch geprüft).'):null
 ].filter(Boolean);
 const met=asCount(week.metPlayerDays),scope=asCount(week.scopePlayerDays),attainment=scope>0&&met!==null&&week.verifiedDays>0?Math.round(100*met/scope):null;
 const affected=week.affectedMembers??(week.members||[]).filter(p=>p.failed>0).length;
 const kpi=(label,value,kind,filter,detail)=>'<button type="button" class="native-vs-kpi '+kind+'" data-native-vs-kpi-filter="'+filter+'"><span>'+e(label)+'</span><strong>'+e(value)+'</strong><small>'+e(detail)+'</small></button>';
 host.innerHTML='<section class="native-vs-brief native-vs-v39" aria-label="'+(enUi?'Alliance duel weekly data':'VS-Wochendaten')+'">'+
  '<div class="oc-scoreline" data-native-no-translate><span>'+t('dailyGoal')+' · <b>'+format(asCount(week.threshold))+'</b></span>'+
   '<span>'+t(week.administratively_closed===true&&week.in_game_final===false?'satCutoff':week.state==='final'&&week.in_game_final!==false?'final':'provisional')+'</span></div>'+
  '<div class="native-vs-kpis" aria-label="'+(enUi?'Weekly metrics; activate to filter players':'Wochenkennzahlen; zum Filtern aktivieren')+'">'+
    kpi(enUi?'Goal attainment':'Zielerreichung',attainment===null?'—':attainment+'%','perfect','all',format(met)+' / '+format(scope)+(enUi?' player-days':' Spieler-Tage'))+
    kpi(enUi?'Below goal':'Unter Ziel',week.failedDays??'—','low','low',affected+(enUi?' players · tap to filter':' Spieler · zum Filtern tippen'))+
    kpi(enUi?'Perfect 6/6':'6/6 erreicht',week.perfect??'—','perfect','met',enUi?'complete weekly results':'vollständige Wochenergebnisse')+
    kpi(enUi?'Unclear':'Unklar',week.unknownDays??'—','unknown','unknown',enUi?'unknown is not zero':'unbekannt ist nicht 0')+
  '</div>'+
  '<div class="native-vs-tools oc-checks" data-native-no-translate>'+
    '<button type="button" class="native-vs-tool" data-native-action="review-open">'+t('reviews')+' · '+format(asCount(reviewCount))+' ›</button></div>'+
  '<details class="native-fold native-vs-single-insight"><summary>'+(enUi?'Notes & data basis':'Hinweise & Datenbasis')+' <b>'+notices.length+'</b></summary><div class="native-fold-body">'+
   layout.freshness+(notices.length?'<ul>'+notices.map(note=>'<li>'+e(note)+'</li>').join('')+'</ul>':'')+
   '<p class="native-muted">'+(enUi?'One member can contribute six below-goal days. Scope: ':'Ein Spieler kann sechs Unterschreitungen beitragen. Umfang: ')+e(week.scopeMembers??'?')+(enUi?' unique IDs. Raw rows: ':' eindeutige IDs. Originalzeilen: ')+e(week.rawPlayerDays??'?')+(enUi?'; unlinked rows: ':'; davon ohne ID: ')+e(week.unresolvedPlayerDays??'?')+'</p></div></details>'+
  layout.dayTiles+layout.fallbackHtml+layout.groupsHtml+
  renderMemberSignals(cache.vs.weeks,cache.vsGifts,cache.ops,week.week,{language:officerLanguage(target.ownerDocument),esc:e,windowSize:cache.signalRange||4})+
  renderActionCenter(cache.vs.weeks.filter(w=>w.week<=week.week),cache.ops,{range:['2','4','8'].includes(cache.vsReportRange)?cache.vsReportRange:'8',language:officerLanguage(target.ownerDocument),esc:e,numberText})+renderVsHistory(cache.vs.weeks,week.week,{language:officerLanguage(target.ownerDocument),esc:e,numberText})+
  renderVsLongTermReport(cache.vs.weeks,{...vsReportOptions(),language:officerLanguage(target.ownerDocument),esc:e,numberText,currentWeek:week})+(layout.trendHtml||'')+
  '<details class="native-fold native-vs-explainer"><summary>'+ (enUi?'How are results assessed?':'Wie werden die Werte bewertet?')+'</summary>'+
   '<p class="native-fold-body native-muted">'+(enUi?'Weekly totals are calculated from six confirmed daily scores. Missing or unclear values are never zero; partial sums remain marked as incomplete.':'Die Wochensumme wird aus sechs bestätigten Tageswerten berechnet. Fehlende oder unklare Tage sind nie automatisch 0; Teilstände bleiben als unvollständig gekennzeichnet.')+'</p></details>'+
  '</section>';

}
function filterVsMembers(target){
 if(!cache.vsView)return;
 if(!cache.vsView.query)cache.vsView.openGroups=[...target.querySelectorAll('[data-native-vs-group][open]')].map(node=>node.dataset.nativeVsGroup);
 cache.vsView.query=target.querySelector('#native-vs-search')?.value||'';cache.vsView.limits={};renderVsResults(target);
}
function renderVsResults(target,focusSelector=''){
 const state=cache.vsView,week=cache.vs?.weeks?.find(row=>row.week===state?.week),host=target.querySelector('#native-vs-results');
 if(!week||!host)return;
 host.outerHTML=renderVsOverview(week,cache.vs.policy||{},{esc:e,numberText,formatTime:formatOfficerTime,language:officerLanguage(target.ownerDocument),view:state}).groupsHtml;
 target.querySelectorAll('[data-native-vs-day]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.nativeVsDay)===state.day)));
 localizeOfficerTree(target.querySelector('#native-vs-results'));
 if(focusSelector)target.querySelector(focusSelector)?.focus({preventScroll:true});
}
const trainWeekdays=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];
const trainRideTypes=['R5','R4','Members Day','Donation King','VS Hero'];
export const memberAbsentOn=(memberId,date,absences=[])=>Boolean(memberId&&date&&absences.some(x=>x.member_id===memberId&&x.start_date<=date&&x.end_date>=date));
function renderTrainRotation(target){
 const host=target.querySelector('#native-train-rotation-body');if(!host)return;
 const data=cache.rotation;
 if(!data){host.innerHTML='<p class="native-muted">Rotationsbearbeitung erst nach Aktivierung des privaten Cloudflare-Dienstes verfügbar. Der bestehende Zugplan bleibt unverändert.</p>';return}
 const opts=(list,current,empty=false)=>(empty?'<option value="">Keine feste Koordination</option>':'')+
  list.map(([value,label])=>'<option value="'+e(value)+'" '+(current===value?'selected':'')+'>'+e(label)+'</option>').join('');
 const leaders=(cache.trains?.members||[]).filter(m=>['R4','R5'].includes(m.rank)).map(m=>[m.id,m.name+' · '+m.rank]);
 host.innerHTML='<form id="native-train-rotation-save" class="native-form native-rotation-form" data-revision="'+e(data.revision)+'">'+
  '<p class="native-form-help">Hier legst du fest, welcher Zugtyp an welchem Wochentag gilt und welcher Officer koordiniert. Die Fahrer bleiben manuell bestätigt.</p>'+
  '<div class="native-rotation-grid">'+trainWeekdays.map((day,i)=>
   '<div class="native-rotation-day"><strong>'+day+'</strong><label>Zugtyp<select name="type'+i+'">'+opts(trainRideTypes.map(x=>[x,x]),data.types[i])+'</select></label>'+
   '<label>Koordination<select name="coord'+i+'">'+opts(leaders,data.coordinators[i]||'',true)+'</select></label></div>').join('')+'</div>'+
  '<label class="native-check"><input type="checkbox" name="auto_suggest" '+(data.auto_suggest?'checked':'')+'>Fahrerempfehlungen anzeigen</label>'+
  '<label>Warum ändern wir die Rotation?<input name="reason" minlength="8" maxlength="500" required placeholder="z.B. neue R4-Dienstverteilung"></label>'+
  '<button type="submit" class="native-game-primary">Wochenrotation speichern</button>'+
  '<button type="button" data-native-rotation-reload hidden>Aktuellen Stand laden</button>'+
  '<p id="native-rotation-message" role="status"></p></form>';
}
/** Unlinked imported train rides remain visible until a verified member is selected.
 * No fuzzy or substring matching: a grouped source name is NOT a confirmed identity. */
export function groupUnlinkedTrainRides(history=[]){
 const groups=new Map();
 for(const ride of history){
  if(ride?.status!=='completed'||ride.linked!==false||ride.former_archive===true)continue;
  const name=String(ride.original_name||ride.driver||'Nicht angegeben').trim()||'Nicht angegeben';
  const key=name.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('en-US');
  if(!groups.has(key))groups.set(key,{name,dates:[],count:0});
  const group=groups.get(key);group.count++;
  if(/^20\d\d-\d\d-\d\d$/.test(ride.date))group.dates.push(ride.date);
 }
 return [...groups.values()].map(x=>({...x,dates:[...new Set(x.dates)].sort().reverse()}))
  .sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'de'));
}
export function trainSuggestionFacts(person,type){
 const rides=Number.isInteger(person?.rides)&&person.rides>=0?person.rides:null;
 const facts=[rides===null?'Fahrtenzahl unbekannt':rides===0?'Keine bestätigte Fahrt zugeordnet':
  rides+' bestätigte '+(rides===1?'Fahrt':'Fahrten')];
 facts.push(person?.last_ride?'Letzte Fahrt: '+person.last_ride:'Keine letzte Fahrt belegt');
 // Older Worker releases sent 0 for BOTH unknown and observed-zero metrics.
 // A zero without the explicit evidence flag must remain unconfirmed in Luna.
 const metric=(value,label,known)=>value===null||value===undefined||!Number.isFinite(Number(value))||
  (Number(value)===0&&known!==true)?label+': nicht belegt':
  label+': '+new Intl.NumberFormat('de-DE').format(Number(value));
 if(type==='Donation King')facts.push(metric(person?.donations_weekly,'Wochenspenden',person?.donations_weekly_known));
 if(type==='VS Hero')facts.push(metric(person?.vs_weekly,'VS-Wochenpunkte',person?.vs_weekly_known));
 return facts;
}
export function isIsoTrainDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const [year,month,day]=value.split('-').map(Number);
 const date=new Date(Date.UTC(year,month-1,day));
 return date.getUTCFullYear()===year&&date.getUTCMonth()+1===month&&date.getUTCDate()===day;
}
export function berlinTrainToday(now=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
const normalizeTrainName=value=>String(value??'').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/gu,'').toLocaleLowerCase('de-DE').trim();
export function trainTimelineGroups({history=[],dice=[],vipPassengers=[],today=berlinTrainToday(),limit=20,visibleCalendarDates=[],member='',date='',members=[]}={}){
 if(!isIsoTrainDate(today))throw new RangeError('today must be a real ISO date');
 const calendar=new Set(visibleCalendarDates.filter(isIsoTrainDate));
 const rides=Array.isArray(history)?history:[];
 const winners=diceHistory(Array.isArray(dice)?dice:[]);
 const past=[],future=[],unresolved=[];
 rides.forEach((ride,index)=>{
  const date=ride?.date;
  const item={kind:'train',date,entry:ride,index};
  if(isIsoTrainDate(date)&&date<=today&&ride.status==='completed')past.push(item);
  else if(isIsoTrainDate(date)&&date>today&&ride.status==='planned'){
   if(!calendar.has(date)||ride.slot===2)future.push(item);
  }else if(!(isIsoTrainDate(date)&&date>today&&ride.status==='completed'&&calendar.has(date)))unresolved.push(item);
 });
 winners.forEach((winner,index)=>{
  const date=winner.ride_date;
  if(!isIsoTrainDate(date))return;
  const item={kind:'dice',date,entry:winner,index};
  if(date<=today)past.push(item);
  else if(!calendar.has(date))future.push(item);
 });
 const vipDates=new Map();
 for(const entry of [...rides.map(x=>({...x,ride_date:x.date})),...winners,...vipPassengers]){
  const day=entry.ride_date;
  if(vipTrackingDate(day)){
   const second=entry.slot===2&&entry.vip_status!==undefined;
   if(entry.slot===2&&!second)continue;
   const key=second?day+'#2':day;
   vipDates.set(key,{...vipDates.get(key),...entry});
  }
 }
 for(const entry of vipDates.values()){
  const date=entry.ride_date;
  const item={kind:'vip',date,entry,index:0};
  if(date<=today)past.push(item);
  else if(!calendar.has(date)&&!rides.some(x=>x.date===date)&&!winners.some(x=>x.ride_date===date))future.push(item);
 }
 const order={train:0,dice:1,vip:2};
 const newest=(a,b)=>b.date.localeCompare(a.date)||order[a.kind]-order[b.kind]||a.index-b.index;
 past.sort(newest);future.sort(newest);
 unresolved.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||a.index-b.index);
 const memberQuery=normalizeTrainName(member),memberNames=new Map((Array.isArray(members)?members:[]).filter(item=>item?.id&&item.name).map(item=>[item.id,item.name]));
 const filtered=past.filter(item=>{
  if(date&&(!isIsoTrainDate(date)||item.date!==date))return false;
  if(!memberQuery)return true;
  const entry=item.entry,id=item.kind==='dice'?(entry.winner_id||entry.member_id):entry.member_id;
  const names=item.kind==='dice'?[entry.winner_name,memberNames.get(id)]:[entry.driver,entry.original_name,memberNames.get(id)];
  return [...names,id,entry.vip_name,entry.vip_member_id,memberNames.get(entry.vip_member_id)].some(name=>normalizeTrainName(name).includes(memberQuery));
 });
 const pageSize=Number.isInteger(limit)&&limit>=0?limit:20;
 return {past:filtered.slice(0,pageSize),pastCount:filtered.length,totalPastCount:past.length,hasMore:filtered.length>pageSize,future,unresolved};
}
function trainTimelineButton(item,lang){
 const english=lang==='en',trainWord=(de,en)=>english?en:de;
 const dateLabel=date=>isIsoTrainDate(date)?new Intl.DateTimeFormat(english?'en-GB':'de-DE',{timeZone:'Europe/Berlin',weekday:'long'}).format(new Date(date+'T12:00:00Z'))+' · '+date:String(date||translateOfficerText('Datum unbekannt',lang));
 const dice=item.kind==='dice',date=item.date,entry=item.entry;
 const vip=item.kind==='vip';
 const t=officerCopy(lang),slot=entry.slot===2?2:1;
 if(vip&&slot===2)return '<button type="button" class="native-train-timeline-row" data-oc-ride="'+e(date)+'" data-oc-slot="2" data-oc-vip-date="'+e(date)+'" data-train-slot="2"><span>'+e(dateLabel(date))+'</span><span>VIP 2</span><strong data-native-no-translate>'+e(entry.vip_name||vipLabel(entry,date))+'</strong><span>'+t('details')+' ›</span></button>';
 const kind=vip&&entry.slot===1?'VIP 1':vip?vipText('VIP-Fahrgast'):dice?'Dice Game':t('ride')+(entry.slot?' '+entry.slot:'');
 const code=entry.status;
 const state=vip?vipLabel(entry,date):dice?trainWord('Gewinner','Winner'):['completed','assigned','planned','cancelled'].includes(code)?t(code):t('pending');
 const name=vip?(entry.vip_name||vipLabel(entry,date)):dice?entry.winner_name:entry.driver||trainWord('Noch kein Fahrer eingetragen','No driver registered yet');
 const action=vip?'data-native-vip-date':dice?'data-native-dice-date':'data-native-train';
 const label=t('edit')+' '+kind+' · '+dateLabel(date)+' · '+state+' · '+name;
 if(!dice&&isIsoTrainDate(date)){
  const edit='<button type="button" '+action+'="'+e(date)+'" data-train-slot="'+slot+'" aria-label="'+e(label)+'">'+t('edit')+'</button>';
  return '<div class="oc-trip-row"><button type="button" class="native-train-timeline-row" data-oc-ride="'+e(date)+'" data-oc-slot="'+slot+'"><span class="native-train-timeline-date">'+e(dateLabel(date))+'</span><span class="native-train-timeline-type">'+e(kind)+(vip?'':' · '+e(state))+'</span><strong data-native-no-translate>'+e(name)+' ›</strong></button>'+edit+'</div>';
 }
 return '<button type="button" class="native-train-timeline-row" '+(entry.slot?'data-train-slot="'+e(entry.slot)+'" ':'')+action+'="'+e(date)+'" aria-label="'+e(label)+'"><span class="native-train-timeline-date">'+e(dateLabel(date))+'</span><span class="native-train-timeline-type">'+e(kind)+' · '+e(state)+'</span><strong data-native-no-translate>'+e(name)+(dice||!vip&&entry.slot!==2?' · '+e(vipLabel(entry,date,dice)):'')+'</strong><span class="native-train-timeline-action" aria-hidden="true">'+trainWord('Bearbeiten','Edit')+' ›</span></button>';
}
function updateTrainHistoryResults(target){
 const fold=target?.querySelector('.native-train-history');
 if(!fold||!cache.trains)return;
 const d=cache.trains,today=isIsoTrainDate(d.today)?d.today:berlinTrainToday();
 const upcoming=(d.calendar||[]).filter(x=>isIsoTrainDate(x.date)&&x.date>=today&&x.entry?.status!=='cancelled').slice(0,7);
 const members=[d.members,cache.diceMembers,cache.members].flatMap(list=>Array.isArray(list)?list:[]);
 const timeline=d.train_slots===2?null:trainTimelineGroups({history:d.history,dice:cache.dice||[],vipPassengers:trainVipDates(d),today,limit:historyLimit,visibleCalendarDates:upcoming.map(x=>x.date),...trainHistoryFilters,members});
 fold.querySelector('[data-native-history-count]').textContent=String(timeline.pastCount);
 const status=fold.querySelector('[data-native-history-results]');
 status.textContent=timeline.pastCount+' '+translateOfficerText('Treffer',officerLanguage(target.ownerDocument))+' '+translateOfficerText('von',officerLanguage(target.ownerDocument))+' '+timeline.totalPastCount;
 const list=fold.querySelector('.native-train-history-list');
 list.innerHTML=(timeline.past.length?timeline.past.map(item=>trainTimelineButton(item,officerLanguage(target.ownerDocument))).join(''):'<p class="native-muted">'+((trainHistoryFilters.member||trainHistoryFilters.date)?'Keine passenden Einträge.':'Noch keine vergangenen Einträge.')+'</p>')+
  (timeline.hasMore?'<button type="button" data-native-more="train">Weitere 20 Einträge</button>':'');
 localizeOfficerTree(list);
}
function renderTrain(target){
 const d=cache.trains,today=isIsoTrainDate(d.today)?d.today:berlinTrainToday(),unlinked=groupUnlinkedTrainRides(d.history),unlinkedCount=unlinked.reduce((n,x)=>n+x.count,0),assignVerb=translateOfficerText('Zuordnen',officerLanguage(target.ownerDocument)),upcoming=(d.calendar||[]).filter(x=>isIsoTrainDate(x.date)&&x.date>=today&&x.entry?.status!=='cancelled').slice(0,7);
 const timeline=d.train_slots===2?null:trainTimelineGroups({history:d.history,dice:cache.dice||[],vipPassengers:trainVipDates(d),today,limit:historyLimit,visibleCalendarDates:upcoming.map(x=>x.date)});
 const lang=officerLanguage(target.ownerDocument);
 const absent=(id,date)=>memberAbsentOn(id,date,d.absences||[]);
 const slot=x=>'<article class="native-train-item '+(x.date===d.today?'native-train-today':'')+'">'+
  '<div><span class="native-kicker">'+(x.date===d.today?'HEUTE':e(x.date))+' · '+e(x.type||'Zug')+'</span>'+
  '<strong>'+(d.train_slots===2?'Train 1 · ':'')+e(x.entry?.driver||'Noch kein Fahrer eingetragen')+'</strong>'+
  (d.train_slots===2?'<strong>Train 2 · '+e(x.second?.driver||'—')+'</strong><small>'+e(x.second?.status||'')+'</small>':'')+
  '<small data-native-no-translate>'+e(vipLabel(x,x.date))+'</small>'+
  '<small data-native-no-translate>'+e(vipText('Dice Game · 1. Platz:'))+' '+e((cache.dice||[]).find(d=>d.ride_date===x.date)?.winner_name||vipText('unbekannt'))+' · '+e(vipLabel(x,x.date,true))+'</small>'+
  '<small>'+e(x.entry?.status||'Offen')+(x.entry?.linked===false?' · Zuordnung nicht verifiziert':'')+(x.unavailable_driver?' · Achtung: Abwesenheit eingetragen':'')+'</small>'+ (x.suggestions?.length?'<small class="native-train-recommendation">Vorschlag: '+e(x.suggestions[0].name)+' · '+e(x.suggestions[0].rank)+'</small>':'')+'</div>'+
  '<div class="native-train-actions">'+vipAction(x.date)+'<button type="button" data-native-train="'+e(x.date)+'">'+(x.entry?'Bearbeiten':'Fahrer wählen')+'</button>'+
  (d.train_slots===2?'<button type="button" data-native-train="'+e(x.date)+'" data-train-slot="2">Train 2</button>':'')+
  '<button type="button" data-native-dice-date="'+e(x.date)+'">🎲 '+e((cache.dice||[]).find(d=>d.ride_date===x.date)?.winner_name||'Dice Game')+'</button>'+
  (x.entry?.status==='planned'&&x.entry?.member_id&&(d.members||[]).some(m=>m.id===x.entry.member_id)?
   '<button type="button" data-native-copy-train="'+e(x.date)+'">Zugtext kopieren</button>':'')+'</div>'+
  (x.suggestions?.length?'<details class="native-train-shortlist"><summary>Kandidaten vergleichen · '+x.suggestions.length+'</summary>'+
   '<p class="native-muted">Unverbindliche Reihenfolge nach zugeordneten Fahrten, Abstand und passenden Leistungswerten. Unbekannte Werte zählen nicht als null.</p>'+
   '<ol class="native-train-candidates">'+x.suggestions.map(person=>'<li><div><b>'+e(person.name)+'</b><small>'+e(person.rank)+'</small>'+
    '<span>'+trainSuggestionFacts(person,x.type).map(e).join(' · ')+'</span></div>'+
    '<button type="button" data-native-train-choice="'+e(person.id)+'" data-date="'+e(x.date)+'" aria-label="'+e(person.name)+' als Fahrer für '+e(x.date)+' vormerken">Auswählen</button></li>').join('')+'</ol></details>':'')+'</article>';
 const toShow=d.train_slots===2?'':upcoming.map(slot).join('');
 target.querySelector('#native-train-body').innerHTML=
  '<div class="native-train-highlights">'+cards([['Gefahren (Historie)',d.counts?.completed??'—'],['Geplant',d.counts?.planned??'—'],['Noch zuordnen',unlinkedCount]])+'</div>'+
  (toShow?'<div class="native-list native-train-week">'+toShow+'</div>':'')+
  '<p data-native-train-status role="status" aria-live="polite"></p><div id="native-train-form"></div>'+
  (timeline?'<div class="native-form"><label>VIP-Datum öffnen (auch ohne Fahrer / Dice)<input type="date" data-native-vip-open min="2026-11-11" value="'+e(today)+'"></label></div>'+
  '<details class="native-fold native-train-history" '+(trainHistoryExpanded?'open':'')+'><summary><span>Vergangene Züge & Dice Game</span> · <b data-native-history-count>'+timeline.pastCount+'</b></summary>'+
  '<div class="native-fold-body"><p class="native-muted native-train-note">Dice-Gewinn ist keine bestätigte Zugfahrt – Fahrtenstatistik/Fairness zählen nur tatsächlich gefahrene Züge.</p>'+
  '<div class="native-train-history-filters"><label for="native-train-history-member">Mitglied suchen<input id="native-train-history-member" type="search" placeholder="Spielername …" autocomplete="off" value="'+e(trainHistoryFilters.member)+'"></label>'+
  '<label for="native-train-history-date">Datum filtern<input id="native-train-history-date" type="date" value="'+e(trainHistoryFilters.date)+'"></label>'+
  '<button type="button" data-native-history-reset title="Filter zurücksetzen" aria-label="Filter zurücksetzen">Filter zurücksetzen</button></div>'+
  '<p class="native-muted native-train-history-results" role="status" aria-live="polite" data-native-history-results></p><div class="native-list native-train-history-list"></div></div></details>'+
  (timeline.future.length?'<details class="native-fold native-train-future"><summary><span>Weitere geplante Züge</span> · <b>'+timeline.future.length+'</b></summary><div class="native-fold-body native-list">'+timeline.future.map(item=>trainTimelineButton(item,lang)).join('')+'</div></details>':'')+
  (timeline.unresolved.length?'<details class="native-fold native-train-unresolved"><summary><span>Offene / abgesagte Einträge</span> · <b>'+timeline.unresolved.length+'</b></summary><div class="native-fold-body native-list">'+timeline.unresolved.map(item=>trainTimelineButton(item,lang)).join('')+'</div></details>':''):
  '')+
  (unlinkedCount?'<details class="native-fold native-train-unlinked"><summary><span>Fahrerzuordnung prüfen</span> · <b>'+unlinkedCount+'</b> <span>Fahrten</span></summary>'+
   '<div class="native-fold-body"><p class="native-muted">Nur sichere Identitäten zuordnen; Originalnamen bleiben erhalten.</p>'+
   '<div class="native-train-unlinked-list">'+unlinked.map(group=>
    '<div class="native-train-unlinked-group"><div><strong>'+e(group.name)+'</strong><small>'+group.count+' <span>'+(group.count===1?'Fahrt':'Fahrten')+'</span> · <span>Zuordnung offen</span></small></div>'+
    '<div class="native-train-unlinked-dates">'+group.dates.map(date=>
     '<button type="button" data-native-train="'+e(date)+'" aria-label="'+e(group.name)+' · '+e(date)+' · '+e(assignVerb)+'"><span>'+e(date.slice(5))+'</span> <span>Zuordnen</span></button>').join('')+'</div></div>').join('')+'</div></div></details>':'')+
  '<div id="native-reward-fairness-body"></div><details class="native-fold native-train-rotation"><summary>Wochenrotation & Zuständigkeiten bearbeiten</summary><div class="native-fold-body" id="native-train-rotation-body"></div></details>';

 const plan=target.ownerDocument.createElement('div');
 cache.trainSheet??={checked:new Set()};
 cache.trainSheet.registryWriteEnabled=ALLIANCE_CONFIG.trainRegistryWriteEnabled===true;
 if(cache.trainSheet.checkDay!==today){
  let checked=[];try{checked=JSON.parse(target.ownerDocument.defaultView.sessionStorage.getItem('rzsn-train-checklist:'+encodeURIComponent(officer?.name||'')+':'+today)||'[]');}catch{}
  cache.trainSheet.checked=new Set(Array.isArray(checked)?checked.filter(i=>Number.isInteger(i)&&i>=0&&i<6):[]);
  cache.trainSheet.checkDay=today;
  cache.trainSheet.messageName=undefined;cache.trainSheet.messageReason='';cache.trainSheet.messageNext='';cache.trainSheet.vipDraft={};cache.trainSheet.selectedMemberId=null;cache.trainSheet.messageNotes='';
 }
 cache.trainSheet.today=today;
 cache.trainSheet.vipSlots=d.vip_slots;
 if(d.vip_slots===2){
  const previous=cache.trainSheet.savedVips||{};
  cache.trainSheet.savedVips=Object.fromEntries((d.vip_passengers||[]).filter(v=>v.ride_date===today&&v.slot).map(v=>[v.slot,v]));
  const draft=cache.trainSheet.vipDraft||{};
  for(const slot of [1,2]){
   if(!Object.hasOwn(draft,slot)||draft[slot]===(previous[slot]?.vip_member_id||'')||previous[slot]?.vip_revision!==cache.trainSheet.savedVips[slot]?.vip_revision)
    draft[slot]=cache.trainSheet.savedVips[slot]?.vip_member_id||'';
  }
  cache.trainSheet.vipDraft=draft;
 }
  cache.trainSheet.officerName=officer?.name;cache.trainSheet.officerId=officer?.member_id;
 cache.trainSheet.twoTrains=d.train_slots===2;
 cache.trainSheet.savedToday=[1,2].map(slot=>(d.history||[]).find(h=>h.date===today&&(h.slot||1)===slot&&h.status!=='cancelled'));
 cache.trainSheet.todayTools=(d.vip_slots===2?'':vipAction(today))+'<button type="button" data-native-dice-date="'+e(today)+'">Dice Game</button>';
 if(cache.trainSheet.model?.upcoming[0]?.date!==today)cache.trainSheet.model=null;
 if(!cache.trainSheet.source){
  try{const w=target.ownerDocument.defaultView,k='rzsn-train-source:'+encodeURIComponent(officer?.name||'');
  cache.trainSheet.source=w.localStorage.getItem('rzsn-train-source:device')||w.localStorage.getItem(k)||w.sessionStorage.getItem(k)||'';}catch{}
 }
 if(!cache.trainSheet.source&&d.sheet_url){
  try{cache.trainSheet.source=trainSheetExportUrl(d.sheet_url)}catch{}
 }
 if(pendingTrainSource){
  const next=pendingTrainSource;pendingTrainSource='';
  let same=false;try{same=!!cache.trainSheet.source&&trainSheetExportUrl(cache.trainSheet.source)===next;}catch{}
  // A provisioning link must not silently overwrite a different saved source.
  if(!cache.trainSheet.source||same||target.ownerDocument.defaultView.confirm('Replace the saved train spreadsheet with the supplied link?')){
   if(!same){cache.trainSheet.source=next;cache.trainSheet.model=null;}
   cache.trainSheet.setupLinks=pendingTrainLinks;
   cache.trainSheet.provisioned=next;
  }
  pendingTrainLinks=[];
  try{target.ownerDocument.defaultView.history.replaceState(target.ownerDocument.defaultView.history.state,'','#admin');}catch{}
 }
 const trainBody=target.querySelector('#native-train-body');
 const extras=target.ownerDocument.createElement('div');
 const status=trainBody.querySelector('[data-native-train-status]'),editor=trainBody.querySelector('#native-train-form');
 status.classList.add('td-status');
 const state=cache.trainSheet;
 for(const el of [...trainBody.children]){
  if(el===status||el===editor)continue;
  if(state.twoTrains&&el.matches('.native-form,.native-train-history,.native-train-future,.native-train-unresolved')){el.remove();continue}
  extras.append(el);
 }
 if(!state.twoTrains){
  const dated=target.ownerDocument.createElement('div');dated.className='native-train-compat';
  dated.innerHTML='<button data-native-new="train">+ Fahrer / Datum</button>';extras.append(dated);
 }
 plan.innerHTML=trainTimetableHtml(state,lang);
 const root=plan.firstElementChild;
 trainBody.replaceChildren(status,root);
 organizeTrainView(root,state,lang,{target,editor,extras});
 rewardFairnessView(target);renderTrainRotation(target);
 if(!state.twoTrains)updateTrainHistoryResults(target);
}
function refreshTrainModel(state){
 const trains=cache.trains;
 if(!state.inputs||state.stale){state.model=null;return}
 state.model=buildTrainTimetable({...state.inputs,history:trains.history||[],today:trains.today,absences:trains.absences||[],
  vipHistory:trains.vip_passengers||null,diceResults:cache.dice,warObservations:state.model?.warObservations||[]});
}
function organizeTrainView(root,state,lang,{target,editor,extras}){
 stopTrainClock?.();
 const generation=sessionGeneration,win=target.ownerDocument.defaultView;
 state.clockDay??=berlinTrainToday();
 const current=()=>generation===sessionGeneration&&panel==='train'&&!!sessionToken&&target.isConnected&&root.isConnected&&state===cache.trainSheet;
 const live=()=>current()&&state.clockDay===berlinTrainToday();
 // Use the server's calendar for the actual date. The device only triggers a fresh read at Berlin midnight.
 let timer;
 function checkDay(){
  if(!current())return;
  win.clearTimeout(timer);
  if(!live()&&!state.saving){
   stopTrainClock?.();
   const mount=target.closest('#native-officer-root');
   if(mount){cache.trainSheet=null;delete cache.trainPreview;void view(mount)}
   return;
  }
  timer=win.setTimeout(checkDay,61000-Date.now()%60000);
 }
 if(win&&state.twoTrains){
  stopTrainClock=()=>{
   win.clearTimeout(timer);
   win.removeEventListener('focus',checkDay);
   target.ownerDocument.removeEventListener('visibilitychange',checkDay);
   stopTrainClock=null;
  };
  win.addEventListener('focus',checkDay);
  target.ownerDocument.addEventListener('visibilitychange',checkDay);
  checkDay();
 }
 const saved=async(fresh,notice)=>{
  if(!live())return;
  await formerArchiveFromTrain(fresh,cache.diceMembers);
  if(!live())return;
  cache.trainVersion=(cache.trainVersion||0)+1;
  cache.trains=fresh;state.selectedMemberId=null;state.notice=notice;state.saving=false;
  state.messageName=undefined;state.messageReason='';refreshTrainModel(state);
  renderTrain(target);
 };
 bindTrainDesk(root,state,lang,{manager:{...cache.trains,rotation:cache.rotation||cache.trains.rotation},role:officer?.role,roster:cache.diceMembers,dice:cache.dice,extras,editor,
  push:from=>activeTrail?.push(from),back:()=>activeTrail?.back(),live,request,saved,
  diceEditor:date=>editDice(target,date),oldEditor:(date,slot)=>editTrain(target,date,false,null,slot),
  refresh:async button=>{
   button.disabled=true;
   try{
    const [fresh,dice]=await Promise.all([request('/api/train-manager?fresh=1'),request('/api/train-dice')]);
    if(!live())return;
    cache.dice=dice;
    if(fresh.today!==cache.trains.today){cache.trainSheet=null;delete cache.trainPreview;await view(target.closest('#native-officer-root'));return}
    else if(state.screen)state.screen={view:state.screen.view,filters:state.screen.filters,size:20,week:state.screen.week,date:state.screen.date};
    await saved(fresh,'');
   }catch{if(live())button.disabled=false}
  }
 });
}
function editTrain(target,date,allowDateChange=false,preferredMemberId=null,slot=1){
 const d=cache.trains,entry=(d.history||[]).find(x=>x.date===date&&(x.slot||1)===slot);
 const two=d.train_slots===2&&date>='2026-12-09';
 const requiredRank=new Date(date+'T12:00:00Z').getUTCDay()===1?'R5':slot===1?'R4':'R3';
 const correction=d.train_slots===2&&entry?.status==='completed'&&!!entry.linked&&!!entry.member_id&&slot===1;
 const repair=correction||entry?.status==='completed'&&entry.linked===false&&!entry.member_id;
 const eligible=(d.members||[]).filter(m=>(!two||allowDateChange||m.rank===requiredRank)&&(!repair||['R2','R3','R4','R5'].includes(m.rank))&&m.status!=='former'&&m.status!=='archived'&&m.lifecycle!=='former'&&m.lifecycle!=='archived'&&
  (!memberAbsentOn(m.id,date,d.absences||[])||m.id===entry?.member_id));
 const optionsList=options(eligible,correction?null:entry?.member_id||preferredMemberId);
 const editor=target.querySelector('#native-train-form');
 if(!editor)return;editor.dataset.ticket=String(Number(editor.dataset.ticket||0)+1);
 editor.innerHTML='<form id="native-train-save" data-slot="'+slot+'" class="native-form native-fast-form" '+(repair?'data-repair-date="'+e(date)+'"':'')+(correction?' data-previous-driver="'+e(entry.member_id)+'"':'')+'><h3>Zugfahrer · '+e(date)+(two?' · Train '+slot+' · '+requiredRank:'')+'</h3>'+
  (repair?'<p class="native-evidence-note"><span data-native-no-translate>'+e(entry.original_name||entry.driver||'Nicht angegeben')+' · '+e(date)+'</span> · '+(correction?'<span>'+e(entry.driver)+'</span>':'<span>Zuordnung offen</span>')+'. <span>Nur sichere Identitäten zuordnen; Originalnamen bleiben erhalten.</span></p>':'')+
  (slot===1&&!repair?vipAction(date)+'<p data-native-no-translate>'+e(vipLabel(trainVipForDate(date),date))+'</p>':'')+
  (two?'':'<p class="native-form-help">Fahrer ab R2. Wer an diesem Tag als abwesend eingetragen ist, wird nicht vorgeschlagen und kann nicht neu geplant werden.</p>')+
  '<label>Fahrer aus Allianz<select name="member_id" '+(repair||two?'required':'')+'>'+optionsList+'</select></label>'+
  (repair?'<input type="hidden" name="status" value="completed">':
   '<label>Status<select name="status">'+[['planned','Geplant'],['completed','Gefahren'],['cancelled','Abgesagt']].map(([v,l])=>
   '<option value="'+v+'" '+(v===(entry?.assignment_status||entry?.status||'planned')?'selected':'')+'>'+l+'</option>').join('')+'</select></label>')+
  '<details class="native-form-more" '+(allowDateChange||repair?'open':'')+'><summary>Datum & Notizen</summary><div class="native-form-more-fields">'+
  '<label>Datum<input name="date" type="date" value="'+e(date)+'" required '+(allowDateChange?'':'readonly')+'></label>'+
  (repair||two?'':'<label>Nur wenn keine sichere Zuordnung möglich ist: freier Name<input name="driver_name" maxlength="80" value="'+e(entry?.member_id?'':entry?.driver||'')+'"></label>')+
  (repair?'<label>Prüfnotiz<input data-native-repair-reason maxlength="300" minlength="8" required></label>'+
   (entry.note?'<p class="native-muted" data-native-no-translate>'+e(entry.note)+'</p>':''):
   '<label>Notiz<input name="note" maxlength="300" value="'+e(entry?.note||'')+'"></label>')+'</div></details>'+
  '<button type="submit" class="native-game-primary">Zugzuordnung speichern</button>'+
  '<button type="button" data-native-form-reload hidden>Aktuellen Zugstand laden</button>'+
  '<p id="native-form-message" role="status"></p></form>';
 editor.scrollIntoView({behavior:'smooth',block:'nearest'});
}
const VIP_TRACKING_SINCE='2026-11-11';
const vipTrackingDate=date=>isIsoTrainDate(date)&&date>=VIP_TRACKING_SINCE;
const vipText=text=>translateOfficerText(text,officerLanguage(globalThis.window?.document));
function trainVipDates(d){
 return [...(d.calendar||[]).map(x=>({...x,ride_date:x.date})),...(d.vip_passengers||[])];
}
function trainVipForDate(date){
 return (cache.trains?.vip_passengers||[]).find(x=>x.ride_date===date&&x.slot!==2)||
  (cache.trains?.calendar||[]).find(x=>x.date===date)||
  (cache.trains?.history||[]).find(x=>x.date===date)||
  (cache.dice||[]).find(x=>x.ride_date===date)||{};
}
function vipLabel(value,date,second=false){
 if(!vipTrackingDate(date))return vipText('VIP: vor Erfassungsbeginn (11.11.2026)');
 const label=vipText(second?'2. Platz · VIP:':'VIP-Fahrgast:')+' ';
 return label+(value?.vip_status==='selected'&&value.vip_member_id?(value.vip_name||value.vip_member_id):
  value?.vip_status==='unassigned'?vipText('explizit unbesetzt'):vipText('unbekannt'));
}
function vipAction(date){
 return vipTrackingDate(date)?'<button type="button" data-native-vip-date="'+e(date)+'">VIP-Fahrgast wählen</button>':'';
}
function vipSelect(vip,{independent=false}={}){
 const roster=(cache.diceMembers||[]).filter(m=>m.status==='active'&&!['former','archived'].includes(m.lifecycle));
 const former=vip.vip_member_id&&!roster.some(m=>m.id===vip.vip_member_id);
 return '<label>'+(independent?'VIP-Fahrgast':'2. Platz · VIP-Fahrgast')+'<select name="'+(independent?'member_id':'vip_member_id')+'" '+(independent?'required':'')+'>'+
  '<option value="">'+(independent?'Bitte auswählen · unbekannt':'Unverändert lassen')+'</option>'+
  '<option value="__none">Explizit unbesetzt (Auswahl löschen)</option>'+
  roster.map(m=>'<option data-native-no-translate value="'+e(m.id)+'" '+(independent&&m.id===vip.vip_member_id?'selected':'')+'>'+e(m.name)+' · '+e(m.rank)+'</option>').join('')+'</select></label>'+
  (former?'<p data-native-no-translate>'+e(vipText('Historischer VIP:'))+' '+e(vip.vip_name||vip.vip_member_id)+' '+e(vipText('(nicht mehr aktiv). Änderungen benötigen ein aktives Mitglied oder explizit unbesetzt.'))+'</p>':'');
}
async function loadTrainEditor(target,date,kind){
 const editor=target.querySelector('#native-train-form');if(!editor||!isIsoTrainDate(date))return;
 if(kind==='vip'&&!vipTrackingDate(date))return;
 if(kind==='dice'&&cache.trains?.vip_slots===2&&date>='2026-12-22'){
  const t=trainCopy(officerLanguage(target.ownerDocument));
  if(!Array.isArray(cache.dice)||!Array.isArray(cache.trains.vip_passengers)){
   editor.innerHTML='<p role="alert">'+t('unknown')+'</p><button data-td="refresh">'+t('refresh')+'</button>';return;
  }
  const current=cache.dice.find(r=>r.ride_date===date);
  const vip=new Set(cache.trains.vip_passengers.filter(v=>v.ride_date===date&&v.vip_status==='selected').map(v=>v.vip_member_id));
  const winners=(cache.diceMembers||[]).filter(m=>m.status==='active'&&!m.blacklisted&&!vip.has(m.id)&&!['former','archived'].includes(m.lifecycle));
  const choices=winners.sort((a,b)=>a.name.localeCompare(b.name)).map(p=>'<option value="'+e(p.id)+'" '+(p.id===current?.winner_id?'selected':'')+'>'+e(p.name)+' · '+e(p.rank)+'</option>').join('');
  editor.innerHTML='<form class="native-form native-fast-form" id="native-dice-save" data-native-no-translate data-date="'+date+'" data-revision="'+e(current?.revision||0)+'">'+
    '<input type="hidden" name="date" value="'+date+'"><label>'+t('winner')+'<select name="winner_id" required><option value="">—</option>'+choices+'</select></label>'+
    '<label>'+t('roll')+'<input type="number" name="roll_value" min="1" max="999" value="'+e(current?.roll_value??'')+'"></label>'+
    '<label>'+t('note')+'<input name="note" maxlength="300" value="'+e(current?.note||'')+'"></label>'+
    '<p class="td-sub">'+t('diceHint')+'</p><button type="submit" class="td-main">'+t('diceSave')+'</button>'+
    (current?'<button type="button" class="td-danger" data-native-dice-delete="'+date+'" data-revision="'+e(current.revision)+'">'+t('diceDelete')+'</button>':'')+
    '<p role="status" id="native-dice-message"></p></form>';
  return;
 }
 const generation=sessionGeneration,ticket=String(Number(editor.dataset.ticket||0)+1);editor.dataset.ticket=ticket;
 const live=()=>editor.isConnected&&panel==='train'&&generation===sessionGeneration&&editor.dataset.ticket===ticket;
 editor.innerHTML='<p role="status">Auswahl wird geladen …</p>';
 try{
  const vip=vipTrackingDate(date)?await request('/api/train-vip?date='+encodeURIComponent(date)):{};
  if(!live())return;
  if(vipTrackingDate(date)&&(!['unknown','selected','unassigned'].includes(vip.vip_status)||!Number.isSafeInteger(vip.vip_revision)))throw Error('VIP-Antwort nicht verfügbar. Bitte neu laden.');
  const current=(cache.dice||[]).find(x=>x.ride_date===date);
  const independent=kind==='vip';
  editor.innerHTML='<form class="native-form native-fast-form" id="native-'+kind+'-save" data-date="'+e(date)+'" data-revision="'+e(independent?vip.vip_revision:current?.revision||0)+'" data-vip-revision="'+e(vip.vip_revision||0)+'" data-vip-member="'+e(vip.vip_member_id||'')+'">'+
   '<h3>'+(independent?'VIP-Fahrgast':'🎲 Dice Game')+' · '+e(date)+'</h3>'+
   '<p class="native-form-help">'+(independent?'VIP-Fahrgäste aus allen aktiven Rängen (auch R1).':'1. Platz ist der Gewinner; 2. Platz fährt als VIP. Beide müssen verschieden sein. Fahrer und Rotation bleiben unabhängig.')+'</p>'+
   '<p data-native-no-translate>'+e(vipLabel(vip,date,!independent))+'</p>'+
   '<label>Datum<input type="date" name="date" '+(independent?'min="2026-11-11"':'')+' value="'+e(date)+'" required></label>'+
   (independent?'':'<label>1. Platz · Gewinner aus der Allianz<select name="winner_id" required>'+options((cache.diceMembers||[]).filter(m=>m.status==='active'),current?.winner_id||'')+'</select></label>')+
   (vipTrackingDate(date)?vipSelect(vip,{independent}):'<p>VIP-Erfassung erst ab 11.11.2026; historische VIPs werden nicht ergänzt.</p>')+
   (independent?'':'<label>Würfelwert (optional)<input type="number" name="roll_value" min="1" max="999" value="'+e(current?.roll_value??'')+'"></label>'+
   '<label>Notiz (optional)<input name="note" maxlength="300" value="'+e(current?.note||'')+'"></label>')+
   '<button type="submit" class="native-game-primary">'+(independent?'VIP-Fahrgast speichern':'Dice Game & VIP speichern')+'</button>'+
   (!independent&&current?'<button type="button" class="native-danger-action" data-native-dice-delete="'+e(date)+'" data-revision="'+e(current.revision)+'">Ziehung löschen (VIP bleibt erhalten)</button>':'')+
   '<p role="status" aria-live="polite" id="native-'+kind+'-message"></p></form>';
  if(independent&&vip.vip_status==='unassigned')editor.querySelector('[name=member_id]').value='__none';
  localizeOfficerTree(editor);
  editor.scrollIntoView({behavior:'smooth',block:'nearest'});
  editor.querySelector('h3').setAttribute('tabindex','-1');editor.querySelector('h3').focus({preventScroll:true});
 }catch(error){
  if(error.status===401&&!sessionToken&&editor.isConnected)editor.innerHTML='<p role="alert">Sitzung abgelaufen. Bitte erneut anmelden.</p>';
  else if(live())editor.innerHTML='<p role="alert">'+e(error.message)+'</p><button type="button" data-native-'+(kind==='vip'?'vip':'dice')+'-date="'+e(date)+'">Auswahl erneut laden</button>';
 }
}
function editDice(target,date){return loadTrainEditor(target,date,'dice')}
function editVip(target,date){return loadTrainEditor(target,date,'vip')}
async function refreshTrainResults(){
 const generation=sessionGeneration;
 const [trains,dice]=await Promise.all([request(cache.trains?.train_slots===2?'/api/train-manager?fresh=1':'/api/train-manager'),request('/api/train-dice')]);
 if(generation!==sessionGeneration)throw Error('Sitzung geändert. Bitte erneut öffnen.');
 await formerArchiveFromTrain(trains,cache.diceMembers);
 if(generation!==sessionGeneration)throw Error('Sitzung geändert. Bitte erneut öffnen.');
 cache.trains=trains;cache.dice=dice;
}
async function saveTrainResult(form,target){
 const independent=form.id==='native-vip-save',kind=independent?'vip':'dice';
 const status=form.querySelector('#native-'+kind+'-message'),submit=form.querySelector('[type=submit]');
 if(submit.disabled)return;
 const report=text=>{if(target.isConnected){const node=target.querySelector('[data-native-train-status]');if(node)node.textContent=vipText(text);if(status.isConnected)status.textContent=vipText(text)}};
 if(!['R4','R5'].includes(officer?.role)){report('Nur R4/R5 dürfen speichern.');return}
 const date=form.elements.namedItem('date').value;
 if(date!==form.dataset.date){report('Datum geändert. Auswahl für dieses Datum neu laden.');return}
 const choice=form.elements.namedItem(independent?'member_id':'vip_member_id')?.value||'';
 const payload={date,expected_revision:Number(form.dataset.revision)};
 if(independent&&!choice){report('Bitte aktives Mitglied oder explizit unbesetzt auswählen.');return}
 const vip=choice==='__none'?null:choice;
 if(choice&&vip!==null&&!(cache.diceMembers||[]).some(m=>m.id===vip&&m.status==='active'&&!['former','archived'].includes(m.lifecycle))){report('VIP muss aktuell aktiv sein.');return}
 if(independent)payload.member_id=vip;
 else{
  payload.winner_id=form.elements.namedItem('winner_id').value;
  payload.roll_value=form.elements.namedItem('roll_value').value?Number(form.elements.namedItem('roll_value').value):null;
  payload.note=form.elements.namedItem('note').value;
  if(!(cache.diceMembers||[]).some(m=>m.id===payload.winner_id&&m.status==='active')){report('Aktiven Gewinner auswählen.');return}
  if((choice?vip:form.dataset.vipMember)===payload.winner_id){report('Gewinner und VIP müssen verschieden sein.');return}
  if(choice){payload.vip_member_id=vip;payload.expected_vip_revision=Number(form.dataset.vipRevision)}
 }
 if(independent&&(cache.dice||[]).some(x=>x.ride_date===date&&x.winner_id===vip)){report('Gewinner und VIP müssen verschieden sein.');return}
 if(!isIsoTrainDate(date)||choice&&!vipTrackingDate(date)||!independent&&payload.roll_value!==null&&(!Number.isInteger(payload.roll_value)||payload.roll_value<1||payload.roll_value>999)){report('Datum oder Würfelwert ungültig.');return}
 const generation=sessionGeneration,live=()=>generation===sessionGeneration&&target.isConnected&&panel==='train';
 const controls=[...form.querySelectorAll('input,select,button')];
 controls.forEach(control=>{control.disabled=true});report('Wird gespeichert …');let saved=false;
 try{
  const receipt=await request('/api/train-'+kind,{method:'POST',body:payload});if(!live())return;
  if(receipt.ok!==true)throw Error('Speichern nicht bestätigt.');saved=true;
  const separate=cache.trains?.vip_slots===2&&date>='2026-12-22'&&!independent;
  if(separate&&(receipt.date!==date||receipt.winner_id!==payload.winner_id||receipt.revision!==payload.expected_revision+1))throw Error('Speichern nicht bestätigt.');
  await refreshTrainResults();if(!live())return;
  const actualDice=(cache.dice||[]).find(x=>x.ride_date===date),actualVip=trainVipForDate(date);
  if(!independent&&(!actualDice||actualDice.winner_id!==payload.winner_id||actualDice.revision!==payload.expected_revision+1||
    separate&&((actualDice.roll_value??null)!==payload.roll_value||(actualDice.note??'')!==payload.note))||
   choice&&(actualVip.vip_member_id!==vip||actualVip.vip_revision<=(independent?payload.expected_revision:payload.expected_vip_revision)))
   throw Error('Aktueller Stand weicht von der bestätigten Auswahl ab. Bitte prüfen.');
  if(cache.trainSheet?.screen?.layer==='dice'){
   cache.trainVersion=(cache.trainVersion||0)+1;
   cache.trainSheet.screen.layer=null;cache.trainSheet.notice=trainCopy(officerLanguage(target.ownerDocument))('verifiedWrite');
   refreshTrainModel(cache.trainSheet);renderTrain(target);
  }else{renderTrain(target);report('Gespeichert: Auswahl erneut vom Backend gelesen.');}
 }catch(error){
  if(error.status===401&&!sessionToken&&target.isConnected){report('Sitzung abgelaufen. Bitte erneut anmelden.');return}
  if(!live())return;
  if(error.status===409){
   try{await refreshTrainResults();if(!live())return;renderTrain(target);await loadTrainEditor(target,date,kind);if(!live())return;
    report('Inzwischen geändert (409). Aktuellen Stand geladen; Auswahl prüfen und ausdrücklich erneut speichern.');
   }catch(refreshError){if(live())report('Konflikt (409); Neuladen fehlgeschlagen: '+refreshError.message)}
  }else{report(saved?'Speichern bestätigt; erneutes Lesen fehlgeschlagen: '+error.message+' Bitte Züge neu öffnen.':'Nicht gespeichert: '+error.message);if(!saved)controls.forEach(control=>{control.disabled=false})}
 }
}
const allianceEventLabels={
 marshall_guard:'Marshall Guard · Allianzübung',
 zombie_siege:'Zombie Siege · Zombiebelagerung',
 desert_storm:'Desert Storm'
};
const allianceEventOutcomeLabels={
 scheduled:'Geplant',completed:'Abgeschlossen',failed:'Nicht geschafft',cancelled:'Abgesagt'
};
// Preserve observations exactly. Unknown levels and wave values must not become zero,
// and an upcoming run must never be mistaken for a successful historical attempt.
export function summarizeAllianceEventRuns(source,type){
 const entries=(Array.isArray(source)?source:[]).filter(x=>x&&x.event_type===type&&
  typeof x.event_date==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(x.event_date))
  .sort((a,b)=>b.event_date.localeCompare(a.event_date)||
    String(b.updated_at||'').localeCompare(String(a.updated_at||'')));
 const historical=entries.filter(x=>x.outcome==='completed'||x.outcome==='failed');
 const completed=entries.filter(x=>x.outcome==='completed');
 const planned=entries.filter(x=>x.outcome==='scheduled');
 const latest=historical[0]||null,previous=historical[1]||null;
 const number=x=>Number.isInteger(x)&&x>=1&&x<=999?x:null;
 const level=number(latest?.level),previousLevel=number(previous?.level);
 const validLevels=completed.map(x=>number(x.level)).filter(x=>x!==null);
 const bestLevel=validLevels.length?Math.max(...validLevels):null;
 const waveValue=x=>Number.isInteger(x)&&x>=0&&x<=999?x:null;
 const waves=type==='zombie_siege'?waveValue(latest?.waves):null;
 return {type,entries,historical,completed,planned,latest,previous,
  level,bestLevel,waves,deltaLevel:level!==null&&previousLevel!==null?level-previousLevel:null,
  confirmedCount:historical.length};
}
function renderEventRuns(target){
 const data=cache.ops,entries=data?.events||[];
 const names=new Map((data?.members||[]).map(m=>[m.id,m.name]));
 const german=officerLanguage(target.ownerDocument)==='de',protocolEvents=data?.protocolEvents||[];
 const attendanceLabel=x=>Number.isInteger(x.attendance)?x.attendance+(german?' Teilnehmer · Offizierseintrag':' participants · officer entry'):(german?'Teilnahme nicht belegt':'Attendance not evidenced');
 const eventRow=x=>'<button type="button" class="native-event-history-row" data-oc-record="'+e(x.id)+'">'+
  '<span><b>'+e(x.event_date)+'</b><small>'+e(allianceEventOutcomeLabels[x.outcome]||'Nicht bestätigt')+'</small></span>'+
  '<span><strong>'+e(x.level??'—')+'</strong><small>Level</small></span>'+
  (x.event_type==='zombie_siege'?'<span><strong>'+e(x.waves??'—')+'</strong><small>Wellen</small></span>':'')+
   '<span class="native-event-history-actor">'+e(names.get(x.lead_id)||'Leitung offen')+'<small>'+e(attendanceLabel(x))+'</small></span></button>';
 const fortressLogs=(data?.fortressFinds||[]).map(item=>{
  let settings={};try{settings=JSON.parse(item.settings_json||'{}')}catch{}
  return {id:'fortress:'+item.id,event:'zombie_fortress_found',game_timestamp:item.begins_at,scheduled_server_time:null,
   level:Number.isInteger(settings.level)?settings.level:null,member_id:null,name:german?'Allianz-Beleg':'Alliance record'};
 });
 const seenLogs=new Set(),logEvents=[...protocolEvents,...fortressLogs].filter(item=>{
  const key=[item.event,item.game_timestamp,item.level??''].join('|');if(seenLogs.has(key))return false;seenLogs.add(key);return true;
 });
 const groups=['zombie_siege','marshall_guard'].map(type=>{
  const data=summarizeAllianceEventRuns(entries,type);
  const last=data.latest,latestLevel=data.level??'—';
  const diff=data.deltaLevel===null?'Noch kein direkter Vergleich':
   data.deltaLevel===0?'Level unverändert':(data.deltaLevel>0?'+':'')+data.deltaLevel+' Level zum vorherigen Durchgang';
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
  const upcoming=data.planned.filter(x=>x.event_date>=today).sort((a,b)=>a.event_date.localeCompare(b.event_date))[0];
  const bars=data.historical.slice(0,7).reverse().filter(x=>Number.isInteger(x.level)&&x.level>0);
  const ceiling=Math.max(1,...bars.map(x=>x.level));
  const logEntries=logEvents.filter(item=>type==='marshall_guard'?['marshall_reserved','marshall_started'].includes(item.event):['zombie_fortress_found','zombie_fortress_planned'].includes(item.event));
  const logStatus={marshall_reserved:german?'Reserviert':'Reserved',marshall_started:german?'Gestartet · kein Abschlussbeleg':'Started · no completion proof',
   zombie_fortress_found:german?'Gefunden · kein Siege-Ergebnis':'Found · not a Siege result',zombie_fortress_planned:german?'Geplant · kein Siege-Ergebnis':'Planned · not a Siege result'};
  const logHtml=logEntries.length?'<details class="native-fold native-event-log"><summary>Allianz-Log · '+logEntries.length+'</summary><div class="native-fold-body native-event-history">'+
   '<p class="native-muted">'+(german?'Quellbeobachtungen, keine automatisch abgeschlossenen Durchgänge.':'Source observations, never automatically completed runs.')+'</p>'+
   logEntries.map(item=>'<div class="native-event-history-row native-event-log-row"><span><b>'+e(item.scheduled_server_time||item.game_timestamp)+'</b><small>'+e(logStatus[item.event]||'Beobachtet')+'</small></span>'+
    '<span><strong>'+e(item.level??'—')+'</strong><small>Level</small></span><span class="native-event-history-actor">'+e(names.get(item.member_id)||item.name)+'<small>'+(german?'Allianz-Log':'Alliance log')+'</small></span></div>').join('')+'</div></details>':'';
  return '<section class="native-event-panel" aria-label="'+e(allianceEventLabels[type])+'">'+
   '<div class="native-event-panel-head"><div><span class="native-kicker">ALLIANZ-EINSATZ</span>'+
   '<h3>'+e(allianceEventLabels[type])+'</h3></div>'+
   '<button type="button" class="native-game-primary" data-native-event-quick="'+type+'">+ Durchgang</button></div>'+
   '<div class="native-event-summary">'+
   (last?'<button type="button" data-oc-record="'+e(last.id)+'">':'<div>')+'<small>Letztes Ergebnis</small><strong>'+e(last?.event_date||'—')+'</strong>'+
    '<span>'+e(last?allianceEventOutcomeLabels[last.outcome]:'Noch nicht dokumentiert')+'</span>'+(last?' ›</button>':'</div>')+
   '<div><small>Letztes Level</small><strong>'+e(latestLevel)+'</strong><span>'+e(diff)+'</span></div>'+
   '<div><small>'+(type==='zombie_siege'?'Letzte Wellen':'Höchstes abgeschlossenes Level')+'</small>'+
   '<strong>'+e(type==='zombie_siege'?data.waves??'—':data.bestLevel??'—')+'</strong>'+
   '<span>'+data.confirmedCount+' dokumentierte Ergebnisse</span></div></div>'+
   (upcoming?'<button type="button" data-oc-record="'+e(upcoming.id)+'" class="native-event-next">Nächster eingetragener Termin: <b>'+e(upcoming.event_date)+'</b> · Level '+e(upcoming.level??'offen')+' ›</button>':
   '<p class="native-muted">Kein zukünftiger Termin eingetragen. Keine automatische Terminprognose.</p>')+
   (bars.length?'<p class="native-muted native-event-trend-label">Dokumentierte Levelversuche · Grau = nicht geschafft</p><div class="native-event-trend" role="img" aria-label="'+e(type==='zombie_siege'?'Zombie Siege':'Marshall Guard')+
     ': aufgezeichnete Level '+bars.map(x=>e(x.event_date)+': '+e(x.level)).join(', ')+'">'+
     bars.map(x=>'<div><span class="native-event-bar '+(x.outcome==='failed'?'native-event-bar--failed':'')+'" style="height:'+Math.round(x.level/ceiling*100)+'%"></span>'+
      '<b>'+e(x.level)+'</b><small>'+e(x.event_date.slice(5))+'</small></div>').join('')+'</div>':
    '<p class="native-muted">Noch keine bestätigten Level für einen Verlauf vorhanden.</p>')+
   '<details class="native-fold"><summary>Alle Durchgänge · '+data.entries.length+'</summary>'+
    '<div class="native-fold-body native-event-history">'+(data.entries.length?data.entries.map(eventRow).join(''):
    '<p class="native-muted">Noch keine erfassten Durchgänge.</p>')+'</div></details>'+logHtml+'</section>';
 }).join('');
 const trainLogs=protocolEvents.filter(item=>item.event==='train_leader_appointed');
 const trainLogHtml=trainLogs.length?'<details class="native-fold native-event-log"><summary>'+(german?'Zug-Ernennungen aus dem Allianz-Log':'Train appointments from the alliance log')+' · '+trainLogs.length+'</summary><div class="native-fold-body native-event-history">'+
  '<p class="native-muted">'+(german?'Nur Ernennungen; keine automatisch abgeschlossenen Fahrten.':'Appointments only; never automatically completed rides.')+'</p>'+
  trainLogs.map(item=>'<div class="native-event-history-row native-event-log-row"><span><b>'+e(item.game_timestamp)+'</b><small>'+e(german?'Zugführer ernannt · keine Fahrtenquittung':'Train leader appointed · no ride receipt')+'</small></span><span class="native-event-history-actor">'+e(names.get(item.member_id)||item.name)+'<small>'+(german?'Allianz-Log':'Alliance log')+'</small></span></div>').join('')+'</div></details>':'';
 const genericLogs=protocolEvents.filter(item=>item.event==='alliance_event_observed');
 const genericLogHtml=genericLogs.length?'<details class="native-fold native-event-log"><summary>'+(german?'Weitere Logbeobachtungen':'Other log observations')+' · '+genericLogs.length+'</summary><div class="native-fold-body native-event-history">'+
  genericLogs.map(item=>'<div class="native-event-history-row native-event-log-row"><span><b>'+e(item.game_timestamp)+'</b><small>'+e(german?'Nicht fachlich klassifiziert · kein Eventabschluss':'Unclassified · no event completion')+'</small></span><span class="native-event-history-actor">'+e(item.source_text||item.name)+'<small>'+(german?'Zwei-OCR-Rohtext':'Two-OCR raw text')+'</small></span></div>').join('')+'</div></details>':'';
 const other=entries.filter(x=>x.event_type==='desert_storm');
 const t=officerCopy(officerLanguage(target.ownerDocument));
 const upcoming=entries.filter(x=>x.outcome==='scheduled'&&x.event_date>=(cache.trains?.today||data.today||berlinTrainToday()))
  .sort((a,b)=>a.event_date.localeCompare(b.event_date))[0];
 const next=upcoming?'<button type="button" class="oc-upcoming" data-oc-record="'+e(upcoming.id)+'"><bdi>'+e(upcoming.event_date)+'</bdi><span>'+e(allianceEventLabels[upcoming.event_type])+' ›</span><small>'+e(names.get(upcoming.lead_id)||t('open'))+'</small></button>':'';
 target.querySelector('#native-records').innerHTML=next+
  renderOperationsCalendar(data,cache.trains||{},{language:officerLanguage(target.ownerDocument),esc:e})+
  '<details class="native-fold oc-insights"><summary>'+t('events')+' · '+t('trend')+'</summary><p class="native-muted">'+(german?'Teilnahme ist ein manueller Offizierseintrag und wird ohne Beleg nicht automatisch ergänzt.':'Attendance is entered manually by an officer and is never inferred without evidence.')+'</p><div id="native-event-insight-body"></div></details>'+
  '<div class="native-event-panels">'+groups+'</div>'+trainLogHtml+genericLogHtml+
  '<details class="native-fold"><summary>Weitere Events · Desert Storm ('+other.length+')</summary>'+
  '<div class="native-fold-body native-event-history">'+(other.length?other.map(eventRow).join(''):
   '<p class="native-muted">Noch keine Desert-Storm-Durchgänge dokumentiert.</p>')+'</div></details>';
 eventInsightsView(target);
}
function updateEventForm(form){
 if(!form||form.dataset.kind!=='events')return;
 const type=form.elements.namedItem('event_type')?.value;
 const waveRow=form.querySelector('[data-event-waves]');
 if(waveRow)waveRow.hidden=type!=='zombie_siege';
 const wave=form.elements.namedItem('waves');if(wave)wave.disabled=type!=='zombie_siege';
 const hint=form.querySelector('[data-event-guidance]');
 if(hint)hint.textContent=type==='zombie_siege'?
  'Schwierigkeit und tatsächlich erreichte Wellen eintragen (im üblichen Modus bis 20). Unbekannt bleibt leer.':
  type==='marshall_guard'?
   'Gewählte Stufe, Teilnahme und Abschluss festhalten. Gesamtschaden und Belohnungsphasen folgen in einer späteren Erweiterung.':
   'Termin, Verantwortliche, Teamstärke und Ergebnis dokumentieren.';
}
function renderRecords(target){
 if(panel==='events'){renderEventRuns(target);return}
 const d=cache.ops,entries=d[panel]||[],names=new Map(d.members.map(m=>[m.id,m.name]));
 const t=officerCopy(officerLanguage(target.ownerDocument));
 const title=x=>panel==='tasks'?x.title:(names.get(x.member_id)||'Unbekannt')+' · '+x.start_date+'–'+x.end_date;
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 const recordRow=x=>'<article class="native-operational-item"><button type="button" data-oc-record="'+e(x.id)+'" aria-haspopup="dialog" data-native-no-translate>'+
  '<strong><bdi>'+e(title(x))+'</bdi> ›</strong><small>'+e(panel==='tasks'?
    [officer?.member_id&&x.assignee_id===officer.member_id?t('own'):names.get(x.assignee_id)||t('open'),
     ['urgent','high','low'].includes(x.priority)?t(x.priority):'',x.status==='blocked'||x.status==='in_progress'?t(x.status):'',x.due_date?t('due')+' '+x.due_date:''].filter(Boolean).join(' · '):
    t('substitute')+' · '+(names.get(x.substitute_id)||t('open')))+'</small></button>'+
  (panel==='tasks'?'<button type="button" class="native-task-check" data-native-task-toggle="'+e(x.id)+'" '+
    'aria-label="'+(x.status==='done'?'Aufgabe wieder öffnen':'Aufgabe als erledigt abhaken')+'">'+
    (x.status==='done'?'↻ Wieder öffnen':'✓ Erledigt')+'</button>':'')+'</article>';
 let markup='';
 if(panel==='tasks'){
  const mine=x=>Number(!!officer?.member_id&&x.assignee_id===officer.member_id);
  const open=entries.filter(x=>x.status!=='done').sort((a,b)=>mine(b)-mine(a)||(a.due_date||'9999').localeCompare(b.due_date||'9999'));
  const done=entries.filter(x=>x.status==='done');
  markup='<section class="native-operation-group"><h3>Offene Aufgaben · '+open.length+'</h3>'+
    (open.length?'<div class="native-list">'+open.map(recordRow).join('')+'</div>':'<p class="native-muted">Alle Aufgaben erledigt.</p>')+'</section>'+
   '<details class="native-fold native-operation-group"><summary>Abgeschlossene Aufgaben · '+done.length+'</summary>'+
    '<div class="native-fold-body native-list">'+(done.length?done.map(recordRow).join(''):'<p class="native-muted">Noch keine erledigten Aufgaben.</p>')+'</div></details>';
 }else{
  const current=entries.filter(x=>x.end_date>=today),past=entries.filter(x=>x.end_date<today);
  markup='<div class="native-operation-group"><h3>Aktuelle Abwesenheiten</h3>'+
    (current.length?'<div class="native-list">'+current.map(recordRow).join('')+'</div>':'<p class="native-muted">Keine laufenden Abwesenheiten.</p>')+'</div>'+
   '<details class="native-fold"><summary>Vergangene Abwesenheiten · '+past.length+'</summary>'+
    '<div class="native-fold-body native-list">'+past.map(recordRow).join('')+'</div></details>';
 }
 target.querySelector('#native-records').innerHTML=markup;
}
function editRecord(target,kind,id){
 const d=cache.ops,record=d[kind].find(x=>x.id===id)||{},select=(name)=>{
  const ranks=kind==='tasks'?['R4','R5']:(name==='substitute_id'||name==='lead_id')?['R3','R4','R5']:null;
  return options(ranks?d.members.filter(m=>ranks.includes(m.rank)):d.members,record[name]||'');
 };
 const fields={
  tasks:'<label>Aufgabe<input name="title" minlength="3" maxlength="160" required></label><label>Zuständig<select name="assignee_id">'+select('assignee_id')+'</select></label><label>Ersatz<select name="substitute_id">'+select('substitute_id')+'</select></label><label>Frist<input type="date" name="due_date"></label><label>Priorität<select name="priority"><option>normal</option><option>high</option><option>urgent</option><option>low</option></select></label><label>Status<select name="status"><option value="open">Offen</option><option value="in_progress">In Arbeit</option><option value="blocked">Blockiert</option><option value="done">Erledigt</option></select></label><label>Notiz<textarea name="description" maxlength="1000"></textarea></label>',
  absences:'<label>Abwesend<select name="member_id" required>'+select('member_id')+'</select></label><label>Ersatz<select name="substitute_id">'+select('substitute_id')+'</select></label><label>Beginn<input name="start_date" type="date" required></label><label>Ende<input name="end_date" type="date" required></label><label>Notiz<input name="note" maxlength="300"></label>',
  events:'<label>Event<select name="event_type"><option value="marshall_guard">Marshall Guard / Allianzübung</option><option value="zombie_siege">Zombie Siege</option><option value="desert_storm">Desert Storm</option></select></label><label>Datum<input name="event_date" type="date" required></label><label>Schwierigkeit / Level<input name="level" type="number" min="1" max="999" placeholder="Nur bestätigen, wenn bekannt"></label><label data-event-waves>Erreichte Wellen<input name="waves" type="number" min="0" max="999" placeholder="Tatsächlich erreichte Welle"></label><label>Verantwortlich<select name="lead_id">'+select('lead_id')+'</select></label><label>Ersatz<select name="substitute_id">'+select('substitute_id')+'</select></label><label>Teilnehmer (Anzahl)<input name="attendance" type="number" min="0" max="100" placeholder="Falls belegt"></label><label>Ergebnis<select name="outcome"><option value="scheduled">Geplant</option><option value="completed">Abgeschlossen</option><option value="failed">Nicht geschafft</option><option value="cancelled">Abgesagt</option></select></label><label>Notizen<input name="notes" maxlength="500" placeholder="Optional: Kampfbericht / Schwierigkeiten"></label><p class="native-form-help" data-event-guidance></p>'
 };
 const host=target.querySelector('#native-form');host.innerHTML='<form class="native-form" id="native-record-save" data-kind="'+kind+'" data-id="'+e(record.id||'')+'">'+fields[kind]+'<button type="submit">Speichern</button>'+
  (record.id?'<button type="button" class="native-danger-action" data-native-record-delete="'+e(record.id)+'" data-kind="'+kind+'">Eintrag löschen</button>':'')+
  '<button type="button" data-oc-cancel-record>'+officerCopy(officerLanguage(target.ownerDocument))('cancel')+'</button>'+
  '<button type="button" data-native-form-reload hidden>Aktuellen Stand laden</button><p id="native-form-message" role="status"></p></form>';
 const form=host.firstElementChild;
 form.querySelector('[data-oc-cancel-record]').addEventListener('click',()=>{
  host.replaceChildren();delete cache.detailEditor;
  const control=id&&[...target.querySelectorAll('[data-oc-record]')].find(b=>b.dataset.ocRecord===id);
  if(control)showOfficerDetail(target,{kind:'record',area:kind,id});else target.querySelector('[data-native-new]')?.focus();
 });
 for(const [key,value] of Object.entries(record)){if(form.elements.namedItem(key))form.elements.namedItem(key).value=value??''}
 if(kind==='events'&&!record.event_date)form.elements.namedItem('event_date').value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
 if(kind==='events')updateEventForm(form);
 form.tabIndex=-1;revealOfficerItem(form);
}
async function saveForm(mount,form){
 if(form.dataset.kind==='train'&&(form.querySelector('[type=submit]')?.disabled||form.dataset.conflict==='1'))return;
 const kind=form.dataset.kind;const body={};for(const [k,v] of new FormData(form))body[k]=v===''?(kind==='train'&&['note','driver_name'].includes(k)?'':null):['level','waves','attendance'].includes(k)?Number(v):v;
 if(form.dataset.id)body.id=form.dataset.id;
 const action=kind==='train'?'train-assignments':'operations/'+kind;
 if(kind==='train'){
  const slot=Number(form.dataset.slot||1);
  if(cache.trains.train_slots===2&&body.date>='2026-12-09')body.slot=slot;
  const item=cache.trains.history.find(x=>x.date===body.date&&(x.slot||1)===slot);
  if(body.slot&&!form.dataset.repairDate&&(!body.member_id||!window.confirm('Train '+slot+' · '+body.date+' · '+body.status+' – Zuordnung speichern?')))return;
  if(form.dataset.repairDate){
   const member=(cache.trains.members||[]).find(x=>x.id===body.member_id);
   const reason=form.querySelector('[data-native-repair-reason]')?.value.trim()||'';
   const note=[item?.note,reason].filter(Boolean).join(' | ');
   const previous=form.dataset.previousDriver;
   const validOwner=previous?item?.linked&&item.member_id===previous&&body.member_id!==previous&&item.source!=='operator_attested_protocol':
    item?.linked===false&&!item.member_id&&!item.former_archive;
   if(body.date!==form.dataset.repairDate||item?.status!=='completed'||!validOwner||
    !Number.isSafeInteger(item.revision)||item.revision<0||
    body.status!=='completed'||!member||['former','archived'].includes(member.status)||
    ['former','archived'].includes(member.lifecycle)||!['R2','R3','R4','R5'].includes(member.rank)||
    reason.length<8||note.length>300){
    form.querySelector('#native-form-message').textContent='Bitte aktives Mitglied, Datum und Prüfnotiz für diese historische Fahrt bestätigen.';
    return;
   }
   body.note=note;
   if(!window.confirm('Historische Fahrt vom '+body.date+' nach Originalbeleg dem ausgewählten Mitglied zuordnen?'))return;
  }
  body.expected_revision=item?.revision||0;
 }
 const submit=form.querySelector('[type=submit]');submit.disabled=true;
 try{
  const receipt=await request('/api/'+action,{method:'POST',body});
  if(kind==='train'&&cache.trains?.train_slots===2){
   const slot=body.slot||1,revision=body.expected_revision+1,tc=trainCopy(officerLanguage(mount.ownerDocument));
   if(!form.isConnected||panel!=='train')return;
   if(!receipt?.ok||receipt.date!==body.date||(receipt.slot||1)!==slot||receipt.revision!==revision||
      receipt.member_id!==(body.member_id||null)||receipt.status!==body.status)throw Error(tc('unverifiedWrite'));
   const fresh=await request('/api/train-manager?fresh=1');
   const found=fresh.history?.filter(x=>x.date===body.date&&(x.slot||1)===slot);
   if(found?.length!==1||found[0].revision!==revision||found[0].member_id!==(body.member_id||null)||
      found[0].assignment_status!==body.status||form.dataset.repairDate&&(!found[0].linked||found[0].status!=='completed'))throw Error(tc('unverifiedWrite'));
   await formerArchiveFromTrain(fresh,cache.diceMembers);
   if(!form.isConnected||panel!=='train')return;
   const state=cache.trainSheet;
   cache.trains=fresh;cache.trainVersion=(cache.trainVersion||0)+1;
   state.notice=tc('verifiedWrite');state.screen.layer=null;state.selectedMemberId=null;
   refreshTrainModel(state);renderTrain(mount.querySelector('#native-admin-content'));
   return;
  }
  // Keep the officer on the same person's record after saving their absence.
  const profileId=kind==='absences'?form.dataset.profileId:null;
  if(profileId){
   cache.ops=await request('/api/operations');
   await view(mount);
   await showPerson(mount.querySelector('#native-admin-content'),profileId);
  }else{
   if(kind==='train'&&cache.trainSheet){cache.trainSheet.selectedMemberId=null;cache.trainSheet.model=null;}
   await view(mount);
   if(kind==='train'&&body.slot){
    const row=cache.trains?.history?.find(x=>x.date===body.date&&x.slot===body.slot);
    const status=mount.querySelector('[data-native-train-status]');
    if(status)status.textContent='Train '+body.slot+' · '+body.date+' · '+(row?.member_id===body.member_id&&row.revision===body.expected_revision+1&&row.assignment_status===body.status?'Gespeichert und geprüft.':'Speicherstand unklar. Bitte neu laden.');
   }
  }
 }catch(err){
  if(kind==='train'&&cache.trains?.train_slots===2){
   const t=trainCopy(officerLanguage(mount.ownerDocument));
   form.querySelector('#native-form-message').textContent=t(err.status===403?'readOnly':err.status===409?'changedElsewhere':'unverifiedWrite');
   form.dataset.conflict='1';form.querySelector('[data-native-form-reload]').hidden=false;return;
  }
  const conflict=err.status===409;
  form.querySelector('#native-form-message').textContent=conflict?
   'Dieser Eintrag wurde inzwischen geändert. Deine Eingaben bleiben erhalten. Bitte vor erneutem Speichern neu laden.':
   'Nicht gespeichert: '+err.message;
  if(conflict){form.dataset.conflict='1';form.querySelector('[data-native-form-reload]').hidden=false}
  else submit.disabled=false;
 }
}
// Read-only comparison: a person missing from a list is NOT a departure.
export function membershipWatchSummary(data){
 const list=Array.isArray(data?.candidates)?data.candidates:[];
 return {count:list.length,both:list.filter(x=>x.priority==='cross_source').length,
  profile:list.filter(x=>x.missing_profile).length,vs:list.filter(x=>x.missing_vs).length};
}
function renderMembershipWatch(target){
 const data=cache.watch||{},host=target.querySelector('#native-watch-list');if(!host)return;
 const count=membershipWatchSummary(data),list=data.candidates||[];
 const policy=cache.archiveEligibility;
 const de=officerLanguage(target.ownerDocument)==='de';
 const autoArchiveHint='<p class="native-evidence-note"><strong>'+(de?'Mitgliederstatus nach gepr\u00fcftem Bestand:':'Membership based on a verified roster:')+'</strong> '+
  (de?'Automatische \u00c4nderungen erfordern einen vollst\u00e4ndigen aktuellen Mitgliederbestand und best\u00e4tigte Identit\u00e4ten. Null VS, Kills oder Spenden beweisen keinen Austritt. R4/R5 k\u00f6nnen einen pers\u00f6nlich gepr\u00fcften Austritt mit Quelle, Grund und ausdr\u00fccklicher Best\u00e4tigung manuell archivieren.':
   'Automatic changes require a verified complete current member roster and confirmed identities. Zero VS, kills or donations never prove departure. R4/R5 may manually archive a witnessed departure with a checked source, reason and explicit confirmation.')+
  (policy?.ready?' '+(policy.candidates?.length||0)+(de?' best\u00e4tigte Bestandskandidaten.':' confirmed roster candidates.'):(de?' Automatischer Bestandsabgleich wartet auf vollst\u00e4ndige Nachweise.':' Automatic reconciliation awaits complete evidence.'))+'</p>';
 const snapshotInfo=(data.profile?.current?.captured_at?'Stärke '+data.profile.current.captured_at.slice(0,10):'Stärke ohne Vergleich')+
  ' · '+(data.vs?.current?.week?'VS '+data.vs.current.week:'VS ohne Vergleich');
 host.innerHTML='<p class="native-muted">'+e(snapshotInfo)+' · Quellen sind unterschiedlich vollständig</p>'+autoArchiveHint+
  cards([['Prüfkandidaten',count.count],['In beiden Listen fehlend',count.both],
   ['Im Stärke-Snapshot fehlend',count.profile],['In VS-Liste fehlend',count.vs]])+
  '<p class="native-evidence-note"><strong>Kein automatischer Austritt:</strong> Fehlt ein Spieler auf einem Screenshot, bleibt er aktiv. Bei fehlenden Daten ist keine Blacklist zulässig. Status und Blacklist werden ausschließlich manuell in der Spielerakte geändert.</p>'+
  (data.state==='insufficient_history'?
   '<p class="native-muted">Für einen verlässlichen Vergleich benötigen wir mindestens zwei vollständige Profil-Aufnahmen oder zwei abgeschlossene VS-Wochen.</p>':
   list.length?'<div class="native-list native-watch-candidates">'+list.map(m=>
    '<article class="native-watch-item"><div><span class="native-status">'+e(m.priority==='cross_source'?'Zwei Quellen':'Prüfen')+'</span>'+
    '<h3>'+e(m.name)+' <small>'+e(m.rank)+'</small></h3>'+
    '<p>'+e(m.missing_profile?'Neue Stärke-Aufnahme: nicht enthalten':'Stärke-Aufnahme: keine neue Abweichung')+'</p>'+
    '<p>'+e(m.missing_vs?'Neue VS-Aufnahme: nicht enthalten':'VS-Aufnahme: keine neue Abweichung')+'</p>'+
    '<small>Zuletzt gesehen: '+e(m.last_seen||'Unbekannt')+(m.blacklisted?' · Bereits manuell gesperrt':'')+'</small></div>'+
    '<div class="native-row"><button type="button" data-native-watch-person="'+e(m.id)+'">Spielerakte prüfen</button>'+
    (canManageSite()||!['R4','R5'].includes(m.rank)?'<button type="button" data-native-watch-archive="'+e(m.id)+'">Austritt erfassen</button>':'')+
    '</div></article>'
   ).join('')+'</div>':
   '<p class="native-muted">In den aktuell vergleichbaren Aufnahmen sind keine fehlenden Spieler aufgefallen. Das ist kein vollständiger Anwesenheitsnachweis.</p>');
}
const diplomacyLabels={
 stance:{ally:'Verbündet',nap:'Nichtangriff',neutral:'Neutral',hostile:'Konflikt',unknown:'Ungeklärt'},
 war_support:{assist:'Wir helfen',none:'Keine Kriegshilfe',oppose:'Gegenseite',unknown:'Ungeklärt'},
 attack_policy:{no_attack:'Nicht angreifen',defend_only:'Nur verteidigen',open:'Keine Absprache',unknown:'Ungeklärt'},
 verification:{confirmed:'Bestätigt',unconfirmed:'Unbestätigt',outdated:'Veraltet'}
};
const choices=(values,selected)=>Object.entries(values).map(([key,label])=>
 '<option value="'+e(key)+'" '+(key===selected?'selected':'')+'>'+e(label)+'</option>').join('');
function renderDiplomacy(target,term=''){
 const host=target.querySelector('#native-diplomacy-list');if(!host)return;
 const all=cache.diplomacy?.relations||[];
 const list=all.filter(x=>(x.tag+' '+x.name+' '+x.server).toLowerCase().includes(term.toLowerCase()));
 host.innerHTML='<p class="native-muted">'+list.length+' von '+all.length+' Allianzen. Alle Vereinbarungen beruhen auf manuellen Offiziersnotizen.</p>'+
  (list.length?'<div class="native-diplomacy-cards">'+list.map(x=>
    '<button type="button" class="native-diplomacy-card" data-native-diplomacy-edit="'+e(x.id)+'">'+
    '<span class="native-diplomacy-tag">'+e(x.tag)+'</span><span class="native-diplomacy-details"><strong>'+e(x.name)+'</strong>'+
    '<small>Server '+e(x.server)+' · '+e(diplomacyLabels.stance[x.stance]||'Ungeklärt')+
     (x.active?'':' · Historisch')+'</small>'+
    '<span>'+e(diplomacyLabels.war_support[x.war_support]||'Ungeklärt')+
     ' · '+e(diplomacyLabels.attack_policy[x.attack_policy]||'Ungeklärt')+'</span>'+
    '<small>'+e(diplomacyLabels.verification[x.verification]||'Unbestätigt')+
     ' · zuletzt '+e(formatOfficerTime(x.updated_at))+'</small></span>'+
    '<span class="native-diplomacy-chevron" aria-hidden="true">›</span></button>'
   ).join('')+'</div>':
   '<p class="native-muted">Noch keine Allianz eingetragen oder keine Suchtreffer.</p>');
}
function editDiplomacy(target,id=''){
 const record=(cache.diplomacy?.relations||[]).find(x=>x.id===id)||{};
 const host=target.querySelector('#native-diplomacy-form');if(!host)return;
 host.innerHTML='<form id="native-diplomacy-save" class="native-form native-diplomacy-form" data-id="'+e(record.id||'')+
  '" data-revision="'+e(record.revision||'')+'">'+
  '<div class="native-form-heading"><h3>'+(id?'Allianzvereinbarung bearbeiten':'Allianz notieren')+'</h3>'+
  '<button type="button" data-native-diplomacy-cancel aria-label="Editor schließen">Schließen</button></div>'+
  '<p class="native-form-help">Internes Offiziersbuch. Eine Notiz begründet keine automatische Ingame-Unterstützung oder Angriffssperre.</p>'+
  '<label>Server<input type="number" name="server" inputmode="numeric" min="1" max="99999" required value="'+e(record.server??2261)+'" '+(id?'readonly':'')+'></label>'+
  '<label>Allianz-Tag<input name="tag" maxlength="12" minlength="2" pattern="[A-Za-z0-9]{2,12}" autocapitalize="characters" required value="'+e(record.tag||'')+'" '+(id?'readonly':'')+'></label>'+
  '<label>Allianzname<input name="name" maxlength="120" minlength="2" required value="'+e(record.name||'')+'"></label>'+
  '<label>Verhältnis<select name="stance">'+choices(diplomacyLabels.stance,record.stance||'unknown')+'</select></label>'+
  '<label>Unterstützung im Krieg<select name="war_support">'+choices(diplomacyLabels.war_support,record.war_support||'unknown')+'</select></label>'+
  '<label>Angriffsregel<select name="attack_policy">'+choices(diplomacyLabels.attack_policy,record.attack_policy||'unknown')+'</select></label>'+
  '<label>Informationsstand<select name="verification">'+choices(diplomacyLabels.verification,record.verification||'unconfirmed')+'</select></label>'+
  '<label class="native-check"><input type="checkbox" name="active" '+(record.active===0?'':'checked')+'>Aktuelle Beziehung (sonst historisch)</label>'+
  '<label class="native-diplomacy-wide">Interne Notiz<textarea name="notes" maxlength="1200" rows="3" placeholder="Wer hat was zugesagt? Was gilt bei Krieg / Schild / Stadtbesetzung?">'+e(record.notes||'')+'</textarea></label>'+
  '<label class="native-diplomacy-wide">Warum ändern wir die Vereinbarung?<textarea name="reason" rows="2" required minlength="8" maxlength="500" placeholder="Pflichtangabe für das Änderungsprotokoll"></textarea></label>'+
  '<button type="submit" class="native-game-primary">Vereinbarung protokolliert speichern</button>'+
  '<button type="button" data-native-diplomacy-reload hidden>Aktuellen Stand laden</button>'+
  '<p id="native-diplomacy-message" role="status"></p></form>';
 host.scrollIntoView({behavior:'smooth',block:'nearest'});
 const focus=host.querySelector(id?'[name=stance]':'[name=tag]');focus?.focus({preventScroll:true});
}

/** Unified former-members list. Private train-only records keep their original
 * name and rides, without receiving member IDs or synthetic player fields. */
export function mergeFormerMemberRows(members=[],historical=[]){
 return [
  ...members.map(value=>({kind:'member',value})),
  ...historical.map(value=>({kind:'train',value}))
 ].sort((a,b)=>String(a.value.name||'').localeCompare(String(b.value.name||''),'de',{sensitivity:'base'})||
  (a.kind==='member'?-1:1));
}
/** Read-only archive entries supplied by the PRIVATE worker, not guesses from unlinked names. */
export function historicalFormerRegistryEntries(entries=[],registered=[]){
 const normalized=s=>String(s||'').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/gu,'').trim().toLocaleLowerCase('en-US');
 const existing=new Set(registered.map(x=>normalized(x.name)));
 if(!Array.isArray(entries))return [];
 return entries.filter(x=>x?.source==='historical_train'&&typeof x.name==='string'&&
  Number.isSafeInteger(x.ride_count)&&x.ride_count>0&&Array.isArray(x.dates)&&
  !existing.has(normalized(x.name)))
  .map(x=>({name:x.name,ride_count:x.ride_count,dates:[...new Set(x.dates.filter(d=>/^20\d{2}-\d{2}-\d{2}$/.test(d)))].sort().reverse(),source:'historical_train'}))
  .sort((a,b)=>a.name.localeCompare(b.name,'de'));
}
 function renderRegistry(target,query){
 const historical=historicalFormerRegistryEntries(cache.archivedTrains?.archivedFormerTrainDrivers||[],cache.registry.members);
 const lang=officerLanguage(target.ownerDocument);
 const trans=key=>e(translateOfficerText(key,lang));
 const queryText=String(query||'').toLocaleLowerCase('de-DE');
 const visibleHistorical=['former','all'].includes(registryFilter)?
  historical.filter(x=>x.name.toLocaleLowerCase('de-DE').includes(queryText)):[];
 const list=cache.registry.members.filter(x=>(registryFilter==='blacklist'?Boolean(x.blacklisted):
  registryFilter==='all'||x.lifecycle===registryFilter)&&
  (x.name+' '+x.rank+' '+x.lifecycle+' '+(x.blacklisted?'blacklist':'')).toLowerCase().includes(queryText));
 // One shared list ordered by member name: regular profiles and historical train
 // sources are peers in the archive view, never split into subsections.
 const combined=mergeFormerMemberRows(list,visibleHistorical);
 const rows=combined.slice(0,pageLimit).map(entry=>entry.kind==='member'?
  '<button type="button" data-registry-edit="'+e(entry.value.id)+'"><strong>'+e(entry.value.name)+' · '+e(entry.value.rank)+'</strong>'+
   '<small>'+e(entry.value.lifecycle)+(entry.value.blacklisted?' · BLACKLIST':'')+' · zuletzt '+e(entry.value.last_seen||'?')+'</small></button>':
  '<div class="native-archive-row native-registry-archive-row"><strong>'+e(entry.value.name)+'</strong>'+
   '<small>'+trans('Zugfahrt')+' · '+entry.value.ride_count+'×'+
   (entry.value.dates.length?' · '+e(entry.value.dates.join(', ')):'')+'</small></div>'
 ).join('');
 target.querySelector('#registry-list').innerHTML=
  '<p class="native-muted">'+(visibleHistorical.length?(combined.length+' '+trans('Ergebnisse')):
   (list.length+' Ergebnisse. Archiv und Blacklist werden nur manuell geändert.'))+'</p>'+
  '<div class="native-list">'+rows+'</div>'+
  (combined.length>pageLimit?'<button type="button" data-native-more="registry">Weitere Spieler</button>':'');
}
function createMemberForm(target){
 const host=target.querySelector('#registry-form');if(!host)return;
 const ranks=canManageSite()?['R1','R2','R3','R4','R5']:['R1','R2','R3'];
 host.innerHTML='<form id="native-member-create-save" class="native-form"><h3>Mitglied manuell anlegen</h3>'+
  '<p class="native-muted">Nur die bestätigte Identität wird angelegt. Keine Power-, Kills-, Spenden- oder VS-Werte werden erfunden.</p>'+
  '<label>Ingame-Spielername<input name="name" maxlength="80" minlength="2" required autocomplete="off"></label>'+
  '<label>Rang<select name="rank">'+ranks.map(r=>'<option>'+r+'</option>').join('')+'</select></label>'+
  '<label>Warum manuell anlegen?<input name="reason" required minlength="8" maxlength="500" placeholder="Begründung für das Admin-Protokoll"></label>'+
  '<button type="submit" class="native-game-primary">Mitglied protokolliert anlegen</button><p role="status" id="native-member-create-message"></p></form>';
 host.querySelector('[name=name]').focus();
}
// The session exposes the signed-in name and rank, never a guessed member id.
// Server authorization is authoritative. Protect self and owner again at submit.
function isOwnAccount(account){
 return !!officer&&account?.ingame_name===officer.name&&account?.role===officer.role;
}
function changeOther(account){
 return !!(canManageSite()&&account?.enabled&&account.ingame_name!==officer?.name&&!account.is_site_owner);
}
function accessCandidates(account=null){
 const accounts=cache.access?.accounts||[];
 return (cache.registry?.members||[]).filter(m=>m.lifecycle==='active'&&!m.blacklisted&&
  (account?m.rank===account.role:['R4','R5'].includes(m.rank))&&
  !accounts.some(a=>a.member_id===m.id||(!account&&a.ingame_name?.toLowerCase()===m.name?.toLowerCase())));
}
function renderAccess(target){
 const t=officerCopy(officerLanguage(target.ownerDocument)),managed=canManageSite(),accounts=cache.access.accounts;
 const current=accounts.find(isOwnAccount);
 const active=accounts.filter(x=>x.enabled);
 const awaiting=active.filter(x=>!x.member_id);
 const details=x=>`<details class="native-access-account">
  <summary><span data-native-no-translate><bdi>${e(x.ingame_name)}</bdi> · ${e(x.role)}</span>
  <small>${!x.enabled?t('disabled'):x.member_id?t('linked'):t('personUnknown')}</small></summary>
  ${x.is_site_owner?'<strong data-native-no-translate>'+t('owner')+'</strong>':''}
  ${x.member_id?'<button type="button" class="oc-action-link" data-native-member="'+e(x.member_id)+'">'+t('profile')+' ›</button>':''}
  ${x.created_at||x.last_used_at?'<p>'+t('history')+' · '+e(formatOfficerTime(x.created_at))+' → '+e(formatOfficerTime(x.last_used_at))+'</p>':''}
  <div class="native-row">
   ${managed&&x.enabled&&!x.member_id&&cache.registry?'<button type="button" data-native-access-link="'+e(x.id)+'">Spieler zuordnen</button>':''}
   ${changeOther(x)?'<button type="button" data-native-access-disable="'+e(x.id)+'">Zugang deaktivieren</button>':''}
  </div></details>`;
 target.innerHTML=`<section class="oc-access"><h2 data-native-no-translate>${t('account')}</h2>
  <p data-native-no-translate><bdi>${e(officer.name)}</bdi> · ${e(officer.role)}${officer.siteOwner?' · '+t('owner'):''}</p>
  <div class="native-row"><button type="button" class="native-game-primary" data-native-access-mode="self">Eigenen Code ändern</button>
   ${current?.member_id?'<button type="button" data-native-member="'+e(current.member_id)+'">'+t('profile')+'</button>':''}</div>
  <div id="native-access-form"></div><div id="native-access-result" role="status"></div>
  <p class="native-muted">Nur R4 und R5 können sich anmelden. Codes werden nur einmal gezeigt und nie dauerhaft angezeigt. Bei Änderungen werden bisherige Sitzungen ungültig.</p>
  ${!managed?'':`<h3>Offizierszugänge</h3>
   ${cache.registry?'':'<p role="status">'+t('registry')+' · '+t('unavailable')+'</p>'}
   <div class="native-row">${cache.registry?'<button type="button" data-native-access-mode="issue">Neuen Admin hinzufügen</button>':''}
    ${accounts.some(changeOther)?'<button type="button" data-native-access-mode="reset">Code eines Admins zurücksetzen</button>':''}</div>
   <p data-native-no-translate>${t('active')} · ${active.length}</p>
   ${awaiting.length?`<p class="native-evidence-note" role="status" data-native-no-translate>${awaiting.length} ${t(awaiting.length===1?'personUnknown':'unlinkedOfficers')}</p>`:''}
   <div class="native-list">${[...accounts].sort((a,b)=>Number(awaiting.includes(b))-Number(awaiting.includes(a))).map(details).join('')}</div>`}
 </section>`;
}
function accessForm(target,mode,accountId=''){
 if(panel!=='access'||!['self','issue','reset','link','disable'].includes(mode)||(mode!=='self'&&!canManageSite()))return;
 if(target.querySelector('#native-access-save [type=submit]:disabled'))return;
 target.querySelector('#native-access-result')?.replaceChildren();
 const host=target.querySelector('#native-access-form');if(!host)return;
 const t=officerCopy(officerLanguage(host.ownerDocument));
 if(['link','disable'].includes(mode)){
  if(!canManageSite())return;
  const account=(cache.access?.accounts||[]).find(a=>a.id===accountId&&a.enabled);
  if(!account||mode==='disable'&&!changeOther(account)||mode==='link'&&(account.member_id||!cache.registry))return;
  const eligible=accessCandidates(account);
  host.innerHTML='<form id="native-access-save" class="native-form" data-mode="'+e(mode)+'" data-officer-id="'+e(account.id)+'"><h3>'+e(account.ingame_name)+' · '+e(account.role)+'</h3>'+
   '<p class="native-muted">'+(mode==='link'?t('identity')+' · '+t('active')+' · '+e(account.role):
   'Zugang deaktivieren und alle laufenden Sitzungen beenden. Das Spielerprofil und seine historischen Werte bleiben erhalten.')+'</p>'+
   (mode==='link'?'<label>Bestätigtes Mitglied auswählen<select name="member_id" required><option value="">Bitte wählen</option>'+eligible.map(m=>'<option value="'+e(m.id)+'">'+e(m.name)+' · '+e(m.rank)+'</option>').join('')+'</select></label>':'')+
   '<label>Begründung für Audit-Protokoll<input name="reason" required minlength="8" maxlength="500" placeholder="Identität bestätigt / Zugang nicht mehr berechtigt"></label>'+
   '<button type="submit" class="native-game-primary">'+(mode==='link'?'Zuordnung verbindlich speichern':'Zugang sicher deaktivieren')+'</button>'+
   '<p id="native-access-message" role="status"></p></form>';
  host.querySelector('[name=reason]')?.focus();return;
 }
 const reason='<label>Grund (Audit-Log)<input name="reason" required minlength="8" maxlength="500" placeholder="Warum wird der Zugang verändert?"></label>';
 const accountChoices=(cache.access?.accounts||[]).filter(changeOther);
 const eligible=accessCandidates();
 const self=mode==='self',issue=mode==='issue';
 host.innerHTML='<form id="native-access-save" class="native-form" data-mode="'+e(mode)+'"><h3>'+
  (self?'Eigenen Code ändern':issue?'Neuen Admin-Zugang erstellen':'Vergessenen Code zurücksetzen')+'</h3>'+
  '<p class="native-muted">'+(self?'Der aktuelle Code muss bestätigt werden.':'R5 / '+t('owner')+' · '+t('access')+'.')+
  ' Der neue zufällige Zugangscode erscheint genau einmal; alle bisherigen Sitzungen des betroffenen Offiziers werden beendet.</p>'+
  (self?'<label>Aktueller Zugangscode<input type="password" name="current_code" required autocomplete="off"></label>':
  '<label>'+(issue?'R4/R5-Mitglied':'Offizier')+' auswählen<select name="'+(issue?'member_id':'officer_id')+'" required><option value="">Bitte auswählen</option>'+
  (issue?eligible.map(m=>'<option value="'+e(m.id)+'">'+e(m.name)+' · '+e(m.rank)+'</option>'):
   accountChoices.map(a=>'<option value="'+e(a.id)+'">'+e(a.ingame_name)+' · '+e(a.role)+'</option>')).join('')+'</select></label>')+
  reason+'<button type="submit" class="native-game-primary">'+(self?'Neuen persönlichen Code erzeugen':issue?'Zugang erstellen':'Code zurücksetzen')+
  '</button><p role="status" id="native-access-message"></p></form>';
}
function editRegistry(target,id){
 const m=cache.registry.members.find(x=>x.id===id);if(!m)return;
 const host=target.querySelector('#registry-form');
 if(!canManageSite()&&['R4','R5'].includes(m.rank)){
  host.innerHTML='<p class="native-evidence-note">Offiziersrang, Archiv und Blacklist dieses Mitglieds dürfen nur durch R5 geändert werden.</p>';
  return;
 }
 const ranks=canManageSite()?['R1','R2','R3','R4','R5']:['R1','R2','R3'];
 host.innerHTML='<form id="registry-save" class="native-form" data-id="'+e(id)+'" data-revision="'+e(m.revision)+'" data-lifecycle="'+e(m.lifecycle)+'"><h3>'+e(m.name)+' verwalten</h3>'+
  '<label>Verwalteter Rang<select name="rank" required>'+(!m.rank?'<option value="" selected disabled>Rang verifizieren</option>':'')+ranks.map(x=>'<option '+(m.rank===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>'+
  '<label>Status<select name="lifecycle" required>'+(m.lifecycle==='unverified'?'<option value="" selected disabled>Identität / Status verifizieren</option>':'')+'<option value="active" '+(m.lifecycle==='active'?'selected':'')+'>Aktiv</option><option value="former" '+(m.lifecycle==='former'?'selected':'')+'>Ehemalig / Archiv</option></select></label>'+
  '<div class="native-row"><button type="button" data-native-registry-quick="archive">Austritt erfassen / Archivierung vorbereiten</button><button type="button" data-native-registry-quick="blacklist">Blacklist vormerken</button><button type="button" data-native-registry-quick="active">Aktiv vormerken</button></div>'+
  '<fieldset><legend>Manuell best\u00e4tigter Austritt / R\u00fcckkehr</legend><label>Austrittsart<select name="departure_event"><option value="">Bitte ausw\u00e4hlen</option><option value="left">Selbst verlassen</option><option value="removed">Entfernt</option><option value="kicked">Gekickt</option></select></label><label>Gepr\u00fcfte Quelle<input name="departure_source" minlength="8" maxlength="500" placeholder="Allianzprotokoll / Datum / genauer Beleg"></label><label><input type="checkbox" name="source_checked"> Quelle pers\u00f6nlich gepr\u00fcft</label><label><input type="checkbox" name="departure_confirmed"> Austritt oder R\u00fcckkehr dieser Person ausdr\u00fccklich best\u00e4tigen</label><p>Nullwerte und fehlende VS-Werte sind kein Austrittsbeleg. Die bestehende Mitglieder-ID und Historie bleiben erhalten.</p></fieldset>'+
  '<label class="native-check"><input type="checkbox" name="blacklisted" '+(m.blacklisted?'checked':'')+'>Manuelle Blacklist</label>'+
  '<label>Begründung<input name="reason" required minlength="8" maxlength="500" value="'+e(m.reason)+'" placeholder="Für jede Änderung erforderlich (mindestens 8 Zeichen)"></label>'+
  '<button type="submit">Änderung protokolliert speichern</button><button type="button" data-registry-reload hidden>Aktuellen Stand laden (Eingaben verwerfen)</button><button type="button" data-registry-recheck hidden>Speicherstatus erneut prüfen (nur lesen)</button><p id="native-form-message" role="status"></p></form>';
 if(registryCompletions.has(id))registryPendingForm(host.querySelector('form'),registryCompletions.get(id));
 host.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function registryPendingForm(form,completion){
 form.querySelectorAll('input,select,button').forEach(control=>{control.disabled=true});
 const retry=form.querySelector('[data-registry-recheck]');retry.hidden=false;retry.disabled=completion.busy;
 form.querySelector('#native-form-message').textContent=completion.confirmed?
  'Speichern serverseitig bestätigt; unabhängige Lesebestätigung steht aus. Bitte nur den Speicherstatus erneut prüfen.':
  'Speicherstatus ungewiss. Bitte nur den Speicherstatus erneut prüfen; nicht erneut speichern.';
}
function prepareRegistryDeparture(form){
 form.elements.namedItem('lifecycle').value='former';
 form.querySelector('#native-form-message').textContent='Archivierung vorbereitet. Austrittsart, geprüfte Originalquelle und Grund angeben, beide Bestätigungen setzen und anschließend speichern.';
 form.elements.namedItem('departure_event').focus();
}
async function saveRegistry(form,target,recheck=false){
 const id=form.dataset.id,generation=sessionGeneration;
 const live=()=>{
  if(generation!==sessionGeneration)return false;
  if(!form.isConnected){
   const current=target.ownerDocument.querySelector('#registry-save');
   if(current?.dataset.id===id){form=current;target=current.closest('#native-admin-content');message=current.querySelector('#native-form-message')}
  }
  return target?.isConnected&&form.isConnected;
 };
 let completion=registryCompletions.get(id);
 let message=form.querySelector('#native-form-message');
 if(completion&&!recheck)return;
 if(completion?.busy||form.dataset.conflict==='1')return;
 if(!['R4','R5'].includes(officer?.role)&&!canManageSite()){message.textContent='Nur R4/R5 oder die Website-Eigentümerin dürfen Mitglieder verwalten.';return}
 if(!completion){
  if(recheck||form.querySelector('[type=submit]').disabled)return;
  const payload={member_id:id,revision:form.dataset.revision,rank:form.elements.namedItem('rank').value,lifecycle:form.elements.namedItem('lifecycle').value,blacklisted:form.elements.namedItem('blacklisted').checked,reason:form.elements.namedItem('reason').value.trim()};
  if(payload.reason.length<8||!payload.rank||!['active','former'].includes(payload.lifecycle)){message.textContent='Nicht gespeichert: Rang, Status und mindestens 8 Zeichen Begründung prüfen.';return}
  if(payload.lifecycle!==form.dataset.lifecycle&&['active','former'].includes(form.dataset.lifecycle)){
   Object.assign(payload,{transition:payload.lifecycle==='former'?'manual_confirmed_departure':'manual_verified_return',
    source:form.elements.namedItem('departure_source').value.trim(),source_checked:form.elements.namedItem('source_checked').checked,
    confirmed:form.elements.namedItem('departure_confirmed').checked,
    ...(payload.lifecycle==='former'?{departure_event:form.elements.namedItem('departure_event').value}:{})});
   if(payload.source.length<8||!payload.source_checked||!payload.confirmed||payload.lifecycle==='former'&&!['left','removed','kicked'].includes(payload.departure_event)){
    message.textContent='Nicht gespeichert: Quelle, Begründung, Austrittsart und ausdrückliche Bestätigung prüfen.';return;
   }
   if(payload.lifecycle==='active'&&Number(cache.registry?.counts?.active)>=100){message.textContent='Nicht gespeichert: Bereits 100 aktive Mitglieder. Rückkehr erst nach einem freien Platz möglich.';return}
  }
  if(!window.confirm('Mitgliedsänderung für '+(cache.registry?.members.find(m=>m.id===id)?.name||id)+' mit Audit-Log speichern?'))return;
  completion={payload,busy:false,sent:false,confirmed:false};registryCompletions.set(id,completion);
 }
 completion.busy=true;registryPendingForm(form,completion);
 let posting=false;
 try{
  if(!completion.sent){
   completion.sent=true;posting=true;
   const receipt=await request('/api/member-registry',{method:'POST',body:completion.payload});posting=false;
   if(generation!==sessionGeneration)return;
   completion.confirmed=receipt?.ok===true;
   if(!completion.confirmed)throw Error('Serverquittung fehlt.');
  }
  // A fresh, light registry projection proves status, revision and roster counts.
  // Neither the full profile list nor membership-watch is needed for completion.
  const before=cache.registry?.members?.find(m=>m.id===id)?.revision;
  const registry=await request('/api/member-registry');
  if(generation!==sessionGeneration)return;
  verifyRegistryReadback(completion.payload,registry);
  if(cache.registry?.members?.find(m=>m.id===id)?.revision!==before)throw Error('Mitgliederstand wurde inzwischen neu geladen. Bitte erneut prüfen.');
  registryLoadTicket++;cache.registry=registry;delete cache.members;delete cache.watch;
  registryCompletions.delete(id);
  if(!live())return;
  if(!target.querySelector('#registry-list')){
   const mount=target.closest('.native-admin').parentElement;
   panel='registry';registryFilter=completion.payload.lifecycle;
   await view(mount,{registrySnapshot:registry});
   if(generation!==sessionGeneration||panel!=='registry')return;
   target=mount.querySelector('#native-admin-content');
  }
  if(target.querySelector('#registry-list')){
   if(completion.payload.transition)registryFilter=completion.payload.lifecycle;
   pageLimit=20;
   const search=target.querySelector('#registry-search'),row=registry.members.find(m=>m.id===id);
   if(search&&!(row.name+' '+row.rank+' '+row.lifecycle+' '+(row.blacklisted?'blacklist':'')).toLowerCase().includes(search.value.toLowerCase()))search.value='';
   target.querySelectorAll('[data-native-registry-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.nativeRegistryFilter===registryFilter)));
   const historical=historicalFormerRegistryEntries(cache.archivedTrains?.archivedFormerTrainDrivers||[],registry.members);
   const counts=target.querySelector('[data-registry-counts]');
   if(counts)counts.innerHTML=cards([['Aktiv',registry.counts.active],['Archiv',Number(registry.counts.former||0)+historical.length],['Blacklist',registry.counts.blacklisted]]);
   renderRegistry(target,search?.value||'');
   const index=[...target.querySelectorAll('[data-registry-edit]')].findIndex(button=>button.dataset.registryEdit===id);
   if(index<0){pageLimit=registry.members.length+historical.length;renderRegistry(target,search?.value||'')}
  }
  const holder=target.querySelector('#registry-form')||form.parentElement;
  holder.innerHTML='<p role="status">Gespeichert: Mitgliederstatus '+e(completion.payload.lifecycle)+' serverseitig unabhängig gelesen. Mitglieder-ID und Historie bleiben erhalten.</p>';
  const entry=[...target.querySelectorAll('[data-registry-edit]')].find(button=>button.dataset.registryEdit===id);
  if(entry){entry.focus();entry.scrollIntoView({block:'nearest'})}
 }catch(error){
  if(generation!==sessionGeneration)return;
  const rejected=posting&&error.status>=400&&error.status<500;
  if(rejected)registryCompletions.delete(id);
  if(!live())return;
  if(rejected){
   form.querySelectorAll('input,select,button').forEach(control=>{control.disabled=false});
   message.textContent=error.status===403?'Nicht gespeichert (403): R4 darf R1–R3 archivieren; R4/R5 nur durch R5 oder die Website-Eigentümerin. '+error.message:
    error.status===409?'Nicht bestätigt (409): '+error.message+' Deine Eingaben bleiben erhalten. Lade den aktuellen Stand vor einer neuen Änderung.':'Nicht gespeichert: '+error.message;
   if(error.status===409){form.dataset.conflict='1';form.querySelector('[type=submit]').disabled=true;form.querySelector('[data-registry-reload]').hidden=false}
  }else{
   completion.busy=false;registryPendingForm(form,completion);message.textContent+=' '+error.message;
  }
 }finally{completion.busy=false}
}
export function formatOfficerTime(raw){
 const value=String(raw||'').trim().replace(' ','T');
 if(!value)return 'Zeit unbekannt';
 const utc=/(Z|[+-]\d{2}:?\d{2})$/i.test(value)?value:value+'Z';
 const date=new Date(utc);
 if(!Number.isFinite(date.getTime()))return 'Zeit unbekannt';
 return new Intl.DateTimeFormat(officerLocale(),{timeZone:'Europe/Berlin',dateStyle:'medium',timeStyle:'short'}).format(date);
}
const auditLabels={
 rank_override:'Rang',rank:'Rang',lifecycle:'Status',blacklisted:'Blacklist',
 title:'Titel',description:'Beschreibung',status:'Status',priority:'Priorität',due_date:'Frist',
 assignee_id:'Zuständig',substitute_id:'Vertretung',member_id:'Spieler-ID',
 date:'Datum',ride_date:'Zugdatum',driver_name:'Zugfahrer',note:'Notiz',
 event_type:'Event',event_date:'Eventdatum',level:'Level',waves:'Wellen',
 lead_id:'Leitung',attendance:'Teilnehmer',outcome:'Ergebnis',reason:'Begründung',
 revision:'Revision',updated_by:'Bearbeitet von',
 vs_daily_minimum:'VS-Punkte pro Tag',donation_weekly_minimum:'Spenden pro Woche',
 min_active_vs_days:'Aktive VS-Tage',low_vs_day_warning_count:'Warnung nach Tagen',
 shield_reminder_saturday:'Samstag Schild-Erinnerung'
};
const safeAuditObject=value=>{
 try{const item=typeof value==='string'?JSON.parse(value):value;return item&&typeof item==='object'&&!Array.isArray(item)?item:null}
 catch{return null}
};
const auditValue=value=>value===null||value===undefined||value===''?'—':
 typeof value==='boolean'?(value?'Ja':'Nein'):typeof value==='object'?'(Details)':String(value);
export function auditChanges(entry){
 const before=safeAuditObject(entry?.before_json),after=safeAuditObject(entry?.after_json);
 if(!after)return [];
 return Object.keys(auditLabels).filter(key=>Object.hasOwn(after,key)&&
  (!before||JSON.stringify(before[key])!==JSON.stringify(after[key]))).map(key=>({
  field:auditLabels[key],before:auditValue(before?.[key]),after:auditValue(after[key])
 }));
}
const activityTypes=[
 ['all','Alle','standard'],['members','Mitglieder','alliance'],['tasks','Aufgaben','tasks'],['policy','Allianzregeln','tasks'],
 ['train','Zug','season'],['ocr','OCR & Daten','vs'],['access','Zugänge','hero'],
 ['archive','Archiv','economy'],['events','Events','today'],['diplomacy','Diplomatie','alliance'],
 ['other','Weitere','standard']
];
export function auditCategory(entry){
 const kind=String(entry?.object_kind||'').toLowerCase(),action=String(entry?.action||'').toLowerCase();
 if(/officer|site_owner|credential|code|session/.test(kind+' '+action))return 'access';
 if(/alliance_requirements/.test(kind))return 'policy';
 if(/lifecycle|blacklist|archiv|auto_archive|former/.test(action)||kind==='auto_archive')return 'archive';
 if(kind==='member_registry'&&auditChanges(entry).some(d=>d.field==='Status'||d.field==='Blacklist'))return 'archive';
 if(/ocr|profile_capture|review|correction|identity_resolution|vs_day/.test(kind))return 'ocr';
 if(/train|dice|rotation/.test(kind+' '+action))return 'train';
 if(/task/.test(kind))return 'tasks';
 if(/absenc|event|siege|marshall|storm/.test(kind))return 'events';
 if(/diplom/.test(kind))return 'diplomacy';
 if(/member|alias|roster/.test(kind)||/^rank_/.test(action))return 'members';
 return 'other';
}
const auditCategoryName=(key,t)=>t(({ocr:'reviews',policy:'requirements'})[key]||key);
function activityDate(raw,doc){
 const source=String(raw||'').trim().replace(' ','T');
 const iso=/(Z|[+-]\d{2}:?\d{2})$/i.test(source)?source:source+'Z';
 const date=new Date(iso);
 return Number.isFinite(date.getTime())?new Intl.DateTimeFormat(officerLocale(doc),{timeZone:'Europe/Berlin',day:'2-digit',month:'2-digit',year:'numeric'}).format(date):officerCopy(officerLanguage(doc))('unknown');
}
function auditEntryCard(x,t,lang){
 const changes=auditChanges(x),type=auditCategory(x);
 const canOpen=['member','member_registry'].includes(x.object_kind)&&x.object_id;
 const label=name=>e(translateOfficerText(name,lang));
 const brief=changes.find(d=>['Status','Rang','Blacklist','Priorität','Datum','VS-Punkte pro Tag','Spenden pro Woche'].includes(d.field));
 const value=x=>['Ja','Nein','(Details)'].includes(x)?label(x):e(x);
 const change=d=>'<b>'+label(d.field)+'</b> <bdi>'+value(d.before)+'</bdi> → <bdi>'+value(d.after)+'</bdi>';
 return `<details class="native-audit-entry native-audit-${e(type)}" data-native-no-translate>
  <summary><span class="native-audit-entry-icon">${icon(activityTypes.find(([id])=>id===type)?.[2]||'standard','native-audit-svg')}</span>
  <span class="native-audit-entry-summary"><strong><bdi>${e(x.actor||t('unknown'))}</bdi></strong>
   <span class="native-audit-action">${brief?change(brief):auditCategoryName(type,t)}</span></span>
   <time>${e(x.at?formatOfficerTime(x.at):t('unknown'))}</time><span class="native-audit-chevron" aria-hidden="true">⌄</span></summary>
  <div class="native-audit-body">
   ${canOpen?`<button type="button" class="oc-action-link" data-native-member="${e(x.object_id)}">${t('profile')} ›</button>`:''}
   ${changes.length?'<div class="native-audit-diff">'+changes.map(d=>'<div>'+change(d)+'</div>').join('')+'</div>':''}
   <small class="native-audit-object">${[x.action,x.object_kind,x.object_id].filter(x=>x!=null&&x!=='').map(e).join(' · ')}</small>
  </div></details>`;
}
function renderActivity(target,term=''){
 if(!target?.querySelector('#activity-list'))return;
 const lang=officerLanguage(target.ownerDocument),t=officerCopy(lang);
 const all=Array.isArray(cache.activity)?cache.activity:[],query=String(term||'').trim().toLocaleLowerCase('de-DE');
 const counts=Object.fromEntries(activityTypes.map(([key])=>[key,key==='all'?all.length:all.filter(x=>auditCategory(x)===key).length]));
 const active=(activityTypes.some(([key])=>key===activityCategory)?activityCategory:'all');
 const eligible=all.filter(x=>(active==='all'||auditCategory(x)===active)&&
  (!query||[x.actor,x.action,x.object_kind,x.object_id,auditCategoryName(auditCategory(x),t),...auditChanges(x).flatMap(c=>[c.field,c.before,c.after])]
   .some(y=>String(y??'').toLocaleLowerCase('de-DE').includes(query))));
 const host=target.querySelector('#activity-filters');
 if(host){
  // Reuse the input while typing so iOS keyboard, caret and search focus survive.
  const previousInput=host.querySelector('#activity-search'),focused=previousInput===target.ownerDocument?.activeElement;
  const selection=focused?previousInput.selectionStart:null;
  host.innerHTML='<div class="native-audit-types" role="group" data-native-no-translate aria-label="'+t('filter')+'">'+
   activityTypes.filter(([key])=>key==='all'||counts[key]>0).map(([key,,art])=>
    '<button type="button" data-audit-category="'+e(key)+'" aria-pressed="'+(active===key)+'">'+
    icon(art,'native-audit-svg')+'<span>'+auditCategoryName(key,t)+'</span><small>'+counts[key]+'</small></button>').join('')+'</div>'+
   '<div class="native-audit-tools" data-native-no-translate><label>'+t('groupBy')+'<select id="activity-group-by">'+
    [['type',t('kind')],['date',t('date')],['actor',t('officer')]].map(([key,label])=>
     '<option value="'+key+'" '+(activityGroupBy===key?'selected':'')+'>'+label+'</option>').join('')+
    '</select></label><label class="native-audit-search">'+t('search')+'<input id="activity-search" type="search" autocomplete="off" value="'+e(term)+'"></label></div>';
  if(focused){const input=host.querySelector('#activity-search');input.focus();if(selection!==null)input.setSelectionRange(selection,selection)}
 }
 const groups=new Map();
 for(const entry of eligible){
  const group=activityGroupBy==='date'?activityDate(entry.at,target.ownerDocument):activityGroupBy==='actor'?
   String(entry.actor||t('unknown')):auditCategory(entry);
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(entry);
 }
 const preview=activityGroupBy==='type'&&active==='all'&&!query;
 let shown=0;
 const sections=[...groups].map(([key,items],i)=>{
  const slice=items.slice(0,preview?5:Math.max(0,activityLimit-shown));shown+=slice.length;
  if(!slice.length)return '';
  const type=activityGroupBy==='type'?key:'other';
  const heading=activityGroupBy==='type'?auditCategoryName(key,t):key;
  return '<details class="native-audit-group native-audit-group-'+e(type)+'" '+(i<3?'open':'')+'>'+
   '<summary>'+icon(activityTypes.find(([id])=>id===type)?.[2]||'standard','native-audit-svg')+
   '<strong data-native-no-translate>'+e(heading)+'</strong><small>'+items.length+'</small><span class="native-audit-chevron" aria-hidden="true">⌄</span></summary>'+
   '<div class="native-audit-items">'+slice.map(x=>auditEntryCard(x,t,lang)).join('')+
   (preview&&items.length>slice.length?'<button type="button" class="native-audit-open-type" data-audit-category="'+e(key)+'">'+t('all')+' · '+items.length+' ›</button>':'')+
   '</div></details>';
 }).join('');
 target.querySelector('#activity-list').innerHTML=`<p class="native-audit-count" role="status" data-native-no-translate>
  ${t('activity')} · ${eligible.length} / ${all.length}${all.length>=500?' · '+t('loadedOnly'):''} · Berlin</p>
  ${sections||'<p class="native-evidence-note">'+t('noResults')+'</p>'}
  ${!preview&&eligible.length>shown?'<button type="button" class="native-audit-load" data-native-more="activity">'+t('moreResults')+'</button>':''}`;
}
// Evidence never receives a public URL. A protected Blob URL exists only for the
// current officer's in-memory session and is revoked on navigation/logout.
// Publication reviews deliberately do not share OCR cases, counters or evidence state.
const sourceImages=new Set();
function clearSourceImages(){for(const url of sourceImages)URL.revokeObjectURL(url);sourceImages.clear()}
export function sourceDecisionBody(item,input,verified,members){
 if(!item.source_archive_id||! /^[a-f0-9]{64}$/i.test(item.image_sha256||'')||!Number.isFinite(item.row_y)||item.row_y<0||item.row_y>1200)throw Error('Originalquelle unvollst\u00e4ndig.');
 if(!verified)throw Error('Originalbild und Zeilenposition zuerst prüfen.');
 if(!members.some(m=>m.id===input.member_id))throw Error('Bestehende Mitglied-ID ausdrücklich auswählen.');
 const value=reviewNumericValue(input.value);
 if(value===null)throw Error('Exakten Wert eingeben; unbekannt bleibt unbekannt.');
 if(input.reason.trim().length<8)throw Error('Prüfgrund mit mindestens 8 Zeichen eingeben.');
 if(!input.confirmed)throw Error('Bild und genauen Wert ausdrücklich bestätigen.');
 const body={row_key:item.row_key,member_id:input.member_id,value,reason:input.reason.trim(),sha256:item.image_sha256,row_y:item.row_y,source_archive_id:item.source_archive_id};
 // A later-created database profile is not a verified join date. Only an
 // explicitly checked R4/R5 observation of this exact original may attest
 // historical presence; the server independently rejects contrary game logs.
 if(input.historical_presence_confirmed===true)body.historical_presence_confirmed=true;
 if(!Number.isInteger(item.rank)||item.rank<1||item.rank>200){
  if(!String(input.rank??'').trim()||!Number.isInteger(Number(input.rank))||Number(input.rank)<1||Number(input.rank)>200||!input.rank_visually_confirmed)throw Error('Rang im Originalbild visuell bestätigen.');
  body.rank=Number(input.rank);body.rank_visually_confirmed=true;
 }
 return body;
}
export async function verifySourceBytes(response,item){
 if(!/^[a-f0-9]{64}$/i.test(item.image_sha256||'')||!Number.isFinite(item.row_y)||item.row_y<0||item.row_y>1200)throw Error('Quell-Prüfsumme oder Zeilenposition fehlt.');
 if(response.headers.get('X-Evidence-SHA256')?.toLowerCase()!==item.image_sha256.toLowerCase()||response.headers.get('X-Evidence-Row-Y')===null||Number(response.headers.get('X-Evidence-Row-Y'))!==item.row_y)throw Error('Beleg-Header stimmen nicht überein (SHA/Zeile).');
 const bytes=await response.arrayBuffer();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(sha!==item.image_sha256.toLowerCase())throw Error('Originalbild: SHA-256 stimmt nicht überein.');
 if(!/^image\/(png|jpeg|webp)$/.test(response.headers.get('Content-Type')?.split(';')[0]||''))throw Error('Originalbildformat nicht unterstützt.');
 return new Blob([bytes],{type:response.headers.get('Content-Type')});
}
function reviewMetric(metric,doc){
 const t=officerCopy(officerLanguage(doc));
 if(!metric)return '';
 if(/^vs_day_[0-5]$/.test(metric)){
  const day=new Intl.DateTimeFormat(officerLocale(doc),{weekday:'short',timeZone:'UTC'}).format(Date.UTC(2026,0,5+Number(metric.at(-1))));
  return 'VS · '+day;
 }
 if(metric==='donations_weekly')return t('weekGifts');
 if(metric==='name')return t('player');
 if(metric==='donations_daily')return t('donations');
 return ['power','kills','army_power','total_troops','drone'].includes(metric)?t(metric):t('metric');
}
function initSourceReviews(host){
 const generation=sessionGeneration;
 let offset=0,decisionOffset=0,epoch=0;
 const live=()=>host.isConnected&&panel==='reviews'&&generation===sessionGeneration;
 const t=officerCopy(officerLanguage(host.ownerDocument));
 const metrics=['power','kills','donations_weekly',...Array.from({length:6},(_,i)=>'vs_day_'+i)];
 host.innerHTML=`<details class="native-fold oc-source-fold" ${cache.sourceReviewDefaults?'open':''}>
  <summary>${t('reviewSource')}</summary><div class="native-fold-body">
  <p>${t('separateApply')}</p>
  <form data-source-filters class="native-row" data-native-no-translate>
   <label>${t('week')}<input name="week" type="week" placeholder="2026-W53" pattern="[0-9]{4}-W[0-9]{2}"></label>
   <label>${t('source')}<select name="kind"><option value="">${t('all')}</option>
    <option value="profile">${t('profile')}</option><option value="vs">VS</option></select></label>
   <label>${t('metric')}<select name="metric"><option value="">${t('all')}</option>
    ${metrics.map(m=>`<option value="${m}">${e(reviewMetric(m,host.ownerDocument))}</option>`).join('')}</select></label>
   <button>${t('refresh')}</button></form>
  <p data-source-status role="status" aria-live="polite"></p>
  <div data-source-list></div><button type="button" data-source-more>${t('moreResults')} (25)</button>
  <h3>${t('decisions')}</h3><div data-source-decisions></div>
  <button type="button" data-source-decisions-more>${t('moreResults')} (25)</button></div></details>`;
 const status=host.querySelector('[data-source-status]'),form=host.querySelector('form');
 const defaults=cache.sourceReviewDefaults||{};
 for(const key of ['week','kind','metric'])if(defaults[key])form.elements[key].value=defaults[key];
 const snapshot=()=>Object.fromEntries(['week','kind','metric'].map(key=>[key,form.elements[key].value]));
 let filter=snapshot();
 async function load(saved,append=false){
  const version=epoch;
  const list=host.querySelector(saved?'[data-source-decisions]':'[data-source-list]');
  const more=host.querySelector(saved?'[data-source-decisions-more]':'[data-source-more]');
  const params=new URLSearchParams({limit:'25',offset:String(saved?decisionOffset:offset)});
  for(const key of ['week','kind'])if(filter[key])params.set(key,filter[key]);
  more.disabled=true;
  try{
   const data=await request('/api/capture-publication-review'+(saved?'/decisions':'')+'?'+params);
   if(!live()||version!==epoch)return;
   if(!Array.isArray(data?.items))throw Error(t('unavailable'));
   if(!append)list.replaceChildren();
   if(!saved)status.textContent=t('reviews')+' · '+cache.reviews.length+' · '+t('sourceCases')+' · '+(data.total_pending??t('unknown'))+
    (filter.metric?' · '+t('metric')+' · '+t('loadedOnly'):'');
   list.querySelector('[data-oc-empty]')?.remove();
   for(const item of data.items)if(!filter.metric||item.metric===filter.metric)renderSourceCard(list,item,data.member_options||[],saved,live);
   if(saved)decisionOffset+=data.items.length;else offset+=data.items.length;
   more.disabled=data.items.length<25||(!saved&&Number.isInteger(data.total_pending)&&offset>=data.total_pending);
   more.hidden=more.disabled;
   if(!list.children.length)list.innerHTML='<p data-oc-empty>'+t('noResults')+(filter.metric?' · '+t('loadedOnly'):'')+'</p>';
  }catch(err){
   if(!live()||version!==epoch)return;
   if(saved)list.textContent=t('decisions')+' · '+t('unavailable');else status.textContent=t('unavailable')+' · '+err.message;
   more.hidden=false;more.disabled=false;
  }
 }
 function loadBoth(){
  epoch++;offset=0;decisionOffset=0;clearSourceImages();filter=snapshot();
  host.querySelector('[data-source-list]').replaceChildren();host.querySelector('[data-source-decisions]').replaceChildren();
  status.textContent=t('finding');void load(false);void load(true);
 }
 form.addEventListener('submit',event=>{event.preventDefault();cache.sourceReviewDefaults=snapshot();loadBoth()});
 host.querySelector('[data-source-more]').onclick=()=>void load(false,true);
 host.querySelector('[data-source-decisions-more]').onclick=()=>void load(true,true);
 loadBoth();
}
async function checkSavedDecision(item,body,evidence,applied,auditId,live){
 // Published decisions move to a different position in the existing paginated list.
 for(let offset=0;offset<=10000&&live();offset+=25){
  const params=new URLSearchParams({limit:'25',offset:String(offset)});
  for(const key of ['week','kind'])if(item[key])params.set(key,item[key]);
  const {items}=await request('/api/capture-publication-review/decisions?'+params);
  if(!Array.isArray(items))break;
  const row=items.find(r=>r.batch_id===item.batch_id&&r.row_key===body.row_key);
  if(row)return row.chosen_member_id===body.member_id&&row.chosen_value===body.value&&
   row.source_sha256===evidence.image_sha256&&row.source_row_y===evidence.row_y&&row.metric===item.metric&&
   row.kind===item.kind&&row.week===item.week&&
   (applied?row.stage==='APPLIED'&&row.audit_id===auditId:row.stage==='verified_pending_application'&&row.reason===body.reason);
  if(items.length<25||!applied&&items.at(-1)?.stage==='APPLIED')break;
 }
 return false;
}
function renderSourceCard(list,item,members,saved,live){
 const card=list.ownerDocument.createElement('details');card.className='native-source-card';
 const evidence=saved?{image_sha256:item.source_sha256,row_y:item.source_row_y}:item;
 let verified=false,busy=false,completed=false,imageVersion=0;
 const url='/api/capture-publication-review/'+encodeURIComponent(item.batch_id);
 const t=officerCopy(officerLanguage(card.ownerDocument));
 const number=saved?item.chosen_value:item.proposed_value;
 const applied=saved&&item.stage==='APPLIED';
 const present=saved?item.name:item.source_name;
 const missingRank=!Number.isInteger(item.rank)||item.rank<1||item.rank>200;
 const validStage=!saved||item.stage==='verified_pending_application';
 const canRead=saved||item.source_available!==false&&item.source_archive_id;
 const canEdit=validStage&&canRead&&['R4','R5'].includes(officer?.role);
 card.innerHTML=`<summary data-native-no-translate>
  <strong><bdi>${e(present||t('unknown'))}</bdi> · ${e(number??t('unknown'))}</strong>
  <small>${e(item.week)} · ${e(reviewMetric(item.metric,card.ownerDocument))} · ${t(applied?'applied':saved?'verifiedValues':'pending')}</small></summary>
  ${saved?`<button type="button" class="oc-action-link" data-native-member="${e(item.chosen_member_id)}">${t('profile')} ›</button><p data-native-no-translate>${e(item.reason)} · ${e(formatOfficerTime(item.decided_at))}</p>`:''}
  <button class="oc-action-link" data-source-origin type="button" aria-expanded="false">${t('evidence')} ▾</button>
  <div data-source-meta hidden data-native-no-translate>
   <p>${e(item.source_path||item.batch_id)} · ${e(item.row_key)} · ${e(item.source_status||item.stage)}</p>
   <p>SHA-256 · ${e(evidence.image_sha256)} · Y ${e(evidence.row_y)}</p>
   <p data-source-identity>${saved?e(item.chosen_member_id)+' · '+t('value')+': '+e(item.chosen_value):''}</p></div>
  ${!canEdit&&!applied?'<p role="status">'+t(canRead?'readOnly':'imageMissing')+'</p>':''}
  ${applied?'':`<button type="button" data-source-image ${canRead?'':'disabled'}>${t('checkImage')}</button>
   <div class="native-source-image"></div>
   <form class="native-source-form" data-native-no-translate>
    ${saved?'':`<label>${t('identity')}<select name="member_id" required>${lwMemberOptions(members,t)}</select></label>
    <label>${t('value')}<input name="value" inputmode="numeric" required></label>
    <label>${t('reason')}<input name="reason" minlength="8" maxlength="500" required></label>
    ${missingRank?`<label>${t('position')} (1–200)<input type="number" name="rank" min="1" max="200" step="1" required></label>
     <label><input type="checkbox" name="rank_confirmed"> ${t('rankChecked')}</label>`:'<p>'+t('position')+' · '+e(item.rank)+'</p>'}
    <label class="native-source-historical-confirm"><input type="checkbox" name="historical_presence_confirmed"> ${t('historical')}</label>`}
    <label><input type="checkbox" name="confirmed"> ${t('verifiedSource')}</label>
    <button type="submit" class="native-game-primary" disabled>${t(saved?'apply':'decision')}</button>
   </form>`}
  <p data-source-message role="status" aria-live="polite"></p>`;
 list.append(card);
 const origin=card.querySelector('[data-source-origin]'),meta=card.querySelector('[data-source-meta]');
 origin.onclick=()=>{meta.hidden=!meta.hidden;origin.setAttribute('aria-expanded',String(!meta.hidden))};
 if(applied)return;
 const form=card.querySelector('form'),button=form.querySelector('button'),message=card.querySelector('[data-source-message]');
 if(!canEdit)form.hidden=true;
 form.addEventListener('input',event=>{
  if(['member_id','rank','value'].includes(event.target.name)){
   form.elements.confirmed.checked=false;
   if(event.target.name==='rank')form.elements.rank_confirmed.checked=false;
   if(event.target.name==='member_id'){
    form.elements.historical_presence_confirmed.checked=false;
    const person=members.find(m=>m.id===event.target.value);
    meta.querySelector('[data-source-identity]').textContent=person?[person.id,person.status,person.history?JSON.stringify(person.history):''].filter(Boolean).join(' · '):'';
   }
  }
 });
 card.querySelector('[data-source-image]').onclick=async()=>{
  if(busy||completed||!canRead)return;
  const version=++imageVersion;
  verified=false;button.disabled=true;form.elements.confirmed.checked=false;if(form.elements.historical_presence_confirmed)form.elements.historical_presence_confirmed.checked=false;
  try{
   if(item.source_available===false)throw Error('Originalquelle fehlt.');
   const response=await binaryRequest(url+'/image?'+new URLSearchParams({row_key:item.row_key}),{raw:true});
   const blob=await verifySourceBytes(response,evidence);
   if(!live()||!card.isConnected||version!==imageVersion)return;
   const frame=card.querySelector('.native-source-image');
   const previous=frame.querySelector('img')?.src;
   if(previous&&sourceImages.delete(previous))URL.revokeObjectURL(previous);
   const objectURL=URL.createObjectURL(blob);sourceImages.add(objectURL);
   frame.innerHTML=`<button type="button" data-native-review-expand aria-label="${t('zoom')}"><img alt="${t('original')}" draggable="false"></button>`;
   const image=frame.querySelector('img');
   image.onload=()=>{
    if(!live()||!card.isConnected||version!==imageVersion)return;
    if(!image.naturalHeight||evidence.row_y>=image.naturalHeight){message.textContent=t('line')+' · '+t('unavailable');return}
    const marker=card.ownerDocument.createElement('span');marker.className='native-source-marker';marker.textContent='Y '+evidence.row_y;
    marker.style.top=(100*evidence.row_y/image.naturalHeight)+'%';marker.setAttribute('aria-label',t('line'));
    image.parentElement.append(marker);verified=true;button.disabled=!canEdit;message.textContent=t('checkLine');
   };
   image.onerror=()=>{if(!live()||version!==imageVersion)return;verified=false;button.disabled=true;message.textContent=t('imageMissing')};
   image.src=objectURL;
  }catch(err){if(live())message.textContent=err.message}
 };
 form.onsubmit=async event=>{
  event.preventDefault();if(busy||completed||!canEdit||!live()||!card.isConnected)return;
  try{
   const body=saved?{row_key:item.row_key,member_id:item.chosen_member_id,value:item.chosen_value}:sourceDecisionBody(item,{member_id:form.elements.member_id.value,value:form.elements.value.value,reason:form.elements.reason.value,confirmed:form.elements.confirmed.checked,historical_presence_confirmed:form.elements.historical_presence_confirmed?.checked===true,rank:form.elements.rank?.value,rank_visually_confirmed:form.elements.rank_confirmed?.checked},verified,members);
   if(saved&&(!verified||!form.elements.confirmed.checked))throw Error('Originalbild und gespeicherte Entscheidung best\u00e4tigen.');
   busy=true;button.disabled=true;
   if(saved){
    const result=await request(url+'/apply',{method:'POST',body:{row_key:item.row_key}});
    if(!live()||!card.isConnected)return;
    if(result.state!=='APPLIED'||result.applied_to_report!==true||(typeof result.audit_id!=='string'||!result.audit_id.trim())||result.batch_id!==item.batch_id||result.row_key!==body.row_key||result.member_id!==body.member_id||result.value!==body.value)throw Error('Übernahme nicht vollständig bestätigt. Status vor erneutem Versuch prüfen.');
    if(!await checkSavedDecision(item,body,evidence,true,result.audit_id,live))throw Error(t('unverifiedWrite'));
    if(!live()||!card.isConnected)return;
    completed=true;verified=false;
    cache.vs=null;cache.donations=null;cache.members=null;
    message.textContent=t('verifiedWrite')+' · '+t('applied');
    card.querySelector('[data-source-image]').disabled=true;form.hidden=true;
   }else{
    const result=await request(url+'/decision',{method:'POST',body});
    if(!live()||!card.isConnected)return;
    if(result.ok!==true||result.state!=='verified_pending_application'||result.applied_to_report!==false||result.batch_id!==item.batch_id||result.row_key!==body.row_key||result.member_id!==body.member_id||result.value!==body.value)throw Error('Entscheidung nicht vollständig bestätigt. Vor erneutem Versuch neu laden.');
    if(!await checkSavedDecision(item,body,evidence,false,null,live))throw Error(t('unverifiedWrite'));
    if(!live()||!card.isConnected)return;
    completed=true;verified=false;card.querySelector('[data-source-image]').disabled=true;message.textContent=t('savedDecision');form.hidden=true;
    const show=card.ownerDocument.createElement('button');show.type='button';show.textContent=t('decisions');
    show.onclick=()=>{const host=card.closest('#native-source-reviews');host.querySelector('[data-source-filters]').requestSubmit();revealOfficerItem(host.querySelector('h3'))};
    card.append(show);
   }
  }catch(err){if(live())message.textContent=err.message;if(busy){completed=true;verified=false;card.querySelector('[data-source-image]').disabled=true}button.disabled=!verified}finally{busy=false}
 };
}
const reviewBlobUrls=new Map();
const reviewCompletions=new WeakMap();
const selectedProfileCaptures=new Map();
function clearReviewImages(){
 for(const url of reviewBlobUrls.values())try{URL.revokeObjectURL(url)}catch{}
 reviewBlobUrls.clear();
 selectedProfileCaptures.clear();
}
export function reviewMatchesMember(member,term){
 const query=String(term||'').trim().toLocaleLowerCase('de-DE');
 return !query||(String(member.name||'')+' '+String(member.rank||'')).toLocaleLowerCase('de-DE').includes(query);
}
export function reviewNumericValue(raw){
 const text=String(raw??'').trim().replace(/[\s.,]/g,'');
 if(!/^\d{1,15}$/.test(text))return null;
 const value=Number(text);
 return Number.isSafeInteger(value)&&value<=9999999999999?value:null;
}
function reviewMemberOptions(card,term){
 const root=card.querySelector('.native-review-people');
 if(!root)return;
 const t=officerCopy(officerLanguage(card.ownerDocument));
 const members=(cache.reviewMembers||[]).filter(m=>reviewMatchesMember(m,term)).slice(0,12);
 root.innerHTML=members.length?members.map(m=>
  '<button type="button" data-native-review-pick="'+e(m.id)+'" aria-label="'+e(m.name)+' · '+t('choose')+'" data-native-no-translate>'+
  '<strong>'+e(m.name)+'</strong><span>'+e(m.rank||t('unknown'))+'</span></button>').join(''):
  '<p class="native-muted">'+t('noResults')+'</p>';
}
async function loadReviewImage(card){
 const id=card.dataset.reviewId,preview=card.querySelector('.native-review-image');
 if(!id||!preview||!card.isConnected)return;
 const found=(cache.reviews||[]).find(x=>x.id===id);
 if(!found?.evidence_sha){preview.textContent='Noch kein privat zugeordneter Beleg. Bitte Screenshot auswählen.';return}
 const t=officerCopy(officerLanguage(card.ownerDocument)),generation=sessionGeneration;
 if(preview.dataset.loading)return;
 preview.dataset.loading='1';
 try{
  let imageURL=reviewBlobUrls.get(id);
  if(!imageURL){
   preview.textContent=t('finding');
   const blob=await binaryRequest('/api/reviews/'+encodeURIComponent(id)+'/evidence');
   if(!['image/png','image/jpeg','image/webp'].includes(blob.type)||blob.size<50||blob.size>950000)throw Error('Ungültige Originalbilddaten');
   if(await evidenceHash(blob)!==found.evidence_sha)throw Error('Bild-Prüfsumme stimmt nicht überein');
   if(!card.isConnected||generation!==sessionGeneration||!sessionToken)return;
   imageURL=URL.createObjectURL(blob);reviewBlobUrls.set(id,imageURL);
  }
  preview.innerHTML=`<button type="button" data-native-review-expand aria-label="${t('zoom')}"><img alt="${t('original')}" loading="lazy" draggable="false"></button>`;
  preview.querySelector('img').src=imageURL;
  const approve=card.querySelector('[data-native-review-resolve="approve"]');
  if(approve&&cache.reviewWritesEnabled===true&&['profile','vs_day','identity'].includes(found.kind)&&!found.context?.warning)approve.disabled=false;
 }catch(err){
  if(card.isConnected){preview.textContent='Beleg konnte nicht geladen werden: '+err.message;
   const approve=card.querySelector('[data-native-review-resolve="approve"]');if(approve)approve.disabled=true}
 }finally{delete preview.dataset.loading}
}
async function normalizeReviewImage(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('PNG, JPG oder WebP auswählen');
 if(file.size<50||file.size>950000)throw Error('Originalbild muss 50 Byte bis 950 KB groß sein. Nicht verkleinern oder zuschneiden.');
 return file;
}
async function evidenceHash(blob){
 const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
function renderReviews(target,term='',selectedId=''){
 clearReviewImages();
 const lang=officerLanguage(target.ownerDocument),t=officerCopy(lang),label=key=>e(translateOfficerText(key,lang));
 const writesEnabled=cache.reviewWritesEnabled===true;
 const batch=target.querySelector('#review-batch-native')?.value||'';
 const kind=target.querySelector('#review-kind-native')?.value||'';
 const imageStatus=target.querySelector('#review-image-native')?.value||'all';
 const list=(cache.reviews||[]).filter(x=>(!batch||x.source_batch===batch)&&(!kind||x.kind===kind)&&
  (imageStatus==='all'||(imageStatus==='with')===Boolean(x.evidence_sha))&&
  [x.source_name,x.category,x.metric,x.note,x.source_batch,x.source_value,reviewMetric(x.metric,target.ownerDocument)].some(y=>String(y??'').toLowerCase().includes(String(term).toLowerCase())))
  .sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)||Number(Boolean(b.evidence_sha))-Number(Boolean(a.evidence_sha)));
 const names={vs_uncertain:t('pending'),inferred:t('pending'),unmatched_name:t('personUnknown'),
  historical_identity:t('personUnknown'),missing:t('missingValue'),ocr_alert:t('checkImage')};
 const card=x=>{
  if(x.kind==='lw_import')return lwReviewCard(x,writesEnabled,t);
  const identity=x.kind==='identity',numeric=x.kind==='profile'||x.kind==='vs_day';
  const linked=Boolean(x.evidence_sha);
  return '<details class="native-review-card" data-evidence="'+(linked?'with':'without')+'" data-review-id="'+e(x.id)+'" data-review-kind="'+e(x.kind||'')+'">'+
   '<summary><span class="native-review-summary" data-native-no-translate><strong><bdi>'+e(x.source_name||t('unknown'))+'</bdi></strong>'+
    '<small>'+e(names[x.category]||t('pending'))+' · '+e(reviewMetric(x.metric,target.ownerDocument))+
    (x.context?.date?' · '+e(x.context.date):'')+'</small></span>'+
    '<span class="native-review-evidence-status">'+t(linked?'imageReady':'imageMissing')+'</span></summary>'+
   '<div class="native-review-body"><details class="oc-origin"><summary>'+t('evidence')+'</summary><p class="native-muted">'+e(x.note||'')+'</p>'+
    '<p class="native-review-source">'+label('Quelle')+': <span data-native-no-translate>'+e(x.source_batch||translateOfficerText('unbekannt',lang))+'</span>'+
    (x.context?.date?' · '+label('Datum')+': <span data-native-no-translate>'+e(x.context.date)+'</span>':'')+
    ' · OCR: <span data-native-no-translate>'+e(x.source_value??translateOfficerText('unbekannt',lang))+'</span>'+
    (linked?' · SHA-256: <span data-native-no-translate>'+e(x.evidence_sha)+'</span>':'')+'</p></details>'+
    (x.context?.warning?'<p class="native-evidence-note">'+e(x.context.warning)+'</p>':'')+
    '<div class="native-review-columns"><div class="native-review-picture">'+
     '<div class="native-review-image" role="status" aria-live="polite">Bild öffnen, um Beleg zu laden.</div>'+
     (linked?'<small>Privat hinterlegt · überprüfe die Anzeige vor dem Speichern.</small>'+
      '<details class="native-evidence-replace"><summary>Falschen oder abgeschnittenen Screenshot ersetzen</summary>'+
      '<label>Neuen Original-Screenshot auswählen<input type="file" data-native-review-replace-file accept="image/png,image/jpeg,image/webp"></label>'+
      '<button type="button" data-native-review-replace '+(writesEnabled?'':'disabled')+'>Bild nach Prüfung ersetzen</button></details>':
      '<label>Screenshot diesem Auftrag zuordnen<input type="file" data-native-review-file accept="image/png,image/jpeg,image/webp"></label>'+
      '<button type="button" data-native-review-upload '+(writesEnabled?'':'disabled')+'>Beleg sicher hochladen</button>')+
     (x.kind==='profile'&&(cache.profileCaptures?.[x.metric]||[]).length?
      '<div class="native-private-capture-gallery"><p class="native-muted">Originalaufnahmen '+e(x.metric)+': '+cache.profileCaptures[x.metric].length+' private Bilder. Bild manuell prüfen, bevor du es zuordnest.</p>'+
      '<label>Aufnahme wählen<select data-native-capture-choice>'+cache.profileCaptures[x.metric].map(cap=>
        '<option value="'+e(cap.id)+'">'+e(cap.capture_day)+' · Aufnahme '+e(cap.capture_index)+'</option>').join('')+'</select></label>'+
      '<button type="button" data-native-capture-preview>Originalbild ansehen</button>'+
      '<button type="button" data-native-capture-attach disabled>'+(linked?'Geprüftes Bild als neuen Beleg verwenden':'Geprüftes Bild diesem Fall zuordnen')+'</button></div>':'' )+
    '</div><div class="native-review-entry">'+
     '<small>OCR erkannt: '+e(x.source_value??'unbekannt')+'</small>'+
     (identity?'<label>Spieler suchen<input type="search" data-native-review-search autocomplete="off" placeholder="Name eingeben"></label>'+
      '<input type="hidden" data-native-review-member><div class="native-review-people"></div>'+
      '<p class="native-review-selection" role="status">Noch kein Spieler ausgewählt.</p>':
      numeric?'<label>Richtigen Wert eingeben<input inputmode="numeric" type="text" autocomplete="off" data-native-review-value maxlength="18" placeholder="Zahl vom Screenshot ablesen"></label>'+
      (x.kind==='vs_day'?'<button type="button" data-native-mark-zero>Sichtbare 0 im Screenshot übernehmen</button>':''):
      '<p class="native-evidence-note">Dieser Falltyp benötigt eine gesonderte fachliche Prüfung.</p>')+
     '<label>Prüfnotiz<input type="text" data-native-review-reason maxlength="500" placeholder="Was wurde am Bild bestätigt?"></label>'+
     '<div class="native-review-controls">'+
      '<button type="button" class="native-game-primary" data-native-review-resolve="approve" disabled>Korrektur speichern</button>'+
      '<button type="button" data-native-review-resolve="dismiss" '+(writesEnabled?'':'disabled')+'>Ohne Korrektur schließen</button></div>'+
     '<p class="native-review-message" role="status" aria-live="polite"></p></div></div></div></details>';
 };
 const host=target.querySelector('#review-list-native');if(!host)return;
 host.innerHTML='<p class="native-muted" data-native-no-translate>'+t('pending')+' · '+list.length+' / '+(cache.reviews||[]).length+' · '+t('imageReady')+' '+list.filter(x=>x.evidence_sha).length+'</p>'+
  '<div class="native-review-cards">'+list.slice(0,historyLimit).map(card).join('')+'</div>'+
  (list.length>historyLimit?'<button data-native-more="reviews">Weitere Fälle</button>':'');
 host.querySelectorAll('.native-review-card').forEach(card=>{
  if(card.dataset.reviewKind==='lw_import'){
   bindLwReviewCard(card);return;
  }
  card.addEventListener('toggle',()=>{
   if(card.open){
    if(!selectedProfileCaptures.has(card.dataset.reviewId))loadReviewImage(card);
    if(card.dataset.reviewKind==='identity'&&!card.querySelector('[data-native-review-member]').value)reviewMemberOptions(card,card.querySelector('[data-native-review-search]').value);
   }
  });
 });
}
const profileCaptureUrl=(metric,id)=>'/api/profile-captures/'+encodeURIComponent(metric)+'/'+encodeURIComponent(id.slice(metric.length+1))+'/image';
async function previewProfileCapture(card){
 const id=card.dataset.reviewId,record=(cache.reviews||[]).find(r=>r.id===id);
 const generation=sessionGeneration;
 const selection=card.querySelector('[data-native-capture-choice]')?.value;
 const candidate=(cache.profileCaptures?.[record?.metric]||[]).find(row=>row.id===selection);
 const message=card.querySelector('.native-review-message');
 const button=card.querySelector('[data-native-capture-preview]'),attach=card.querySelector('[data-native-capture-attach]');
 if(!candidate||record.kind!=='profile'){message.textContent='Aufnahme fehlt. Bitte neu auswählen.';return}
 button.disabled=true;attach.disabled=true;
 selectedProfileCaptures.delete(id);
 message.textContent='Geschützte Originalaufnahme wird geladen .';
 try{
  const blob=await binaryRequest(profileCaptureUrl(record.metric,candidate.id));
  if(blob.type!=='image/png'||blob.size<50||blob.size>950000)throw Error('Ungültige Bilddaten');
  const hash=await evidenceHash(blob);
  if(hash!==candidate.sha256)throw Error('Bild-Prüfsumme stimmt nicht überein');
  if(!card.isConnected||generation!==sessionGeneration||card.querySelector('[data-native-capture-choice]')?.value!==candidate.id)return;
  const old=reviewBlobUrls.get('candidate-'+id);if(old)URL.revokeObjectURL(old);
  const url=URL.createObjectURL(blob);reviewBlobUrls.set('candidate-'+id,url);
  const frame=card.querySelector('.native-review-image');
  frame.innerHTML='<button type="button" data-native-review-expand aria-label="Originalbild ansehen"><img alt="Geschützter vollständiger Original-Screenshot zur manuellen Prüfung"></button>';
  frame.querySelector('img').src=url;
  selectedProfileCaptures.set(id,{id:candidate.id,sha256:hash,blob});
  attach.disabled=!cache.reviewWritesEnabled;
  const approve=card.querySelector('[data-native-review-resolve="approve"]');if(approve)approve.disabled=true;
  message.textContent='Bitte Spielerzeile und Wert im vollständigen Originalbild vergleichen. Erst danach zuordnen.';
 }catch(error){message.textContent='Originalbild nicht verfügbar: '+error.message}
 finally{button.disabled=false}
}
async function attachProfileCapture(card){
 const id=card.dataset.reviewId,record=(cache.reviews||[]).find(r=>r.id===id);
 const selection=selectedProfileCaptures.get(id);
 const message=card.querySelector('.native-review-message'),btn=card.querySelector('[data-native-capture-attach]');
 if(cache.reviewWritesEnabled!==true||!selection||!record||record.kind!=='profile')return;
 const replacing=Boolean(record.evidence_sha);
 if(card.querySelector('[data-native-capture-choice]')?.value!==selection.id){
  message.textContent='Andere Aufnahme gewählt. Bitte diese zuerst öffnen und kontrollieren.';return;
 }
 if(!window.confirm('Ist die Spielerzeile mit dem richtigen Wert vollständig sichtbar und gehört dieses Originalbild wirklich zu diesem Prüffall?'))return;
 btn.disabled=true;message.textContent='Bestätigte Originalaufnahme wird privat zugeordnet .';
 try{
  const reason=card.querySelector('[data-native-review-reason]')?.value.trim()||'';
  if(replacing&&reason.length<8)throw Error('Begründung für Bildtausch erforderlich');
  const result=await binaryRequest('/api/reviews/'+encodeURIComponent(id)+'/evidence',{
   method:replacing?'PATCH':'PUT',headers:{'Content-Type':'image/png',
    ...(replacing?{'If-Match':record.evidence_sha,'X-Evidence-Reason':encodeURIComponent(reason)}:{})},body:selection.blob});
  if(!card.isConnected)return;
  if(result.sha256!==selection.sha256)throw Error('Abweichender Hash beim Verknüpfen');
  record.evidence_sha=result.sha256;
  card.dataset.evidence='with';
  card.querySelector('.native-review-evidence-status').textContent='Bild hinterlegt';
  const panel=card.querySelector('.native-review-picture');
  panel.querySelector('[data-native-review-file]')?.closest('label')?.remove();
  panel.querySelector('[data-native-review-upload]')?.remove();
  panel.querySelector('.native-private-capture-gallery')?.remove();
  selectedProfileCaptures.delete(id);
  const old=reviewBlobUrls.get('candidate-'+id);if(old){URL.revokeObjectURL(old);reviewBlobUrls.delete('candidate-'+id)}
  const previousUrl=reviewBlobUrls.get(id);if(previousUrl){URL.revokeObjectURL(previousUrl);reviewBlobUrls.delete(id)}
  message.textContent=(replacing?'Bisheriges Bild ersetzt und protokolliert.':'Beleg privat zugeordnet.')+' Wert separat prüfen und speichern; keine automatische Freigabe.';
  await loadReviewImage(card);
 }catch(error){message.textContent='Nicht zugeordnet: '+error.message;btn.disabled=false}
}
async function replaceReviewScreenshot(card){
 if(cache.reviewWritesEnabled!==true)return;
 const id=card.dataset.reviewId,record=(cache.reviews||[]).find(x=>x.id===id);
 const file=card.querySelector('[data-native-review-replace-file]')?.files?.[0];
 const reason=card.querySelector('[data-native-review-reason]')?.value.trim()||'';
 const message=card.querySelector('.native-review-message'),button=card.querySelector('[data-native-review-replace]');
 if(!file||!record?.evidence_sha){message.textContent='Bitte Ersatzbild auswählen.';return}
 if(reason.length<8){message.textContent='Bitte den Grund für den Bildtausch eintragen.';return}
 if(!window.confirm('Dieses Bild ersetzt den bisherigen Beleg. Hast du Name, vollständig sichtbare Zeile und Wert geprüft?'))return;
 button.disabled=true;message.textContent='Geprüften Ersatzbeleg sicher hinterlegen .';
 try{
  const payload=await normalizeReviewImage(file);
  const hash=await evidenceHash(payload);
  if(!card.isConnected||!sessionToken)return;
  const result=await binaryRequest('/api/reviews/'+encodeURIComponent(id)+'/evidence',{
   method:'PATCH',headers:{'Content-Type':payload.type,'If-Match':record.evidence_sha,'X-Evidence-Reason':encodeURIComponent(reason)},body:payload});
  if(!card.isConnected)return;
  if(!result.ok||result.sha256!==hash)throw Error('Ersetzen fehlgeschlagen oder Bild-Prüfsumme abweichend');
  record.evidence_sha=result.sha256;
  const url=reviewBlobUrls.get(id);if(url){URL.revokeObjectURL(url);reviewBlobUrls.delete(id)}
  const candidate=reviewBlobUrls.get('candidate-'+id);if(candidate){URL.revokeObjectURL(candidate);reviewBlobUrls.delete('candidate-'+id)}
  selectedProfileCaptures.delete(id);
  card.querySelector('.native-review-evidence-status').textContent='Bild ersetzt';
  card.querySelector('[data-native-review-replace-file]').value='';
  message.textContent='Ersatzbild privat gespeichert und im Admin-Log protokolliert. Der Prüffall bleibt offen.';
  await loadReviewImage(card);
 }catch(error){message.textContent='Bild nicht ersetzt: '+error.message}
 finally{button.disabled=false}
}
async function attachReviewScreenshot(card){
 if(cache.reviewWritesEnabled!==true)return;
 const id=card.dataset.reviewId,file=card.querySelector('[data-native-review-file]')?.files?.[0];
 const message=card.querySelector('.native-review-message');
 if(!file){message.textContent='Bitte zuerst den passenden Screenshot auswählen.';return}
 const upload=card.querySelector('[data-native-review-upload]');upload.disabled=true;
 message.textContent='Bild wird privat gesichert …';
 try{
  const payload=await normalizeReviewImage(file);
  const hash=await evidenceHash(payload);
  if(!card.isConnected||!sessionToken)return;
  const body=await binaryRequest('/api/reviews/'+encodeURIComponent(id)+'/evidence',{method:'PUT',headers:{'Content-Type':payload.type},body:payload});
  if(!card.isConnected)return;
  if(body.sha256!==hash)throw Error('Upload fehlgeschlagen oder Bild-Prüfsumme abweichend');
  const record=(cache.reviews||[]).find(x=>x.id===id);
  if(record)record.evidence_sha=body.sha256;
  card.dataset.evidence='with';
  card.querySelector('.native-review-evidence-status').textContent='Bild hinterlegt';
  const panel=card.querySelector('.native-review-picture');
  panel.querySelector('label')?.remove();upload.remove();
  message.textContent='Bild geschützt hinterlegt. Bitte ansehen, korrigieren und speichern.';
  await loadReviewImage(card);
 }catch(error){message.textContent='Nicht hochgeladen: '+error.message;upload.disabled=false}
}
async function completeReview(card,action){
 if(cache.reviewWritesEnabled!==true||!['R4','R5'].includes(officer?.role))return;
 const generation=sessionGeneration,live=()=>card.isConnected&&panel==='reviews'&&generation===sessionGeneration;
 let completion=reviewCompletions.get(card);
 if(!live()||completion?.busy)return;
 const item=(cache.reviews||[]).find(x=>x.id===card.dataset.reviewId);
 if(!item)return;
 const message=card.querySelector('.native-review-message'),reason=card.querySelector('[data-native-review-reason]')?.value.trim();
 if(!completion){
 if(!reason||reason.length<8){message.textContent='Bitte kurz begründen, was geprüft wurde.';return}
 const body={action,reason};
 if(action==='approve'){
  if(item.context?.warning||selectedProfileCaptures.has(item.id)){message.textContent=officerCopy(officerLanguage(card.ownerDocument))('pending');return}
  if(!item.evidence_sha){message.textContent='Ohne Bildbeleg keine Freigabe.';return}
  if(!reviewBlobUrls.has(item.id)){message.textContent='Originalbild zuerst laden und Prüfsumme kontrollieren.';return}
  body.evidence_sha=item.evidence_sha;
  if(item.kind==='identity'){
   const chosen=card.querySelector('[data-native-review-member]')?.value;
   if(!chosen||!cache.reviewMembers?.some(m=>m.id===chosen)){message.textContent='Bitte einen Spieler aus der Suche auswählen.';return}
   body.member_id=chosen;
  }else if(['profile','vs_day'].includes(item.kind)){
   const value=reviewNumericValue(card.querySelector('[data-native-review-value]')?.value);
   if(value===null){message.textContent='Bitte einen gültigen, bestätigten Wert eintragen.';return}
   body.corrected_value=value;
  }else{message.textContent='Dieser Falltyp kann nicht direkt freigegeben werden.';return}
 }
 if(!window.confirm(action==='approve'?'Wert nach Bildprüfung verbindlich speichern?':'Prüfauftrag mit Begründung schließen?'))return;
 completion={body,status:action==='approve'?'approved':'dismissed',busy:false,sent:false};
 reviewCompletions.set(card,completion);
 }
 completion.busy=true;
 const buttons=[...card.querySelectorAll('button')];
 const disabledBefore=buttons.map(button=>button.disabled);
 buttons.forEach(button=>button.disabled=true);
 card.querySelectorAll('input').forEach(input=>{input.disabled=true});
 message.textContent='Wird gespeichert und protokolliert …';
 let posting=false;
 try{
  // After a submitted decision, retries only read. A lost response must never resubmit approval.
  if(!completion.sent){
   completion.sent=true;posting=true;
   const receipt=await request('/api/reviews/'+encodeURIComponent(item.id)+'/resolve',{method:'POST',body:completion.body});
   posting=false;
   if(!live())return;
   if(receipt?.ok!==true||receipt.review_id!==item.id||receipt.status!==completion.status||receipt.kind!==item.kind)
    throw Error('Quittung fehlt oder passt nicht zum Prüffall. Speicherstatus erneut prüfen.');
  }
  const closed=await request('/api/reviews?status='+completion.status);if(!live())return;
  const saved=Array.isArray(closed)?closed.find(row=>row.id===item.id):null;
  const decision=saved?.resolution,body=completion.body;
  if(saved?.status!==completion.status||decision?.action!==body.action||decision.reason!==body.reason||
   (body.action==='approve'&&(saved.evidence_sha!==body.evidence_sha||decision.evidence_sha!==body.evidence_sha||
    (item.kind==='identity'?decision.member_id!==body.member_id:decision.corrected_value!==body.corrected_value))))
   throw Error('Rücklesekontrolle bestätigt die gespeicherte Entscheidung nicht. Speicherstatus erneut prüfen.');
  cache.reviews=cache.reviews.filter(x=>x.id!==item.id);
  const target=card.closest('#native-admin-content');
  renderReviews(target,target.querySelector('#review-search-native')?.value||'');
  const status=target.querySelector('#native-review-finished');
  if(status){
    const t=officerCopy(officerLanguage(status.ownerDocument));
    status.textContent=t('verifiedWrite')+' · '+(item.source_name||t('reviews'));
    status.dataset.completedReview=item.id;
   }
   if(completion.status==='approved'){
    delete cache.members;delete cache.vs;delete cache.donations;delete cache.playerReadings;delete cache.allianceTrends;
   }
  const next=target.querySelector('.native-review-card');
  if(next){
   next.open=true;
   next.querySelector('summary')?.focus();
  }else if(status){
   status.tabIndex=-1;
   status.focus();
  }
 }catch(error){
  if(!live())return;
  const rejected=posting&&error.status>=400&&error.status<500;
  if(rejected){reviewCompletions.delete(card);card.querySelectorAll('input').forEach(input=>{input.disabled=false})}
  message.textContent=(rejected?'Nicht gespeichert: ':'Speicherstatus noch nicht bestätigt: ')+error.message;
  buttons.forEach((button,index)=>{
   button.disabled=rejected?disabledBefore[index]:button.dataset.nativeReviewResolve!==completion.body.action;
   if(!rejected&&button.dataset.nativeReviewResolve===completion.body.action)button.textContent='Speicherstatus erneut prüfen';
  });
 }finally{
  completion.busy=false;
 }
}

export async function renderNativeAdmin(mount,{expired=false}={}){
 if(mount.ownerDocument.defaultView?.location.hash==='#review')panel='reviews';
 if(!sessionToken){
  mount.innerHTML='<section class="native-admin native-login"><div><img class="cc-sun" width="72" height="72" src="/assets/port/sun-192.png" alt=""><span class="admin-eyebrow">RZSN / R4–R5</span><h1>Command Center</h1><p>Melde dich mit deinem Offizierscode an. Alle privaten Daten bleiben bei Cloudflare.</p><form id="native-officer-login"><label>Offizierscode<input type="password" name="code" autocomplete="off" required placeholder="RZSN-…"></label><button type="submit">Anmelden</button><p id="native-login-status" role="status"></p></form></div></section>';
  if(expired)mount.querySelector('#native-login-status').textContent=officerCopy(officerLanguage(mount.ownerDocument))('expired');
  localizeOfficerTree(mount);
  return;
 }
 await view(mount);
 localizeOfficerTree(mount);
}
let pendingTrainSource='',pendingTrainLinks=[];
export async function openNativeTrain(mount,hash=''){
 pendingTrainSource=trainSourceFromHash(hash);pendingTrainLinks=trainLinksFromHash(hash);
 panel='train';
 await renderNativeAdmin(mount);
}
export async function openNativeReviews(mount){panel='reviews';if(sessionToken)await renderNativeAdmin(mount)}
export function initNativeAdmin(mount){
 if(mount.dataset.nativeReady)return;
 mount.dataset.nativeReady='1';
 // One observer translates late API renderers, forms and validation messages.
 // We observe child additions only: translating text nodes cannot recursively trigger itself.
 const Observer=mount.ownerDocument.defaultView?.MutationObserver;
 if(Observer){
  const localizer=new Observer(()=>localizeOfficerTree(mount));
  localizer.observe(mount,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
 }
 mount.addEventListener('input',event=>{
  if(!sessionToken||panel!=='train')return;
  const board=event.target.closest?.('[data-native-train-timetable]');
   if(board&&event.target.matches('[data-duty-start],[data-duty-order] input'))board.querySelector('[data-duty-grid]').replaceChildren();
   if(board&&event.target.matches('[data-duty-style]'))cache.trainSheet.style=Number(event.target.value);
   if(board&&event.target.matches('[data-duty-filter],[data-duty-find]')){
    const needle=board.querySelector('[data-duty-find]').value.trim().normalize('NFKC').toLowerCase(),tag=board.querySelector('[data-duty-filter]').value;
    for(const row of board.querySelectorAll('[data-duty-person]'))row.hidden=!row.dataset.dutyPerson.includes(needle)||!!tag&&!row.dataset.tags.split(' ').includes(tag);
   }
   if(event.target.matches?.('[data-train-sheet-filter]'))filterTrainPlan(event.target.closest('[data-native-train-timetable]'),event.target.value);
  if(event.target.matches?.('[data-train-candidate-filter]'))filterTrainCandidates(event.target.closest('[data-native-train-timetable]'),event.target.value);
  if(event.target.matches?.('[data-train-war-member]')){
   const section=event.target.closest('[data-native-train-timetable]');
   const existing=cache.trainSheet?.model?.warObservations?.find(r=>r.memberId===event.target.value);
   section.querySelector('[data-train-war-kind]').value=existing?.kind||'';
   section.querySelector('[data-train-war-note]').value=existing?.note||'';
  }
  if(event.target.matches?.('[data-train-identity-search]')){
   const row=event.target.closest('[data-train-identity-row]');
   const model=cache.trainSheet?.model,review=model?.identityReviews.find(r=>r.key===row.dataset.trainIdentityKey);
   const select=row.querySelector('[data-train-identity-select]');
   if(review&&select)select.innerHTML=trainIdentityChoices(review,model.identityOptions,event.target.value,select.value,officerLanguage(mount.ownerDocument));
  }
  const draftFields={'trainMessageName':'messageName','trainMessageReason':'messageReason','trainMessageNext':'messageNext','trainMessageNotes':'messageNotes'};
  if(event.target.matches?.('[data-train-message-name],[data-train-message-reason],[data-train-message-next],[data-train-message-notes]')){
   cache.trainSheet??={checked:new Set()};
   const key=Object.keys(draftFields).find(k=>Object.hasOwn(event.target.dataset,k));
   if(key)cache.trainSheet[draftFields[key]]=event.target.value;
   if(key==='trainMessageName'){
    cache.trainSheet.selectedMemberId=null;cache.trainSheet.messageReason='';
    const section=event.target.closest('[data-native-train-timetable]');
    section.querySelector('[data-train-selected-status]').textContent=officerCopy(officerLanguage(mount.ownerDocument))('draftManual');
    section.querySelector('[data-train-message-reason]').value='';
    const draftLabel=section.querySelector('[data-train-selected-label]');if(draftLabel)draftLabel.remove();
    section.querySelectorAll('[data-train-use-member]').forEach(b=>{b.setAttribute('aria-pressed','false');b.textContent=officerCopy(officerLanguage(mount.ownerDocument))('choose');});
   }
  }
  if(event.target.matches?.('[data-train-message-vip]')){
   cache.trainSheet??={checked:new Set()};cache.trainSheet.vipDraft??={};
   const section=event.target.closest('[data-native-train-timetable]'),slot=event.target.dataset.trainMessageVip,other=slot==='1'?'2':'1';
   if(event.target.value&&cache.trainSheet.vipDraft[other]===event.target.value)event.target.value='';
   cache.trainSheet.vipDraft[slot]=event.target.value;
    const summary=event.target.closest('.rz-vip')?.querySelector('summary');
    if(summary)summary.textContent='VIP '+slot+' - '+(event.target.selectedOptions[0]?.dataset.name||'-');
   const feedback=section.querySelector('[data-vip-feedback="'+slot+'"]');
   if(feedback){
    const saved=cache.trainSheet.savedVips?.[slot];
    feedback.textContent=(saved?.vip_member_id||'')===event.target.value?(saved?.vip_name||'Not assigned'):'Draft - not saved';
   }
   for(const pick of section.querySelectorAll('[data-vip-pick]'))pick.disabled=Object.values(cache.trainSheet.vipDraft).includes(pick.dataset.vipPick);
   for(const select of section.querySelectorAll('[data-train-message-vip]')){
    const opposite=select.dataset.trainMessageVip==='1'?'2':'1';
    for(const option of select.options)option.disabled=!!option.value&&option.value===cache.trainSheet.vipDraft[opposite];
   }
  }
  if(event.target.matches?.('[data-train-duty]')){
   cache.trainSheet??={checked:new Set()};cache.trainSheet.checked??=new Set();
   const i=Number(event.target.dataset.trainDuty),day=cache.trains?.today;
   if(event.target.checked)cache.trainSheet.checked.add(i);else cache.trainSheet.checked.delete(i);
   cache.trainSheet.checkDay=day;
   const count=event.target.closest('[data-native-train-timetable]')?.querySelector('[data-train-duty-count]');if(count)count.textContent=cache.trainSheet.checked.size+' / 6';
   const badge=event.target.closest('[data-native-train-timetable]')?.querySelector('[data-duty-progress]');if(badge)badge.textContent=cache.trainSheet.checked.size+'/6';
    const chip=mount.querySelector('[data-td-check]');if(chip)chip.textContent=cache.trainSheet.checked.size+'/6';
    const progress=event.target.closest('[data-native-train-timetable]')?.querySelector('[data-train-duty-progress]');if(progress)progress.value=cache.trainSheet.checked.size;
   try{mount.ownerDocument.defaultView.sessionStorage.setItem('rzsn-train-checklist:'+encodeURIComponent(officer?.name||'')+':'+day,JSON.stringify([...cache.trainSheet.checked]));}catch{}
  }
 });
 mount.addEventListener('toggle',event=>{
  if(event.target.matches?.('.native-train-history')&&mount.contains(event.target))trainHistoryExpanded=event.target.open;
 },true);
 mount.lang=officerLanguage(mount.ownerDocument);
 mount.dir=mount.lang==='ar'?'rtl':'ltr';
 mount.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&(cache.evidence||cache.detail)){
   event.preventDefault();event.stopPropagation();closeTopLayer(mount.querySelector('#native-admin-content'));
  }
 });
 mount.addEventListener('click',async event=>{
  const control=event.target.closest?.('[data-oc-metric],[data-oc-donation],[data-oc-history],[data-oc-panel],[data-oc-ride],[data-oc-record]:not([data-native-action])');
  if(control){
   if(!sessionToken)return;
   const content=mount.querySelector('#native-admin-content');
   if(control.dataset.ocRecord)showOfficerDetail(content,{kind:'record',area:panel,id:control.dataset.ocRecord},control);
   else if(control.dataset.ocDonation)showOfficerDetail(content,{kind:'donations',id:control.dataset.ocDonation,week:cache.donationView?.week},control);
   else if(control.dataset.ocMetric)showOfficerDetail(content,{kind:'metric',id:cache.currentProfile?.member.id,key:control.dataset.ocMetric},control);
   else if(control.hasAttribute('data-oc-history'))revealOfficerItem(content.querySelector('[data-native-member-history]'));
   else if(control.dataset.ocPanel)await navigateOfficer(mount,{panel:control.dataset.ocPanel,week:control.dataset.ocWeek},control);
   else if(control.dataset.ocRide){
    const date=control.dataset.ocRide,slot=Number(control.dataset.ocSlot)||1;
    if(panel==='train')showOfficerDetail(content,{kind:'ride',date,slot},control);
    else await navigateOfficer(mount,{panel:'train',date,slot},control);
   }
   return;
  }
  const vipEditor=event.target.closest?.('[data-oc-vip-editor]');
  if(vipEditor&&panel==='train'&&sessionToken){
   const content=mount.querySelector('#native-admin-content');
   const slot=Number(vipEditor.dataset.ocVipEditor);
   const date=cache.detail?.date;
    if(!date||cache.detail?.slot!==slot)return;
    dismissDetails(content);content.querySelector('.td-board')?.desk?.open('vip',vipEditor,{date,slot});
    return;
  }
  const cmd=event.target.closest?.('[data-duty-move],[data-duty-preview],[data-duty-export],[data-duty-plan-copy],[data-duty-share],[data-duty-sheet]');
  if(cmd){
   const state=cache.trainSheet,m=state?.model,board=cmd.closest('[data-native-train-timetable]');
   if(!board||!sessionToken||panel!=='train')return;
   const q=s=>board.querySelector(s),feedback=q(cmd.hasAttribute('data-duty-share')?'[data-duty-share-status]':cmd.hasAttribute('data-duty-sheet')?'[data-train-copy-status]':'[data-duty-feedback]');
   const grid=q('[data-duty-grid]'),start=q('[data-duty-start]'),day=cache.trains.today;
   if(!m||state.stale||q('[data-train-sheet-sync]').disabled){if(feedback)feedback.textContent='Plan zuerst aktualisieren.';return;}
   const members=m.activeOfficers,person=id=>members.find(x=>x.id===id);
   const preview=()=>trainDutyPlan(m,start.value,[...board.querySelectorAll('[data-duty-order] input:checked')].map(x=>person(x.value)).filter(Boolean));
   try{
    if(cmd.dataset.dutyMove){
     const row=cmd.closest('.rz-order'),other=cmd.dataset.dutyMove==='1'?row.nextElementSibling:row.previousElementSibling;
     if(other)cmd.dataset.dutyMove==='1'?other.after(row):other.before(row);
     grid.replaceChildren();return;
    }
    if(cmd.hasAttribute('data-duty-preview')){
     if(!start.value||!start.checkValidity()||!preview().length)throw Error('Start und R4 prüfen.');
     grid.innerHTML=preview().map(d=>'<label>'+e(d.date)+(d.locked?' '+e(d.person?.name||d.source||'R5'):'<select data-cover="'+e(d.date)+'">'+members.map(x=>'<option value="'+e(x.id)+'" '+(d.person?.id===x.id?'selected ':'')+(m.absent.some(a=>a.member_id===x.id&&a.start_date<=d.date&&a.end_date>=d.date)?'disabled':'')+'>'+e(x.name)+'</option>').join('')+'</select>'+(d.source?' · Plan '+e(d.source):''))+'</label>').join('');
     feedback.textContent='Vertretung im Tagesfeld wählen. Für einen Tausch beide Tage ändern.';return;
    }
    if(cmd.hasAttribute('data-duty-export')){
     const who=q('[data-duty-who]').value,dates=m.dutyDates.filter(d=>!d.estimated&&d.member?.id===who).map(d=>d.date);
     if(!dates.length)throw Error('Kein zugeordneter Termin im Plan.');
     const w=board.ownerDocument.defaultView,a=board.ownerDocument.createElement('a');
     a.href=w.URL.createObjectURL(new w.Blob([dutyIcs(dates,q('[data-duty-alarm]').checked)],{type:'text/calendar'}));
     a.download='RZSN.ics';a.click();w.setTimeout(()=>w.URL.revokeObjectURL(a.href),30000);feedback.textContent=dates.length+' Termine';return;
    }
    if(cmd.hasAttribute('data-duty-share')){
     const title='RZSN Train · '+day;
     const names=[...board.querySelectorAll('[data-train-message-vip]')].map(x=>x.selectedOptions[0]?.dataset.name||'—');
     if(state.shared?.status==='done'&&state.checked.size!==6)throw Error('Aufgabe bereits abgeschlossen. In Aufgaben erneut oeffnen.');
     const description=['R4 '+officer.name,'Train 1 / 2 (Plan) '+m.upcoming[0].slots.map((s,i)=>i===1&&state.selectedMemberId?state.messageName:s.member?.name||s.source||'-').join(' / '),'VIP 1 / 2 (Entwurf) '+names.join(' / '),...[...board.querySelectorAll('[data-train-duty]')].map(x=>(x.checked?'[x] ':'[ ] ')+x.parentElement.textContent.trim()),q('[data-train-message-notes]').value].join('\n');
     if(description.length>1200)throw Error('Übergabe bitte kürzen.');
     if(!window.confirm('Als gemeinsame R4-Aufgabe speichern?\n'+description))return;
     cmd.disabled=true;
     const read=async()=>{const {tasks}=await request('/api/operations');if(!Array.isArray(tasks)||tasks.length>=300)throw Error('Aufgabenliste unvollständig.');return tasks.filter(x=>x.title===title&&x.due_date===day)};
     const old=await read();
     if(!board.isConnected||panel!=='train'||state!==cache.trainSheet)return;
     if(old.length>1||old[0]?.id!==state.shared?.id||old[0]?.description!==state.shared?.description||old[0]?.updated_at!==state.shared?.updated_at)throw Error('Stand geändert. Bitte neu laden.');
     await request('/api/operations/tasks',{method:'POST',body:{...(old.length?{id:old[0].id}:{}),title,due_date:day,status:state.checked.size===6?'done':'in_progress',description}});
     const saved=await read();
     if(saved.length!==1||saved[0].description?.trim()!==description.trim())throw Error('Speicherstand unklar. Neu laden.');
     state.shared=saved[0];q('[data-duty-share-text]').textContent=description;feedback.textContent='R4-Aufgabe gespeichert und geprüft.';return;
    }
    let lines=[];
    if(cmd.hasAttribute('data-duty-sheet')){
     const fresh=await request('/api/train-manager');
     if(fresh.today!==day||!board.isConnected)throw Error('Tag gewechselt. Neu laden.');
     const pair=[1,2].map(n=>fresh.history.filter(x=>x.date===day&&x.slot===n&&x.status==='completed'&&x.linked&&x.member_id));
     if(pair.some(a=>a.length!==1))throw Error('Beide Fahrten zuerst als gefahren bestätigen.');
     lines=[pair.map(a=>a[0].driver).join('\t')];
     if(pair.some(a=>!a[0].driver||/^[=+@-]|[\t\r\n]/.test(a[0].driver)))throw Error('Namen manuell prüfen.');
    }else{
     if(!grid.children.length)throw Error('Bitte Vorschau erstellen.');
     lines=preview().map(d=>{
      const select=q('[data-cover="'+d.date+'"]');
      const name=d.locked?d.person?.name||d.source:person(select?.value)?.name;
      if(!name||select?.selectedOptions[0]?.disabled||/^[=+@-]|[\t\r\n]/.test(name))throw Error('Vertretung prüfen · '+d.date);
      return d.date+'\t'+name;
     });
    }
    await window.navigator.clipboard.writeText(lines.join('\n'));feedback.textContent='Kopiert · vor dem Einfügen Datum und Namen prüfen.';
   }catch(error){if(feedback)feedback.textContent=error.message;}finally{cmd.disabled=false;}
   return;
  }
  const trainSheetControl=event.target.closest?.('[data-train-sheet-sync],[data-train-sheet-import],[data-train-copy],[data-train-use-member],[data-train-confirm-name],[data-train-war-save],[data-train-war-remove]');
  if(trainSheetControl){
   const section=trainSheetControl.closest('[data-native-train-timetable]');
   if(!section||!sessionToken||panel!=='train')return;
   if(trainSheetControl.hasAttribute('data-train-war-save')||trainSheetControl.hasAttribute('data-train-war-remove')){
    const state=cache.trainSheet,model=state?.model,status=section.querySelector('[data-train-war-status]');
    if(!model||state.stale||!['R4','R5'].includes(officer?.role)||section.querySelector('[data-train-sheet-sync]').disabled)return;
    const date=model.upcoming[0].date,memberId=section.querySelector('[data-train-war-member]').value,kind=section.querySelector('[data-train-war-kind]').value,note=section.querySelector('[data-train-war-note]').value.trim();
    if(!model.eligible.some(m=>m.id===memberId)){status.textContent='Select an eligible member.';return;}
    const remove=trainSheetControl.hasAttribute('data-train-war-remove');
    const record={date,memberId,kind,note};
    if(!remove&&!validWarObservations([record],date,model.eligible).length){status.textContent='Choose a contribution and enter the specific observed action.';return;}
    if(!remove&&!window.confirm('Confirm that you observed this contribution or checked its battle report? Local draft only.'))return;
    const updated=[...(model.warObservations||[]).filter(r=>r.memberId!==memberId),...(remove?[]:[record])];
    state.model=applyWarObservation(model,updated);state.warEditorOpen=true;state.warMemberId=memberId;
    if(state.selectedMemberId===memberId){const candidate=state.model.candidates.items.find(m=>m.id===memberId);state.messageReason=candidateReason(candidate,state.model.candidates,state.model.recommendations.allItems?.find(m=>m.id===memberId));}
    renderTrain(mount.querySelector('#native-admin-content'));
    const replacement=mount.querySelector('[data-native-train-timetable]');
    replacement.querySelector('[data-train-war-status]').textContent=remove?'Local observation removed.':'Local contribution recorded; recommendations updated.';
    return;
   }
   if(trainSheetControl.hasAttribute('data-train-confirm-name')){
    const state=cache.trainSheet,review=state?.model?.identityReviews?.find(r=>r.key===trainSheetControl.dataset.trainConfirmName);
    const id=trainSheetControl.closest('[data-train-identity-row]')?.querySelector('[data-train-identity-select]')?.value;
    if(!review||!id||!state.model.identityOptions.some(m=>m.id===id))return;
    const status=section.querySelector('[data-train-sheet-status]');
    if(!['R4','R5'].includes(officer?.role)){status.textContent='Only R4/R5 may confirm member aliases.';return;}
    const serverEnabled=ALLIANCE_CONFIG.trainRegistryWriteEnabled===true;
    if(!window.confirm('Confirm that "'+review.source+'" and "'+state.model.identityOptions.find(m=>m.id===id).name+'" are the same player? '+(serverEnabled?'This saves the alias in the member registry.':'This saves a local preview link only.')))return;
    if(!serverEnabled){
     const key='rzsn-train-links:'+encodeURIComponent(officer?.name||'')+':'+trainSheetExportUrl(state.source);
     let links={};try{links=JSON.parse(window.localStorage.getItem(key)||'{}');}catch{}
     if(!links||typeof links!=='object'||Array.isArray(links))links={};
     try{window.localStorage.setItem(key,JSON.stringify({...links,[review.key]:id}));}
     catch{status.textContent='Local storage unavailable; link not saved.';return;}
     section.querySelector('[data-train-sheet-sync]').click();return;
    }
    const generation=sessionGeneration;
    const path='/api/member/'+encodeURIComponent(id)+'/aliases';
    const normalizeAlias=v=>String(v??'').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('en-US');
    if(state.aliasSaving)return;
    state.aliasSaving=true;
    const controls=[...section.querySelectorAll('[data-train-confirm-name],[data-train-sheet-sync]')];
    controls.forEach(button=>button.disabled=true);
    status.textContent='Saving confirmed member alias...';
    let saved=false,refreshing=false;
    try{
     await request(path,{method:'POST',body:{alias:review.source,reason:'Officer confirmed same player in train spreadsheet.'}});
     saved=true;
     const receipt=await request(path);
     if(!Array.isArray(receipt.aliases)||!receipt.aliases.some(a=>normalizeAlias(a.alias)===normalizeAlias(review.source)&&a.verified!==false&&a.verified!==0&&a.confirmed!==false&&a.confirmed!==0))throw Error('Alias not found in registry reread.');
     if(generation!==sessionGeneration||!section.isConnected||panel!=='train')return;
     state.aliasFetchedAt=0;state.aliases={};
     status.textContent='Alias verified in member registry. Refreshing plan...';
     const sync=section.querySelector('[data-train-sheet-sync]');sync.disabled=false;refreshing=true;sync.click();
    }catch(error){
     if(generation===sessionGeneration&&section.isConnected)status.textContent=saved?'Save response received, but registry verification failed. Refresh before retrying.':error.status===409?'Name belongs to another member. Review the identity; nothing linked locally.':'Alias not confirmed: '+String(error.message||error);
    }finally{state.aliasSaving=false;if(section.isConnected)controls.filter(button=>button!==section.querySelector('[data-train-sheet-sync]')||!refreshing).forEach(button=>button.disabled=false);}
    return;
   }
   if(trainSheetControl.hasAttribute('data-train-use-member')){
    const candidate=cache.trainSheet?.model?.candidates?.items.find(m=>m.id===trainSheetControl.dataset.trainUseMember);
    if(!candidate||cache.trainSheet.stale||section.querySelector('[data-train-sheet-sync]').disabled)return;
    const state=cache.trainSheet;
    activeTrail?.push(trainSheetControl);
    state.trainView='handover';state.selectedMemberId=candidate.id;state.warMemberId=candidate.id;state.messageName=candidate.name;state.messageReason=candidateReason(candidate,state.model.candidates,(state.model.recommendations?.allItems||state.model.recommendations?.items||[]).find(m=>m.id===candidate.id));
    for(const key of ['1','2'])if(state.vipDraft?.[key]===candidate.id)state.vipDraft[key]='';
    state.screen={view:'today',layer:'handover',filters:{},size:20};
    renderTrain(mount.querySelector('#native-admin-content'));
    const replacement=mount.querySelector('[data-native-train-timetable]');
    replacement.querySelector('[data-train-copy-status]').textContent=officerCopy(officerLanguage(mount.ownerDocument))('draftNote');
    replacement.querySelector('.rz-message').open=true;replacement.querySelector('[data-train-message-name]').focus();return;
   }
   if(trainSheetControl.hasAttribute('data-train-copy')){
    const kind=trainSheetControl.dataset.trainCopy;
    if(kind==='vip'){section.querySelector('[data-train-view=handover]')?.click();section.querySelector('.rz-message').open=true;}
     const name=kind==='vip'?section.querySelector('[data-train-message-vip="'+(trainSheetControl.dataset.trainVipSlot==='2'?'2':'1')+'"]').selectedOptions[0]?.dataset.name||'':section.querySelector('[data-train-message-name]').value.trim();
    const state=cache.trainSheet;
    const vipNames=[...section.querySelectorAll('[data-train-message-vip]')].map(select=>select.selectedOptions[0]?.dataset.name||'');
    const notes=section.querySelector('[data-train-message-notes]').value;
    const selectedVips=[...section.querySelectorAll('[data-train-message-vip]')].map(select=>select.value).filter(Boolean);
    const nameKey=v=>String(v||'').normalize('NFKC').trim().toLocaleLowerCase('en-US');
    const invalidVip=selectedVips.length!==new Set(selectedVips).size||selectedVips.some(id=>id===state.selectedMemberId||nameKey(state.model?.vipOptions.find(m=>m.id===id)?.name)===nameKey(section.querySelector('[data-train-message-name]').value));
    const next=section.querySelector('[data-train-message-next]').value.trim();
    const day=state.model?.upcoming[0];
    const value=state.stale&&['praise','summary','next','vip'].includes(kind)?'':invalidVip&&['vip','summary','next'].includes(kind)?'':kind==='next'?trainHandover({next,date:state.model?.nextDutyDate,checked:[...(state.checked||[])],name,vipNames,notes}):
     kind==='summary'&&day?['Date: '+day.date,'Train 1: '+(day.slots[0].member?.name||day.slots[0].source||'Not confirmed'),'Train 2 draft: '+(name||'Not selected'),'VIP drafts: '+vipNames.map(x=>x||'Not selected').join(' / '),'Notes: '+notes,'Draft only; verify in game before recording.'].join('\n'):['praise','invitation','vip'].includes(kind)?trainMessage(kind,name,section.querySelector('[data-train-message-reason]').value,Number(section.querySelector('[data-duty-style]').value)):copyTrainText(kind,name,next,section.querySelector('[data-train-message-reason]').value);
    const notice=section.querySelector('[data-train-copy-status]'),fallback=section.querySelector('[data-train-copy-fallback]');
    const copy=officerCopy(officerLanguage(mount.ownerDocument));
    if(!value){fallback.value='';fallback.hidden=true;notice.textContent=copy(state.stale?'draftRefresh':invalidVip?'distinctVIP':'draftRequired');return;}
    if(state.twoTrains&&section.desk){section.desk.preview(value,trainSheetControl);return}
    try{await window.navigator.clipboard.writeText(value);notice.textContent=copy('copied');fallback.hidden=true;fallback.value='';}
    catch{fallback.value=value;fallback.hidden=false;fallback.focus();fallback.select();notice.textContent=copy('selectCopy');}
    return;
   }
   const preview=autoPreview.delete(trainSheetControl),importPlan=trainSheetControl.hasAttribute('data-train-sheet-import');
   const tc=trainCopy(officerLanguage(mount.ownerDocument));
   const generation=sessionGeneration;
   const source=section.querySelector('[data-train-sheet-url]').value.trim(),status=section.querySelector('[data-train-sheet-status]');
   const state=cache.trainSheet||{checked:new Set()};
   if(state.importing||state.saving||trainSheetControl.disabled)return;
   const useDefault=!!state.useDefault;
   delete state.useDefault;
   if(!source){status.textContent=tc('checkSource');section.querySelector('.native-duty-source-settings').open=true;section.querySelector('[data-train-sheet-url]').focus();return;}
   const sourceControls=[...section.querySelectorAll('[data-train-sheet-sync],[data-train-sheet-import],[data-td=applySource],[data-td=defaultSource]')];
   state.importing=importPlan;
   sourceControls.forEach(b=>b.disabled=true);
   status.textContent=tc('checkSource')+' …';
   try{
    const rosterSnapshot=cache.trains.train_identities;
    trainSheetExportUrl(source);
    if(importPlan&&(!state.model||state.stale||trainSheetExportUrl(source)!==trainSheetExportUrl(state.source)))throw Error(tc('checkSource'));
    const [rows,identity,vs,donations,ops,trends]=await Promise.all([readTrainPlan(source,preview),rosterSnapshot??request('/api/identity-options?include_former=1'),
     request('/api/vs-intelligence').then(enrichVsWeeks).catch(()=>null),request('/api/donations-intelligence').catch(()=>null),request('/api/operations').catch(()=>null),request('/api/alliance-trends').catch(()=>null)]);
    if(generation!==sessionGeneration||!section.isConnected||panel!=='train'||state.saving)return;
    const members=Array.isArray(identity)?identity:identity.members;
    if(!Array.isArray(members))throw Error('Verified member registry unavailable.');
    // Older Workers need per-member alias lookups. A v43 snapshot already includes all verified aliases.
    const allNames=new Set(rows.filter(r=>r.date>='2026-12-09'||r.date>=new Date(Date.parse(cache.trains.today+'T00:00:00Z')-14*86400000).toISOString().slice(0,10)).flatMap(r=>[r.one,r.two]).filter(Boolean).map(n=>n.normalize('NFKC').trim().toLowerCase()));
    const knownNames=new Set(members.map(m=>String(m.name).normalize('NFKC').trim().toLowerCase()));
    const needAliases=[...allNames].some(n=>!knownNames.has(n));
    const aliasIssues=[];
    const priorAliases=!rosterSnapshot&&state.source===source&&Date.now()-(state.aliasFetchedAt||0)<300000?state.aliases||{}:{};
    for(const m of members)if(Object.hasOwn(priorAliases,m.id))m.aliases=priorAliases[m.id];
    if(!rosterSnapshot&&needAliases){
     const roster=members.filter(m=>!Object.hasOwn(priorAliases,m.id));
     for(let i=0;i<roster.length;i+=6){
      if(generation!==sessionGeneration||!section.isConnected||panel!=='train')return;
      await Promise.all(roster.slice(i,i+6).map(async m=>{
       try{
        const res=await request('/api/member/'+encodeURIComponent(m.id)+'/aliases');
        if(!Array.isArray(res.aliases))throw Error('Invalid alias response');
        m.aliases=res.aliases.filter(a=>a&&typeof a.alias==='string'&&a.verified!==false&&a.verified!==0&&a.confirmed!==false&&a.confirmed!==0).map(a=>({alias:a.alias,verified:true}));
       }catch{aliasIssues.push(m.id)}
      }));
     }
    }
    if(generation!==sessionGeneration||!section.isConnected||panel!=='train')return;
    let confirmedNames={};try{const value=JSON.parse(window.localStorage.getItem('rzsn-train-links:'+encodeURIComponent(officer?.name||'')+':'+trainSheetExportUrl(source))||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))confirmedNames=value;}catch{}
    if(state.setupLinks?.length){
     const verified=resolveSetupLinks(state.setupLinks,members);
     const conflicting=Object.entries(verified.links).filter(([alias,id])=>Object.hasOwn(confirmedNames,alias)&&confirmedNames[alias]!==id);
     const fresh=Object.entries(verified.links).filter(([alias,id])=>!Object.hasOwn(confirmedNames,alias));
     if(fresh.length&&window.confirm('Save these confirmed sheet name links on this device?\n'+fresh.map(([alias,id])=>alias+' → '+members.find(m=>m.id===id).name).join('\n'))){
      confirmedNames={...confirmedNames,...Object.fromEntries(fresh)};
      window.localStorage.setItem('rzsn-train-links:'+encodeURIComponent(officer?.name||'')+':'+trainSheetExportUrl(source),JSON.stringify(confirmedNames));
     }
     state.setupLinks=[];
     state.setupNotice=verified.issues.length||conflicting.length?'Some setup names could not be verified or conflict with saved links; review only those names.':'';
    }
    const liveSync=()=>generation===sessionGeneration&&section.isConnected&&panel==='train'&&!state.saving&&(!state.clockDay||state.clockDay===berlinTrainToday());
    const approve=items=>liveSync()&&mount.ownerDocument.defaultView.confirm(tc('importAsk')+'\n\n'+items.map(b=>
     b.date+' · '+tc('one')+' '+b.slot+' · '+members.find(m=>m.id===b.member_id)?.name).join('\n'));
    const syncResult=importPlan?await syncTrainAssignments({rows,source,trains:cache.trains,role:officer?.role,request:(url,opts)=>request(url==='/api/train-manager'?url+'?fresh=1':url,opts),live:liveSync,approve}):{enabled:false};
    if(!liveSync())return;
    if(syncResult.fresh){
     await formerArchiveFromTrain(syncResult.fresh,cache.diceMembers);
     if(!liveSync())return;
     cache.trains=syncResult.fresh;
     state.savedToday=[1,2].map(slot=>cache.trains.history.find(h=>h.date===cache.trains.today&&h.slot===slot&&h.status!=='cancelled'));
    }
    state.syncNotice=syncResult.enabled?
     tc('reviewImport')+' · '+syncResult.verified+(syncResult.review.length?' | '+tc('pending')+' · '+syncResult.review.join(', '):''):tc('preview');
    const inputs={rows,members,confirmedNames,history:cache.trains.history||[],today:cache.trains.today,absences:cache.trains.absences||[],aliasCoverageComplete:aliasIssues.length===0,vsWeeks:vs?.weeks||[],donationWeeks:donations?.weeks||[],protocolEvents:ops?.protocolEvents||[],protocolAvailable:Array.isArray(ops?.protocolEvents),vipHistory:Array.isArray(cache.trains.vip_passengers)?cache.trains.vip_passengers:null,diceResults:cache.dice,donationMinimum:Number.isSafeInteger(donations?.minimum)?donations.minimum:null,trends,warObservations:state.model?.warObservations||[]};
    const model=buildTrainTimetable(inputs);
    if(state.selectedMemberId){const refreshed=model.candidates.items.find(m=>m.id===state.selectedMemberId);if(!refreshed){state.selectedMemberId=null;state.messageName=undefined;state.messageReason='';}else{state.messageName=refreshed.name;state.messageReason=candidateReason(refreshed,model.candidates,(model.recommendations?.allItems||model.recommendations?.items||[]).find(m=>m.id===refreshed.id));}}
    for(const slot of ['1','2'])if(state.vipDraft?.[slot]&&(!model.vipOptions.some(m=>m.id===state.vipDraft[slot])||state.vipDraft[slot]===state.selectedMemberId))state.vipDraft[slot]='';
    const allowImport=cache.trains.train_slots===2&&!!cache.trains.sheet_url&&
     trainSheetExportUrl(source)===trainSheetExportUrl(cache.trains.sheet_url)&&Array.isArray(rosterSnapshot);
    delete state.sourceError;state.reopenSource=!preview&&state.screen?.view==='settings';state.importing=false;
    cache.trainSheet={...state,inputs,allowImport,syncIssues:!!syncResult.review?.length,shared:ops?.tasks?.find(x=>x.title==='RZSN Train \u00b7 '+cache.trains.today&&x.due_date===cache.trains.today),stale:false,registryWriteEnabled:ALLIANCE_CONFIG.trainRegistryWriteEnabled===true,source,model,aliasFetchedAt:Date.now(),aliases:Object.fromEntries(members.filter(m=>Array.isArray(m.aliases)).map(m=>[m.id,m.aliases])),status:tc('preview')+' · '+model.sourceCount+(aliasIssues.length?' · '+aliasIssues.length+' alias lookups unavailable':'')+(state.setupNotice?' | '+state.setupNotice:'')};
    if(!preview||state.provisioned===trainSheetExportUrl(source)){
     try{
      const store=mount.ownerDocument.defaultView.localStorage;
      if(useDefault){
       const officerKey='rzsn-train-source:'+encodeURIComponent(officer?.name||'');
       store.removeItem('rzsn-train-source:device');store.removeItem(officerKey);
       mount.ownerDocument.defaultView.sessionStorage.removeItem(officerKey);
      }else store.setItem('rzsn-train-source:device',trainSheetExportUrl(source));
     }catch{cache.trainSheet.status=tc('unverifiedWrite')}
     delete state.provisioned;delete cache.trainSheet.provisioned;
    }
    renderTrain(mount.querySelector('#native-admin-content'));
   }catch(error){
    if(generation===sessionGeneration&&section.isConnected&&!state.saving){
     state.importing=false;
     if(!preview)state.sourceError=source;
     state.stale=true;state.status=(importPlan?tc('unverifiedWrite'):tc('sourceOffline'))+' · '+String(error.message||error);
     state.model=null;state.syncNotice='';renderTrain(mount.querySelector('#native-admin-content'));
    }
   }finally{
    state.importing=false;
    for(const control of sourceControls)control.disabled=false;
   }
   return;
  }
  const vsControl=event.target.closest?.('[data-native-vs-day],[data-native-vs-category],[data-native-vs-weekly],[data-native-vs-more-group],[data-native-vs-history-week],[data-native-vs-copy-report],[data-native-vs-kpi-filter]');
  if(vsControl&&cache.vsView){
   const target=mount.querySelector('#native-admin-content'),state=cache.vsView;
   if(vsControl.hasAttribute('data-native-vs-copy-report')){
    const section=vsControl.closest('.native-vs-longterm'),language=officerLanguage(mount.ownerDocument);
    const report=buildVsLongTermReport(cache.vs.weeks,{...vsReportOptions(),language}),value=vsLongTermReportText(report,{language});
    try{
     if(!window.navigator?.clipboard?.writeText)throw Error('Clipboard unavailable');
     await window.navigator.clipboard.writeText(value);section.querySelector('[role=status]').textContent=language==='en'?'Report copied.':'Bericht kopiert.';
    }catch{
     const fallback=section.querySelector('.native-vs-report-fallback');fallback.value=value;fallback.hidden=false;fallback.focus();fallback.select();
     section.querySelector('[role=status]').textContent=language==='en'?'Select and copy the visible report text.':'Sichtbaren Berichtstext markieren und kopieren.';
    }return;
   }
   if(vsControl.hasAttribute('data-native-vs-history-week')){
    const selector=target.querySelector('#native-vs-week'),week=vsControl.dataset.nativeVsHistoryWeek;
    if(![...selector.options].some(option=>option.value===week))return;
    selector.value=week;renderVs(target);target.querySelector('#native-vs-week')?.focus({preventScroll:true});return;
   }
   const openGroups=[...target.querySelectorAll('[data-native-vs-group][open]')].map(node=>node.dataset.nativeVsGroup);
   if(vsControl.hasAttribute('data-native-vs-more-group')){
    const kind=vsControl.dataset.nativeVsMoreGroup;state.limits[kind]=(state.limits[kind]||10)+10;state.openGroups=openGroups;
    renderVsResults(target);
    (target.querySelector('[data-native-vs-more-group="'+kind+'"]')||target.querySelector('[data-native-vs-group="'+kind+'"] .native-vs-player > summary'))?.focus({preventScroll:true});return;
   }
   state.limits={};
   if(vsControl.hasAttribute('data-native-vs-category')){state.category=vsControl.dataset.nativeVsCategory;state.openGroups=state.category==='all'?['low']:[state.category];renderVsResults(target,'[data-native-vs-category="'+state.category+'"]');return;}
   state.day=vsControl.hasAttribute('data-native-vs-day')?Number(vsControl.dataset.nativeVsDay):-1;
   state.category=vsControl.hasAttribute('data-native-vs-kpi-filter')?vsControl.dataset.nativeVsKpiFilter:state.day>=0?'low':'all';
   state.query='';state.openGroups=state.category==='all'?['low']:[state.category];
   target.querySelector('#native-vs-search').value='';renderVsResults(target,'#native-vs-results-title');target.querySelector('#native-vs-results-title')?.scrollIntoView?.({block:'nearest'});return;
  }
  const donationControl=event.target.closest?.('[data-native-donation-category],[data-native-donation-weekly],[data-native-donation-more-group],[data-native-donation-history-week],[data-native-donation-copy-report]');
  if(donationControl&&cache.donationView){
   const target=mount.querySelector('#native-admin-content'),state=cache.donationView;
   if(donationControl.hasAttribute('data-native-donation-copy-report')){
    const section=donationControl.closest('.native-donation-summary'),language=officerLanguage(mount.ownerDocument);
    const week=(cache.donations?.weeks||[]).find(item=>item.week===state.week),value=donationReportText(week,{minimum:asCount(cache.donations?.minimum),language});
    try{
     if(!window.navigator?.clipboard?.writeText)throw Error('Clipboard unavailable');
     await window.navigator.clipboard.writeText(value);section.querySelector('.native-donation-report-actions [role=status]').textContent=language==='en'?'Report copied.':'Bericht kopiert.';
    }catch{
     const fallback=section.querySelector('.native-donation-report-fallback');fallback.value=value;fallback.hidden=false;fallback.focus();fallback.select();
     section.querySelector('.native-donation-report-actions [role=status]').textContent=language==='en'?'Select and copy the visible report text.':'Sichtbaren Berichtstext markieren und kopieren.';
    }return;
   }
   if(donationControl.hasAttribute('data-native-donation-history-week')){
    const selector=target.querySelector('#native-donation-week'),week=donationControl.dataset.nativeDonationHistoryWeek;
    if(![...selector.options].some(option=>option.value===week))return;
    selector.value=week;renderDonations(target);target.querySelector('#native-donation-week')?.focus({preventScroll:true});return;
   }
   const openGroups=[...target.querySelectorAll('[data-native-donation-group][open]')].map(node=>node.dataset.nativeDonationGroup);
   if(donationControl.hasAttribute('data-native-donation-more-group')){
    const kind=donationControl.dataset.nativeDonationMoreGroup;state.limits[kind]=(state.limits[kind]||10)+10;state.openGroups=openGroups;
    renderDonations(target);
    (target.querySelector('[data-native-donation-more-group="'+kind+'"]')||target.querySelector('#native-donation-results-title'))?.focus({preventScroll:true});return;
   }
   state.limits={};state.query='';
   if(donationControl.hasAttribute('data-native-donation-weekly'))state.category='all';
   else state.category=donationControl.dataset.nativeDonationCategory||'all';
   state.openGroups=state.category==='all'?['below']:state.category==='verified'?['below','met']:[state.category];
   renderDonations(target,null,'#native-donation-results-title');
   target.querySelector('#native-donation-results-title')?.scrollIntoView?.({block:'nearest'});return;
  }

  if(event.target.closest?.('.native-train-history > summary')){
   trainHistoryExpanded=!event.target.closest('.native-train-history').open;
   return;
  }
  const aliasAction=event.target.closest?.('[data-native-alias-open],[data-native-alias-cancel]');
  if(aliasAction){
   const details=aliasAction.closest('.native-member-aliases'),form=details?.querySelector('[data-native-alias-form]');
   if(!form)return;
   if(aliasAction.hasAttribute('data-native-alias-cancel')){
    form.reset();form.hidden=true;details.querySelector('[data-native-alias-open]').hidden=false;
    details.querySelector('[data-native-alias-status]').textContent='';
    details.querySelector('[data-native-alias-open]').focus();
   }else{
    form.hidden=false;aliasAction.hidden=true;form.elements.namedItem('alias').focus();
   }
   return;
  }
  const weeklyProof=event.target.closest?.('[data-native-weekly-evidence]');
  if(weeklyProof){
   await inspectEvidence(mount.querySelector('#native-admin-content'),{kind:'weekly',key:{
    capture_id:weeklyProof.dataset.nativeWeeklyEvidence,sha256:weeklyProof.dataset.nativeWeeklySha,
    weekly_rank:weeklyProof.dataset.nativeWeeklyRank,batch_id:weeklyProof.dataset.nativeWeeklyBatch,
    source_row:Number(weeklyProof.dataset.nativeWeeklySourceRow),source_row_y:Number(weeklyProof.dataset.nativeWeeklyY),
    state:weeklyProof.dataset.nativeWeeklyState}},weeklyProof);return;
  }
  const proof=event.target.closest?.('[data-native-stat-evidence],[data-native-stat-close],[data-native-stat-prev],[data-native-stat-next],[data-native-stat-link],[data-native-stat-browse]');
  if(proof){
   const area=mount.querySelector('#native-admin-content');
   if(proof.dataset.nativeStatEvidence)await inspectEvidence(area,{kind:'stat',key:proof.dataset.nativeStatEvidence},proof);
   else if(proof.hasAttribute('data-native-stat-close')){if(cache.evidence)closeTopLayer(area);else statViewer.close(area);}
   else if(proof.hasAttribute('data-native-stat-browse'))await statViewer.step(0);
   else if(proof.hasAttribute('data-native-stat-prev'))await statViewer.step(-1);
   else if(proof.hasAttribute('data-native-stat-next'))await statViewer.step(1);
   else if(proof.hasAttribute('data-native-stat-link'))await statViewer.link();
   return;
  }
  const expand=event.target.closest?.('[data-native-review-expand]');
  if(expand){
   const url=expand.querySelector('img')?.getAttribute('src')||'';
   const key=sourceImages.has(url)?url:[...reviewBlobUrls.entries()].find(([,v])=>v===url)?.[0];
   if(key&&url.startsWith('blob:')){
    const marker=Number.parseFloat(expand.querySelector('.native-source-marker')?.style.top);
    await inspectEvidence(mount.querySelector('#native-admin-content'),{kind:'review',key,marker},expand);
   }
   return;
  }
  const copySignal=event.target.closest('[data-cc-message]');
  if(copySignal){
   const de=officerLanguage(mount.ownerDocument)==='de';
   try{
    await mount.ownerDocument.defaultView.navigator.clipboard.writeText(copySignal.dataset.ccMessage);
    copySignal.textContent=de?'Kopiert':'Copied';
   }catch{
    const box=mount.ownerDocument.createElement('textarea');
    box.readOnly=true;box.value=copySignal.dataset.ccMessage;
    box.setAttribute('aria-label',de?'Nachricht manuell kopieren':'Copy message manually');
    copySignal.replaceWith(box);box.select();
   }
   return;
  }
  const period=event.target.closest('[data-cc-window]');
  if(period&&panel==='vs'){
   cache.signalRange=period.dataset.ccWindow==='8'?8:4;
   const area=period.closest('.cc-signals');
   area.outerHTML=renderMemberSignals(cache.vs.weeks,cache.vsGifts,cache.ops,cache.vsView.week,{language:officerLanguage(mount.ownerDocument),esc:e,windowSize:cache.signalRange});
   mount.querySelector('[data-cc-window][aria-pressed=true]')?.focus({preventScroll:true});return;
  }
  const button=event.target.closest('[data-officer-tab],[data-officer-logout],[data-native-member],[data-native-more],[data-native-train],[data-native-new],[data-native-edit],[data-native-refresh],[data-native-weekly-report-copy],[data-native-weekly-report-details],[data-alliance-trend-week],[data-week-leader-metric],[data-native-cohort-open],[data-native-cohort-close],[data-cohort-pick],[data-registry-edit],[data-registry-recheck],[data-registry-reload],[data-native-action],[data-native-action-task],[data-native-manage],[data-native-member-log],[data-native-member-close],[data-native-add-absence],[data-native-form-reload],[data-native-copy-train],[data-native-event-quick],[data-native-watch-person],[data-native-watch-archive],[data-native-diplomacy-new],[data-native-diplomacy-edit],[data-native-diplomacy-cancel],[data-native-diplomacy-reload],[data-native-registry-filter],[data-native-review-pick],[data-native-review-upload],[data-native-review-resolve],[data-native-mark-zero],[data-native-capture-preview],[data-native-capture-attach],[data-native-review-replace],[data-native-rotation-reload],[data-native-task-toggle],[data-native-record-delete],[data-native-dice-date],[data-native-vip-date],[data-native-dice-delete],[data-native-train-choice],[data-native-history-reset],[data-native-access-mode],[data-native-access-copy],[data-native-access-signout],[data-native-member-create],[data-native-registry-quick],[data-native-access-link],[data-native-access-disable],[data-audit-category],[data-native-vs-image],[data-native-vs-image-close],[data-native-requirements-reload]');
  if(!button)return;
  if(button.hasAttribute('data-native-history-reset')){
   trainHistoryFilters={member:'',date:''};historyLimit=20;
   const fold=button.closest('.native-train-history');
   fold.querySelector('#native-train-history-member').value='';fold.querySelector('#native-train-history-date').value='';
   updateTrainHistoryResults(mount.querySelector('#native-admin-content'));return;
  }
  if(button.hasAttribute('data-officer-logout')){
   const signedOut=request('/api/native-logout',{method:'POST',body:{}}).catch(()=>{});
   clearOfficer();await renderNativeAdmin(mount);await signedOut;return;
  }
  if(button.hasAttribute('data-native-requirements-reload')){
   const area=mount.querySelector('#native-admin-content');button.disabled=true;
   try{await loadRequirements(area)}catch{if(button.isConnected){
    area.querySelector('[data-rule-error]').textContent=officerCopy(officerLanguage(area.ownerDocument))('unavailable');button.disabled=false;
   }}return
  }
  if(button.dataset.officerTab){
   await navigateOfficer(mount,{panel:button.dataset.officerTab,jump:button.dataset.officerJump,week:button.dataset.ocWeek,category:button.dataset.ocCategory,day:button.hasAttribute('data-oc-day')?Number(button.dataset.ocDay):undefined,review:button.dataset.ocReview,pending:button.dataset.ocPending},button);return;
  }
  if(button.dataset.nativeAction){
   const action=button.dataset.nativeAction;if(action==='member-find')cache.memberQuery='';
   const next=({'train-today':'train','event-planning':'events','member-find':'members','review-open':'reviews','tasks-open':'tasks','absences-open':'absences','vs-open':'vs','donations-open':'donations'})[action];
   if(!next)return;
   const sourceFilter=action==='review-open'&&(button.dataset.nativeReviewWeek||button.dataset.nativeReviewKind||button.dataset.nativeReviewMetric)?{week:button.dataset.nativeReviewWeek,kind:button.dataset.nativeReviewKind,metric:button.dataset.nativeReviewMetric}:undefined;
   if(!await navigateOfficer(mount,{panel:next,sourceFilter,week:button.dataset.ocWeek,record:button.dataset.ocRecord,category:button.dataset.ocCategory,date:button.dataset.ocDate,slot:Number(button.dataset.ocSlot)||1},button))return;
   const destination=mount.querySelector('#native-admin-content');
   if(action==='train-today'&&cache.trains?.train_slots!==2&&cache.trains?.today&&Array.isArray(cache.trains.history))editTrain(destination,cache.trains.today);
   if(action==='event-planning'&&cache.ops?.events)editRecord(destination,'events','');
   if(action==='tasks-open'&&button.dataset.ccTask&&panel==='tasks'&&destination.querySelector('#native-form')&&cache.ops?.tasks?.some(x=>x.id===button.dataset.ccTask)){
    editRecord(destination,'tasks',button.dataset.ccTask);
    destination.querySelector('#native-form')?.scrollIntoView?.({block:'start'});
   }
   if(action==='member-find')destination.querySelector('#native-member-search')?.focus();
   return;
  }
  if(button.hasAttribute('data-native-weekly-report-details')){
   cache.allianceTrendWeek=button.dataset.week;
   await navigateOfficer(mount,{panel:'allianceTrends',week:button.dataset.week},button);
   mount.querySelector('#native-week-leaders-body')?.scrollIntoView?.({block:'start',behavior:'auto'});return;
  }
  if(button.dataset.allianceTrendWeek){
   cache.allianceTrendWeek=button.dataset.allianceTrendWeek;
   const target=mount.querySelector('#native-admin-content');allianceTrendsView(target);
   target.querySelector('#native-week-leaders-body')?.scrollIntoView?.({block:'start',behavior:'auto'});return;
  }
  if(button.dataset.weekLeaderMetric){
   cache.weekLeaderMetric=['combined','development','growth','kills','donations','vs'].includes(button.dataset.weekLeaderMetric)?button.dataset.weekLeaderMetric:'combined';
   const target=mount.querySelector('#native-admin-content');allianceTrendsView(target);target.querySelector('[data-week-leader-metric="'+cache.weekLeaderMetric+'"]')?.focus();return;
  }
  if(button.hasAttribute('data-native-weekly-report-copy')){
   const section=mount.querySelector('.native-weekly-report'),language=officerLanguage(mount.ownerDocument);
   try{
    if(!window.navigator?.clipboard?.writeText)throw Error('Clipboard unavailable');
    await window.navigator.clipboard.writeText(cache.weeklyReportText);section.querySelector('[role=status]').textContent=language==='en'?'Report copied.':'Bericht kopiert.';
   }catch{
    const fallback=section.querySelector('.native-weekly-report-fallback');fallback.value=cache.weeklyReportText;fallback.hidden=false;fallback.focus();fallback.select();
    section.querySelector('[role=status]').textContent=language==='en'?'Select and copy the report manually.':'Berichtstext markieren und manuell kopieren.';
   }
   return;
  }
  if(button.hasAttribute('data-native-cohort-open')){
   [cache.vs,cache.donations]=await Promise.all([
    cache.vs?Promise.resolve(cache.vs):request('/api/vs-intelligence').then(enrichVsWeeks),
    cache.donations?Promise.resolve(cache.donations):request('/api/donations-intelligence')]);
   cache.cohortOpen=true;cohortView(mount.querySelector('#native-admin-content'));return;
  }
  if(button.hasAttribute('data-native-cohort-close')){
   cache.cohortOpen=false;const host=mount.querySelector('#native-cohort-compare');if(host)host.innerHTML='';return;
  }
  if(button.dataset.cohortPick){
   const [group,id]=button.dataset.cohortPick.split(':');if(!['A','B'].includes(group)||!id)return;
   cache.cohort||={A:[],B:[],query:'',sort:'name'};
   const other=group==='A'?'B':'A',selected=cache.cohort[group].includes(id);
   cache.cohort[other]=cache.cohort[other].filter(memberId=>memberId!==id);
   cache.cohort[group]=selected?cache.cohort[group].filter(memberId=>memberId!==id):[...cache.cohort[group],id];
   const target=mount.querySelector('#native-admin-content');cohortView(target);target.querySelector('[data-cohort-pick="'+group+':'+id+'"]')?.focus();return;
  }
  if(button.hasAttribute('data-native-refresh')){await view(mount);return}
  if(button.dataset.nativeTaskToggle){
   const row=(cache.ops?.tasks||[]).find(x=>x.id===button.dataset.nativeTaskToggle);
   if(!row)return;
   button.disabled=true;
   try{await request('/api/operations/tasks',{method:'POST',body:{id:row.id,title:row.title,status:row.status==='done'?'open':'done'}});
    cache.ops=await request('/api/operations');renderRecords(mount.querySelector('#native-admin-content'))}
   catch(err){button.disabled=false;window.alert('Aufgabe nicht aktualisiert: '+err.message)}
   return;
  }
  if(button.dataset.nativeRecordDelete){
   const kind=button.dataset.kind,id=button.dataset.nativeRecordDelete;
   const row=(cache.ops?.[kind]||[]).find(x=>x.id===id);
   if(!row)return;
   const reason=window.prompt('Diesen Eintrag wirklich löschen? Bitte Grund für das Admin-Protokoll eintragen (mindestens 8 Zeichen).');
   if(reason===null)return;
   if(reason.trim().length<8){window.alert('Bitte einen aussagekräftigen Löschgrund eingeben.');return}
   button.disabled=true;
   try{await request('/api/operations/'+kind+'/delete',{method:'POST',body:{id,reason}});
    cache.ops=await request('/api/operations');await view(mount)}
   catch(err){button.disabled=false;window.alert('Nicht gelöscht: '+err.message)}
   return;
  }
  if(button.hasAttribute('data-native-rotation-reload')){
   if(!window.confirm('Aktuelle Rotation laden und ungespeicherte Einstellungen verwerfen?'))return;
   try{cache.rotation=await request('/api/train-rotation');renderTrainRotation(mount.querySelector('#native-admin-content'))}
   catch(err){const text=mount.querySelector('#native-rotation-message');if(text)text.textContent=err.message}
   return;
  }
  if(button.hasAttribute('data-native-form-reload')){
   if(window.confirm('Aktuellen Stand laden und ungespeicherte Eingaben verwerfen?'))await view(mount);
   return;
  }
  const target=mount.querySelector('#native-admin-content');if(!target)return;
  if(button.dataset.nativeActionTask){
   if(!cache.ops)cache.ops=await request('/api/operations');
   const range=['2','4','8'].includes(cache.vsReportRange)?cache.vsReportRange:'8',groups=buildActionCenter(cache.vs.weeks.filter(w=>w.week<=cache.vsView.week),cache.ops,range);
   const person=[...groups.coaching,...groups.clarify,...groups.improved].find(item=>item.id===button.dataset.nativeActionTask);if(!person)return;
   const clarify=groups.clarify.some(item=>item.id===person.id);
   panel='tasks';await view(mount);
   editRecord(mount.querySelector('#native-admin-content'),'tasks','');
   const form=mount.querySelector('#native-record-save');
   if(form){
    form.elements.namedItem('title').value=(clarify?'Daten klären: ':'Coaching: ')+person.name;
    const reasons=[];
    if(person.lowWeeks)reasons.push(person.lowWeeks+' Problemwochen');
    if(person.lowDays)reasons.push(person.lowDays+' Tage unter Tagesziel');
    if(person.bestMet!==null&&person.bestMet!==undefined)reasons.push('Bester Wert '+person.bestMet+'/5');
    if(person.unknownDays)reasons.push(person.unknownDays+' unbestätigte Tage');
    if(person.absences?.length)reasons.push(person.absences.length+' Abwesenheit(en)');
    form.elements.namedItem('description').value=reasons.join(' · ')+'\nSpielerakte: '+person.id+'\nVS-Zeitraum: '+(range==='8'?'alle verfügbaren Wochen':range+' Wochen');
   }
   return;
  }
  if(button.hasAttribute('data-native-vs-image-close')){
   if(cache.evidence)closeTopLayer(target);else dismissEvidence(target);return;
  }
  if(button.dataset.nativeVsImage){await inspectEvidence(target,{kind:'vs',key:button.dataset.nativeVsImage},button);return}
  if(button.dataset.nativeRegistryFilter){
   registryFilter=button.dataset.nativeRegistryFilter;
   target.querySelectorAll('[data-native-registry-filter]').forEach(item=>
    item.setAttribute('aria-pressed',String(item.dataset.nativeRegistryFilter===registryFilter)));
   pageLimit=20;renderRegistry(target,target.querySelector('#registry-search')?.value||'');
   return;
  }
  if(button.hasAttribute('data-registry-reload')){
   if(registryCompletions.has(button.closest('form')?.dataset.id))return;
   if(!window.confirm('Aktuellen Stand laden und eigene Eingaben verwerfen?'))return;
   const form=button.closest('form'),generation=sessionGeneration,ticket=++registryLoadTicket;
   const before=cache.registry?.members?.find(m=>m.id===form.dataset.id)?.revision;
   const live=()=>generation===sessionGeneration&&ticket===registryLoadTicket&&form.isConnected&&target.isConnected;
   button.disabled=true;
   try{
    const latest=await request('/api/member-registry');
    if(!live()||registryCompletions.has(form.dataset.id))return;
    if(cache.registry?.members?.find(m=>m.id===form.dataset.id)?.revision!==before)throw Error('Mitgliederstand inzwischen geändert. Bitte erneut laden.');
    if(!latest.members.some(m=>m.id===form.dataset.id))throw Error('Mitglied nicht mehr vorhanden. Eingaben bleiben erhalten.');
    cache.registry=latest;renderRegistry(target,target.querySelector('#registry-search')?.value||'');
    editRegistry(target,form.dataset.id);
   }catch(err){if(live()){form.querySelector('#native-form-message').textContent=err.message;button.disabled=false}}
   return;
  }
  if(button.hasAttribute('data-registry-recheck')){await saveRegistry(button.closest('form'),target,true);return}
  if(button.dataset.nativeWatchArchive){
   const id=button.dataset.nativeWatchArchive;panel='registry';registryFilter='all';await view(mount);
   const registryTarget=mount.querySelector('#native-admin-content');
   if(registryTarget?.querySelector('#registry-form')){
    editRegistry(registryTarget,id);
    const form=registryTarget.querySelector('#registry-save');
    if(form)prepareRegistryDeparture(form)
   }
   return;
  }
  if(button.dataset.nativeWatchPerson){
   const id=button.dataset.nativeWatchPerson;
   panel='members';await view(mount);
   const memberTarget=mount.querySelector('#native-admin-content');
   if(memberTarget?.querySelector('#native-person'))await showPerson(memberTarget,id);
   return;
  }
  if(button.hasAttribute('data-native-diplomacy-new')){editDiplomacy(target);return}
  if(button.dataset.nativeDiplomacyEdit){editDiplomacy(target,button.dataset.nativeDiplomacyEdit);return}
  if(button.hasAttribute('data-native-diplomacy-cancel')){
   const editor=target.querySelector('#native-diplomacy-form');if(editor)editor.innerHTML='';
   return;
  }
  if(button.hasAttribute('data-native-diplomacy-reload')){
   if(!window.confirm('Aktuellen Stand laden und ungespeicherte Diplomatie-Notizen verwerfen?'))return;
   try{cache.diplomacy=await request('/api/diplomacy');renderDiplomacy(target);
    const editor=target.querySelector('#native-diplomacy-form');if(editor)editor.innerHTML='';
   }catch(err){
    const message=target.querySelector('#native-diplomacy-message');
    if(message)message.textContent='Aktualisierung fehlgeschlagen: '+err.message;
   }
   return;
  }
  if(button.hasAttribute('data-native-member-create')){createMemberForm(target);return}
  if(button.dataset.nativeRegistryQuick){
   const form=button.closest('#registry-save');if(!form)return;
   const status=form.elements.namedItem('lifecycle'),blacklist=form.elements.namedItem('blacklisted');
   if(button.dataset.nativeRegistryQuick==='archive'){prepareRegistryDeparture(form);return}
   if(button.dataset.nativeRegistryQuick==='blacklist')blacklist.checked=true;
   if(button.dataset.nativeRegistryQuick==='active'){status.value='active';blacklist.checked=false}
   form.elements.namedItem('reason').focus();return;
  }
  if(button.dataset.nativeAccessMode){accessForm(target,button.dataset.nativeAccessMode);return}
  if(button.dataset.nativeAccessLink){accessForm(target,'link',button.dataset.nativeAccessLink);return}
  if(button.dataset.nativeAccessDisable){accessForm(target,'disable',button.dataset.nativeAccessDisable);return}
  if(button.hasAttribute('data-native-access-signout')){clearOfficer();await renderNativeAdmin(mount);return}
  if(button.hasAttribute('data-native-access-copy')){
   const output=target.querySelector('#native-credential-output');if(!output)return;
   output.select();
   try{if(window.navigator.clipboard?.writeText)await window.navigator.clipboard.writeText(output.value)}catch{}
   return;
  }
  if(button.dataset.registryEdit){editRegistry(target,button.dataset.registryEdit);return}
  if(button.dataset.nativeMember){
   await navigateOfficer(mount,{panel:'members',member:button.dataset.nativeMember},button);
   return;
  }
  if(button.hasAttribute('data-native-member-close')){
   if(activeTrail?.back())return;
   target.classList.remove('oc-profile-open');
   const node=target.querySelector('#native-person');if(node){delete node.dataset.loadingId;node.innerHTML='';}
   const roster=target.querySelector('.native-member-folds');if(roster)roster.hidden=false;
   const header=target.querySelector('.native-row');if(header)header.hidden=false;
   target.querySelector('#native-member-search')?.focus();return;
  }
  if(button.dataset.nativeAddAbsence){editProfileAbsence(target,button.dataset.nativeAddAbsence);return}
  if(button.dataset.nativeManage){
   const holder=target.querySelector('#registry-form');
   if(!holder)return;
   const generation=sessionGeneration,ticket=++registryLoadTicket;
   const live=()=>generation===sessionGeneration&&ticket===registryLoadTicket&&target.isConnected&&holder.isConnected;
   try{
    const registry=await request('/api/member-registry');if(!live())return;
    cache.registry=registry;
    editRegistry(target,button.dataset.nativeManage);
    revealOfficerItem(holder);
   }catch(err){if(live())holder.textContent='Mitgliederverwaltung nicht verfügbar: '+err.message}
   return;
  }
  if(button.dataset.nativeMemberLog){
   const holder=target.querySelector('#native-person-log');
   if(!holder)return;
   await loadMemberActivity(holder,button.dataset.nativeMemberLog);
   return;
  }
  if(button.dataset.nativeMore==='members'){pageLimit+=20;renderMembers(target,target.querySelector('#native-member-search')?.value||'');return}
  if(button.dataset.nativeMore==='train'){historyLimit+=20;updateTrainHistoryResults(target);return}
  if(button.dataset.nativeMore==='registry'){pageLimit+=20;renderRegistry(target,target.querySelector('#registry-search')?.value||'');return}
  if(button.dataset.nativeMore==='reviews'){historyLimit+=20;renderReviews(target,target.querySelector('#review-search-native')?.value||'');return}
  if(button.dataset.nativeReviewPick){
   const card=button.closest('.native-review-card');
   if(!card)return;
   const member=(cache.reviewMembers||[]).find(x=>x.id===button.dataset.nativeReviewPick);
   if(!member)return;
   card.querySelector('[data-native-review-member]').value=member.id;
   card.querySelector('.native-review-selection').textContent=officerCopy(officerLanguage(card.ownerDocument))('selected')+' · '+member.name+' · '+(member.rank||'?');
   card.querySelectorAll('[data-native-review-pick]').forEach(x=>x.setAttribute('aria-pressed',String(x===button)));
   return;
  }
  if(button.hasAttribute('data-native-mark-zero')){
   const card=button.closest('.native-review-card');
   const field=card?.querySelector('[data-native-review-value]');
   if(field){field.value='0';field.focus();
    card.querySelector('.native-review-message').textContent='0 vorgemerkt. Bitte Originalbild prüfen und Korrektur ausdrücklich speichern.'}
   return;
  }
  if(button.hasAttribute('data-native-capture-preview')){
   const card=button.closest('.native-review-card');if(card)await previewProfileCapture(card);return;
  }
  if(button.hasAttribute('data-native-capture-attach')){
   const card=button.closest('.native-review-card');if(card)await attachProfileCapture(card);return;
  }
  if(button.hasAttribute('data-native-review-replace')){
   const card=button.closest('.native-review-card');if(card)await replaceReviewScreenshot(card);return;
  }
  if(button.hasAttribute('data-native-review-upload')){
   const card=button.closest('.native-review-card');
   if(card)await attachReviewScreenshot(card);
   return;
  }
  if(button.dataset.nativeReviewResolve){
   const card=button.closest('.native-review-card');
   if(card)await completeReview(card,button.dataset.nativeReviewResolve);
   return;
  }
  if(button.dataset.auditCategory){activityCategory=button.dataset.auditCategory;activityLimit=30;renderActivity(target,target.querySelector('#activity-search')?.value||'');return}
  if(button.dataset.nativeMore==='activity'){activityLimit+=30;renderActivity(target,target.querySelector('#activity-search')?.value||'');return}
  if(button.dataset.nativeCopyTrain){
   const date=button.dataset.nativeCopyTrain;
   const slot=(cache.trains?.calendar||[]).find(row=>row.date===date);
   const member=(cache.trains?.members||[]).find(m=>m.id===slot?.entry?.member_id);
   if(!member||slot?.entry?.status!=='planned')return;
   // Use only an explicitly linked eligible driver, not an inferred name.
   const message='RZSN train '+date+' ('+(slot.type||'Train')+'): '+member.name+
    ' is our conductor today. Please join with 3 tickets. All aboard!';
   try{
    if(!window.navigator?.clipboard?.writeText)throw Error('Clipboard unavailable');
    await window.navigator.clipboard.writeText(message);
    button.textContent='Zugtext kopiert';
   }catch{
    const holder=target.querySelector('#native-train-form');
    if(holder){holder.innerHTML='<label class="native-copy-fallback">Text für den Allianzchat<textarea rows="3" readonly>'+e(message)+'</textarea></label>';holder.querySelector('textarea')?.focus()}
   }
   return;
  }
  if(button.dataset.nativeEventQuick){
   editRecord(target,'events','');
   const form=target.querySelector('#native-record-save');
   if(form){form.elements.namedItem('event_type').value=button.dataset.nativeEventQuick;updateEventForm(form)}
   return;
  }
  if(button.dataset.nativeDiceDelete){
   const tc=trainCopy(officerLanguage(target.ownerDocument));
   const reason=window.prompt(tc('diceDelete')+' · '+tc('reason')+' (8–500)');
   if(reason===null)return;
   const generation=sessionGeneration,live=()=>generation===sessionGeneration&&target.isConnected&&panel==='train';
   const report=text=>{const node=target.querySelector('[data-native-train-status]');if(node)node.textContent=text};
   if(!['R4','R5'].includes(officer?.role)){report('Nur R4/R5 dürfen löschen.');return}
   if(reason.trim().length<8||reason.length>500){report('Bitte 8–500 Zeichen Begründung.');return}
   const form=button.closest('form'),controls=[...form.querySelectorAll('input,select,button')];
   controls.forEach(control=>{control.disabled=true});let deleted=false;
   try{const result=await request('/api/train-dice/delete',{method:'POST',body:{date:button.dataset.nativeDiceDelete,
     expected_revision:Number(button.dataset.revision),reason}});if(!live())return;
    if(result.ok!==true)throw Error('Löschung nicht bestätigt.');deleted=true;
    await refreshTrainResults();if(!live())return;
    if(!Array.isArray(cache.dice)||cache.dice.some(x=>x.ride_date===button.dataset.nativeDiceDelete))throw Error(tc('unverifiedWrite'));
    cache.trainVersion=(cache.trainVersion||0)+1;
    if(cache.trainSheet?.screen?.layer==='dice')cache.trainSheet.screen.layer=null;
    refreshTrainModel(cache.trainSheet);renderTrain(target);report(cache.trainSheet?.twoTrains?tc('verifiedWrite'):'Dice Game gelöscht. VIP-Auswahl bleibt erhalten.');
   }catch(err){if(!live())return;
    if(err.status===409){
     try{await refreshTrainResults();if(!live())return;renderTrain(target);await editDice(target,button.dataset.nativeDiceDelete);if(live())report('Inzwischen geändert (409). Aktuellen Stand vor dem Löschen prüfen.');}
     catch(refreshError){if(live())report('Konflikt; Neuladen fehlgeschlagen: '+refreshError.message)}
    }else{report((deleted?'Löschung bestätigt; Neuladen fehlgeschlagen: ':'Dice Game nicht gelöscht: ')+err.message);if(!deleted)controls.forEach(control=>{control.disabled=false})}
   }
   return;
  }
  if((button.dataset.nativeVipDate||button.dataset.nativeTrain)&&button.closest('.oc-detail')){
   dismissDetails(target);cache.detailEditor=true;
  }
  if(cache.trains?.train_slots===2&&panel==='train'&&target.querySelector('.td-board')&&
       (button.dataset.nativeVipDate||button.dataset.nativeDiceDate||button.dataset.nativeTrain)){
    const date=button.dataset.nativeVipDate||button.dataset.nativeDiceDate||button.dataset.nativeTrain;
    const slot=Number(button.dataset.trainSlot||1);
    const repair=cache.trains.history?.some(r=>r.date===date&&(r.slot||1)===slot&&r.linked===false);
    target.querySelector('.td-board').desk.open(button.dataset.nativeVipDate?'vip':button.dataset.nativeDiceDate?'dice':repair?'legacy':'driver',button,{date,slot});
    return;
   }
  if(button.dataset.nativeVipDate){await editVip(target,button.dataset.nativeVipDate);return}
  if(button.dataset.nativeDiceDate){editDice(target,button.dataset.nativeDiceDate);return}
  if(button.dataset.nativeTrainChoice){
   const date=button.dataset.date,id=button.dataset.nativeTrainChoice;
   const row=(cache.trains?.calendar||[]).find(x=>x.date===date);
   if(row?.suggestions?.some(m=>m.id===id))editTrain(target,date,false,id);
   return;
  }
  if(button.dataset.nativeTrain){
   const slot=Number(button.dataset.trainSlot||1),date=button.dataset.nativeTrain;
   const today=date===cache.trains.today,day=cache.trainSheet?.model?.upcoming.find(d=>d.date===date);
   const preferred=button.dataset.trainSlot?(today&&slot===2?cache.trainSheet?.selectedMemberId:null)||day?.slots[slot-1]?.member?.id||day?.slots[slot-1]?.expected?.id:null;
   editTrain(target,date,false,preferred,slot);
    if(cache.trains.train_slots===2){
     const editor=target.querySelector('#native-train-form'),root=target.querySelector('[data-native-train-timetable]');
     if(editor&&root)editor.scrollIntoView?.({block:'nearest'});
    }
    return;
  }
  if(button.dataset.nativeNew==='train'){editTrain(target,cache.trains?.today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date()),true);return}
  if(button.dataset.nativeNew||button.dataset.nativeEdit){
   if(!['tasks','events','absences'].includes(panel)||!cache.ops)return;
   if(button.closest('.oc-detail')){
    if(cache.detail?.area!==panel||cache.detail.id!==button.dataset.nativeEdit)return;
    dismissDetails(target);cache.detailEditor=true;
   }
   editRecord(target,panel,button.dataset.nativeEdit||'');return;
  }
 });
 mount.addEventListener('input',event=>{
  if(event.target.id==='native-train-history-member'||event.target.id==='native-train-history-date'){
   trainHistoryFilters[event.target.id==='native-train-history-member'?'member':'date']=event.target.value;
   historyLimit=20;updateTrainHistoryResults(mount.querySelector('#native-admin-content'));return;
  }
  if(event.target.id==='native-member-search'){cache.memberQuery=event.target.value;pageLimit=20;renderMembers(mount.querySelector('#native-admin-content'),event.target.value)}
  if(event.target.id==='native-cohort-search'){
   cache.cohort.query=event.target.value;const target=mount.querySelector('#native-admin-content');cohortView(target);
   const search=target.querySelector('#native-cohort-search');if(search){search.focus();search.setSelectionRange(search.value.length,search.value.length)}
  }
  if(event.target.id==='registry-search'){pageLimit=20;renderRegistry(mount.querySelector('#native-admin-content'),event.target.value)}
  if(event.target.id==='native-diplomacy-search')renderDiplomacy(mount.querySelector('#native-admin-content'),event.target.value);
  if(event.target.id==='activity-search'){activityLimit=30;renderActivity(mount.querySelector('#native-admin-content'),event.target.value)}
  if(event.target.id==='native-vs-search')filterVsMembers(mount.querySelector('#native-admin-content'));
  if(event.target.id==='native-donation-search')renderDonations(mount.querySelector('#native-admin-content'),event.target.value);
  if(event.target.id==='review-search-native'){historyLimit=20;renderReviews(mount.querySelector('#native-admin-content'),event.target.value)}
  if(event.target.matches('[data-native-review-search]')){
   const card=event.target.closest('.native-review-card');
   if(card){
    card.querySelector('[data-native-review-member]').value='';
    card.querySelector('.native-review-selection').textContent=officerCopy(officerLanguage(card.ownerDocument))('personUnknown');
    reviewMemberOptions(card,event.target.value);
   }
  }
 });
 mount.addEventListener('change',async event=>{
  if(event.target.matches('.cc-section-picker')){
   const tabs=mount.querySelectorAll('.native-admin-subnav [data-officer-tab]');
   Array.from(tabs).find(tab=>tab.dataset.officerTab===event.target.value)?.click();return;
  }
 if(event.target.matches('[data-native-vip-open]')){await editVip(mount.querySelector('#native-admin-content'),event.target.value);return}
 if(event.target.name==='date'&&event.target.closest('#native-vip-save,#native-dice-save')){
  await loadTrainEditor(mount.querySelector('#native-admin-content'),event.target.value,event.target.form.id==='native-vip-save'?'vip':'dice');return;
 }
  if(event.target.id==='native-reward-sort'){
   cache.rewardSort=['vip','dice','name'].includes(event.target.value)?event.target.value:'vip';
   const target=mount.querySelector('#native-admin-content');rewardFairnessView(target);target.querySelector('#native-reward-sort')?.focus();return;
  }
  if(['native-event-insight-type','native-event-insight-range'].includes(event.target.id)){
   if(event.target.id==='native-event-insight-type')cache.eventInsightType=['all',...new Set((cache.eventInsights?.runs||[]).map(item=>item.event_type))].includes(event.target.value)?event.target.value:'all';
   else cache.eventInsightRange=['30','90','all'].includes(event.target.value)?event.target.value:'all';
   const target=mount.querySelector('#native-admin-content');eventInsightsView(target);target.querySelector('#'+event.target.id)?.focus();return;
  }
  if(event.target.id==='native-readiness-metric'){
   cache.readinessMetric=['power','army_power','total_troops','hq','vip','t1_power','t2_power','t3_power','t4_power','drone','kills'].includes(event.target.value)?event.target.value:'power';
   const target=mount.querySelector('#native-admin-content');readinessView(target);target.querySelector('#native-readiness-metric')?.focus();return;
  }
  if(event.target.id==='native-cohort-sort'){
   cache.cohort.sort=['name','rank','problem','donations','power'].includes(event.target.value)?event.target.value:'name';
   const target=mount.querySelector('#native-admin-content');cohortView(target);target.querySelector('#native-cohort-sort')?.focus();return;
  }
  if(event.target.id==='native-alliance-trend-range'){
   cache.allianceTrendRange=['previous','2','4','5','all'].includes(event.target.value)?event.target.value:'all';
   const target=mount.querySelector('#native-admin-content');allianceTrendsView(target);target.querySelector('#native-alliance-trend-range')?.focus();return;
  }
  if(event.target.matches('[data-native-vs-report-sort]')&&cache.vsView){
   const key=event.target.dataset.nativeVsReportSort;if(!['repeated','never','improved'].includes(key))return;
   cache.vsReportSort={...cache.vsReportSort,[key]:event.target.value};
   refreshVsLongTerm(mount.querySelector('#native-admin-content'),'[data-native-vs-report-sort="'+key+'"]');return;
  }
  if(['native-vs-report-from','native-vs-report-to'].includes(event.target.id)&&cache.vsView){
   cache.vsReportRange='custom';cache[event.target.id==='native-vs-report-from'?'vsReportFrom':'vsReportTo']=event.target.value;
   refreshVsLongTerm(mount.querySelector('#native-admin-content'),'#'+event.target.id);return;
  }
  if(event.target.id==='native-vs-report-range'){
   cache.vsReportRange=['2','3','4','all','custom'].includes(event.target.value)?event.target.value:'4';
   if(cache.vsReportRange==='custom'){
    cache.vsReportFrom ||= cache.vs.weeks.at(-1)?.week||null;cache.vsReportTo ||= cache.vs.weeks[0]?.week||null;
   }
   refreshVsLongTerm(mount.querySelector('#native-admin-content'),'#native-vs-report-range');return;
  }
  if(event.target.id==='native-vs-sort'&&cache.vsView){
   const target=mount.querySelector('#native-admin-content');cache.vsView.sort=event.target.value;cache.vsView.limits={};
   cache.vsView.openGroups=[...target.querySelectorAll('[data-native-vs-group][open]')].map(node=>node.dataset.nativeVsGroup);renderVsResults(target,'#native-vs-sort');return;
  }
  if(event.target.id==='native-donation-sort'&&cache.donationView){
   const target=mount.querySelector('#native-admin-content');cache.donationView.sort=event.target.value;cache.donationView.limits={};
   cache.donationView.openGroups=[...target.querySelectorAll('[data-native-donation-group][open]')].map(node=>node.dataset.nativeDonationGroup);
   renderDonations(target,null,'#native-donation-sort');return;
  }
  if(event.target.id==='native-member-filter'){
   memberFilter=['all','active','former'].includes(event.target.value)?event.target.value:'all';
   const target=mount.querySelector('#native-admin-content');renderMembers(target,target.querySelector('#native-member-search')?.value||'');return;
  }
  if(event.target.id==='native-train-history-date'){
   trainHistoryFilters.date=event.target.value;historyLimit=20;updateTrainHistoryResults(mount.querySelector('#native-admin-content'));return;
  }
  if(event.target.matches('[data-native-capture-choice]')){
   const card=event.target.closest('.native-review-card');
   if(card){
     if(selectedProfileCaptures.delete(card.dataset.reviewId))void loadReviewImage(card);
     const attach=card.querySelector('[data-native-capture-attach]');if(attach)attach.disabled=true;
    const message=card.querySelector('.native-review-message');if(message)message.textContent='Andere Aufnahme gewählt; bitte zuerst öffnen und kontrollieren.'}
  }
 if(event.target.id==='activity-group-by'){activityGroupBy=event.target.value;activityLimit=30;renderActivity(mount.querySelector('#native-admin-content'),mount.querySelector('#activity-search')?.value||'')}
 if(event.target.name==='event_type'&&event.target.closest('#native-record-save'))updateEventForm(event.target.form);if(event.target.id==='native-vs-week')renderVs(mount.querySelector('#native-admin-content'));if(event.target.id==='native-donation-week')renderDonations(mount.querySelector('#native-admin-content'));if(['review-image-native','review-batch-native','review-kind-native'].includes(event.target.id)){historyLimit=20;const target=mount.querySelector('#native-admin-content');renderReviews(target,target.querySelector('#review-search-native')?.value||'')}});
 mount.addEventListener('submit',async event=>{
  const form=event.target;event.preventDefault();
  if(form.matches('[data-native-alias-form]')){
   const details=form.closest('.native-member-aliases');
   const status=details.querySelector('[data-native-alias-status]');
   if(!['R4','R5'].includes(officer?.role)){status.textContent='Nur R4/R5 dürfen Namen bestätigen.';return}
   const alias=form.elements.namedItem('alias').value,reason=form.elements.namedItem('reason').value;
   if(!alias.trim()||reason.trim().length<8||!form.elements.namedItem('ack').checked||!form.checkValidity()){
    status.textContent='Bitte genaue Schreibweise, eine Begründung mit mindestens 8 Zeichen und die Bestätigung eingeben.';
    return;
   }
   const submit=form.querySelector('[type=submit]');submit.disabled=true;
   status.textContent='Name wird bestätigt …';
   let saved=false;
   try{
    await request('/api/member/'+encodeURIComponent(details.dataset.nativeAliasMember)+'/aliases',{method:'POST',body:{alias,reason}});
    saved=true;
    details.dataset.nativeAliasRequest=String(Number(details.dataset.nativeAliasRequest||0)+1);
    const result=await request('/api/member/'+encodeURIComponent(details.dataset.nativeAliasMember)+'/aliases');
    if(!details.isConnected)return;
    renderMemberAliases(details,result.aliases,'Spielername bestätigt.');
    form.reset();form.hidden=true;details.querySelector('[data-native-alias-open]').hidden=false;
    details.querySelector('[data-native-alias-open]').focus();
   }catch(error){
    if(details.isConnected)status.textContent=saved?'Name bestätigt, aber Liste konnte nicht aktualisiert werden. Bitte Profil neu öffnen.':
     error.status===409?'Name gehört bereits zu einem anderen Mitglied. Bitte Zuordnung prüfen.':
     error.status===403?'Keine Berechtigung für diese Bestätigung.':error.status===401?'Sitzung abgelaufen. Bitte erneut anmelden.':
     error.status===400?'Name oder Begründung ungültig. Bitte Angaben prüfen.':'Bestätigung fehlgeschlagen. Bitte erneut versuchen.';
   }finally{if(details.isConnected)submit.disabled=false}
   return;
  }
  if(form.id==='native-officer-login'){
   const button=form.querySelector('[type=submit]');button.disabled=true;
   form.querySelector('#native-login-status').textContent='Anmeldung wird geprüft …';
   try{
    const login=await request('/api/native-login',{method:'POST',body:{code:form.elements.namedItem('code').value}});
    if(!login?.token||!['R4','R5'].includes(login.role))throw Error('Nur R4 und R5 können sich anmelden.');
    sessionGeneration++;sessionToken=login.token;officer=login;form.elements.namedItem('code').value='';await view(mount);
   }catch(err){form.querySelector('#native-login-status').textContent=err.message;button.disabled=false}
   return;
  }
  if(['native-dice-save','native-vip-save'].includes(form.id)){await saveTrainResult(form,mount.querySelector('#native-admin-content'));return}
  if(form.id==='native-train-rotation-save'){
   const types=trainWeekdays.map((_,i)=>form.elements.namedItem('type'+i).value);
   const coordinators=trainWeekdays.map((_,i)=>form.elements.namedItem('coord'+i).value||null);
   if(form.dataset.conflict==='1'||form.querySelector('[type=submit]').disabled||!['R4','R5'].includes(officer?.role))return;
   const body={types,coordinators,...(cache.rotation?.weights?{weights:cache.rotation.weights}:{}),auto_suggest:form.elements.namedItem('auto_suggest').checked,
    reason:form.elements.namedItem('reason').value,revision:Number(form.dataset.revision)};
   const button=form.querySelector('[type=submit]'),message=form.querySelector('#native-rotation-message');
   button.disabled=true;message.textContent='Rotation wird gespeichert …';
   try{
    const receipt=await request('/api/train-rotation',{method:'POST',body});
    const [rotation,trains]=await Promise.all([request('/api/train-rotation'),request('/api/train-manager?fresh=1')]);
    if(panel!=='train'||!form.isConnected)return;
    if(receipt?.ok!==true||receipt.revision!==body.revision+1||rotation?.revision!==receipt.revision||
      body.types.some((v,i)=>rotation.types[i]!==v||rotation.coordinators[i]!==body.coordinators[i])||
      rotation.auto_suggest!==body.auto_suggest||body.weights&&Object.keys(body.weights).some(k=>rotation.weights?.[k]!==body.weights[k])){
     form.dataset.conflict='1';message.textContent=officerCopy(officerLanguage(mount.ownerDocument))('unverifiedWrite');form.querySelector('[data-native-rotation-reload]').hidden=false;return;
    }
    await formerArchiveFromTrain(trains,cache.diceMembers);
    if(panel!=='train'||!form.isConnected)return;
    cache.rotation=rotation;cache.trains=trains;refreshTrainModel(cache.trainSheet);renderTrain(mount.querySelector('#native-admin-content'));
    const details=mount.querySelector('.native-train-rotation');if(details){details.open=true;details.closest('.td-group').open=true}
    const result=mount.querySelector('#native-rotation-message');if(result)result.textContent='Neue Rotation und Zuständigkeiten gespeichert.';
   }catch(err){
    message.textContent=err.status===409?'Eine andere Person hat die Rotation geändert. Deine Eingaben bleiben erhalten.':'Nicht gespeichert: '+err.message;
    if(err.status===409){form.dataset.conflict='1';form.querySelector('[data-native-rotation-reload]').hidden=false}
    else button.disabled=false;
   }
   return;
  }
  if(form.id==='native-diplomacy-save'){
   if(form.dataset.conflict==='1'||form.querySelector('[type=submit]').disabled)return;
   const value=key=>form.elements.namedItem(key)?.value;
   const payload={
    server:Number(value('server')),tag:value('tag'),name:value('name'),
    stance:value('stance'),war_support:value('war_support'),
    attack_policy:value('attack_policy'),verification:value('verification'),
    notes:value('notes'),active:form.elements.namedItem('active').checked,
    reason:value('reason')
   };
   if(form.dataset.id){payload.id=form.dataset.id;payload.revision=Number(form.dataset.revision)}
   const button=form.querySelector('[type=submit]');button.disabled=true;
   const message=form.querySelector('#native-diplomacy-message');message.textContent='Wird gespeichert …';
   try{
    await request('/api/diplomacy',{method:'POST',body:payload});
    cache.diplomacy=await request('/api/diplomacy');
    const target=mount.querySelector('#native-admin-content');
    renderDiplomacy(target,target.querySelector('#native-diplomacy-search')?.value||'');
    target.querySelector('#native-diplomacy-form').innerHTML='<p role="status" class="native-confirmed">Vereinbarung protokolliert gespeichert.</p>';
   }catch(err){
    if(err.status===409){
     form.dataset.conflict='1';
     form.querySelector('[data-native-diplomacy-reload]').hidden=false;
     message.textContent='Ein anderer Officer hat diesen Eintrag verändert. Deine Eingaben bleiben erhalten. Lade den aktuellen Stand ausdrücklich neu.';
    }else{
     button.disabled=false;message.textContent='Nicht gespeichert: '+err.message;
    }
   }
   return;
  }
  if(form.id==='native-requirements-save'){
   const values={revision:Number(form.dataset.revision),
    vs_daily_minimum:Number(form.elements.namedItem('vs_daily_minimum').value),
    donation_weekly_minimum:Number(form.elements.namedItem('donation_weekly_minimum').value),
    min_active_vs_days:Number(form.elements.namedItem('min_active_vs_days').value),
    low_vs_day_warning_count:Number(form.elements.namedItem('low_vs_day_warning_count').value),
    shield_reminder_saturday:form.elements.namedItem('shield_reminder_saturday').checked,
    reason:form.elements.namedItem('reason').value};
   const message=form.querySelector('[data-rule-error]'),button=form.querySelector('[type=submit]');
   const generation=sessionGeneration,live=()=>generation===sessionGeneration&&panel==='requirements'&&form.isConnected;
   if(!live()||button.disabled||!['R4','R5'].includes(officer?.role)||!form.reportValidity()||!completeRules(values)||
      !completeRules(cache.requirements)||values.revision!==cache.requirements.revision)return;
   const t=officerCopy(officerLanguage(mount.ownerDocument));
   if(values.reason.trim().length<8){message.textContent=t('reason')+' · ≥ 8';return}
   const area=form.closest('#native-admin-content'),reload=form.querySelector('[data-native-requirements-reload]');
   reload.disabled=true;button.disabled=true;message.textContent=t('pending');
   const confirmed=cfg=>cfg?.revision===values.revision+1&&ruleKeys.every(k=>cfg[k]===values[k]);
   let posted=false;
   try{
    const receipt=await request('/api/alliance-requirements',{method:'POST',body:values});
    if(!live())return;
    posted=true;
    const cfg=await request('/api/alliance-requirements');
    if(!live())return;
    if(receipt?.ok===false||!confirmed(receipt)||!confirmed(cfg))throw Error('unverified');
    cache.requirements=cfg;cache.vs=null;cache.donations=null;delete cache.playerReadings;
    renderRequirements(area);
    const feedback=area.querySelector('#native-requirements-message');
    feedback.textContent=t('verifiedWrite');revealOfficerItem(feedback);
   }catch(error){
    if(!live())return;
    reload.disabled=false;
    const rejected=!posted&&error.status>=400&&error.status<500;
    message.textContent=error.status===409?t('changedElsewhere'):rejected?t('unavailable')+' · '+error.status:t('unverifiedWrite');
    button.disabled=!rejected||[403,409].includes(error.status);
   }
   return;
  }
  if(form.id==='native-vs-evidence-upload'){
   await submitVsScreenshot(form,mount.querySelector('#native-admin-content'));return;
  }
  if(form.id==='native-member-create-save'){
   const button=form.querySelector('[type=submit]'),message=form.querySelector('#native-member-create-message');
   button.disabled=true;
   try{
    await request('/api/member-registry/create',{method:'POST',body:{name:form.elements.namedItem('name').value,rank:form.elements.namedItem('rank').value,reason:form.elements.namedItem('reason').value}});
    registryFilter='active';await view(mount);
   }catch(error){message.textContent='Nicht angelegt: '+error.message;button.disabled=false}
   return;
  }
  if(form.id==='native-access-save'){
   const mode=form.dataset.mode;
   const generation=sessionGeneration,live=()=>panel==='access'&&form.isConnected&&generation===sessionGeneration;
   if(!live()||!['self','issue','link','disable','reset'].includes(mode)||mode!=='self'&&!canManageSite()||
      form.querySelector('[type=submit]')?.disabled||!form.reportValidity())return;
   const body={reason:form.elements.namedItem('reason').value.trim()};
   const t=officerCopy(officerLanguage(mount.ownerDocument));
   if(body.reason.length<8){form.querySelector('[role=status]').textContent=t('reason')+' · ≥ 8';return}
   if(mode==='self'){
    body.action='change_self';body.current_code=form.elements.namedItem('current_code').value;
   }else if(mode==='issue')body.member_id=form.elements.namedItem('member_id').value;
   else if(mode==='link'||mode==='disable'){
    body.officer_id=form.dataset.officerId;
    if(mode==='link')body.member_id=form.elements.namedItem('member_id').value;
   }else{body.action='reset_other';body.officer_id=form.elements.namedItem('officer_id').value}
   const account=cache.access.accounts.find(a=>a.id===body.officer_id);
   const candidate=mode==='issue'?accessCandidates().find(m=>m.id===body.member_id):null;
   if(mode==='issue'&&!candidate)return;
   if(mode==='link'&&(!account?.enabled||account.member_id||!accessCandidates(account).some(m=>m.id===body.member_id)))return;
   if((mode==='disable'||mode==='reset')&&!changeOther(account))return;
   if(mode==='disable'&&!window.confirm('Offizierszugang wirklich deaktivieren und alle bisherigen Sitzungen beenden?'))return;
   const button=form.querySelector('[type=submit]'),message=form.querySelector('#native-access-message');
   button.disabled=true;
   try{
    const endpoint=mode==='issue'?'/api/officer-access/issue':
     mode==='link'?'/api/officer-access/link':mode==='disable'?'/api/officer-access/disable':'/api/officer-access/rotate';
    const result=await request(endpoint,{method:'POST',body});
    if(!live())return;
    if(!result?.ok)throw Error(t('unverifiedWrite'));
    if(mode==='link'||mode==='disable'){
     if((result.officer_id!=null&&result.officer_id!==body.officer_id)||
      (mode==='link'?result.member_id!==body.member_id:!result.disabled||!result.sessions_revoked))throw Error(t('unverifiedWrite'));
     const readback=await request('/api/officer-access');
     if(!live())return;
     const actual=readback?.accounts?.find(a=>a.id===body.officer_id);
     if(!actual||actual.role!==account.role||actual.ingame_name!==account.ingame_name||
      (mode==='link'?actual.member_id!==body.member_id:![false,0].includes(actual.enabled)))throw Error(t('unverifiedWrite'));
     cache.access=readback;
     const target=mount.querySelector('#native-admin-content');
     renderAccess(target);
     const feedback=target.querySelector('#native-access-result');
     feedback.textContent=mode==='link'?'Offizierskonto mit dem bestätigten Mitglied verknüpft.':'Offizierszugang deaktiviert und Sitzungen beendet.';
     revealOfficerItem(feedback);
     return;
    }
    if(typeof result.code!=='string'||!result.code||!result.ingame_name||
       (mode==='issue'&&(result.member_id!==candidate.id||result.ingame_name!==candidate.name||result.role!==candidate.rank||!result.officer_id))||
       (mode!=='issue'&&(!result.sessions_revoked||result.ingame_name!==(mode==='reset'?account.ingame_name:officer.name)||
        result.role!==(mode==='reset'?account.role:officer.role))))throw Error(t('unverifiedWrite'));
    if(mode==='issue'){
     cache.access.accounts.push({id:result.officer_id,member_id:candidate.id,ingame_name:candidate.name,role:candidate.rank,enabled:true});
     renderAccess(mount.querySelector('#native-admin-content'));
    }
    form.remove();
    const host=mount.querySelector('#native-access-result');
    host.innerHTML='<section class="native-access-secret" role="status"><h3>Neuer Code für '+e(result.ingame_name)+'</h3>'+
      '<p>Nur jetzt sichtbar. Sicher an den betroffenen Offizier übermitteln. Alter Code und alte Sitzungen sind'+(mode==='issue'?' nicht vorhanden.':' gesperrt.')+'</p>'+
      '<label>Einmaliger Zugangscode<input id="native-credential-output" type="text" readonly autocomplete="off" spellcheck="false" value="'+e(result.code)+'"></label>'+
      '<button type="button" data-native-access-copy>Code markieren / kopieren</button>'+
      (mode==='self'?'<button type="button" data-native-access-signout>Mit neuem Code anmelden</button>':'')+'</section>';
     revealOfficerItem(host);
    }catch(error){if(live()){
     const rejected=error.status>=400&&error.status<500;
     message.textContent=rejected?t('unavailable')+' · '+error.status:t('unverifiedWrite');
     button.disabled=!rejected||[403,409].includes(error.status);
    }}
   return;
  }
  if(form.id==='registry-save'){await saveRegistry(form,mount.querySelector('#native-admin-content'));return}
  if(form.id==='native-train-save'){form.dataset.kind='train';await saveForm(mount,form)}
  if(form.id==='native-record-save')await saveForm(mount,form);
 });
}

/** Independent registry read must prove the exact identity, changed revision and consistent counts. */
export function verifyRegistryReadback(payload,registry){
 const rows=registry?.members,member=Array.isArray(rows)?rows.find(m=>m.id===payload.member_id):null;
 const validCounts=Array.isArray(rows)&&['active','former'].every(status=>
  Number.isSafeInteger(registry?.counts?.[status])&&registry.counts[status]===rows.filter(m=>m.lifecycle===status).length);
 if(!member||member.lifecycle!==payload.lifecycle||!validCounts||
  !member.revision||member.revision===payload.revision||member.rank!==payload.rank||
  Boolean(member.blacklisted)!==payload.blacklisted||member.reason?.trim()!==payload.reason?.trim()||
  new Set(rows.map(m=>m.id)).size!==rows.length||registry.counts.active>100)
  throw Error('Statusänderung noch nicht unabhängig bestätigt. Mitgliederbestand erneut lesen; nicht erneut speichern.');
}
