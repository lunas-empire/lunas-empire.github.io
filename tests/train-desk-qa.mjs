// Offline officer session, including when checking the deployed JS/CSS on Luna.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {trainSession,trainData,writableTrainData,today,csv} from './train-desk-fixtures.mjs';
import {OFFICER_LANGUAGES} from '../assets/native-admin-i18n.js';
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const pw=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
const browser=await pw[engine].launch();
const page=async (w=390,h=844,theme='light')=>{
 const p=await browser.newPage({viewport:{width:w,height:h},serviceWorkers:'block',colorScheme:theme,reducedMotion:'reduce'});
 p.setDefaultTimeout(server?3000:10000);
 await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.testCopy=text}}}));
 return p;
};
const ready=async(p,state='ready')=>{
 await p.waitForSelector('.td-board[data-sheet="'+state+'"]');
 assert.ok((await p.textContent('#build-version')).includes(BUILD_VERSION_BASE+'-staging'));
 assert.equal(await p.locator('.td-nav [data-train-view]').count(),3);
};
async function flows(){
 const p=await page(),data=trainData(),m=data['train-manager'];
 m.history=m.history.filter(r=>r.date!==today);m.calendar[0].entry=null;
 const session=await trainSession(p,url,{data,overrides:writableTrainData(data),lang:'de',theme:'light'});
 await ready(p);
 const {calls,errors,misses,sheets,offset}=session;
 const writes=()=>calls.filter(x=>x[0]==='POST'&&x[1].startsWith('train-')).length;
 const click=s=>p.locator(s).first().click(),act=id=>click('[data-td='+id+']:visible');
 const card=(slot,action)=>'[data-td-card="'+slot+'"] [data-td='+action+']';
 const nav=view=>click('[data-train-view='+view+']');
 const done=()=>p.waitForSelector('.td-dialog[open]',{state:'hidden'});
 const save=async()=>{
  const n=writes();
  await act('save');await done();
  assert.equal(writes(),n+1);assert.match(await p.innerText('.td-notice'),/geprüft|Beleg|gemeldet/i);
 };
 const assign=async(slot,kind,id,swap=false)=>{
  await click(card(slot,kind));
  const choice=p.locator('[data-td=pick][data-id="test-'+id+'"]');
  if(swap&&!await choice.count())await p.selectOption('[data-td-input=mode]','allAvail');
  await choice.click();
  const confirm=p.locator('[data-td-confirm]');
  if(await confirm.isVisible()){assert.ok(swap);await confirm.check()}
  await save();
  const label=m.train_identities.find(x=>x.id==='test-'+id).name;
  assert.ok((await p.locator(card(slot,kind)).first().innerText()).includes(label));
 };
 assert.equal(writes(),0);
 assert.equal(sheets.length,1);
 assert.equal(await p.locator('.td-ticket').count(),2);
 const gets=calls.slice(offset).length;
 assert.ok(gets<=8);
 await assign(1,'driver','officer');await assign(2,'driver','sky');
 await assign(1,'vip','dawn');await assign(2,'vip','wave');
 await assign(2,'driver','reef',true);await assign(2,'vip','north',true);
 assert.equal(m.vip_passengers.filter(x=>x.ride_date===today).length,2);
 await click(card(1,'message'));
 const draft=p.locator('[data-td-input=draft]');
 assert.match(await draft.inputValue(),/Test Kapitän/);assert.match(await draft.inputValue(),/Test Morgenrot/);
 await draft.fill('Test mit Änderung');await act('copy');
 assert.equal(await p.evaluate(()=>window.testCopy),'Test mit Änderung');
 await act('close');await done();
 assert.equal(await p.locator(card(1,'attest')).count(),1);
 await click(card(2,'ride'));await click('dialog[open] [data-td=attest]');await save();
 assert.equal(m.history.find(r=>r.date===today&&r.slot===2).status,'assigned');
 assert.match(await p.locator('.td-ticket').nth(1).innerText(),/gemeldet|prüfen|Beleg/i);
 await click(card(2,'vip'));await act('removeVip');await save();
 await click(card(1,'driver'));await act('cancel');await save();
 assert.equal(m.history.find(r=>r.date===today&&r.slot===1).status,'cancelled');
 await act('dice');
 assert.equal(await p.locator('#native-dice-save [name=vip_member_id]').count(),0);
 assert.equal(await p.locator('#native-dice-save [value=test-dawn]').count(),0);
 await p.selectOption('#native-dice-save [name=winner_id]','test-wave');
 await p.fill('#native-dice-save [name=roll_value]','77');
 await click('#native-dice-save [type=submit]');await done();
 assert.equal(data['train-dice'][0].roll_value,77);
 await nav('plan');assert.equal(await p.locator('.td-day').count(),7);
 await act('next');assert.equal(await p.locator('.td-day[aria-current]').count(),0);
 await act('prev');await click('.td-day[data-date="2027-01-06"]');
 await assign(1,'driver','star');
 await click('[data-return-plan]');await nav('history');
 const search=p.locator('[data-history=member]');
 await search.fill('Test Polar');assert.ok(await p.locator('.td-event').count());
 await click('.td-event [data-td=person]');await p.goBack();await done();
 assert.equal(await search.inputValue(),'Test Polar');
 await search.fill('');await click('.td-filters summary');
 await p.check('[data-history=former]');assert.equal(await p.locator('.td-event').count(),1);
 await p.uncheck('[data-history=former]');await p.selectOption('[data-history=kind]','dice');
 assert.equal(await p.locator('.td-event').count(),1);
 await p.selectOption('[data-history=kind]','vip');
 await p.fill('[data-history=start]','2026-12-10');await p.fill('[data-history=end]','2026-12-15');
 assert.equal(await p.locator('.td-event').count(),1);
 assert.deepEqual(errors,[]);assert.deepEqual(misses,[]);
 console.log('Train desk',engine,BUILD_VERSION_BASE,'verified driver/VIP/edits, report, cancellation, Dice, message, week, aliases, history and back.',gets,'GETs on open,',writes(),'mocked POSTs');
 await p.close();
}
async function problems(){
 const p=await page(320,568,'dark'),data=trainData(),m=data['train-manager'],write=writableTrainData(data);
 let fail=409,posts=0;
 const {misses,errors}=await trainSession(p,url,{data,overrides:{...write,'train-assignments':async req=>{
  posts++;
  if(fail)return {status:fail,json:{error:'synthetic conflict'}};
  return write['train-assignments'](req);
 }},lang:'de',sheet:r=>r.fulfill({status:503,body:'Unavailable'})});
 await ready(p,'error');
 const click=s=>p.locator(s).first().click();
 await p.waitForSelector('.td-alert');
 for(const status of [409,403,503,0]){
  fail=status;
  await click('[data-td-card="2"] [data-td=driver]');
  await click('[data-id="test-sky"]');
  await click('[data-td=save]');
  if(status){
   await p.waitForSelector('.td-error [data-td=refresh]');
   assert.ok(await p.isDisabled('[data-td=save]'));
   await click('[data-td=refresh]');
  }
  await p.waitForSelector('.td-dialog[open]',{state:'hidden'});
 }
 assert.equal(posts,4);
 assert.equal(m.history.find(r=>r.date===today&&r.slot===2)?.member_id,'test-sky');
 assert.deepEqual(misses,[]);
 assert.deepEqual(errors.filter(x=>!/Failed to load resource|request failed|status of (409|403|503)/i.test(x)),[]);
 await p.close();
}
async function tools(){
 const p=await page(375,667,'dark'),data=trainData(),overrides=writableTrainData(data);
 const {calls,errors,misses}=await trainSession(p,url,{data,overrides,role:'R5',lang:'de',sheet:r=>r.fulfill({contentType:'text/csv',body:csv+'\nFri,2027-01-08,,Test Phantom,'})});
 await ready(p);
 const click=s=>p.locator(s).first().click();
 await click('[data-td=handover]');await p.check('[data-train-duty="1"]');
 await click('.rz-message>summary');await p.fill('[data-train-message-name]','Test Himmel');
 await click('[data-train-copy="invitation"]');
 await p.waitForSelector('[data-td-input=draft]');
 assert.match(await p.inputValue('[data-td-input=draft]'),/Test Himmel/);
 await click('[data-td=close]');await p.waitForSelector('.td-pane-handover');
 await click('[data-td=close]');await p.waitForSelector('dialog[open]',{state:'hidden'});
 assert.equal(await p.textContent('[data-td-check]'),'1/6');
 await click('[data-td=settings]');
 const groupSelector='[data-train-panel=settings]>details:nth-of-type(';
 await click(groupSelector+'1)>summary');
 await click('.native-duty-source-settings>summary');
 await p.fill('[data-train-sheet-url]','https://docs.google.com/spreadsheets/d/zyxwvutsrqponmlkjihgfedcba012345/edit?gid=24');
 await click('[data-train-sheet-sync]');
 await p.waitForFunction(()=>localStorage.getItem('rzsn-train-source:device')?.includes('gid=24'));
 assert.equal(calls.filter(x=>x[0]==='POST'&&x[1].startsWith('train-')).length,0);
 assert.equal(await p.locator('[data-train-sheet-import]').count(),0);
 await click(groupSelector+'2)>summary');
 await click('.native-train-rotation>summary');
 await p.selectOption('[name=coord1]','test-star');
 await p.fill('.native-train-rotation [name=reason]','Synthetic rotation only');
 await click('.native-train-rotation [type=submit]');
 await p.waitForFunction(()=>document.querySelector('.native-train-rotation form')?.dataset.revision==='3');
 assert.equal(await p.inputValue('[name=coord1]'),'test-star');
 const identity=p.locator('.native-duty-identity [data-train-identity-search]').first();
 assert.ok(await identity.count());
 assert.deepEqual(misses,[]);assert.deepEqual(errors,[]);
 await p.close();
}
async function corrections(){
 const p=await page(390,844,'dark'),data=trainData(),m=data['train-manager'],write=writableTrainData(data);
 m.archivedFormerTrainDrivers=[{source:'historical_train',name:'Test Atlas',dates:['2026-03-19','2026-03-03']}];
 m.history.push({date:'2026-12-10',driver:'Test Ohne Zuordnung',original_name:'Test Ohne Zuordnung',status:'completed',linked:false,source:'historical_sheet',revision:0,slot:1,note:'Test'});
 const {calls,errors,misses}=await trainSession(p,url,{data,overrides:write,lang:'de'});
 await ready(p);
 const click=s=>p.locator(s).first().click(),close=async()=>{await click('[data-td=close]');await p.waitForSelector('dialog[open]',{state:'hidden'})};
 await click('[data-train-view=history]');await p.fill('[data-history=member]','Test Atlas');
 await click('[data-td=archive]');
 assert.equal(await p.locator('dialog[open] time').count(),2);
 assert.equal(await p.locator('dialog[open] [data-td=legacy]').count(),0);
 await close();assert.equal(await p.inputValue('[data-history=member]'),'Test Atlas');
 await p.fill('[data-history=member]','Ohne Zuordnung');
 await click('[data-td=ride][data-date="2026-12-10"]');await click('[data-td=legacy]');
 assert.ok(await p.isVisible('[data-native-repair-reason]'));
 assert.equal(await p.locator('#native-train-save option[value=test-former]').count(),0);
 await p.selectOption('#native-train-save [name=member_id]','test-star');
 await click('#native-train-save [type=submit]');
 assert.equal(calls.filter(x=>x[0]==='POST'&&x[1]==='train-assignments').length,0);
 await p.fill('[data-native-repair-reason]','Synthetic audit note');
 p.once('dialog',d=>d.accept());await click('#native-train-save [type=submit]');
 await p.waitForSelector('.td-dialog[open]',{state:'hidden'});
 assert.match(await p.innerText('.td-notice'),/geprüft/);
 const ride=m.history.find(r=>r.date==='2026-12-10');
 assert.equal(ride.member_id,'test-star');assert.equal(ride.note,'Test | Synthetic audit note');
 assert.equal(ride.status,'completed');
 await p.fill('[data-history=member]','');
 await p.evaluate(()=>scrollBy(0,480));
 const row=p.locator('.td-event [data-td=person][data-member=test-north]').last();
 await row.scrollIntoViewIfNeeded();
 const y=await p.evaluate(()=>scrollY);
 await row.click();await close();
 await p.waitForFunction(y=>Math.abs(window.scrollY-y)<5,y);
 assert.deepEqual(errors,[]);assert.deepEqual(misses,[]);await p.close();
 console.log('Former names, evidence note, reassignment, scroll restoration OK');
}
async function edges(){
 const p=await page(),data=trainData(),m=data['train-manager'],write=writableTrainData(data);
 m.history.shift();m.calendar[0].entry=null;
 m.appointments=[{event_id:'f'.repeat(64),source_sha256:'e'.repeat(64),name:'Test Kapitän',date:today,
  member_id:'test-officer',status:'appointed_not_completed',linked:true,appointed_at:today+'T09:30:00Z'}];
 await p.clock.setFixedTime(new Date('2027-01-05T22:59:58Z'));
 const {errors,misses,calls}=await trainSession(p,url,{data,overrides:write,entry:'#admin-train',lang:'de'});
 await ready(p);
 const click=s=>p.locator(s).first().click(),act=id=>click('[data-td='+id+']:visible');
 await act('protocol');assert.ok(await p.isDisabled('[data-td=save]'));
 await p.check('[data-td-proof]');await act('save');
 await p.waitForSelector('[data-td-card="1"] [data-state=completed]');
 assert.equal(calls.filter(x=>x[1]==='train-assignments/confirm-protocol').length,1);
 await click('[data-td-card="2"] [data-td=vip]');await click('[data-td=pick][data-id=test-reef]');
 await act('save');await p.waitForSelector('.td-dialog[open]',{state:'hidden'});
 const posts=calls.filter(x=>x[0]==='POST').length;
 await p.reload({waitUntil:'domcontentloaded'});
 await p.fill('#native-officer-login input','synthetic-only');await click('#native-officer-login button');
 await ready(p);
 assert.match(await p.locator('[data-td-card="2"]').innerText(),/Test Riff/);
 assert.equal(calls.filter(x=>x[0]==='POST').length,posts+1);
 await act('handover');await p.check('[data-train-duty="0"]');await act('close');
 await p.waitForSelector('.td-dialog[open]',{state:'hidden'});
 await click('[data-td-card="2"] [data-td=driver]');
 await p.fill('[data-td-input=query]','Test Polar');
 m.today='2027-01-06';
 await p.clock.setFixedTime(new Date('2027-01-05T23:00:02Z'));
 await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await p.waitForSelector('.td-person[data-date="2027-01-06"]');await ready(p);
 assert.equal(await p.textContent('[data-td-check]'),'0/6');
 assert.equal(await p.locator('.td-dialog[open]').count(),0);
 assert.equal(calls.filter(x=>x[0]==='POST').length,posts+1);
 assert.deepEqual(errors,[]);assert.deepEqual(misses,[]);await p.close();
 console.log('Direct login, proof, VIP, reload and Berlin rollover OK');
}
async function explicitImport(){
 const p=await page(),data=trainData(),overrides=writableTrainData(data);
 const {calls,errors,misses}=await trainSession(p,url,{data,overrides,lang:'de'});
 const writes=()=>calls.filter(x=>x[0]==='POST'&&x[1]==='train-assignments').length;
 const click=s=>p.locator(s).first().click();
 await ready(p);
 await click('[data-td=settings]');
 await click('[data-train-panel=settings]>details:first-of-type>summary');
 await click('.native-duty-source-settings>summary');
 await p.fill('[data-train-sheet-url]','https://invalid.example/not-a-sheet');
 await click('[data-td=applySource]');
 await ready(p,'error');
 assert.equal(await p.evaluate(()=>localStorage.getItem('rzsn-train-source:device')),null);
 await click('[data-td=defaultSource]');await ready(p);
 assert.equal(await p.evaluate(()=>localStorage.getItem('rzsn-train-source:device')),null);
 assert.equal(writes(),0);
 for(const accepted of [false,true]){
  const old=await p.locator('[data-train-sheet-import]').elementHandle();
  let asked=false;
  p.once('dialog',async d=>{asked=d.message().includes('Test Kapitän')&&d.message().includes('2026-12-09');await(accepted?d.accept():d.dismiss())});
  await click('[data-train-sheet-import]');
  await old.waitForElementState('hidden');
  assert.ok(asked,'explicit review required');
  assert.equal(writes(),accepted?2:0);
 }
 const rows=data['train-manager'].history.filter(x=>x.date==='2026-12-09'||x.date==='2026-12-10');
 assert.equal(rows.length,2);assert.ok(rows.every(x=>x.status==='planned'));
 assert.deepEqual(misses,[]);assert.deepEqual(errors,[]);await p.close();
 console.log('Invalid link, reset, cancelled import and explicit plans OK');
}
async function widths(){
 const issues=[],sizes=[[320,568],[375,667],[390,844],[414,896],[768,1024],[1440,900]];
 let states=0;
 const all=process.argv.includes('--languages');
 await Promise.all(['light','dark'].map(async theme=>{
  for(const lang of all?OFFICER_LANGUAGES:[theme==='light'?'de':'ar']){
  const p=await page(320,568,theme);
  const {errors,misses,calls,offset}=await trainSession(p,url,{theme,lang});
  assert.equal(await p.getAttribute('#native-officer-root','dir'),lang==='ar'?'rtl':'ltr');
  await ready(p);
  const opened=calls.length;
  for(const [w,h] of sizes){
   await p.setViewportSize({width:w,height:h});
   for(const action of ['today','driver','vip','plan','history','settings']){
    const report=await p.evaluate(async a=>{
     const root=document.querySelector('.td-board');
     if(a==='settings')root.querySelector('[data-td=settings]').click();
     else if(a==='driver'||a==='vip')root.querySelector('[data-td-card="2"] [data-td='+a+']').click();
     else root.querySelector('[data-train-view='+a+']').click();
     await document.fonts.ready;
     const pane=root.querySelector('dialog[open] .td-body')||root;
     const overflow=[...pane.querySelectorAll('button,label,h2,h3,summary,input,select,.td-main,.td-person strong')].filter(el=>el.offsetWidth&&el.offsetHeight&&
      (el.getBoundingClientRect().right>innerWidth+2||el.getBoundingClientRect().left < -2||
       (el.matches('button,h2,h3,strong,summary')&&el.scrollWidth>el.clientWidth+3))).map(el=>el.className||el.tagName);
     if(pane.scrollWidth>pane.clientWidth+3||document.documentElement.scrollWidth>innerWidth+3)overflow.push('page');
     if(a==='today'&&innerWidth===390&&root.querySelectorAll('.td-ticket')[1].getBoundingClientRect().bottom+scrollY>innerHeight)overflow.push('second');
     return overflow;
    },action);
    if(report.length)issues.push([lang,theme,w,action,report.slice(0,4)]);
    if(action==='driver'||action==='vip'){
     await p.goBack();await p.waitForSelector('.td-dialog[open]',{state:'hidden'});
    }
    states++;
   }
  }
  assert.equal(calls.length,opened,'local changes must not fetch data');assert.ok(opened-offset<=8);
  assert.deepEqual(misses,[]);assert.deepEqual(errors,[]);await p.close();
  }
 }));
 console.log('Widths',states,issues.slice(0,8));assert.equal(issues.length,0);
}
try{
 if(process.argv.includes('--repair'))await corrections();
 else if(process.argv.includes('--edges'))await Promise.all([edges(),explicitImport(),corrections()]);
 else if(process.argv.includes('--languages'))await widths();
 else{
  if(!process.argv.includes('--focus'))await flows();
  await Promise.all([tools(),problems(),widths()]);
  console.log('Synthetic settings, checklist, change of spreadsheet, rotation, offline, 403/409/503 OK');
 }
}finally{await browser.close();if(server)server.close()}
