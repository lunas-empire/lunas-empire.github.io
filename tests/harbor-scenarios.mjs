import assert from 'node:assert/strict';
import {LANGUAGES} from '../assets/i18n.js';
import {GUIDE_CONFIG,ALLIANCE_CONFIG} from '../assets/config.js';
import {POLAR_EVENTS} from '../assets/polar-storm.js';
import {DAY_MS,guideState} from '../assets/engine.js';
import {memberRoute} from '../assets/guide-links.js';

const testTime='2026-12-26T12:00:00Z';
const day=n=>new Date(Date.parse(GUIDE_CONFIG.season2Start)+(n-1)*DAY_MS).toISOString();
const advance=(p,iso)=>p.evaluate(date=>{
  window.__GUIDE_TEST_DATE__=date;
  window.dispatchEvent(new Event('focus'));
},iso);
const settled=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
async function go(p,path) {
  await p.evaluate(async hash=>{
    if(location.hash===hash)return;
    const changed=new Promise(resolve=>window.addEventListener('hashchange',()=>resolve(),{once:true}));
    location.hash=hash;
    await changed;
  },'#'+path);
  await settled(p);
  assert.equal(new URL(p.url()).hash,'#'+path);
  assert.equal(await p.locator('[data-retry]').count(),0,path);
}
async function run(openPage,name,action,language='de',theme='dark',date=testTime){
  const page=await openPage(language,theme,date);
  try{
    await action(page);
    console.log('PASS',name);
  }catch(error){
    console.error(name,new URL(page.url()).hash);
    throw error;
  }finally{await page.context().close();}
}
const values=p=>p.locator('[data-check]').evaluateAll(ls=>ls.map(el=>el.dataset.check));
const tap=async(p,id)=>p.locator('a.port-link[href="#'+id+'"]').click();
const assertPage=async(p,hash)=>{
  await p.waitForFunction(value=>location.hash==='#'+value,hash);
  await settled(p);
  assert.equal(new URL(p.url()).hash,'#'+hash);
};
const back=async(p,hash)=>{await p.goBack();await assertPage(p,hash);};
const syntheticNotice=async(p,active,suppressTaskIds=[],priority='critical')=>p.evaluate(async notice=>{
  const {LIVE_NOTICE}=await import('/assets/config.js');
  Object.assign(LIVE_NOTICE,notice);
  window.dispatchEvent(new Event('storage'));
},{active,suppressTaskIds,priority,message:{de:'QA · Testmeldung',en:'QA · test'}});
const body=p=>p.locator('main').innerText();
const topResult=p=>p.locator('[data-guide-link]').first();
const todayTask='[data-check="groupWar"]';
const shield='[data-shield-check]';
const empty='[data-tasks-empty]';
const marks='[data-task-row]';
const counter='[data-progress-bar]';
const grade=p=>p.locator(counter).evaluate(el=>[el.value,el.max]);

