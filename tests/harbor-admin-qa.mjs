// All authenticated traffic is intercepted before navigating, including on Luna.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {mockedOfficer,fixtures,crew,week,day} from './officer-fixtures.mjs';
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const pw=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
const browser=await pw[engine].launch();

async function verify(role,lang,theme,width,height){
 const ctx=await browser.newContext({locale:'de',viewport:{width,height},serviceWorkers:'block'});
 const p=await ctx.newPage(),data=fixtures(role);
 const bytes=Buffer.from(await p.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=320;
  const draw=canvas.getContext('2d');draw.fillStyle='#feedd1';draw.fillRect(0,0,192,320);
  draw.fillStyle='#123';draw.fillText('Test · 0',20,50);return canvas.toDataURL().split(',')[1];
 }),'base64');
 const sha=createHash('sha256').update(bytes).digest('hex');
 const testCase={id:'qa-only',source_name:'Test Prüfbild',kind:'identity',source_batch:'test',metric:'name',category:'unmatched_name',status:'open',evidence_sha:sha};
 const person='test-north',current=data['alliance-requirements'];
 const row={source_name:crew[1].name,source_row:1,review_id:'qa-only',member_id:person,match_state:'matched',review_status:'open',source:{Name:crew[1].name,Power:0,Kills:null},errors:[]};
 const batch={id:'lw-'+sha,sha256:sha,report_date:day,row_count:1,rows:[row],revision:0};
 let rules={...current},rulePosts=0,stale=true,approved=false;
 const {calls,errors,misses}=await mockedOfficer(p,url,{role,lang,theme,overrides:{
  'alliance-requirements':req=>{
   if(req.method()==='POST'){
    rulePosts++;
    const body=req.postDataJSON();
    assert.equal(body.revision,7);assert.equal(body.vs_daily_minimum,4500000);
    rules={...current,...body,revision:8};return {json:rules};
   }
   if(stale&&rulePosts){stale=false;return {json:current}}
   return {json:rules};
  },
  'reviews/qa-only/evidence':()=>({body:bytes,contentType:'image/png'}),
  'reviews/qa-only/resolve':req=>{
   assert.equal(req.method(),'POST');assert.equal(approved,false);approved=true;
   const body=req.postDataJSON();assert.equal(body.member_id,person);assert.equal(body.evidence_sha,sha);
   testCase.status='approved';testCase.resolution=body;
   return {json:{ok:true,review_id:testCase.id,status:'approved',kind:'identity'}};
  },
  reviews:(req,u)=>({json:u.searchParams.get('status')===testCase.status?[testCase]:[]}),
  session:{role,authenticated:true,reviewWritesEnabled:true},
  'lw-import':{batches:[batch]},['lw-import/'+batch.id]:batch,
  activity:[{action:'rank_update',actor:'Synthetic',at:day,object_kind:'member_registry',object_id:person,
   before_json:'{"rank":"R2"}',after_json:'{"rank":"R3","private":"should-never-render"}'}],
  'officer-access':{accounts:[...data['officer-access'].accounts,{id:'test-deputy',ingame_name:'Test Deputy',role:'R4',enabled:1}]}
 }});
 const click=s=>p.locator(s).first().click(),see=s=>p.waitForSelector(s),gone=s=>p.waitForSelector(s,{state:'detached'});
 const screen=async name=>{
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.ok(overflow<=1,name+' overflows '+overflow);
  assert.equal(await p.locator('#native-admin-content [role=alert]:visible').count(),0,name);
 };
 const admin=async name=>{
  if(!await p.locator('.oc-dashboard').isVisible())await click('.oc-start');
  await click('.native-primary-tab[data-officer-tab=more]');
  await click('.native-hub-tile[data-officer-tab='+name+']');
 };
 assert.ok((await p.textContent('#build-version')).includes(BUILD_VERSION_BASE+'-staging'));
 await admin('requirements');await see('[data-oc-rule]');
 assert.match(await p.textContent('.native-requirements-intro'),/7/);
 await click('[data-oc-rule=vs_daily_minimum]');
 assert.equal(await p.evaluate(()=>document.activeElement.name),'vs_daily_minimum');
 await screen('rules');
 if(role==='R4'){
  await p.fill('[name=vs_daily_minimum]','4500000');await p.fill('#native-requirements-save textarea','Synthetic validation');
  await click('#native-requirements-save [type=submit]');await see('[data-rule-error]:not(:empty)');
  await p.waitForFunction(()=>!document.querySelector('[data-native-requirements-reload]').disabled);
  assert.ok(await p.isDisabled('#native-requirements-save [type=submit]'));
  assert.equal(await p.textContent('#native-requirements-message'),'');assert.equal(rulePosts,1);
 }
 await admin('access');await see('[data-native-access-mode=self]');
 assert.equal(await p.locator('[data-native-access-mode=issue]').count(),Number(role==='R5'));
 assert.equal(await p.locator('[data-native-access-disable]').count(),Number(role==='R5'));
 assert.equal(await p.locator('[data-native-access-disable=test-owner-account],[data-native-access-disable=test-account]').count(),0);
 if(role==='R5'){
  await click('[data-native-access-mode=reset]');
  assert.deepEqual(await p.locator('[name=officer_id] option').evaluateAll(a=>a.map(x=>x.value)),['','test-deputy']);
 }else assert.doesNotMatch(await p.textContent('.oc-access'),/Test Deputy|Test Eigentümer/);
 await click('[data-native-access-mode=self]');await see('[name=current_code]');await screen('access');
 await admin('activity');await see('.native-audit-entry');
 assert.doesNotMatch(await p.textContent('.native-audit-entry summary'),/rank_update|test-north/);
 assert.doesNotMatch(await p.textContent('.native-audit-entry'),/should-never-render/);
 await p.fill('#activity-search','Synthetic');await click('.native-audit-entry summary');
 await screen('audit');await click('.native-audit-entry [data-native-member]');await see('.oc-measures');
 await p.goBack();await see('.native-audit-entry[open]');assert.equal(await p.inputValue('#activity-search'),'Synthetic');
 await admin('dataQuality');await see('.native-quality-issues');
 await screen('quality');await click('[data-oc-day="0"]');await see('#native-vs-results-title');
 assert.equal(await p.inputValue('#native-vs-week'),week);
 await see('[data-native-vs-category=unknown][aria-pressed=true]');await see('[data-native-vs-day="0"][aria-pressed=true]');
 assert.match(await p.textContent('.native-vs-single-results'),/Test Ostwind/);
 await admin('lwImport');await click('[data-lw-batches] summary');await click('[data-lw-batch-id]');
 await see('[data-lw-search]');await p.fill('[data-lw-search]','Nord');await p.selectOption('[data-lw-filter]','matched');
 await click('[data-lw-group=matched]>summary');await click('[data-lw-row]>summary');
 assert.match(await p.textContent('[data-lw-row] .native-lw-source'),/Power0/);
 assert.equal(await p.locator('[data-lw-apply] :checked').count(),0);await screen('LW row');
 await click('[data-lw-row] [data-native-member]');await see('.oc-measures');
 await p.goBack();await see('[data-lw-row][open]');
 assert.equal(await p.inputValue('[data-lw-search]'),'Nord');assert.equal(await p.inputValue('[data-lw-filter]'),'matched');
 await admin('reviews');await click('.native-review-card>summary');
 await see('[data-native-review-expand]');await screen('review');assert.equal(await p.inputValue('[data-native-review-member]'),'');
 await click('[data-native-review-expand]');await see('dialog.oc-evidence');await click('[data-oc-zoom]');
 assert.equal(ctx.pages().length,1);await p.goBack();await gone('.oc-evidence');await see('.native-review-card[open]');
 await p.goForward();await see('dialog.oc-evidence');await p.keyboard.press('Escape');await gone('dialog.oc-evidence');
 await click('[data-native-review-pick=test-north]');await p.fill('[data-native-review-search]','Nordlicht');
 assert.equal(await p.inputValue('[data-native-review-member]'),'');
 await click('[data-native-review-pick=test-north]');await p.fill('[data-native-review-reason]','Synthetic review');
 p.once('dialog',d=>d.accept());await click('[data-native-review-resolve=approve]');await see('[data-completed-review=qa-only]');
 assert.ok(approved);assert.equal(calls.filter(([verb,path,search])=>verb==='GET'&&path==='reviews'&&search==='?status=approved').length,1);
 await click('.cc-account summary');await click('[data-officer-logout]');await see('#native-officer-login');
 await p.goBack();await see('#native-officer-login');assert.equal(await p.locator('.oc-workspace').count(),0);
 const retained=await p.evaluate(()=>JSON.stringify([history.state,localStorage,sessionStorage,location.href]));
 assert.doesNotMatch(retained,/Synthetic|Nordlicht|test-north|qa-only|Test Deputy|blob:/);
 assert.deepEqual(calls.filter(([verb])=>verb==='POST').map(a=>a[1]),['native-login',...(role==='R4'?['alliance-requirements']:[]),'reviews/qa-only/resolve','native-logout']);
 assert.deepEqual(misses,[]);assert.deepEqual(errors,[]);
 console.log(engine,role,lang,theme,width,url,'PASS administration, exact VS gap, LW filters, evidence back/forward, identity, permission checks and logout');
 await ctx.close();
}
try{
 await verify('R4','de','light',375,812);
 await verify('R5','ar','dark',320,568);
}finally{await browser.close();server?.close()}
