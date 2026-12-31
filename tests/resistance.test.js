import test from 'node:test';
import assert from 'node:assert/strict';
import {FURNACE,FACTORY,BASE,DIG,ELITES,REPORTS,elite} from '../assets/resistance-data.js';
import {normalize,quickProfile,factoryRate,actualRate,resistanceAt,minimumFurnace} from '../assets/resistance-profile.js';
import {compareReport,combat,risk,ceiling,effective,rally,reportSummary,references,targets,firstTarget,evaluation,timelineTarget} from '../assets/resistance-combat.js';
import {goalBudget,forecast,immediate,canBuild,cost,comparePlans,factoryChoices,HOUR,DAY} from '../assets/resistance-plan.js';

import {renderCenter} from '../assets/resistance-ui.js';
import {centerCopy} from '../assets/resistance-copy.js';
import {centerTitle} from '../assets/resistance-title.js';
import {LANGUAGES} from '../assets/i18n.js';
import {memberRoute} from '../assets/guide-links.js';

const at=Date.UTC(2026,11,29,12);
const profile=edit=>normalize({at,furnace:11,weekly:true,seasonPass:true,resistance:2250,
 factories:[16,15,15,12,11],coalRate:2736,alloyRate:49680,coal:97000,discount:9,
 power:30.96,type:'airHybrid',highest:19,winMode:'lead',winEffective:2250,instant:true,...edit});

test('S2 level tables use individual costs, actual output and one pass only',()=>{
 for(const t of [FURNACE,FACTORY,BASE]){
  assert.equal(t.length,31);
  t.slice(1).forEach((row,i)=>{assert.equal(row.level,i+1);assert.ok(row.seconds>0&&row.xp>0)});
 }
 const p=profile();
 assert.equal(factoryRate(p,at),49680);assert.equal(actualRate(p,at)*24,1192320);
 assert.equal(24*p.coalRate,65664);
 assert.equal(resistanceAt(p,at),2250);
 for(const [lv,vr] of [[12,2500],[17,4050],[18,4450],[30,10250]]){
  assert.equal(resistanceAt(p,at,lv),vr);
  assert.equal(minimumFurnace(vr,true),lv);assert.equal(minimumFurnace(vr-250,false),lv);
 }
 assert.equal(minimumFurnace(10500,true),null);
 assert.equal(FURNACE[30].heat,20);assert.equal(FURNACE[30].overdrive,30);
 assert.equal(FACTORY[30].output,21600);
 assert.equal(DIG[1].output,2736);assert.equal(DIG[6].required,10500);
 assert.equal(BASE[30].bonus,15);
 assert.equal(BASE.slice(1).reduce((t,r)=>t+r.alloy,0),39798300);
 assert.equal(BASE.slice(1).reduce((t,r)=>t+r.coal,0),27885900);
});

test('personal upgrade 12 to 13, discount, production and waiting time',()=>{
 const p=profile({targets:[16,15,15,13,11]});
 const b=immediate(p,'f3');
 assert.equal(b.coal,103012);assert.equal(b.missingCoal,6012);
 assert.equal(Math.round(b.wait/60000),132);
 assert.equal(b.wait,Math.ceil(6012*3600000/2736));
 const run=forecast(p,'B'),build=run.trace[0];
 assert.equal(build.at,at+b.wait);
 assert.equal(build.rate,50400);assert.equal(run.target,null,'no alloy stock provided');
 assert.equal(cost(profile({custom:'f3',customCoal:98765}),'f3',13).coal,98765);
 assert.equal(cost(profile({custom:'f3',customCoal:98765}),'f3',14).coal,113295);
 assert.equal(cost(profile({discount:8.5}),'f3',13).coal,103578);
});