export async function scenarios(openPage){
 await run(openPage,'Q1, Q2 · one decision, stable three, warning, tomorrow, undo',async p=>{
  await tap(p,'quick');
  const initial=await values(p);
  assert.deepEqual(initial,['groupWar','s2PrepTask','orange']);
  assert.ok(await p.isVisible('.save-note li'));
  assert.ok(await p.isVisible(shield));
  for(const id of initial){
    await p.check('[data-check="'+id+'"]');
    assert.deepEqual(await values(p),initial);
  }
  assert.ok(await p.isVisible('[data-quick-done]'));
  assert.match(await p.locator('[data-quick-done]').innerText(),/Kurzliste/);
  assert.doesNotMatch(await p.locator('[data-quick-done]').innerText(),/alles erledigt/);
  await p.uncheck(todayTask);
  assert.equal(await p.isVisible('[data-quick-done]'),false);
  await p.click('.port-actions [href="#today"]');
  assert.equal(await p.isVisible('.save-note'),true);
  await back(p,'quick');
  await p.click('.brand');
  await assertPage(p,'home');
  assert.equal(await p.locator('.port-link').count(),5);
 });
 await run(openPage,'Q3 · provisional start, day one, 13 weeks, all timed unlocks',async p=>{
  await tap(p,'season');
  const actions=p.locator('main .port-actions a');
  assert.deepEqual(await actions.evaluateAll(links=>links.map(a=>a.hash)),['#guides/topic/season','#guides/polar-storm']);
  assert.match(await actions.last().innerText(),/Season 2 · Polar Storm/);
  await actions.last().click();
  assert.ok(await p.isVisible('[data-guide-id="polar-storm"]'));
  await p.click('.article-heading .local-back');
  await assertPage(p,'season');
  await actions.first().click();
  assert.equal(await p.locator('[data-guide-link]').count(),27);
  await p.click('[href="#guides/topic/season/archive"]');
  await p.click('[href="#season/archive"]');
  assert.ok(await p.isVisible('[data-disclosure="season-1-archive"][open]'));
  await p.click('.local-back');
  await assertPage(p,'season');
  await advance(p,'2026-12-26T12:00:00Z');
  assert.match(await body(p),/1 Tag · 14 Std/);
  assert.doesNotMatch(await body(p),/1 Tage/);
  assert.match(await body(p),/Vorläufig/);
  const target=p.locator('.season-focus [data-season-goal]').first();
  assert.ok(await target.isVisible());
  const first=new Date(GUIDE_CONFIG.season2Start).getTime();
  for(const delta of [-1000,0,1000,DAY_MS-1000,DAY_MS]){
    await advance(p,new Date(first+delta).toISOString());
    assert.match(await body(p),/vorläufig/i);
    assert.equal(await p.locator('[data-disclosure="first24"]').count(),delta<DAY_MS?1:0);
    assert.equal(await p.locator('#countdown').count(),delta<0?1:0);
  }
  const timed=POLAR_EVENTS.filter(event=>event.time);
  const cases=await p.evaluate(({first,timed,DAY_MS})=>{
    const issues=[];
    const clock=time=>{window.__GUIDE_TEST_DATE__=new Date(time).toISOString();window.dispatchEvent(new Event('focus'));};
    for(let n=1;n<=92;n++){
      for(const delta of [0,DAY_MS-1000]){
        clock(first+(n-1)*DAY_MS+delta);
        const status=document.querySelector('.season-status')?.innerText;
        if(!status||n<=91&&!status.includes('Woche '+Math.ceil(n/7)+' · Season-Tag '+n))issues.push([n,delta,status]);
        if(n===92&&!status.includes('abgeschlossen'))issues.push([n,status]);
        if(/undefined|NaN|\{\w+\}/.test(document.querySelector('main').textContent))issues.push([n,'copy']);
      }
    }
    for(const ev of timed){
      const [h,m]=ev.time.split(':').map(Number);
      const at=first+(ev.day-1)*DAY_MS+(60*h+m)*60000;
      clock(at-1000);
      if(document.querySelector('[data-next-event]')?.dataset.nextEvent!==ev.id)issues.push([ev,'before']);
      if(document.querySelector('.season-focus [data-season-goal]')?.dataset.seasonGoal!==ev.id)issues.push([ev,'goal']);
      const prev=document.querySelector('[data-next-event]')?.textContent;
      clock(at);
      if(document.querySelector('[data-next-event]')?.textContent===prev)issues.push([ev,'stale']);
      clock(at+1000);
    }
    return issues;
  },{first,timed,DAY_MS});
  assert.deepEqual(cases.slice(0,8),[]);
  for(let week=0;week<=13;week++){
    await go(p,'season/week/'+week);
    assert.ok(await p.locator('main [data-guide-link]').count()>0,'week '+week);
  }
  await go(p,'season/week/14');
  assert.ok(await p.isVisible('.season-status'));
  await advance(p,'2026-12-14T01:59:59Z');
  assert.equal(await p.locator('.season-status').count(),0);
  await advance(p,'2026-12-14T02:00:00Z');
  assert.equal(await p.locator('.season-status').count(),1);
 });
 await run(openPage,'Q4 · relevant results, Unicode, pagination, clear and history',async p=>{
  await tap(p,'guides');
  const depth=await p.evaluate(()=>history.length);
  const queries={'Ofen':'s2-heat','Kohle':'s2-alliance',Radar:'vs-monday',T10:'t10','Drohne':'drone-chips-components',
    Blueprint:'ur-gear-blueprints','Ghost Ops':'ghost-ops',Zug:'train',VIP:'store-buy-priorities',
    Forschung:'tech','Season 2':'polar-storm','Black Market':'black-market',Schild:'vs-saturday','فحم':'s2-alliance',
    'Resistenzzentrum':'resistance','Ofenrechner':'resistance','Residenz zentrum':'resistance','Doom Elite':'resistance',
    '  GHOST-OPS  ':'ghost-ops','Baupläne':'ur-gear-blueprints','Unit X':'t10','S2':'polar-storm'};
  for(const [q,expected] of Object.entries(queries)){
    await p.fill('#search',q);
    assert.equal(await topResult(p).getAttribute('data-guide-link'),expected,q);
    assert.equal(await p.evaluate(()=>document.activeElement.id),'search');
    const matches=await p.locator('[data-guide-link]').evaluateAll(els=>els.map(e=>e.dataset.guideLink));
    assert.ok(matches.length<=8&&matches.length===new Set(matches).size,q);
    if(q==='VIP')assert.ok(matches.every(m=>['store-buy-priorities','s2-preparation','gold-farming','train'].includes(m)));
  }
  assert.equal(await p.evaluate(()=>history.length),depth+1);
  await p.fill('#search','Resistenzzentrum');
  await topResult(p).click();
  await p.waitForSelector('#polar-center .rc-summary');
  await p.click('.local-back[href="#guides/search?q=Resistenzzentrum"]');
  await p.waitForSelector('#search');
  assert.equal(await p.inputValue('#search'),'Resistenzzentrum');
  await p.fill('#search','<img src=x onerror=alert(1)> & ?#+');
  assert.ok(await p.isVisible('#no-results'));
  assert.ok(await p.isVisible('[data-guide-home]'));
  assert.equal(await p.locator('img[src=x]').count(),0);
  await p.fill('#search','Ofen');
  await p.click('[data-more-results]');
  const choices=p.locator('[data-guide-link]');
  const count=await choices.count();
  assert.ok(count>8);
  const chosen=choices.nth(8);
  await chosen.evaluate(e=>{e.focus();e.scrollIntoView({block:'center',behavior:'instant'});});
  await settled(p);
  const y=await p.evaluate(()=>scrollY);
  const href=await chosen.getAttribute('href');
  await chosen.click();
  await assertPage(p,href.slice(1));
  assert.equal(await p.getAttribute('.article-heading .local-back','href'),'#guides/search?q=Ofen');
  await p.click('.article-heading .local-back');
  await assertPage(p,'guides/search?q=Ofen');
  assert.equal(await choices.count(),count);
  assert.equal(await p.inputValue('#search'),'Ofen');
  assert.ok(Math.abs(await p.evaluate(()=>scrollY)-y)<4);
  assert.equal(await p.evaluate(()=>document.activeElement.hash),href);
  await p.goForward();
  await assertPage(p,href.slice(1));
  await back(p,'guides/search?q=Ofen');
  await p.click('[data-clear-search]');
  await assertPage(p,'guides');
  assert.equal(await p.inputValue('#search'),'');
  await back(p,'home');
 });
 await run(openPage,'Q5 · Discord sections, category, week history, share and image dialog',async p=>{
  await go(p,'guides/tech/research-speed');
  assert.equal(await p.locator('[data-section-id=research-speed]').evaluate(d=>d.open),true);
  const cat=p.locator('.article-heading .local-back');
  assert.equal(await cat.getAttribute('href'),'#guides/topic/power');
  await cat.click();
  await assertPage(p,'guides/topic/power');
  await p.click('.brand');
  await tap(p,'guides');
  await p.click('[data-guide-topic-select=season]');
  assert.equal(await p.locator('[data-guide-link]').count(),27);
  const weeks=p.locator('.week-links');
  assert.equal(await weeks.locator('a').count(),14);
  assert.equal(await weeks.locator('a:visible').count(),2);
  await weeks.locator('summary').click();
  assert.ok(await weeks.evaluate(nav=>nav.scrollWidth<=nav.clientWidth+1));
  assert.equal(await weeks.locator('a:visible').count(),14);
  await weeks.locator('[href$="/week/12"]').click();
  await assertPage(p,'guides/topic/season/week/12');
  await back(p,'guides/topic/season');
  assert.equal(await weeks.locator('a:visible').count(),14);
  await p.click('[href="#guides/topic/season/week/1"]');
  await topResult(p).click();
  const id=memberRoute(new URL(p.url()).hash).guideId;
  assert.ok(id);
  await p.reload();
  await assertPage(p,'guides/'+id);
  await p.click('#theme-toggle');
  await p.selectOption('#language','fr');
  await p.waitForSelector('html[lang=fr]');
  assert.equal(await cat.getAttribute('href'),'#guides/topic/season/week/1');
  await back(p,'guides/topic/season/week/1');
  await back(p,'guides/topic/season');
  await back(p,'guides');
  await back(p,'home');
  await go(p,'guides/rally-combat-fundamentals');
  const rallyGuide=p.locator('.reading-next a');
  assert.equal(await rallyGuide.getAttribute('href'),'#guides/s2-virus');
  await rallyGuide.click();
  await assertPage(p,'guides/s2-virus');
  await p.click('.rc-guide-link[href="#season/resistance"]');
  await assertPage(p,'season/resistance');
  await p.click('.local-back[href="#guides/s2-virus"]');
  await assertPage(p,'guides/s2-virus');
  await back(p,'guides/rally-combat-fundamentals');
  await go(p,'guides/does-not-exist');
  assert.ok(await p.isVisible('[data-guide-home]'));
  await go(p,'guides/tech/bad-section');
  assert.equal(await p.locator('details[data-section-id][open]').count(),0);
  await go(p,'guides/s2-heat');
  await p.locator('figure img').first().click();
  await p.waitForSelector('#image-dialog[open] img');
  await p.click('[data-zoom]');
  assert.equal(await p.getAttribute('[data-zoom]','aria-pressed'),'true');
  await p.goBack();
  await p.waitForSelector('#image-dialog',{state:'hidden'});
  await p.goForward();
  await p.waitForSelector('#image-dialog[open]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#image-dialog',{state:'hidden'});
  const share=p.locator('.guide-share');
  const initial=await share.innerText();
  await p.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('cancel','AbortError');}}));
  await share.click();
  assert.equal(await share.innerText(),initial);
  await p.evaluate(()=>{
    Object.defineProperty(navigator,'share',{value:undefined});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied');}}});
  });
  await share.click();
  const canonical=await p.inputValue('.guide-share-row input');
  assert.equal(new URL(canonical).hash,'#guides/s2-heat');
  assert.equal(new URL(canonical).search,'');
 });
}



