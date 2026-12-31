import { LOCALES } from './i18n.js';
import { centerTitle } from './resistance-title.js';
import { centerCopy } from './resistance-copy.js';
import { FURNACE,FACTORY,BASE,ELITES,DIG,COUNTERS,elite } from './resistance-data.js';
import { STORAGE_KEY,BASES,TYPES,MODES,JOBS,INCOME,normalize,quickProfile,factoryRate,actualRate,resistanceAt,passActive,minimumFurnace } from './resistance-profile.js';
import { combat,evaluation,targets,firstTarget,nextEnemy,rally,reportSummary,compareReport,references,timelineTarget,ceiling } from './resistance-combat.js';
import { comparePlans,immediate,factoryChoices,cost,current,canBuild,tableFor,goalBudget,dailyOutput } from './resistance-plan.js';

const art={elites:21,rally:6,dig:28,furnace:27,factory:29,bases:22};
const sections=['progress','elites','rally','dig','furnace','factory','bases'];
const path=key=>'#season/resistance'+(key==='progress'?'':'/'+key);
const valueAt=(o,key)=>key.split('.').reduce((a,k)=>a?.[k],o);
const safe=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
const localISO=ms=>ms?new Date(ms-new Date(ms).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
const two=(a,b)=>a+' · '+b;
const grid=(...s)=>'<div class="rc-grid">'+s.join('')+'</div>';
const info=s=>'<p class="rc-note">'+s+'</p>';
const heading=s=>'<h2>'+s+'</h2>';
const group=(key,label,body,open=false)=>`<details data-disclosure="rc-${key}" ${open?'open':''}><summary>${label}</summary><div class="rc-content">${body}</div></details>`;
const list=rows=>'<dl class="rc-facts">'+rows.filter(Boolean).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')+'</dl>';
const block=(title,body)=>'<section class="rc-block">'+heading(title)+body+'</section>';
const option=(k,label,selected)=>`<option value="${k}" ${selected===k?'selected':''}>${label}</option>`;
const routeLink=(key,label,style='rc-link')=>`<a href="${path(key)}" data-route class="${style}"><span>${label}</span><b aria-hidden="true">›</b></a>`;
const check=(key,label,on)=>`<label class="rc-check"><input name="${key}" type="checkbox" ${on?'checked':''}><span>${label}</span></label>`;
const form=(type,body,save)=>`<form data-rc-form="${type}" autocomplete="off">${body}<button class="rc-save" type="submit">${save}</button></form>`;

export function renderCenter(p,{lang,section,now=Date.now(),filter='all',model='A',saved=false,stored=false,failed=false}){
 const c=centerCopy(lang),locale=LOCALES[lang]||'en-GB';
 const number=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
 const fmt=v=>Number.isFinite(v)?number.format(v):'—';
 const pct=v=>Number.isFinite(v)?fmt(v)+'%':'—';
 const lv=v=>Number.isFinite(v)?c.level+' '+fmt(v):'—';
 const power=v=>Number.isFinite(v)?fmt(v/1e6)+' M':'—';
 const datetime=new Intl.DateTimeFormat(locale,{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
 const date=ms=>Number.isFinite(ms)?'<bdi>'+safe(datetime.format(ms))+'</bdi>':'—';
 const duration=ms=>{
  if(!Number.isFinite(ms))return '—';
  if(ms===0)return c.instant;
  if(ms<60000)return new Intl.NumberFormat(locale,{style:'unit',unit:'second',unitDisplay:'short'}).format(Math.ceil(ms/1000));
  const min=Math.ceil(ms/60000);
  return [[Math.floor(min/1440),'day'],[Math.floor(min/60)%24,'hour'],[min%60,'minute']].filter(a=>a[0])
   .map(([n,k])=>new Intl.NumberFormat(locale,{style:'unit',unit:k,unitDisplay:'short'}).format(n)).join(' ');
 };
 const eta=ms=>!Number.isFinite(ms)?c.unknown:date(ms)+'<small>'+(ms>now?duration(ms-now):c.checkNow)+'</small>';
 const baseName=k=>c[k]+' · '+c.base;
 const label=k=>/^f[0-4]$/.test(k)?(k==='f4'?two(c.factoryName,c.weekly):c.factoryName+' '+fmt(+k[1]+1)):BASES.includes(k)?baseName(k):c[k];
 const field=(key,title,max=1e12,min=0,step=1,value=valueAt(p,key),placeholder=null)=>`<label>${title}<input type="number" inputmode="${step===1?'numeric':'decimal'}" name="${key}" min="${min}" max="${max}" step="${step}" value="${value??''}"${placeholder===null?'':' placeholder="'+fmt(placeholder)+'"'}></label>`;
 const stamp=(key,title,value,required=false)=>`<label class="rc-time">${title}<input type="datetime-local" placeholder="${localISO(now)}" name="${key}" value="${localISO(value)}" ${required?'required':''} min="2000-01-01T00:00" max="2099-12-31T23:59"></label>`;
 const select=(key,title,keys,get=k=>c[k],selected=valueAt(p,key),nullable=false)=>`<label>${title}<select name="${key}">${nullable?option('','—',selected):''}${keys.map(k=>option(k,get(k),selected)).join('')}</select></label>`;
 const squad=(prefix='')=>grid(field(prefix+'power',c.power+' (M)',1e6,.001,'any'),select(prefix+'type',c.squad,TYPES,undefined,undefined,true),
  field(prefix+'tier',c.tier,99,1),field(prefix+'troops',c.troops,1e7,1));
 const all=comparePlans(p,now),plan=all.find(s=>s.model===model)??all[0];
 const vr=resistanceAt(p,now),groupNow=rally(p,now);
 const reached=s=>s.target===s.initial&&(p.target!=='vr'||vr>=p.goalVR);
 const completion=s=>reached(s)?c.achieved:s.target===s.initial?c.checkNow:eta(s.target?.at);
 const personal=targets(p,vr,now);
 const enemyId=p.selected||(!p.highest&&!p.claimed.length&&personal.full)||nextEnemy(p);
 // Personal readings can show damage for one missing target, never rewards or global recommendations.
 const enemy=elite(enemyId)??(p.enemyReadings[enemyId]?{level:enemyId,required:p.enemyReadings[enemyId],evidence:'ownReading'}:null);
 const outcome=evaluation(p,enemy,vr,groupNow);
 const reference=references('elite',19,'rally').find(r=>r.won);
 const summary=reportSummary(reference);
 const bestWin=personal.highest&&[c.highest,lv(personal.highest)+(p.highest===personal.highest&&p.winMode?' · '+c[p.winMode]:'')];
 const pass=passActive(p,now);
 const newVR=p.furnace!==null&&p.furnace<30?resistanceAt(p,Math.max(now,plan.steps[1]?.at??0),p.furnace+1):null;
 const defaultGoal=p.furnace===null?null:Math.min(30,p.furnace+1);
 const goalName=p.target==='vr'?two(c.resistance,fmt(p.goalVR)):p.target==='furnace'?two(c.furnace,lv(p.goal??defaultGoal)):two(baseName(p.target),lv(p.goalBase??1));
 const needStock=p.alloy===null||(section==='factory'||BASES.includes(p.target))&&p.coal===null;
 const goalEstimate=!plan.target&&needStock?c.notSet:completion(plan);
 const active=stored&&(p.resistance!==null||p.furnace!==null);
 const personalRecord=()=>p.highest?group('personal',two(c.history,lv(p.highest)),list([
   [c.mode,c[p.winMode]||c.unknown],[c.resistance,fmt(p.winResistance)],[c.effective,fmt(p.winEffective)],
   [c.fought,fmt(p.winCount)],[c.average,p.winPower===null?'—':fmt(p.winPower)+' M'],[c.loss,fmt(p.ownLoss)],[c.defeated,fmt(p.enemyLoss)]
  ])):'';
 const marker=(n)=>`<span class="rc-flag">${c[n]}</span>`;
 const switchModel=()=>select('rc-model',c.forecast,['A','B','C'],k=>k+' · '+c['model'+k],model);
 const filters=['all','solo','lead','join','highRisk','unclaimed'];
 const nav=keys=>`<nav class="rc-index" aria-label="${keys[0]==='furnace'?c.buildingTools:centerTitle(lang)}">${keys.map(key=>
   `<a href="${path(key)}" data-route><span class="port-art rc-symbol" data-art="${art[key]}" aria-hidden="true"></span><strong>${c[key]}</strong><b aria-hidden="true">›</b></a>`).join('')}</nav>`;
 function overview(){
  const shield='<img src="/assets/port/polar-resistance.webp" width="148" height="100" alt="">';
  const byVR=p.resistance!==null&&(p.furnace===null||resistanceAt({...p,resistance:null},now)!==vr);
  const fields=`<input type="hidden" name="entry" value="${byVR?'resistance':'furnace'}">
   <div data-rc-input="furnace" ${byVR?'hidden':''}>
    ${field('furnace',c.furnaceLevel+' (0–30)',30)}${check('weekly',c.weekly+' (+250)',pass)}
   </div>
   <div data-rc-input="resistance" ${byVR?'':'hidden'}>${field('resistance',c.readingLabel,1e6,0,1,byVR?vr:p.resistance)}</div>
   <button class="rc-save" type="submit">${c.showTargets}</button>
   <button type="button" data-rc-switch>${byVR?c.byLevel:c.byReading}</button>`;
  const quick=`<form data-rc-form="quick" autocomplete="off">${fields}</form>`;
  const lead=`<div class="rc-lead"><div>${active?heading(c.resistance)+`<strong dir="auto">${fmt(vr)}</strong>`+
    (byVR?'':`<small>${c.furnace} ${fmt(p.furnace)}${pass?' · '+c.weekly:''}</small>`):heading(c.which)}</div>${shield}</div>`;
  const row=(key,name,value,level)=>`<a class="rc-result" href="${path(key)}" data-route ${level?'data-rc-level="'+level+'"':''}>
    <span>${name}</span><strong>${value}</strong><b aria-hidden="true">›</b></a>`;
  const full=personal.full;
  const next=personal.next;
  const picked=personal.rally??personal.ambitious;
  const attempt=personal.rally?c.rallyTarget:c.ambitious;
  const example=reference&&vr===reference.effective&&!picked&&!personal.highest?
   group('rallyCase',two(c.rallyExample,c.elite+' '+fmt(reference.level)),report()+
    row('rally',c.rally,c.elite+' '+fmt(reference.level),reference.level)):'';
  const results=active?`<div class="rc-results">${
   full?row('elites',c.full,c.elite+' '+fmt(full),full):
   row('elites',c.elite+' '+fmt(ELITES[0].level),c.missing+' · '+fmt(ELITES[0].required-vr),ELITES[0].level)
  }${picked&&picked>full?row('rally',attempt,c.elite+' '+fmt(picked),picked):''}${
   personal.highest&&next?row('elites',c.nextKill,lv(next)+(elite(next)?'':'<small>'+(p.enemyReadings[next]?c.ownReading:c.addEnemyReading)+'</small>'),next):''
  }${p.furnace===30?row('bases',c.furnace,c.finished):newVR!==null&&(!byVR||newVR>=vr)?
   row('furnace',c.furnace+' '+fmt(p.furnace+1),fmt(newVR)+' '+c.resistance):''}</div>`+
   (full?info(c.quickNote):'')+example:'';
  const details=active?list([
   bestWin,
   p.furnace!==null&&[c.nextUpgrade,reached(plan)?c.achieved:goalName],
   !reached(plan)&&plan.target&&[c.finish,completion(plan)],
   [c.measured,date(p.at)]
  ]):'';
  return `<section class="rc-summary${active?'':' rc-start'}">${lead}${results}${active?group('quick',c.editValues,quick):quick}</section>`+
    nav(['elites','rally','dig'])+group('buildings',c.buildingTools,nav(['furnace','factory','bases']))+
    routeLink('profile',c.otherValues,'rc-profile')+(active?group('at',c.progress,details):'')+info(c.onlyHere);
 }
 function profile(){
  const basics=grid(field('resistance',c.readingLabel,1e6),field('furnace',c.furnaceLevel,30))+check('weekly',c.weekly+' (+250)',p.weekly);
  const stock=grid(field('alloy',c.alloy),field('coal',c.coal),field('alloyRate',c.alloy+' / h',1e9,0,'any'),field('coalRate',c.coal+' / h',1e9,0,'any'))+
   stamp('at',c.measured,p.at,true)+info(c.reading)+`<button type="button" class="rc-minor" data-rc-now>${c.now}</button>`;
  const goals=select('target',c.goal,['furnace','vr',...BASES],k=>k==='vr'?c.resistance:label(k))+grid(
   field('goal',c.furnaceLevel,30,1,1,p.goal,defaultGoal),field('goalVR',c.resistance,1e6,1),field('goalBase',c.base,30,1));
  const options=check('instant',c.instant,p.instant)+stamp('passEnd',c.expires,p.passEnd)+check('renew',c.renew,p.renew)+check('seasonPass',c.seasonPass,p.seasonPass)+
   grid(field('discount',c.discount+' (%)',100,0,'any'),field('coalUse',c.consumption+' / h',1e9,0,'any'))+info(c.net)+info(c.rateNote);
  const build=grid(select('paid',c.paid,JOBS,label,undefined,true),field('minutes',c.remainingMinutes,1e6))+
   info(c.paidNote)+grid(select('custom',c.manual,JOBS,label,undefined,true),field('customLevel',c.level,30,1),
   field('customCoal',c.coal),field('customAlloy',c.alloy))+info(c.overrideNote);
  const history=grid(field('highest',c.highest,999,1),select('winMode',c.mode,MODES,undefined,undefined,true),
   field('winResistance',c.resistance,1e6),field('winEffective',c.effective,1e6),field('winCount',c.fought,5,1),
   field('winPower',c.average+' (M)',1e6,.001,'any'),field('ownLoss',c.loss,1e7),field('enemyLoss',c.defeated,1e7));
  return info(c.local)+form('profile',basics+group('stock',c.stock,stock)+group('goal',c.goal,goals)+group('squad',c.squad,squad())+
   group('history',c.lastWin,history)+group('pass',c.advanced,options)+group('paid',c.paid,build),
   c.save)+routeLink('factory',c.factory)+group('reset',c.reset,info(c.confirmReset)+`<button type="button" data-rc-reset>${c.reset}</button>`);
 }
 function damageInfo(vr,required){
  const res=combat(vr,required);
  return list([[c.effective,fmt(vr)],[c.required,fmt(required)],[c.reduction,pct(res.reduction)],[c.remaining,pct(res.damage)]])+
   (res.ratio!==null&&res.ratio<=50?info(c.floor):'');
 }
 const mark=(level)=>`<label class="rc-check"><input type="checkbox" data-rc-kill="${level}" ${p.claimed.includes(level)?'checked':''}><span>${c.claimed} · ${lv(level)}</span></label>`;
 function reward(e){
  return e?list([[c.coal,fmt(e.coal)],[c.alloy,fmt(e.alloy)],[c.diamonds,fmt(e.diamonds)],[c.tickets,fmt(e.tickets)]]):info(c.unknown);
 }
 function manualEnemy(){
  const required=p.enemyReadings[enemyId];
  return info(c.unknownLevel)+(required?marker('ownReading')+damageInfo(vr,required)+info(c.caution):'')+
   form('enemy',field('enemyVR',c.enemyReading,1e6,1,1,required).replace('<input','<input required data-level="'+enemyId+'"'),c.calculate)+
   (required?`<button type="button" data-rc-clear-reading="${enemyId}">${c.remove} · ${c.ownReading}</button>`:'')+
   mark(enemyId)+routeLink('rally',c.rally).replace(' data-route',' data-route data-rc-level="'+enemyId+'"');
 }
 function eliteView(level,scope){
  const e=elite(level),done=p.claimed.includes(level);
  if(!e)return scope==='chosen'?manualEnemy():info(c.unknownLevel)+mark(level);
  const result=evaluation(p,e,vr,groupNow);
  const from=timelineTarget(plan.steps,e.required,4),noLoss=timelineTarget(plan.steps,e.required);
  const advice=[...new Set([c[result.solo.risk],c[result.signal],p.power!==null&&!result.hasPower?c.weakPower:''])].filter(Boolean).join(' · ');
  const after=combat(newVR,e.required);
  return list([
   [c.required,fmt(e.required)],[c.recommended,power(e.power)],
   vr!==null&&[c.remaining,pct(result.solo.damage)],
   groupNow.length>1&&!groupNow[0].leader&&[c.join,pct(result.joined.damage)],
   vr!==null&&[c.advice,advice]
  ])+(vr!==null?info(c.caution):'')+
   group('damage'+scope,c.calculation,marker(e.evidence)+damageInfo(vr,e.required)+list([
    newVR!==null&&[c.nextVR,fmt(newVR)+(after.reduction===null?'':' · '+pct(after.reduction)+' '+c.reduction)],
    from&&[c.testAt,eta(from)],noLoss&&[c.full,eta(noLoss)]
   ]))+group('reward'+scope,c.firstRewards+(done?' ✓':''),reward(e)+info(c.firstNote))+
   mark(level)+routeLink('rally',c.rally).replace(' data-route',' data-route data-rc-level="'+level+'"');
 }
 function elites(){
  const recommendation=list([[c.full,lv(personal.full)],personal.solo&&[c.soloCheck,lv(personal.solo)],
   personal.rally&&[c.rallyTarget,lv(personal.rally)],personal.ambitious&&[c.ambitious,lv(personal.ambitious)],
   personal.next&&[c.nextKill,lv(personal.next)],bestWin]);
  const rows=ELITES.filter(e=>{
   const r=evaluation(p,e,vr,groupNow);
   return filter==='all'||filter==='solo'&&r.soloFit||filter==='lead'&&r.lead||filter==='join'&&r.join||
    filter==='highRisk'&&r.solo.ratio!==null&&(r.solo.damage??0)<10||filter==='unclaimed'&&!p.claimed.includes(e.level);
  });
  const upcoming=personal.next===null?[]:[...new Set([personal.next,...ELITES.filter(e=>!p.claimed.includes(e.level)&&e.level>=personal.next).map(e=>e.level)])].filter(Boolean).slice(0,3);
  return form('elite',field('selected',c.elite,999,1,1,enemyId),c.attack)+
   group('chosen',two(c.elite,lv(enemyId)),eliteView(enemyId,'chosen'),true)+
   (vr!==null?group('recommend',c.which,recommendation+info(c.caution)+personalRecord()):'')+
   (upcoming.length?group('upcoming',c.nextKill,info(c.firstNote)+upcoming.map(n=>group('future'+n,lv(n),eliteView(n,'future'+n))).join('')):'')+
   group('received',c.claimed+' · '+fmt(p.claimed.length),p.claimed.map(mark).join('')||info(c.empty))+
   heading(c.elites)+select('rc-filter',c.filter,filters,undefined,filter)+info(c.gaps)+
   (rows.map(e=>{
    const r=evaluation(p,e,vr,groupNow);
    return group('elite'+e.level,`<span>${lv(e.level)} · ${fmt(e.required)} ${c.resistance}</span><small>${r.solo.damage===null?'':pct(r.solo.damage)+' · '}${vr!==null?c[r.signal]:c[e.evidence]}${p.claimed.includes(e.level)?' ✓':''}</small>`,eliteView(e.level,'elite'+e.level));
   }).join('')||info(c.empty))+explain()+group('models',c.forecast,switchModel());
 }
 function explain(){
  return group('curve',c.calculation,
   info(c.modelNote)+info(c.floor)+info(c.penalty)+list([[c.threshold,fmt(ceiling(vr))]])+info(c.fourNote));
 }
 function report(){
  const r=reference;
  const cmp=compareReport(groupNow,enemy,r);
  const related=!cmp?'':list([[c.usable,c[cmp.complete?'match':'limited']],
    [c.power,cmp.power.map(fmt).join(' – ')+' M'],[c.troops,cmp.troops.map(fmt).join(' – ')]]);
  return `<section class="rc-report"><h3>${c.crew} · ${lv(r.level)}</h3>
   <div class="rc-bars">${summary.sequence.map((n,i)=>`<div><span>${i?fmt(i):c.start}</span><meter min="0" max="${r.enemy}" value="${n}" aria-label="${c.enemies} · ${fmt(i)}"></meter><b>${fmt(n)}</b></div>`).join('')}</div>
   ${list([[c.group,c.win],[c.fought,fmt(summary.fought)+' / '+fmt(r.size)],[c.reserve,fmt(summary.reserve)],
     [c.effective,fmt(r.effective)],[c.required,fmt(r.required)],[c.reduction,pct(r.reduction)],[c.loss,fmt(summary.loss)],[c.defeated,fmt(summary.defeated)]])}
   ${group('rounds',c.battles,r.rounds.map((s,i)=>list([[fmt(i+1)+' · '+c[s.type],c[s.won?'win':'lost']],
     [c.power,fmt(s.power)+' M'],[c.troops,fmt(s.troops)],[c.loss,fmt(s.lost)],[c.defeated,fmt(s.defeated)],[c.enemies,fmt(summary.sequence[i+1])]])).join('')+reward(r.reward))}
   ${info(c.referenceNote)}${related}</section>`;
 }
 function rallyView(){
  const person=i=>i===0?c.me:c.member+' '+fmt(i+1);
  const own=groupNow[0];
  const cap=groupNow.map((s,i)=>`<div class="rc-person"><strong>${person(i)}${s.leader?' · '+c.leader:''}</strong><span>${fmt(s.resistance)} → ${fmt(s.effective)}</span>
    <small>${two(c.remaining,pct(combat(s.effective,enemy?.required).damage))} · ${s.type?c[s.type]+' · ':''}${s.power!==null?fmt(s.power)+' M':'—'}${s.experience?' · '+c.highest+' '+fmt(s.experience):''}</small></div>`).join('');
  const people=group('own',c.me,field('resistance',c.resistance,1e6)+squad())+p.peers.map((s,i)=>{
   const key='peers.'+i+'.';
   return group('peer'+i,person(i+1),field(key+'resistance',c.resistance,1e6)+squad(key)+field(key+'experience',c.highest,999,1));
  }).join('');
  const editor=grid(field('selected',c.elite,999,1,1,enemyId),select('size',c.size,[1,2,3,4,5],fmt),
    select('leader',c.leader,[0,1,2,3,4],person))+people;
  const verdict=own.leader?outcome.solo:outcome.joined;
  const advice=[...new Set([c[verdict.risk],c[outcome.signal],enemy?.power&&p.power!==null&&!outcome.hasPower?c.weakPower:''])].filter(Boolean).join(' · ');
  const known=enemy?.evidence==='ownReading'?marker('ownReading'):'';
  const basics=enemy?block(two(c.elite,lv(enemyId)),known+list([
   [c.required,fmt(enemy.required)],enemy.power&&[c.recommended,power(enemy.power)],
   vr!==null&&[two(c.solo,c.lead),pct(outcome.solo.damage)],
   !own.leader&&[c.join,pct(outcome.joined.damage)],vr!==null&&[c.advice,advice]
  ])+(vr!==null?info(c.caution):'')):info(c.unknownLevel)+routeLink('elites',c.attack);
  return basics+form('rally',editor,c.calculate)+
   (groupNow.length>1?block(c.effective,cap+info(c.leaderNote)+info(c.reserveNote)):'')+
   group('help',c.rallyHelp,(groupNow.length===1?info(c.leaderNote):'')+info(c.startNote)+info(c.joinNote)+info(c.firstNote)+info(c.penalty)+info(c.resend))+
   (reference?group('example',c.battles+' · '+lv(reference.level),report(),enemyId===reference.level):'')+explain();
 }
 function dig(){
  const [type,against]=COUNTERS[p.boss];
  return select('boss',c.boss,Object.keys(COUNTERS))+
   list([[c.squad,c[type]],[c.counter,c[against]]])+
   DIG.slice(1).map(d=>{
    const damage=combat(vr,d.required);
    return group('dig'+d.level,`<span>${lv(d.level)} · ${c[p.boss]} ${fmt(d.boss)}</span><small>${fmt(d.required)} ${c.resistance}${vr===null?'':' · '+(damage.damage===null?c[damage.risk]:pct(damage.damage)+' '+c.remaining)}</small>`,
     damageInfo(vr,d.required)+list([[c.recommended,power(d.power)],[c.power,p.power===null?'—':fmt(p.power)+' M'],
      [c.advice,[c[damage.risk],p.power!==null&&p.power*1e6<d.power?c.weakPower:'',p.type===against?two(c.counter,c[against]):''].filter(Boolean).join(' · ')],[c.coal+' / h','+'+fmt(d.output)],[c.coal+' / '+c.day,'+'+fmt(24*d.output)]])+
      group('thresholds'+d.level,c.remaining,list([30,50,75,100].map(n=>[pct(n),eta(timelineTarget(plan.steps,d.required,n))])))+
      (d.level===1&&p.boss==='gorilla'?info(c.gorillaNote):'')+routeLink('factory',c.events));
   }).join('')+info(c.digNote)+group('models',c.forecast,switchModel())+explain();
 }
 const price=bill=>!bill?'—':[bill.coal?fmt(bill.coal)+' '+c.coal:'',bill.alloy?fmt(bill.alloy)+' '+c.alloy:''].filter(Boolean).join(' · ')||'0';
 function next(job){
  const b=immediate(p,job);
  if(!b)return info(current(p,job)===30?c.finished:c.notSet);
  const atLevel=plan.trace.find(step=>step.bill.job===job&&step.bill.level===b.level);
  return list([[two(label(job),lv(b.level)),b.paid?c.paid:price(b)],
   b.coal>0&&b.missingCoal!==null&&[c.missing+' · '+c.coal,fmt(b.missingCoal)],b.alloy>0&&b.missingAlloy!==null&&[c.missing+' · '+c.alloy,fmt(b.missingAlloy)],
   b.coal>0&&b.alloy>0&&b.bottleneck&&b.bottleneck!=='unknown'&&[c.bottleneck,c[b.bottleneck]],[c.time,duration(b.duration)],atLevel&&[c.finish,eta(atLevel.at)]]);
 }
 function models(){
  const base=all[0].target;
  const budget=goalBudget(p,plan);
  const fees=budget&&!reached(plan)?list([
   [c.afterDiscount,price(budget)],
   budget.coal>0&&[c.missing+' · '+c.coal,fmt(budget.missingCoal)],
   budget.alloy>0&&[c.missing+' · '+c.alloy,fmt(budget.missingAlloy)]
  ]):'';
  return group('models',c.compare,heading(goalName)+fees+all.map(s=>{
   const gain=base&&s.target?base.at-s.target.at:null;
   return list([[s.model+' · '+c['model'+s.model],completion(s)],
    gain&&[gain>0?c.earlier:c.later,duration(Math.abs(gain))]]);
  }).join('')+info(c.planNote)+info(two(c.measured,date(p.at)))+switchModel()+
   (plan.reason==='invalidBuild'?info(c.invalidBuild):''));
 }
 function levelList(job){
  const rows=tableFor(job),base=rows===BASE,heat=rows===FURNACE;
  return group('table'+job,c.levels,rows.slice(1).map(row=>{
   const bill=cost(p,job,row.level);
   const mainValue=base?pct(row.bonus):heat?fmt(row.resistance):fmt(row.output)+' / h';
   const conflict=(heat&&row.level===1)||(rows===FACTORY&&row.level===17);
   return group(job+'l'+row.level,two(lv(row.level),mainValue),list([
    [c.cost,price(row)],[c.afterDiscount,price(bill)],[c.time,duration(row.seconds*1000)],
    [c.xp,fmt(row.xp)],heat&&[c.heat,fmt(row.heat)+' °C'],heat&&[c.overdrive,fmt(row.overdrive)+' °C'],
    heat&&[c.weekly,fmt(row.resistance+250)],base&&[c.bonus,pct(row.bonus)]])+(conflict?info(c.disputed):''));
  }).join(''));
 }
 function road(){
  const future=plan.steps.slice(1);
  return group('road',c.milestones,future.map(step=>{
   const t=targets(p,step.resistance,step.at),e=elite(t.ambitious||t.rally||personal.next);
   const required=e?.required;
   return group('stage'+step.furnace,`<span>${lv(step.furnace)} · ${fmt(step.resistance)}</span><small>${date(step.at)}</small>`,
    list([[c.afterDiscount,price(step.bill)],[c.full,lv(t.full)],[c.soloCheck,lv(t.solo)],[c.rallyTarget,lv(t.rally)],
     [c.ambitious,lv(t.ambitious)],[c.threshold,fmt(t.ceiling)],[c.elite,lv(e?.level)],
     [c.remaining,pct(combat(step.resistance,required).damage)],[c.missing,required?fmt(Math.max(0,required-step.resistance)):'—']])+
    (e&&!p.claimed.includes(e.level)?reward(e):''));
  }).join('')||info(c.unknown));
 }
 function furnace(){
  const withPass=plan.target?passActive(p,Math.max(now,plan.target.at)):pass&&(!p.passEnd||p.renew);
  const minimum=minimumFurnace(p.goalVR,withPass);
  const separateGoal=p.target!=='furnace'||(p.goal!==null&&p.goal!==defaultGoal);
  const goal=separateGoal?block(c.goal,list([[goalName,goalEstimate],p.target==='vr'&&p.goalVR!==null&&[c.minimum,lv(minimum)]])):'';
  return goal+block(c.nextUpgrade,list([newVR!==null&&[c.nextVR,fmt(newVR)]])+next('furnace')+(p.furnace===0?info(c.disputed):''))+
   form('goal',select('target',c.goal,['furnace','vr',...BASES],k=>k==='vr'?c.resistance:label(k))+
    grid(field('goal',c.furnaceLevel,30,1,1,p.goal,defaultGoal),field('goalVR',c.resistance,1e6,1),field('goalBase',c.base,30,1)),c.calculate)+models()+road()+
   levelList('furnace')+explain()+routeLink('factory',c.factory);
 }
 function extraIncome(){
  const row=event=>two(event.kind==='firstKill'?c.nextKill:event.kind==='mine'?c.dig:c[event.kind],event.level?lv(event.level):price(event));
  return group('events',c.events,info(c.incomeNote)+
   form('daily',grid(field('dailyCoal',c.coal+' / '+c.day),field('dailyAlloy',c.alloy+' / '+c.day)),c.save)+
   p.events.map((ev,i)=>`<div class="rc-event"><strong>${row(ev)}</strong> ${date(ev.at)}<small>${plan.receipts.find(v=>v.index===i)?c.included:c.excluded}</small><button type="button" data-rc-remove="${i}">${c.remove}</button></div>`).join('')+
   form('event',select('kind',c.events,INCOME,k=>k==='mine'?c.dig:k==='firstKill'?c.nextKill:c[k],'other')+
     stamp('at',c.timepoint,null,true)+field('level',c.elite+' / '+c.dig,999,1,1,null)+
     grid(field('coal',c.coal,1e12,0,1,null),field('alloy',c.alloy,1e12,0,1,null))+info(c.firstNote),c.add));
 }
 function factory(){
  const choices=factoryChoices(p,all[0]),pick=choices.find(ch=>ch.at!==null);
  const stock=actualRate(p,now);
  const inputs=key=>grid(...p[key].map((level,i)=>field(key+'.'+i,label('f'+i),30,0,1,level||null,0)));
  const planned=p.targets.filter((level,i)=>level>p.factories[i]).length;
  const options=choices.map(x=>group(x.job,two(label(x.job),lv(x.level)),list([
   [c.afterDiscount,x.paid?c.paid:price(x)],[c.missing+' · '+c.coal,fmt(x.missingCoal)],[c.wait,duration(x.wait)],
   [c.finish,eta(x.at)],[c.alloy+' / h','+'+fmt(x.gain)],[c.alloy+' / '+c.day,x.dailyGain===null?'—':'+'+fmt(x.dailyGain)],
   [x.saved<0?c.later:c.earlier,x.saved===0?'0':x.saved===null?'—':duration(Math.abs(x.saved))],
   x.unlock&&[c.unlock,label('f'+(x.i+1))]])+(x.level===17?info(c.disputed):''),x===pick));
  const recorded=p.alloyRate!==null||p.factories.some(Boolean);
  return (recorded||p.coalRate!==null?block(c.production,list([
    recorded&&[c.alloy+' / h',fmt(stock)],recorded&&[c.alloy+' / '+c.day,fmt(dailyOutput(p,now))],
    p.coalRate!==null&&[c.coal+' / h',fmt(p.coalRate)],p.coalRate!==null&&[c.coal+' / '+c.day,fmt(p.coalRate*24)],
    p.factories.some(Boolean)&&stock!==factoryRate(p,now)&&[c.factoryName+' / h',fmt(factoryRate(p,now))],
    pick&&[c.nextUpgrade,two(label(pick.job),lv(pick.level))]])):info(c.unlockNote))+
    form('works',inputs('factories')+group('factoryGoals',planned?two(c.factoryGoals,fmt(planned)):c.factoryGoals,inputs('targets'))+
      (recorded||p.coalRate!==null?info(c.unlockNote):''),c.calculate)+
    heading(c.nextUpgrade)+(options.join('')||info(c.finished))+extraIncome()+models()+
    group('jobs',c.timepoint,plan.trace.filter(step=>step.bill.job.startsWith('f')&&step.bill.job!=='furnace')
     .map(s=>list([[two(label(s.bill.job),lv(s.bill.level)),eta(s.at)],[c.alloy+' / h',fmt(s.rate)]])).join('')||info(c.empty))+
    levelList('f0');
 }
 function bases(){
  const job=BASES.includes(p.target)?p.target:'air';
  const step=p.furnace===30?plan.initial:plan.steps.find(s=>s.furnace===30);
  const level=p.goalBase||1;
  return block(c.unlock,list([[c.furnaceLevel,step&&p.furnace!==30?two(lv(30),eta(step.at)):lv(30)],[two(label(job),lv(level)),pct(BASE[level].bonus)]])+
   (BASES.includes(p.target)?list([[c.finish,goalEstimate]]):''))+
   form('bases',select('target',c.goal,BASES,label,job)+grid(field('goalBase',c.base,30,1,1,level),
    ...BASES.map((k,i)=>field('bases.'+i,label(k),30))),c.calculate)+
   (BASES.includes(p.target)?models()+(reached(plan)?'':next(job))+group('basePath',c.milestones,plan.trace.filter(s=>s.bill.job===job)
    .map(s=>list([[two(lv(s.bill.level),pct(BASE[s.bill.level].bonus)),eta(s.at)],[c.afterDiscount,price(s.bill)]])).join('')||info(c.empty)):info(c.selectBase))+
   levelList(job);
 }
 const onMain=section==='progress',title=centerTitle(lang);
 const go=onMain?'':`<select class="rc-jump" name="rc-nav" aria-label="${c.areas}">
    <option value="" selected disabled>${c.areas}</option>
    ${[...sections,'profile'].map(key=>option(key,c[key],null)).join('')}</select>`;
 const method={progress:overview,profile,elites,rally:rallyView,dig,furnace,factory,bases}[section]||overview;
 return `<div class="rc-header"><h1 tabindex="-1">${onMain?title:c[section]}</h1>${go}</div>
  <div role="status" data-error="${failed}" aria-live="polite" tabindex="-1">${failed?c.memory:saved?c.saved:''}</div>`+
  (p.weekly&&!pass?info(c.expired):pass&&(!p.passEnd||p.renew)&&section==='profile'?info(c.passNote):'')+
  (!onMain&&section!=='profile'?(vr===null?routeLink('progress',c.notSet):routeLink('profile',two(needStock&&['furnace','factory','bases'].includes(section)?c.otherValues:c.profile,fmt(vr)+' '+c.resistance))):'')+
  method();
}

function readForm(form){
 const obj={};
 for(const input of form.elements){
  if(!input.name||input.disabled)continue;
  const raw=input.value;
  obj[input.name]=input.type==='checkbox'?input.checked:
   input.getAttribute('type')==='datetime-local'?raw?new Date(raw).getTime():null:
   input.type==='number'||['size','leader'].includes(input.name)?raw===''?null:Number(raw):raw;
 }
 return obj;
}
function merge(profile,fields){
 const saved=normalize(profile);
 for(const [key,value] of Object.entries(fields)){
  const [name,index,k]=key.split('.');
  if(!Object.hasOwn(saved,name))continue;
  if(index===undefined)saved[name]=value;
  else if(Array.isArray(saved[name])&&/^\d$/.test(index)&&+index<saved[name].length){
   if(k===undefined)saved[name][index]=value;
   else if(Object.hasOwn(saved[name][index],k))saved[name][index][k]=value;
  }
 }
 return normalize(saved);
}

export function mountCenter(root,{lang,storage,storageFailed,section,visit,draft}){
 const c=centerCopy(lang),raw=storage.get(STORAGE_KEY,null);
 let p=normalize(raw),stored=!!raw;
 const opts=storage.get(STORAGE_KEY+'-view',null);
 let filter=['all','solo','lead','join','highRisk','unclaimed'].includes(opts?.filter)?opts.filter:'all';
 let model=['A','B','C'].includes(opts?.model)?opts.model:'A';
 function controls(){
  const quick=root.querySelector('[data-rc-form=quick]');
  if(quick){
   const source=quick.elements.entry.value;
   for(const area of quick.querySelectorAll('[data-rc-input]')){
    area.hidden=area.dataset.rcInput!==source;
    for(const input of area.querySelectorAll('input')){
     input.disabled=area.hidden;
     input.required=!area.hidden&&input.type==='number';
    }
   }
   quick.querySelector('[data-rc-switch]').textContent=source==='resistance'?c.byLevel:c.byReading;
  }
  const size=root.querySelector('[name=size]'),leader=root.querySelector('[name=leader]');
  if(leader&&size){
   for(const opt of leader.options)opt.disabled=+opt.value>=+size.value;
   if(+leader.value>=+size.value)leader.value='0';
   for(let i=0;i<4;i++){
    const peer=root.querySelector('[data-disclosure="rc-peer'+i+'"]');
    peer.hidden=i+1>=+size.value;
    for(const input of peer.querySelectorAll('input,select'))input.disabled=peer.hidden;
   }
  }
  const target=root.querySelector('[name=target]');
  if(target)for(const key of ['goal','goalVR','goalBase']){
   const field=root.querySelector('[name="'+key+'"]');
   if(!field)continue;
   field.disabled=(key==='goal'?target.value!=='furnace':key==='goalVR'?target.value!=='vr':!BASES.includes(target.value));
   field.parentElement.hidden=field.disabled;
   field.required=!field.disabled&&key==='goalVR';
  }
  const kind=root.querySelector('[name=kind]');
  if(kind){
   const ranked=['firstKill','mine'].includes(kind.value);
   const fields=kind.form.elements;
   fields.level.required=ranked;fields.level.disabled=!ranked;fields.level.parentElement.hidden=!ranked;
   fields.level.max=kind.value==='mine'?6:999;
   for(const key of ['coal','alloy']){fields[key].disabled=ranked;fields[key].parentElement.hidden=ranked}
  }
 }
 // Drafts stay in memory while switching filter, forecast or language. Never put personal values in history or URLs.
 root.readDraft=()=>[...root.querySelectorAll('form[data-rc-form]')].map(f=>[f.dataset.rcForm,
   [...f.elements].filter(el=>el.name).map(el=>[el.name,el.type==='checkbox'?el.checked:el.value])]);
 function applyDraft(snapshot){
  for(const [key,values] of snapshot||[]){
   const f=root.querySelector('form[data-rc-form="'+key+'"]');
   if(!f)continue;
   for(const [name,value] of values){
    const el=f.elements.namedItem(name);
    if(el)el[el.type==='checkbox'?'checked':'value']=value;
   }
  }
  controls();
 }
 function draw(saved=false,anchor=null,submitted=''){
  const key=anchor?.name||'',kill=anchor?.dataset.rcKill;
  const old=anchor?.getBoundingClientRect().top;
  // Factory levels, daily income and single events are independent forms.
  // Saving one must neither save nor discard a draft in either of the others.
  const snapshot=anchor?root.readDraft():saved&&section==='factory'?
   root.readDraft().filter(([key])=>key!==submitted):null;
  const keep=[...root.querySelectorAll('details[open]')].map(e=>e.dataset.disclosure);
  const scope=anchor?.closest('details')?.dataset.disclosure;
  root.innerHTML=renderCenter(p,{lang,section,filter,model,stored,saved,failed:storageFailed()});
  root.removeAttribute('aria-busy');
  if(anchor)for(const d of root.querySelectorAll('details'))d.open=keep.includes(d.dataset.disclosure);
  if(saved&&section==='factory'&&keep.includes('rc-events'))root.querySelector('[data-disclosure=rc-events]').open=true;
  applyDraft(snapshot);
  const matches=kill?[...root.querySelectorAll('[data-rc-kill]')].filter(e=>e.dataset.rcKill===kill):[];
  const target=kill?matches.find(e=>e.closest('details')?.dataset.disclosure===scope):
    key?[...root.querySelectorAll('[name]')].find(e=>e.name===key):null;
  if(target){
   target.focus({preventScroll:true});
   const offset=target.getBoundingClientRect().top-old;
   if(offset&&window.scrollBy)window.scrollBy({top:offset,behavior:'instant'});
  }else if(saved||anchor){
   const status=root.querySelector('[role=status]');
   status.focus({preventScroll:true});root.scrollIntoView?.({block:'start'});
  }
 }
 root.addEventListener('invalid',event=>{
  for(let d=event.target.closest('details');d;d=d.parentElement.closest('details'))d.open=true;
 },true);
 const save=(value,anchor=null,submitted)=>{
  p=value;stored=true;storage.set(STORAGE_KEY,p);draw(true,anchor,submitted);
 };
 const invalid=(field,msg)=>{
  field.setCustomValidity(msg);
  for(let d=field.closest('details');d;d=d.parentElement.closest('details'))d.open=true;
  field.reportValidity();field.focus();
 };
 root.addEventListener('click',event=>{
  const level=event.target.closest('[data-rc-level]')?.dataset.rcLevel;
  if(level&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){p.selected=+level;storage.set(STORAGE_KEY,p)}
  const btn=event.target.closest('button');
  if(!btn)return;
  if(btn.hasAttribute('data-rc-switch')){
   const fields=btn.form.elements;
   fields.entry.value=fields.entry.value==='resistance'?'furnace':'resistance';
   controls();fields[fields.entry.value].focus();
  }
  if(btn.hasAttribute('data-rc-clear-reading')){
   const level=Number(btn.dataset.rcClearReading);
   const enemyReadings={...p.enemyReadings};delete enemyReadings[level];
   save({...p,enemyReadings});return;
  }
  if(btn.hasAttribute('data-rc-now'))btn.form.elements.at.value=localISO(Date.now());
  if(btn.hasAttribute('data-rc-reset')){
   p=normalize();stored=false;model='A';filter='all';
   storage.set(STORAGE_KEY,null);storage.set(STORAGE_KEY+'-view',null);draw(true);
  }
  if(btn.hasAttribute('data-rc-remove')){p.events.splice(+btn.dataset.rcRemove,1);save(p)}
 });
 root.addEventListener('input',event=>{
  for(const field of event.target.form?.elements||[])field.setCustomValidity?.('');
 });
 root.addEventListener('change',event=>{
  const target=event.target;
  if(target.name==='rc-nav'){visit(path(target.value));return}
  if(target.name==='rc-filter'||target.name==='rc-model'){
   if(target.name==='rc-model')model=target.value;else filter=target.value;
   storage.set(STORAGE_KEY+'-view',{model,filter});draw(false,target);return;
  }
  if(target.name==='boss'){save({...p,boss:target.value},target);return}
  if(target.dataset.rcKill){
   const level=+target.dataset.rcKill;
   const claimed=new Set(p.claimed);
   if(target.checked)claimed.add(level);else claimed.delete(level);
   save(normalize({...p,claimed:[...claimed]}),target);return;
  }
  if(['size','target','kind'].includes(target.name))controls();
 });
 root.addEventListener('submit',event=>{
  const f=event.target;if(!f.matches('[data-rc-form]'))return;
  event.preventDefault();
  const values=readForm(f),mode=f.dataset.rcForm,el=f.elements;
  for(const stamp of f.querySelectorAll('input[type="datetime-local"]')){
   const ms=values[stamp.name];
   if(stamp.value&&(!Number.isFinite(ms)||ms<new Date(stamp.min).getTime()||ms>new Date(stamp.max).getTime()||localISO(ms)!==stamp.value))return invalid(stamp,c.timepoint+' · '+stamp.placeholder);
  }
  if(mode==='event'){
   if(!Number.isFinite(values.at)||values.at<=p.at)return invalid(el.at,c.future);
   if(values.kind==='firstKill'&&(!elite(values.level)||p.claimed.includes(values.level)||
    p.events.some(e=>e.kind==='firstKill'&&e.level===values.level)))return invalid(el.level,c.notAvailable);
   if(!values.level&&!values.coal&&!values.alloy)return invalid(el.coal,c.positive);
   if(p.events.length>=100)return invalid(el.at,c.limit);
   model='C';storage.set(STORAGE_KEY+'-view',{filter,model});
   save(normalize({...p,events:[...p.events,values]}),null,mode);return;
  }
  if(mode==='enemy'){
   const level=Number(f.querySelector('[name=enemyVR]').dataset.level);
   if(elite(level)||!Number.isInteger(level)||level<1)return;
   const enemyReadings={...p.enemyReadings};
   enemyReadings[level]=values.enemyVR;
   save(normalize({...p,selected:level,enemyReadings}));return;
  }
  if(mode==='quick'){
   const quick=quickProfile(p,values);
   if(p.paid==='furnace'&&p.furnace!==quick.furnace)return invalid(el.furnace,c.verifyBuild);
   if(p.paid==='f4'&&p.weekly!==quick.weekly)return invalid(el.weekly,c.verifyBuild);
   save(quick);return;
  }
  const updated=merge(p,values);
  if('resistance' in values&&values.resistance!==p.resistance)updated.resistanceReadAt=Date.now();
  // A payment belongs to one specific next level. Editing a current level
  // must never silently give the following upgrade the same payment.
  if(p.paid&&updated.paid===p.paid&&current(p,p.paid)!==current(updated,p.paid)){
   const key=p.paid==='furnace'?'paid':BASES.includes(p.paid)?'bases.'+BASES.indexOf(p.paid):'factories.'+p.paid[1];
   return invalid(el.namedItem(key),c.verifyBuild);
  }
  if(mode==='profile'){
   if(updated.custom&&updated.customLevel===null&&current(updated,updated.custom)!==null)updated.customLevel=Math.min(30,current(updated,updated.custom)+1);
   if(!Number.isFinite(values.at)||updated.at>Date.now()+60000)return invalid(el.at,c.invalidDate);
   if(updated.paid&&(updated.minutes===null||updated.furnace===null&&updated.paid==='furnace'||
     !canBuild(updated,updated.paid,updated.at)))return invalid(el.paid,c.invalidBuild);
  }
  if(mode==='works'){
   for(let i=0;i<5;i++){
    if(i>0&&i<4&&updated.factories[i]&&updated.factories[i-1]<15)return invalid(el['factories.'+i],c.unlockNote);
    if(i>0&&i<4&&updated.targets[i]&&Math.max(updated.factories[i-1],updated.targets[i-1])<15)return invalid(el['targets.'+i],c.unlockNote);
    if(updated.targets[i]&&updated.targets[i]<updated.factories[i])return invalid(el['targets.'+i],c.invalidLevel);
   }
   if(updated.targets.some((v,i)=>v>updated.factories[i]))model='B';
  }
  if(mode==='daily')model='C';
  storage.set(STORAGE_KEY+'-view',{model,filter});
  save(updated,null,mode);
  if(mode==='profile'&&visit)visit(path('progress'));
 });
 draw();
 applyDraft(draft);
}