test('the 2261 report is an anonymized rally observation, not a solo threshold',()=>{
 const r=references('elite',19,'rally')[0],s=reportSummary(r);
 assert.equal(r.won,true);assert.equal(s.defeated,655+666+199);assert.equal(s.defeated,1520);
 assert.equal(s.loss,2265+2249+455);assert.equal(s.loss,4969);
 assert.deepEqual(s.sequence,[1520,865,199,0]);assert.equal(s.fought,3);assert.equal(s.reserve,2);
 assert.deepEqual(r.rounds.map(x=>x.won),[false,false,true]);
 assert.deepEqual(r.reward,{coal:50000,alloy:10000,diamonds:50,tickets:2});
 assert.deepEqual(references('elite',19,'solo'),[]);
 assert.equal(reportSummary(REPORTS[1]),null);
 assert.equal(references('dig',1)[0].attempts,3);
 assert.equal(ELITES.length,new Set(ELITES.map(e=>e.level)).size);
 const t=targets(profile(),2250,at);
 assert.equal(t.full,10);assert.equal(t.rally,19);assert.equal(t.next,20);
 assert.notEqual(t.solo,19);assert.equal(elite(20),undefined);
 assert.equal(firstTarget(profile({claimed:[19,20]})),21);
 assert.deepEqual(profile({claimed:[19,19]}).claimed,[19]);
 assert.equal(evaluation(profile(),undefined,2250,[]).signal,'unknown');
});

test('model floors whole percentage before doubling. Missing and disputed values stay uncertain',()=>{
 for(const [vr,req,damage] of [[2250,4300,4],[2250,3500,28],[3250,6000,8],[3650,6000,20],
  [4050,6000,34],[4450,6000,48],[4850,6000,60],[3250,3500,84],[5500,6300,74],[3500,3500,100],[12000,10000,100]]){
  const c=combat(vr,req);assert.equal(c.damage,damage);assert.equal(c.reduction,100-damage);
 }
 for(const v of [0,1,49,50])assert.equal(combat(v,100).damage,null);
 for(const x of [undefined,null,-10,NaN])assert.equal(combat(x,4300).risk,'unknown');
 assert.equal(combat(2250,0).damage,null);
 assert.deepEqual([0,2,4,10,25,50,100].map(v=>risk(v)),['extreme','experiment','strong','candidate','assess','reduced','full']);
 for(const [v,limit] of [[2250,4326],[2500,4807],[2750,5288],[3000,5769],[3250,6250],[3650,7019],[4050,7788],[4450,8557]]){
  assert.equal(ceiling(v),limit);
  assert.ok(combat(v,limit).damage>=4);assert.ok(combat(v,limit+1).damage<4);
 }
});

test('only the leader can lend resistance, with higher personal readings retained',()=>{
 const p=profile({size:5,leader:1,peers:[{resistance:2500},{resistance:3000},{resistance:1000},{resistance:1000}]});
 assert.deepEqual(rally(p,at).map(m=>m.effective),[2500,2500,3000,2500,2500]);
 p.leader=0;
 assert.deepEqual(rally(p,at).map(m=>m.effective),[2250,2500,3000,2250,2250]);
 assert.equal(effective(null,2000),null);
});

test('paid upgrades finish once. No retroactive production, no replay on reload',()=>{
 const p=profile({instant:false,alloy:0,minutes:120,paid:'f3',discount:0,coal:0});
 const [s]=forecast(p).trace;
 assert.equal(s.at,at+2*HOUR);assert.equal(s.alloy,99360);assert.equal(s.rate,50400);
 assert.equal(s.bill.coal,0);assert.equal(s.coal,5472);
 const f=profile({instant:false,paid:'furnace',minutes:37,alloy:0});
 const a=forecast(f);assert.equal(a.target.at,at+37*60000);assert.equal(a.target.bill.alloy,0);
 assert.deepEqual(forecast(normalize(JSON.parse(JSON.stringify(f)),at+DAY)),a);
 assert.equal(forecast(profile({goal:11})).target.at,at);
 assert.equal(forecast(profile({paid:'furnace',minutes:null})).reason,'invalidBuild');
});