export async function checklistScenarios(openPage){
 await run(openPage,'Polar Storm · overnight preparation, first three actions, unlock advice and day 2',async p=>{
   await tap(p,'season');
   assert.match(await p.locator('.season-status').innerText(),/03:00/);
   assert.equal(await p.locator('.polar-launch').count(),0);
   await p.click('[data-task-bridge="season"][data-scope=week]');
   await p.check('[data-check=s2PrepTask]');
   await advance(p,day(1));
   await assertPage(p,'daily?topic=season');
   assert.equal(await p.locator('[data-check=s2PrepTask]').count(),0);
   assert.equal((await values(p)).length,9);
   assert.equal(await p.locator('[data-check]:checked').count(),0);
   await go(p,'quick');
   const start=['s2StartRadar','s2StartFactory','s2StartHeat'];
   assert.deepEqual(await values(p),start);
   await p.click('.polar-launch');
   await assertPage(p,'guides/s2-day-one');
   await back(p,'quick');
   await p.check('[data-check=s2StartRadar]');
   assert.deepEqual(await values(p),start);
   await go(p,'season');
   assert.equal(await p.getAttribute('[data-season-goal]','data-season-goal'),'s2StartFactory');
   await p.click('[data-task-bridge=season][data-scope=today]');
   assert.equal(await p.isChecked('[data-check=s2StartRadar]'),true);
   assert.equal(await p.isVisible('[data-check=s2StartFactory]'),true);
   await go(p,'daily?filter=all');
   assert.equal(await p.isChecked('[data-check=radarClaim]'),false);
   assert.ok(await p.isVisible('[data-check=s2StartFactory]'));
   await go(p,'daily?scope=week&topic=season');
   assert.equal((await values(p)).length,3);
   for(const path of ['vs','today','daily?topic=vs','season/week/1','guides/vs-monday']){
     await go(p,path);
     assert.match(await p.locator('.polar-launch').innerText(),/Saisonressourcen/);
   }
   await go(p,'quick');
   await advance(p,day(2));
   assert.equal(await p.locator('.polar-launch').count(),0);
   assert.deepEqual(await values(p),['minister','construction','s2FuelTask']);
 },'de','light',new Date(Date.parse(GUIDE_CONFIG.season2Start)-1000).toISOString());
 await run(openPage,'Q6 · VS actions keep the same group, storage key and count across a full S2 week',async p=>{
   const focus='[data-disclosure=vs-tasks] [data-check]';
   const records=()=>p.locator(focus).evaluateAll(rows=>rows.map(el=>el.closest('[data-task-row]').dataset.refs));
   for(let d=1;d<=7;d++){
     await advance(p,day(d));
     await go(p,'daily?filter=all');
     const expected=await records(),all=await values(p);
     assert.equal(all.length,new Set(all).size);
     assert.equal(all.length,(await grade(p))[1]);
     await go(p,'vs');
     const link=p.locator('[data-task-bridge="vs"][data-scope=today]');
     const max=await link.locator('progress').evaluate(el=>el.max);
     await link.click();await settled(p);
     assert.deepEqual(await records(),expected);
     assert.equal((await grade(p))[1],max);
     assert.equal((await values(p)).length,max);
   }
 });
 await run(openPage,'Q6 · common references, disabled and completed tasks, stable final row, undo',async p=>{
  await tap(p,'quick');
  await p.check(todayTask);
  await p.check('[data-check=s2PrepTask]');
  const sum=async()=>await grade(p);
  await go(p,'daily?filter=all');
  const [done,total]=await sum();
  assert.equal(done,1);
  assert.equal(total,await p.locator(marks).count());
  assert.equal(await p.isChecked(todayTask),true);
  assert.equal(await p.locator('[data-check=s2PrepTask]').count(),0);
  await go(p,'daily?scope=week&filter=all');
  assert.equal(await p.isChecked('[data-check=s2PrepTask]'),true);
  assert.deepEqual(await sum(),[1,4]);
  await go(p,'season');
  assert.equal(await p.locator('[data-check]').count(),0);
  assert.equal(await p.locator('[data-task-bridge="season"] progress').first().evaluate(el=>el.value),1);
  await go(p,'vs');
  assert.equal(await p.locator('[data-check]').count(),0);
  const bridge=p.locator('[data-task-bridge="vs"][data-scope="today"]');
  assert.equal(await bridge.locator('progress').evaluate(el=>el.value),1);
  await bridge.click();
  await p.click('[data-task-filter-button=all]');
  assert.ok(await p.isChecked(todayTask));
  await p.uncheck(todayTask);
  await go(p,'today');
  assert.equal(await p.locator('[data-check]').count(),0);
  assert.equal(await p.locator('[data-hud-progress]').evaluate(el=>el.value),0);
  await go(p,'quick');
  await p.reload();
  await p.waitForSelector(todayTask);
  assert.equal(await p.isChecked(todayTask),false);
  assert.equal(await p.isChecked('[data-check=s2PrepTask]'),true);
  const old=await values(p);
  await p.click('[data-disclosure="task-quick-vs-groupWar"]>summary');
  await p.click('[data-token="vs:groupWar"]');
  assert.equal((await values(p)).includes('groupWar'),false);
  await go(p,'daily?filter=unavailable');
  assert.deepEqual(await sum(),[0,total-1]);
  assert.equal(await p.isDisabled(todayTask),true);
  await p.click('[data-disclosure="task-vs-tasks-vs-groupWar"]>summary');
  await p.click('[data-token="vs:groupWar"]');
  assert.deepEqual(await sum(),[0,total]);
  assert.ok(await p.isVisible(empty));
  await go(p,'quick');
  assert.deepEqual(await values(p),old);
  await go(p,'daily');
  const group=p.locator('[data-disclosure=vs-tasks]');
  for(const item of await group.locator('[data-check]').all()){
    await item.scrollIntoViewIfNeeded();
    const before=(await item.boundingBox()).y;
    await item.check();
    await settled(p);
    assert.ok(Math.abs((await item.boundingBox()).y-before)<=4,'visible task stays in place');
    assert.equal(await p.isChecked(shield),false,'a routine check cannot confirm an actual shield');
  }
  assert.equal(await group.getAttribute('data-complete'),'true');
  await group.locator('[data-undo]').last().click();
  assert.equal(await group.getAttribute('data-complete'),'false');
  await group.locator('[data-check]').last().check();
  await p.focus('[data-disclosure=freebies]>summary');
  assert.equal(await group.isVisible(),false);
  assert.equal(await p.locator('[data-task-group][open]:visible').count(),0);
  await p.click('[data-task-filter-button=all]');
  await p.evaluate(()=>document.querySelectorAll('main [data-check]:not(:checked)').forEach(input=>input.click()));
  assert.deepEqual(await sum(),[total,total]);
  await p.click('[data-task-filter-button=open]');
  assert.match(await p.locator(empty).innerText(),/alles erledigt/);
  await go(p,'quick');
  assert.match(await p.locator('[data-quick-done]').innerText(),/alles erledigt/);
  await go(p,'daily?filter=all');
  const ids=await p.locator('[data-unavailable-toggle]').evaluateAll(ls=>ls.map(e=>e.dataset.token));
  await p.evaluate(tokens=>{
    localStorage.setItem('rzsn-unavailable-2026-12-26',JSON.stringify(Object.fromEntries(tokens.map(id=>[id,true]))));
    window.dispatchEvent(new Event('storage'));
  },ids);
  assert.ok(await p.isHidden('[data-task-progress]'));
  assert.doesNotMatch(await p.locator(empty).innerText(),/erledigt/);
  await go(p,'quick');
  await syntheticNotice(p,true,['s2PrepTask','s2PrepPlace','s2PrepRadar','s2SkillsTask']);
  assert.equal(await p.locator('[data-check]').count(),0);
  assert.equal(await p.isVisible('[data-quick-done]'),false);
  assert.ok(await p.isVisible('[href="#daily?filter=unavailable"]'));
 });
 await run(openPage,'Q7 · real Saturday vs preview, clock drift, cross-tab, undo and weekly reset',async p=>{
  await tap(p,'vs');
  await advance(p,'2026-12-26T01:59:59Z');
  assert.equal(await p.locator(shield).count(),0);
  assert.equal(await p.locator('.enemy-buster').count(),1);
  await p.click('[data-day="6"]');
  assert.equal(await p.locator(shield).count(),0);
  assert.equal(await p.locator('[data-check]:enabled').count(),0);
  await advance(p,'2026-12-26T02:00:00Z');
  assert.ok(await p.isVisible(shield));
  await p.click('[data-day="0"]');
  assert.ok(await p.isVisible(shield));
  assert.equal(await p.locator('[data-check]:enabled,[data-arms-state]').count(),0);
  assert.equal(await p.getAttribute(shield,'data-date'),'2026-12-26');
  await p.evaluate(()=>window.__GUIDE_TEST_DATE__='2026-12-26T02:00:05Z');
  await p.check(shield);
  await go(p,'quick');
  assert.ok(await p.isChecked(shield));
  const other=await p.context().newPage();
  try{
    await other.addInitScript(()=>window.__GUIDE_TEST_DATE__='2026-12-26T02:01:00Z');
    await other.goto(p.url());
    await other.waitForSelector(shield);
    assert.equal(await other.isChecked(shield),true);
    await advance(p,'2026-12-26T02:01:01Z');
    await other.uncheck(shield);
    await p.waitForFunction(()=>!document.querySelector('[data-shield-check]').checked);
    await other.check(todayTask);
    await p.waitForFunction(()=>document.querySelector('[data-check=groupWar]').checked);
    await p.uncheck(todayTask);
    await other.waitForFunction(()=>!document.querySelector('[data-check=groupWar]').checked);
  }finally{await other.close();}
  await p.check(shield);
  await p.reload();
  await p.waitForSelector(shield);
  assert.equal(await p.isChecked(shield),true);
  await advance(p,'2026-12-27T01:59:59Z');
  assert.equal(await p.isChecked(shield),true);
  await advance(p,'2026-12-27T02:00:00Z');
  assert.equal(await p.locator('.enemy-buster').count(),0);
  assert.equal(await p.getAttribute('[data-check]:first-of-type >> nth=0','data-date'),'2026-12-27');
  await advance(p,'2026-12-27T02:00:01Z');
  assert.equal(await p.locator(shield).count(),0);
  await advance(p,day(1));
  await go(p,'daily?scope=week');
  await p.check('[data-check=s2FactoryTask]');
  await advance(p,day(7));
  assert.ok(await p.isChecked('[data-check=s2FactoryTask]'));
  await advance(p,day(8));
  assert.equal(await p.isChecked('[data-check=s2FactoryTask]'),false);
 });
 await run(openPage,'Q · all VS days, civil DST vs ST, local wake-up and leadership overrides',async p=>{
  await tap(p,'vs');
  for(let n=0;n<7;n++){
    await p.click('[data-day="'+n+'"]');
    const chosen=p.locator('[data-day][aria-pressed=true]');
    assert.equal(await chosen.getAttribute('data-day'),String(n));
    assert.equal(await p.locator('[aria-current=date]').count(),1);
    assert.equal(await p.locator('[data-arms-state]').count(),0);
    assert.equal(await p.locator('[data-check]').count(),0);
    assert.equal(await p.locator('[data-task-bridge]').count()>0,n===6);
    assert.ok(await p.isVisible('.save-note'));
    assert.equal(await p.isVisible('.vs-focus .muted'),n>0);
    assert.match(await chosen.getAttribute('aria-label'),/2026/);
  }
  assert.equal(ALLIANCE_CONFIG.vsDailyMinimum,3600000);
  await p.click('[data-day="3"]');
  await p.reload();
  assert.equal(await p.getAttribute('[data-day][aria-pressed=true]','data-day'),'3');
  await advance(p,'2026-12-27T02:00:00Z');
  assert.equal(await p.getAttribute('[data-day][aria-pressed=true]','data-day-date'),'2026-12-23');
  await p.click('main a[href="#vs"]');
  assert.equal(await p.getAttribute('[data-day][aria-pressed=true]','data-day-date'),'2026-12-27');
  await go(p,'vs?date=not-a-date');
  assert.equal(await p.getAttribute('[aria-current=date]','aria-pressed'),'true');
  await go(p,'quick');
  for(const boundary of ['2026-03-29','2026-10-25','2027-03-28','2027-10-31']){
    const reset=Date.parse(boundary+'T02:00:00Z');
    for(const delta of [-1000,0,1000]){
      const iso=new Date(reset+delta).toISOString();
      await p.evaluate(date=>{
        window.__GUIDE_TEST_DATE__=date;
        document.dispatchEvent(new Event('visibilitychange'));
      },iso);
      assert.equal(await p.locator('[data-check]').first().getAttribute('data-date'),guideState(new Date(iso)).date);
    }
  }
  await advance(p,testTime);
  assert.equal(await p.locator('.crew-notice').count(),0);
  await syntheticNotice(p,true,['groupWar']);
  assert.equal(await p.locator('.crew-notice[role=alert]').count(),1);
  assert.equal(await p.locator(todayTask).count(),0);
  assert.ok(await p.isVisible(shield));
  await syntheticNotice(p,true,[],'normal');
  assert.equal(await p.locator('.crew-notice[role=status]').count(),1);
  await syntheticNotice(p,false);
  assert.equal(await p.locator('.crew-notice').count(),0);
  assert.equal(await p.locator(todayTask).count(),1);
  await p.evaluate(()=>{
    localStorage.setItem('rzsn-vs-2026-12-26','bad JSON');
    window.dispatchEvent(new Event('storage'));
  });
  assert.equal(await p.isChecked(todayTask),false);
  assert.ok(await p.isVisible('#storage-error'));
  await p.evaluate(()=>{
    localStorage.setItem('rzsn-vs-2026-12-26','{}');
    Storage.prototype.setItem=()=>{throw new DOMException('Unavailable','QuotaExceededError');};
  });
  await p.check(todayTask);
  await go(p,'vs');
  assert.equal(await p.locator('[data-task-bridge="vs"] progress').first().evaluate(el=>el.value),1);
  await go(p,'daily?filter=all&topic=vs');
  assert.ok(await p.isChecked(todayTask));
  await go(p,'quick');
  await p.uncheck(todayTask);
  await go(p,'daily');
  assert.equal(await p.isChecked(todayTask),false);
  await p.evaluate(()=>Object.defineProperty(window,'localStorage',{get:()=>{throw new DOMException('Disabled','SecurityError');}}));
  await go(p,'quick');
  await p.check(todayTask);
  await go(p,'daily?filter=all');
  assert.equal(await p.isChecked(todayTask),true);
  assert.equal(await p.isVisible('#storage-error'),true);
 });
}
