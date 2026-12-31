// Only public member pages. No login, third-party calls, member data or writes.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {publicStagingAsset} from './harbor-staging-assets.mjs';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {LANGUAGES} from '../assets/i18n.js';
import {STORAGE_KEY} from '../assets/resistance-profile.js';
import {centerCopy} from '../assets/resistance-copy.js';

const playwright=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
const browser=await playwright[engine].launch();
const screenshotDir=process.env.RZSN_QA_DIR;
if(screenshotDir){
 assert.ok(relative(process.cwd(),resolve(screenshotDir)).startsWith('..'),'screenshots outside publish only');
 mkdirSync(screenshotDir,{recursive:true});
}
const errors=[];
const fixture={furnace:13,weekly:true,renew:true,resistance:2750,power:25.85,type:'tank',tier:9,troops:2130,
 highest:11,winMode:'solo',winResistance:2600,selected:19,size:3,leader:1,peers:[{resistance:3250,power:21,type:'air'},{resistance:3250,type:'missile'}],
 factories:[15,15,12,0,8],targets:[15,15,13,0,8],alloy:250000,coal:37800,coalRate:2736,alloyRate:36200,discount:5,
 instant:false,at:Date.UTC(2026,11,29,12)};
const sections=['progress','profile','elites','rally','dig','furnace','factory','bases'];
const sizes=[[320,568],[375,667],[375,812],[390,844],[414,896],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080],[844,390]];
const hash=k=>'#season/resistance'+(k==='progress'?'':'/'+k);
const rc='#polar-center';
let checks=0;
async function setup(){
 const ctx=await browser.newContext({locale:'de-DE',timezoneId:'Europe/Berlin',viewport:{width:375,height:812},serviceWorkers:'block',colorScheme:'dark'});
 const p=await ctx.newPage();
 p.setDefaultTimeout(7500);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
 await p.route('**/*',r=>{
  const q=r.request();
  if(q.method()==='GET'&&q.url().startsWith(url)&&!q.url().includes('/api/'))return publicStagingAsset(r);
  errors.push('blocked '+q.method()+' '+new URL(q.url()).pathname);return r.abort();
 });
 await p.clock.setFixedTime(new Date(fixture.at));
 await p.goto(url+'#season');
 await p.waitForSelector('a[href="#season/resistance"]');
 assert.ok(await p.locator('script[type=module][src*="app.js"]').getAttribute('src').then(x=>x.endsWith(BUILD_VERSION_BASE)));
 return p;
}
async function ready(p,k){
 await p.waitForURL('**/'+hash(k));
 await p.waitForFunction(([k])=>document.querySelector('.rc-header')&&
   (k==='progress'?!!document.querySelector('.rc-summary'):!!document.querySelector('select[name=rc-nav]')),[k]);
}
async function go(p,k){
 if(new URL(p.url()).hash!==hash(k)){
  if(await p.locator('[name=rc-nav]').count())await p.selectOption('[name=rc-nav]',k);
  else if(await p.locator(rc+' a[href="'+hash(k)+'"]').count()){
     const link=p.locator(rc+' .rc-index a[href="'+hash(k)+'"],'+rc+' a.rc-profile[href="'+hash(k)+'"]').first();
     if(!await link.isVisible()&&['furnace','factory','bases'].includes(k))
      await p.click('[data-disclosure=rc-buildings] > summary');
     await link.click();
   }
  else await p.goto(url+hash(k));
 }
 await ready(p,k);
}
async function validate(p,k,expanded=false){
 const result=await p.evaluate(({expanded,rc})=>{
  const root=document.querySelector(rc);
  if(expanded)for(const d of root.querySelectorAll('details'))d.open=true;
  const width=document.documentElement.clientWidth;
  const fail=[];
  if(document.documentElement.scrollWidth>width+1)fail.push(['window overflow',document.documentElement.scrollWidth,width]);
  if(/undefined|\bNaN\b|\bInfinity\b|\[object Object\]|�/.test(root.textContent))fail.push('missing value');
  const ids=new Set();
  for(const el of root.querySelectorAll('details[data-disclosure]')){
   if(ids.has(el.dataset.disclosure))fail.push('duplicate '+el.dataset.disclosure);
   ids.add(el.dataset.disclosure);
  }
  for(const el of root.querySelectorAll('button,a,summary,label,input,select,h1,h2,dd,dt,p,img')){
   if(el.closest('[hidden]')||el.closest('details:not([open])')&&el.tagName!=='SUMMARY')continue;
   const box=el.getBoundingClientRect();
   if(!box.width||!box.height)continue;
   const text=el.tagName+' '+(el.name||el.innerText||el.className).slice(0,42);
   if(box.left< -1||box.right>width+1)fail.push(['edge',text,box.left,box.right,width]);
   if(el.matches('a,button,summary,input:not([type=checkbox]),select,label.rc-check')&&(box.height<43.98||box.width<43.98))fail.push(['touch',text,box.width,box.height]);
   if(el.matches('input,select')&&!el.labels.length&&!el.getAttribute('aria-label'))fail.push(['label',text]);
   if(el.matches('img')&&el.complete&&el.naturalWidth===0)fail.push(['asset',text]);
  }
  return {lang:document.documentElement.lang,theme:document.documentElement.dataset.theme,width,dir:document.documentElement.dir,fail:fail.slice(0,5)};
 },{expanded,rc});
 assert.deepEqual(result.fail,[],JSON.stringify({k,...result}));
 assert.equal(result.dir==='rtl',result.lang==='ar');
 checks++;
 return result;
}
async function screen(p,id){
 if(!screenshotDir)return;
 await p.evaluate(async()=>{
  await document.fonts.ready;
  const root=document.querySelector('#polar-center');
  const icons=new Set(Array.from(root.querySelectorAll('.port-art'),e=>getComputedStyle(e).backgroundImage));
  const images=Array.from(root.querySelectorAll('img'));
  for(const css of icons){
   const src=css.match(/url\(["']?([^"')]+)/)?.[1];
   if(src){const image=new Image();image.src=src;images.push(image)}
  }
  await Promise.all(images.map(image=>image.decode()));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
 await p.screenshot({path:resolve(screenshotDir,'rc-'+engine+'-'+id+'.png')});
}
async function actions(p){
 const input=key=>p.locator(rc+' [name="'+key+'"]');
 const fill=(k,v)=>input(k).fill(String(v));
 const save=key=>p.click('[data-rc-form='+key+'] .rc-save');
 const open=async key=>{
  const d=p.locator('[data-disclosure=rc-'+key+']');
  if(!await d.evaluate(n=>n.open))await d.locator(':scope > summary').click();
 };
 const stored=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);
 await p.click('a[href="#season/resistance"]');
 await ready(p,'progress');await validate(p,'progress');
 assert.equal(await stored(),null);
 await screen(p,'de-entry-375');
 assert.equal(await p.locator('.rc-summary input[type=number]:visible').count(),1);
 await save('quick');assert.equal(await stored(),null);
 await fill('furnace',31);await save('quick');assert.equal(await stored(),null);
 await fill('furnace',11);await input('weekly').check();await save('quick');
 assert.equal((await stored()).furnace,11);
 assert.equal((await stored()).resistance,null);
 assert.match(await p.innerText('.rc-lead'),/2\.250/);
 assert.match(await p.innerText('.rc-results'),/Elite 10/);
 assert.match(await p.innerText('.rc-results'),/2\.500/);
 await screen(p,'de-simple-375');
 const example=p.locator('[data-disclosure=rc-rallyCase]');
 assert.equal(await example.evaluate(e=>e.open),false);
 await open('rallyCase');assert.ok(await example.locator('.rc-report').isVisible());
 assert.deepEqual(await example.locator('meter').evaluateAll(a=>a.map(x=>x.value)),[1520,865,199,0]);
 assert.deepEqual((await stored()).claimed,[]);
 await example.locator(':scope > summary').click();
 await p.click('[data-rc-level="10"]');await ready(p,'elites');
 assert.equal(await input('selected').inputValue(),'10');
 await p.goBack();await ready(p,'progress');
 await open('quick');await p.click('[data-rc-switch]');
 assert.equal(await input('furnace').isVisible(),false);
 await fill('resistance',2250);await p.selectOption('#language','en');
 await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('[data-rc-switch]'));
 assert.ok(await input('resistance').isVisible());assert.equal(await input('resistance').inputValue(),'2250');
 await save('quick');assert.equal((await stored()).resistance,2250);
 await p.reload();await ready(p,'progress');assert.match(await p.innerText('.rc-lead'),/2,250/);
 await p.selectOption('#language','de');
 await p.waitForFunction(()=>document.documentElement.lang==='de'&&document.querySelector('.rc-summary'));
 await go(p,'profile');
 await fill('furnace',11);await fill('resistance',2250);
 await p.selectOption('#language','fr');
 await p.waitForFunction(()=>document.documentElement.lang==='fr'&&document.querySelector('.rc-header'));
 assert.equal(await input('resistance').inputValue(),'2250');
 await p.selectOption('#language','de');
 await p.waitForFunction(()=>document.documentElement.lang==='de'&&document.querySelector('.rc-header'));
 await open('stock');
 for(const [k,v] of Object.entries({coal:97000,coalRate:2736,alloy:0,alloyRate:49680}))await fill(k,v);
 await open('pass');
 for(const k of ['weekly','instant'])await input(k).check();
 await open('squad');await fill('power',30.96);await input('type').selectOption('airHybrid');
 await open('history');await fill('highest',19);await input('winMode').selectOption('lead');await fill('winEffective',2250);
 await open('pass');await fill('discount',9);await input('seasonPass').check();
 await save('profile');await ready(p,'progress');
 assert.equal((await stored()).power,30.96);
 assert.match(await p.innerText('.rc-summary'),/2\.250/);
 assert.match(await p.innerText('.rc-summary'),/Stufe 20/);
 const missingEnemy=p.locator('.rc-results [data-rc-level="20"]');
 assert.match(await missingEnemy.innerText(),/Gegnerwert eingeben/);
 await missingEnemy.click();await ready(p,'elites');
 assert.equal(await input('selected').inputValue(),'20');
 assert.equal(await input('enemyVR').inputValue(),'');
 await p.goBack();await ready(p,'progress');
 await go(p,'factory');
 assert.equal(await p.locator('[data-rc-form=works] input:visible').count(),5);
 assert.equal(await input('targets.3').isVisible(),false);
 for(const [i,lvl] of [16,15,15,12,11].entries())await fill('factories.'+i,lvl);
 await open('factoryGoals');
 await fill('targets.3',13);await save('works');
 assert.deepEqual((await stored()).factories,[16,15,15,12,11]);
 await open('f3');
 const out=await p.innerText('[data-disclosure=rc-f3]');
 assert.match(out,/103\.012/);assert.match(out,/6\.012/);assert.match(out,/2.*12/);
 const stock=await p.innerText('.rc-block:first-of-type');assert.match(stock,/1\.192\.320/);assert.match(stock,/65\.664/);
 await open('events');
 await open('factoryGoals');await fill('targets.3',14);
 await fill('dailyCoal',71);
 await input('kind').selectOption('firstKill');
 const event=p.locator('[data-rc-form=event]');
 await event.locator('[name=at]').fill('2026-12-29T15:00');
 await event.locator('[name=level]').fill('19');await save('event');assert.equal((await stored()).events.length,1);
 assert.equal(await input('targets.3').inputValue(),'14');
 assert.equal(await input('dailyCoal').inputValue(),'71');
 assert.equal((await stored()).targets[3],13);
 assert.equal((await stored()).dailyCoal,null);
 await open('events');await input('kind').selectOption('firstKill');
 await event.locator('[name=at]').fill('2026-12-29T16:00');await event.locator('[name=level]').fill('19');await save('event');
 assert.equal((await stored()).events.length,1);
 assert.ok(await event.locator('[name=level]').evaluate(el=>!el.validity.valid));
 await go(p,'elites');
 await fill('selected',19);await save('elite');
 await open('damagechosen');
 assert.match(await p.innerText('[data-disclosure=rc-chosen]'),/96%/);
 assert.match(await p.innerText('[data-disclosure=rc-chosen]'),/4%/);
 const mark=p.locator('[data-disclosure=rc-chosen] [data-rc-kill="19"]');
 await mark.check();assert.deepEqual((await stored()).claimed,[19]);
 await p.reload();await ready(p,'elites');assert.ok(await mark.isChecked());
 await mark.uncheck();assert.deepEqual((await stored()).claimed,[]);
 await fill('selected',20);await save('elite');
 await fill('enemyVR',4500);await save('enemy');
 assert.deepEqual((await stored()).enemyReadings,{20:4500});assert.match(await p.innerText('[data-disclosure=rc-chosen]'),/Deine Angabe/);
 await p.click('[data-disclosure=rc-chosen] a[href$="/rally"]');await ready(p,'rally');
 assert.match(await p.innerText('.rc-block:first-of-type'),/Deine Angabe/);await p.goBack();await ready(p,'elites');
 await p.click('[data-rc-clear-reading]');assert.deepEqual((await stored()).enemyReadings,{});
 await open('elite19');
 await p.click('[data-disclosure=rc-elite19] a[href$="/rally"]');await ready(p,'rally');
 assert.equal(await input('selected').inputValue(),'19');
 await input('size').selectOption('5');await input('leader').selectOption('1');
 for(const [i,value] of [2500,3000,1000,1000].entries()){await open('peer'+i);await fill('peers.'+i+'.resistance',value)}
 await save('rally');
 const expected=[2500,2500,3000,2500,2500];
 const actual=await p.locator('.rc-person span').allInnerTexts();
 assert.deepEqual(actual.map(s=>Number(s.split('→')[1].replaceAll('.',''))),expected);
 await open('example');
 assert.deepEqual(await p.locator('.rc-bars meter').evaluateAll(a=>a.map(x=>x.value)),[1520,865,199,0]);
 await p.goBack();await ready(p,'elites');await p.goForward();await ready(p,'rally');
 await go(p,'dig');await open('dig1');assert.match(await p.innerText('[data-disclosure=rc-dig1]'),/28%/);
 await input('boss').selectOption('bear');assert.equal((await stored()).boss,'bear');
 await go(p,'furnace');await input('target').selectOption('vr');await fill('goalVR',4050);await save('goal');
 assert.match(await p.innerText('.rc-block:first-of-type'),/4\.050.*202[67]/s);
 assert.match(await p.innerText('[data-rc-form=goal]'),/Virusresistenz/);
 assert.match(await p.innerText('#polar-center'),/Kleinste passende Ofenstufe\s*Stufe 17/);
 await go(p,'bases');await input('target').selectOption('tank');await fill('goalBase',3);await save('bases');assert.equal((await stored()).goalBase,3);
 await go(p,'profile');await open('reset');await p.click('[data-rc-reset]');
 assert.equal(await stored(),null);assert.equal(await input('resistance').inputValue(),'');
 assert.equal(await p.evaluate(()=>localStorage.getItem('rzsn-language')),'"de"');
 for(const [id,k] of Object.entries({'s2-virus':'progress','s2-purge':'elites','s2-heat':'furnace','s2-dig-sites':'dig','s2-factories':'factory','s2-day-one':'progress'})){
  await p.goto(url+'#guides/'+id);
  await p.click('a.rc-guide-link[href="'+hash(k)+'"]');
  await ready(p,k);
  await p.click('.local-back[href="#guides/'+id+'"]');
  await p.waitForURL('**/#guides/'+id);
 }
}
async function paymentAndRewards(){
 const p=await setup();
 try{
  const read=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),STORAGE_KEY);
  const set=profile=>p.evaluate(([key,profile])=>localStorage.setItem(key,JSON.stringify(profile)),[STORAGE_KEY,profile]);
  for(const [paid,section,field,level] of [['f3','factory','factories.3',13],['f4','factory','factories.4',12],['air','bases','bases.0',2]]){
   await go(p,'progress');
   const original={...fixture,paid,minutes:120,furnace:30,bases:[1,0,0],target:'air',goalBase:4,factories:[16,15,15,12,11],targets:[]};
   await set(original);await go(p,section);
   const input=p.locator('#polar-center [name="'+field+'"]');
   await input.fill(String(level));
   await p.click('[data-rc-form] .rc-save');
   assert.ok(await input.evaluate(e=>e.validity.customError));
   assert.deepEqual(await read(),original);
  }
  await set({at:fixture.at,furnace:11,weekly:true,selected:19});
  await go(p,'elites');
  await p.check('[data-disclosure=rc-chosen] [data-rc-kill="19"]');
  await go(p,'progress');await p.reload();await ready(p,'progress');
  assert.equal(await p.locator('.rc-results [data-rc-level="20"]').count(),1);
  assert.deepEqual((await read()).claimed,[19]);
  assert.equal((await read()).winMode,'');
 }finally{await p.context().close()}
}
async function startLayouts(){
 const p=await setup();
 await go(p,'progress');
 for(const [i,lang] of Object.keys(LANGUAGES).entries()){
  await p.selectOption('#language',lang);
  await p.waitForFunction(([lang,title])=>document.documentElement.lang===lang&&document.querySelector('.rc-index strong')?.textContent===title,[lang,centerCopy(lang).elites]);
  for(const [w,h] of [[320,568],[768,1024]]){
   const theme=(i+Number(w>320))%2?'light':'dark';
   if(await p.getAttribute('html','data-theme')!==theme)await p.click('#theme-toggle');
   await p.setViewportSize({width:w,height:h});
   for(const name of ['furnace','resistance']){
    if(!await p.isVisible('[name='+name+']'))await p.click('[data-rc-switch]');
    assert.equal(await p.locator('.rc-summary input[type=number]:visible').count(),1);
    await validate(p,'progress');
   }
  }
 }
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),STORAGE_KEY),null);
 await p.context().close();
}
async function layouts(first){
 // WebKit throttles more than 100 History API calls per ten seconds per page.
 // Exercise complete user journeys per locale, with separate browser sessions for the matrix.
 let p=first;
 const reset=async()=>{
 if(p!==first)await p.context().close();
 p=await setup();
 await p.evaluate(([key,profile])=>localStorage.setItem(key,JSON.stringify(profile)),[STORAGE_KEY,fixture]);
 await go(p,'progress');
 };
 await reset();
 const langs=Object.keys(LANGUAGES);
 for(const [i,lang] of langs.entries()){
  if(i&&i%2===0)await reset();
  await p.selectOption('#language',lang);
  await p.waitForFunction(([lang,title])=>document.documentElement.lang===lang&&document.querySelector('.rc-index strong')?.textContent===title,[lang,centerCopy(lang).elites]);
  for(const [n,theme] of ['dark','light'].entries()){
   const [width,height]=sizes[lang==='ar'?0:(i*2+n)%sizes.length];
   if(await p.getAttribute('html','data-theme')!==theme)await p.click('#theme-toggle');
   await p.setViewportSize({width,height});
   for(const k of sections){
    await go(p,k);
    const result=await validate(p,k,true);
    assert.equal(result.theme,theme);assert.equal(result.lang,lang);
   }
   await go(p,'progress');
  }
 }
 for(const [index,[width,height]] of sizes.entries()){
  if(index%4===0)await reset();
  await p.setViewportSize({width,height});
  for(const k of sections){await go(p,k);await validate(p,k)}
 }
 await p.context().close();
}
async function capture(p){
 await p.evaluate(([key,profile])=>localStorage.setItem(key,JSON.stringify(profile)),[STORAGE_KEY,fixture]);
 for(const [lang,theme,width,height,k] of [['de','dark',390,844,'progress'],['de','light',390,844,'rally'],['de','dark',390,844,'factory'],['de','light',390,844,'furnace'],['de','dark',1440,900,'elites'],['ar','light',320,568,'dig'],['en','dark',1024,768,'bases']]){
  await p.setViewportSize({width,height});
  await go(p,'progress');
  await p.selectOption('#language',lang);
  await p.waitForFunction(([lang,title])=>document.documentElement.lang===lang&&document.querySelector('.rc-index strong')?.textContent===title,[lang,centerCopy(lang).elites]);
  if(await p.getAttribute('html','data-theme')!==theme)await p.click('#theme-toggle');
  await go(p,k);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(100);
  await screen(p,[lang,k,width].join('-'));
  if(k==='rally'){
   await p.locator('.rc-report').evaluate(el=>el.scrollIntoView({block:'center'}));
   await p.waitForTimeout(180);await screen(p,'de-report-390');
  }
 }
}
try{
 const p=await setup();
 try{
  await actions(p);await paymentAndRewards();
  console.log('OK personal storage, rally, events, goals, history, six guide links');
  if(!process.argv.includes('--quick')){await startLayouts();await layouts(p)}
  if(screenshotDir)await capture(p);
  assert.deepEqual(errors,[]);
  console.log('OK',engine,url,BUILD_VERSION_BASE,checks,'layout checks');
 }catch(e){console.error('At',p.url(),errors.slice(0,3));throw e}
}finally{await browser.close();if(server)server.close()}