test('production adds future increments after completion, weekly factory never unlocks regular works',()=>{
 const p=profile({instant:false,coal:106000,alloy:0,targets:[16,15,15,13,11]});
 const f=forecast(p,'B').trace[0];
 assert.equal(f.at,at+FACTORY[13].seconds*1000);
 assert.equal(f.alloy,49680*FACTORY[13].seconds/3600);
 assert.equal(f.rate,50400);
 const x=profile({factories:[14,0,0,0,30],alloyRate:null});
 assert.ok(!canBuild(x,'f1',at));assert.equal(factoryChoices(x)[0].unlock,true);
 assert.equal(factoryChoices(profile({factories:[30,30,30,30,30]})).length,0);
 assert.equal(canBuild(profile({weekly:false}),'f4',at),false);
});

test('pass expiry in the middle of saving changes both rate and achievable target',()=>{
 const p=profile({passEnd:at+HOUR,target:'vr',goalVR:2500,alloy:0});
 const a=forecast(p);
 assert.equal(a.target.furnace,13);
 assert.equal(a.steps[1].resistance,2250);assert.equal(a.steps[1].rate,41760);
 assert.equal(a.steps[1].at,at+HOUR+Math.ceil((369278-49680)*HOUR/41760));
 assert.equal(resistanceAt(p,at+HOUR),2000);
 assert.equal(forecast({...p,renew:true}).target.furnace,12);
 assert.equal(timelineTarget(a.steps,2500),a.target.at);
});

test('future first kills do not pay for their own prerequisite and cannot be counted twice',()=>{
 const event={kind:'firstKill',level:11,at:at+HOUR};
 const p=profile({alloy:0,goal:13,events:[event,event,{...event,level:20}]});
 const original=JSON.stringify(p);
 const [a,b,c]=comparePlans(p);
 assert.equal(c.steps[1].at,a.steps[1].at);assert.equal(a.target.at,b.target.at);
 assert.equal(c.receipts.length,1);assert.equal(c.receipts[0].at,a.steps[1].at);
 assert.ok(c.target.at<a.target.at);assert.equal(JSON.stringify(p),original);
 assert.equal(forecast({...p,claimed:[11]},'C').target.at,a.target.at);
 const noRate=profile({alloy:0,alloyRate:0,coalRate:0,coal:0,events:[event]});
 assert.equal(forecast(noRate,'C').target,null);
});

test('manual events, donations, mine gains and daily credits apply in chronological order',()=>{
 const p=profile({alloyRate:0,alloy:0,coal:0,coalRate:100,coalUse:40,dailyAlloy:200000,events:[
  {kind:'mine',level:1,at:at+2*HOUR},{kind:'other',alloy:200000,at:at+3*HOUR},
  {kind:'other',alloy:1000000,at:at-1}]});
 const [a,b,c]=comparePlans(p);
 assert.equal(a.target,null);assert.equal(b.target,null);assert.equal(c.target.at,at+DAY);
 assert.equal(c.target.coal,60*24+2736*22);
});

test('base requires level 30 and both resources concurrently',()=>{
 const p=profile({target:'air',goalBase:1,discount:0,furnace:30,coalRate:2000,alloyRate:1000,coal:0,alloy:0});
 assert.equal(immediate(p,'air').bottleneck,'alloy');
 assert.equal(forecast(p).target.at,at+4.2*HOUR);
 const x=profile({...p,furnace:29,alloy:4321100,coal:4200});
 assert.equal(forecast(x).trace[0].bill.job,'furnace');
 assert.equal(forecast(x).target.at,at+4.2*HOUR);
 assert.equal(forecast({...x,coalRate:0,coal:0}).target,null);
});

test('invalid saved inputs give unknowns, no invented progression',()=>{
 const x=normalize({weekly:'false',size:80,alloyRate:-3,tier:NaN,coal:'bad',factories:[false,-1,50,null,'f'],
  events:[{kind:'firstKill',at:10,level:null}],claimed:[0,'1',false],passEnd:NaN,furnace:100},at);
 assert.equal(x.furnace,null);assert.equal(x.weekly,false);assert.equal(x.size,1);
 assert.equal(x.coal,null);assert.deepEqual(x.events,[]);assert.deepEqual(x.claimed,[]);
 assert.equal(forecast(x).target,null);assert.equal(targets(x,null,at).full,null);
});

test('only same-level elite reports provide comparisons and one record does not predict losses',()=>{
 const g=rally(profile({size:5,troops:2265,tier:10,peers:[{power:29.3,type:'tank',troops:2249,tier:10,resistance:2250}]}),at);
 const cmp=compareReport(g,elite(19),REPORTS[0]);
 assert.deepEqual(cmp.troops,[2249,2275]);
 assert.deepEqual(cmp.power,[29.3,30.9]);
 assert.equal(cmp.complete,false);
 assert.equal(compareReport(g,elite(10),REPORTS[0]),null);
 assert.equal(compareReport(g,elite(19),REPORTS[1]),null);
 assert.equal(reportSummary({...REPORTS[0],size:2}),null);
 assert.equal(reportSummary({...REPORTS[0],rounds:[{troops:25,lost:26,defeated:5}]}),null);
 assert.equal(reportSummary({...REPORTS[0],rounds:[{troops:25,lost:25,defeated:1521}]}),null);
 const q=profile({size:3,leader:0,winPower:29.8,winCount:3,peers:[{power:29.3},{power:29.3}]});
 assert.equal(evaluation(q,elite(19),2250,rally(q,at)).personalRally,true);
 assert.equal(evaluation(q,elite(19),2250,rally({...q,size:2},at)).personalRally,false);
 assert.equal(evaluation(q,elite(19),null,rally(q,at)).personalRally,false);
 assert.equal(normalize({size:2,leader:4}).leader,0);
});
test('goal budgets include all intermediate stages, confirmed payments and real costs once',()=>{
 const p=profile({goal:14,alloy:9200,paid:'furnace',minutes:1,custom:'furnace',customLevel:13,customAlloy:5000});
 const amount=5000+Math.round(584300*.91);
 assert.deepEqual(goalBudget(p,forecast(p)),{coal:0,alloy:amount,missingCoal:0,missingAlloy:amount-9200});
 const b=profile({discount:0,target:'air',goalBase:2,furnace:29,coal:0,alloy:10000});
 const bill=goalBudget(b,forecast(b));
 assert.equal(bill.alloy,FURNACE[30].alloy+BASE[1].alloy+BASE[2].alloy);
 assert.equal(bill.coal,BASE[1].coal+BASE[2].coal);
 const impossible=profile({target:'vr',goalVR:12000});
 assert.equal(goalBudget(impossible,forecast(impossible)),null);
 const q=profile({target:'vr',goalVR:2500,passEnd:at+HOUR,alloy:0});
 assert.equal(goalBudget(q,forecast(q)).alloy,cost(q,'furnace',12).alloy+cost(q,'furnace',13).alloy);
});
test('irrelevant daily income cannot satisfy a missing resource or turn null into zero',()=>{
 const p=profile({dailyCoal:2000,alloyRate:0});
 assert.equal(forecast(p,'C').reason,'noRate');
 assert.equal(immediate(p,'furnace').bottleneck,'unknown');
 const credit=profile({dailyAlloy:400000,alloyRate:0,alloy:0});
 assert.equal(forecast(credit,'C').target.at,at+DAY);
 assert.equal(forecast({...credit,dailyAlloy:0},'C').target,null);
 const impossible=profile({furnace:30,coal:0,coalRate:0,coalUse:2000,alloy:9000,discount:0,dailyCoal:1500,target:'missile'});
 assert.equal(forecast(impossible,'C').reason,'noRate');
});
test('full damage thresholds and risk classes are stable across the entire verified roster',()=>{
 for(const enemy of [...ELITES,...DIG.slice(1)]){
  for(const damage of [2,4,30,50,75,100]){
   const lowest=Math.ceil(enemy.required*Math.ceil((100+damage)/2)/100);
   assert.ok(combat(lowest,enemy.required).damage>=damage);
   assert.ok((combat(lowest-1,enemy.required).damage??0)<damage);
   assert.ok(ceiling(lowest,damage)>=enemy.required);
   assert.ok(ceiling(lowest-1,damage)<enemy.required);
  }
 }
});
test('center routes, strings and dynamic views cover all languages without external material',()=>{
 const keys=Object.keys(centerCopy('de'));
 for(const lang of Object.keys(LANGUAGES)){
  const c=centerCopy(lang);
  assert.deepEqual(Object.keys(c),keys);assert.ok(keys.every(k=>c[k]?.trim()));
  for(const section of ['progress','profile','elites','rally','dig','furnace','factory','bases']){
   const route='#season/resistance'+(section==='progress'?'':'/'+section);
   assert.equal(memberRoute(route).center,section);
   for(const p of [normalize({},at),profile({selected:19,alloy:0,targets:[17,15,16,13,11],peers:[{}],size:2}),profile({selected:20,goalBase:30,furnace:30,target:'tank',alloy:0})]){
    const html=renderCenter(p,{lang,section,now:at,stored:true,model:'B'});
    assert.ok(html.includes(section==='progress'?centerTitle(lang):c[section]));
    assert.doesNotMatch(html,/undefined|\bNaN\b|\bInfinity\b|\[object Object\]|�|https?:|chatgpt/i);
   }
  }
 }
});

test('quick entry takes a single measurement and preserves paid work, resources and individual rewards',()=>{
 const p=profile({at,claimed:[5,19],paid:'f0',minutes:37,events:[{kind:'mine',at:at+DAY,level:2}]});
 const original=JSON.stringify(p);
 const updated=quickProfile(p,{entry:'furnace',furnace:12,weekly:true},at+HOUR);
 assert.equal(JSON.stringify(p),original);
 assert.equal(resistanceAt(updated,at+HOUR),2500);assert.equal(updated.resistance,null);
 assert.equal(updated.at,p.at);
 for(const key of ['claimed','events','peers','paid','minutes','coal','coalRate','alloy','alloyRate','factories','discount','highest'])
  assert.deepEqual(updated[key],p[key],key);
 const only=quickProfile(normalize({},at),{entry:'resistance',resistance:2250},at+HOUR);
 assert.equal(only.furnace,null);assert.equal(resistanceAt(only,at+HOUR),2250);
 assert.equal(resistanceAt(quickProfile(p,{entry:'resistance',resistance:2250},at),at),2250);
});
test('a later resistance reading does not lose an expired pass twice or change the resource clock',()=>{
 const p=profile({passEnd:at+HOUR});
 assert.equal(resistanceAt(p,at+HOUR),2000);
 const updated=quickProfile(p,{entry:'resistance',resistance:2000},at+HOUR);
 assert.equal(resistanceAt(normalize(updated),at+DAY),2000);
 assert.equal(updated.at,at);
 assert.equal(resistanceAt(quickProfile(p,{entry:'furnace',furnace:11,weekly:true},at+DAY),at+DAY),2250);
});
test('an optional missing enemy reading only supports the selected damage comparison',()=>{
 const p=profile({selected:20,enemyReadings:{20:4500,19:1,foo:15,0:2000,22:'5000',25:-1}});
 assert.deepEqual(p.enemyReadings,{19:1,20:4500});
 const render=(section,selected)=>renderCenter({...p,selected},{lang:'en',section,now:at,stored:true});
 assert.match(render('elites',20),/Your entry/);assert.match(render('rally',20),/Your entry/);
 assert.doesNotMatch(render('rally',19),/Your entry/);
 assert.equal(elite(20),undefined);
 assert.equal(targets(p,2250,at).rally,19);
 assert.equal(forecast({...p,alloy:0,events:[{kind:'firstKill',level:20,at:at+HOUR}]},'C').receipts.length,0);
});

test('individual first kills advance the suggested level without filling gaps or attributing a solo win',()=>{
 const p=profile({highest:null,winMode:'',power:null,claimed:[19]});
 assert.equal(firstTarget(p),20);
 const t=targets(p,2250,at);
 assert.equal(t.highest,19);assert.equal(t.solo,null);
 assert.deepEqual(p.claimed,[19]);
 const html=renderCenter(p,{lang:'de',section:'progress',stored:true,now:at});
 assert.match(html,/data-rc-level="20"/);assert.match(html,/Gegnerwert eingeben/);
 assert.equal(firstTarget({...p,claimed:[]}),1);
 const later={...p,highest:11,winMode:'solo'};
 assert.equal(firstTarget(later),20);
 assert.doesNotMatch(renderCenter(later,{lang:'de',section:'progress',stored:true,now:at}),/Stufe 19 · Solo/);
 assert.equal(firstTarget({...p,claimed:[999]}),null);
});

test('quick results link a matching RZSN rally as an example, never as a personal win',()=>{
 const p=normalize({furnace:11,weekly:true},at);
 const html=q=>renderCenter(q,{lang:'de',section:'progress',stored:true,now:at});
 assert.match(html(p),/Rally-Beispiel/);
 assert.match(html(p),/Elite 10/);
 assert.match(html(p),/data-rc-level="19"/);
 assert.doesNotMatch(html(p),/Schon mit Rally besiegt|Rally-Ziel/);
 assert.doesNotMatch(html({...p,weekly:false}),/Rally-Beispiel/);
 assert.doesNotMatch(html({...p,claimed:[19]}),/Rally-Beispiel/);
 assert.equal(targets(p,2250,at).rally,null);
});

test('returning after a pass ends re-evaluates goals and offers from the same resource clock',()=>{
 const p=profile({passEnd:at+HOUR,target:'vr',goalVR:2250,alloy:0,targets:[16,15,15,12,12]});
 const before=forecast(p),now=at+2*HOUR,all=comparePlans(p,now);
 assert.equal(before.target,before.initial);
 for(const plan of all){
  assert.equal(plan.initial.at,at);
  assert.equal(plan.initial.resistance,2000);
  assert.equal(plan.target.furnace,12);
  assert.equal(plan.target.at,at+HOUR+Math.ceil((369278-49680)*HOUR/41760));
  assert.equal(goalBudget(p,plan).alloy,369278);
  assert.equal(plan.trace.some(s=>s.bill.job==='f4'),false);
 }
 assert.equal(factoryChoices(p,all[0]).some(x=>x.job==='f4'),false);
 const page=renderCenter(p,{stored:true,lang:'de',now,section:'factory'});
 assert.doesNotMatch(page,/data-disclosure="rc-f4"/);
 const level=renderCenter(p,{stored:true,lang:'de',now,section:'furnace'});
 assert.match(level,/Kleinste passende Ofenstufe[^]*?Stufe 12/);
 assert.equal(resistanceAt(p,at),2250);
 assert.equal(p.at,at);
});

test('the 24-hour factory estimate includes only hours covered by the pass',()=>{
 const p=profile({passEnd:at+HOUR,alloy:0});
 const html=q=>renderCenter(q,{lang:'de',section:'factory',now:at,stored:true});
 assert.match(html(p),/1\.010\.160/); // 49,680 + 23 × 41,760
 assert.match(html({...p,renew:true}),/1\.192\.320/);
 const weekly=factoryChoices(p).find(x=>x.job==='f4');
 assert.equal(weekly.dailyGain,720);
 assert.equal(factoryChoices({...p,renew:true}).find(x=>x.job==='f4').dailyGain,17280);
 assert.match(html({...p,factories:[30,30,30,30,30]}),/Höchste Stufe erreicht/);
});
