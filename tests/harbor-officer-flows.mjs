// All authenticated traffic is intercepted before navigating, including on Luna.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {mockedOfficer,crew,week,day} from './officer-fixtures.mjs';
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const pw=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
// --explore lets a tester use this same synthetic session in an isolated window.
const explore=process.argv.includes('--explore');
const browser=await pw[engine].launch({headless:!explore});

import {createHash} from 'node:crypto';
import {mkdir} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
const metric=total=>({total,median:total/2,verified:2,coverage:100,min:0,max:total,p25:0,p75:total});
const combined=(n,i)=>({report_date:i?'2026-12-20':'2026-12-27',verified:2,coverage:100,metrics:{power:metric(n),army_power:metric(0),kills:metric(0),donations_weekly:metric(20000)}});
const samples=[combined(400,0),combined(200,1)];
const overrides={
 'train-dice':[{ride_date:day,winner_id:'test-north',winner_name:crew[1].name,roll_value:55,revision:1}],
 'train-vip':{vip_status:'unknown',vip_revision:0},
 'alliance-trends':{active:2,weeks:samples.map((s,i)=>({...s,captured_at:s.report_date,is_complete:true,week:i?'2026-W51':week})).reverse()},
 readiness:{active:2,batches:samples},
 diplomacy:{relations:[{id:'pact',tag:'XX',name:'Test Pact',server:9000,active:1,updated_at:day}]},
 'duel-league':{matches:[{id:'old',iso_week:'2026-W43',revision:2,cycle_label:'S38',league_round:1,
  opponent_tag_snapshot:'HIS',opponent_name_snapshot:'Test Historie',opponent_server_snapshot:9001,
  status:'final',official_result:'win',confirmed_vp:13,opponent_confirmed_vp:0,
  days:[1,2,2,2,2,4].map((vp_weight,i)=>({day_index:i+1,vp_weight,our_score:42,opponent_score:0,result:'win'}))}],snapshots:[]}
};
async function run(){
 const ctx=await browser.newContext({locale:'de',viewport:{width:375,height:812},serviceWorkers:'block',colorScheme:'light'});
 // Only the fixture page has a route handler for public assets and synthetic data.
 // Block other tabs and popups at the context boundary.
 await ctx.route('**/*',route=>route.abort());
 const p=await ctx.newPage();
 await p.addInitScript(()=>{globalThis.__GUIDE_TEST_DATE__='2026-12-30T12:00:00Z'});
 const pixel=Buffer.from(await p.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=120;
  canvas.getContext('2d').fillText('QA 0',8,20);
  return canvas.toDataURL().split(',')[1];
 }),'base64');
 const resource='stat-evidence/profile-current/test-north/donations_weekly';
 overrides[resource]={captured_at:'2026-12-27T02:00:00Z',verified_source:{kind:'verified',sha256:createHash('sha256').update(pixel).digest('hex')}};
 overrides[resource+'/image']=()=>({body:pixel,contentType:'image/png'});
 const {calls,errors,misses}=await mockedOfficer(p,url,{theme:'light',overrides,readOnly:true});
 assert.ok((await p.textContent('#build-version')).includes(BUILD_VERSION_BASE+'-staging'));
 if(explore){
  console.log('R4-Probe · Nur Testdaten, Änderungen gesperrt. Zum Beenden das Testfenster schließen.');
  await p.waitForEvent('close',{timeout:0});
  return;
 }
 const click=q=>p.locator(q).first().click(),see=q=>p.waitForSelector(q),gone=q=>p.waitForSelector(q,{state:'detached'});
 const content=q=>p.locator(q).first().innerText(),match=async(q,re)=>assert.match(await content(q),re,q);
 const home=async()=>{if(!await p.isVisible('.oc-dashboard')){await click('.oc-start');await see('.oc-dashboard')}};
 const tab=n=>click('.native-primary-tab[data-officer-tab="'+n+'"]');
 const hub=async(section,sub)=>{await home();await tab(section);await click('.native-hub-tile[data-officer-tab="'+sub+'"]')};
 const shortcut=async name=>{await home();await click('.oc-shortcuts [data-native-action="'+name+'"]')};
 const query=async(q,value=q)=>{
  await home();await p.fill('#oc-query',q);
  await p.locator('[data-oc-result]').filter({hasText:value}).first().click();
 };
 const member=async (q=crew[1].name,name=q)=>{await query(q,name);await see('.oc-measures');assert.equal(await content('.native-profile h3'),name)};
 const close=async()=>{await p.keyboard.press('Escape');await gone('dialog.oc-detail')};
 const screen=async key=>{
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1),'overflow '+key);
  if(!process.env.RZSN_QA_DIR)return;
  assert.ok(relative(process.cwd(),resolve(process.env.RZSN_QA_DIR)).startsWith('..'),'screenshots outside publish only');
  await mkdir(process.env.RZSN_QA_DIR,{recursive:true});
  await p.screenshot({path:join(process.env.RZSN_QA_DIR,'r4-'+engine+'-'+key+'-375.png')});
 };
 // R01–05, R09, R30, R39. A zero is known. A partial week is tested separately.
 await screen('home');await member();assert.ok(calls.some(([,path])=>path==='member/test-north'));
 await member('Test Polar',crew[1].name);await see('[data-native-manage=test-north]');
 assert.equal(await content('[data-oc-metric=donations] strong'),'0');
 await match('[data-oc-metric=donations]',/2026-W52/);
 assert.deepEqual(await p.locator('.oc-measures [data-oc-metric]').evaluateAll(nodes=>nodes.map(el=>el.dataset.ocMetric)),['vs','donations','train','vip']);
 await screen('member');
 await p.locator('[data-oc-metric=vs]').scrollIntoViewIfNeeded();
 const scroll=await p.evaluate(()=>scrollY);
 await click('[data-oc-metric=vs]');await see('.oc-detail-body .oc-period');
 await match('.oc-detail-body',/2026-W52.*23\.250\.000.*2026-W51.*23\.300\.000/s);
 await close();await p.waitForFunction(y=>Math.abs(scrollY-y)<3&&document.activeElement?.dataset.ocMetric==='vs',scroll);
 await click('[data-oc-metric=donations]');await see('.oc-detail-body .oc-period');
 await match('.oc-detail-body',/2026-W52.*-1\.000.*27\.12\.26/s);
 await click('.oc-detail-body [data-native-stat-evidence="profile-current|test-north|donations_weekly"]');
 await see('#native-stat-evidence-viewer img');await click('[data-native-stat-close]');await gone('#native-stat-evidence-viewer');
 await see('.oc-detail');
 await close();await click('[data-oc-history]');await see('[data-native-member-history][open]');
 await match('[data-native-member-history]',/2026-10-12.*R3/s);
 await see('#native-person-log:has-text("Test Kapitän")');
 await p.goBack();await see('#oc-results [data-oc-result]');assert.equal(await p.inputValue('#oc-query'),'Test Polar');
 await p.waitForFunction(()=>document.activeElement?.hasAttribute('data-oc-result'));
 // R06–08, R10. No write permission is exercised here.
 await member(crew[4].name);await match('.native-profile',/Archiv/i);
 await member();await click('[data-native-add-absence]');
 await see('#native-record-save[data-profile-id=test-north] [name=start_date]');
 assert.equal(await p.inputValue('#native-record-save [name=member_id]'),'test-north');
 await click('[data-native-manage]');await see('#registry-save');
 await match('#registry-save',/Test Nordlicht.*Quelle/s);await click('[data-native-registry-quick=archive]');
 assert.equal(await p.locator('#registry-save').evaluate(form=>form.checkValidity()),false);
 await member(crew[3].name);await match('[data-oc-metric=vs]',/5\/6.*Prüfung offen/s);
 assert.equal(await content('[data-oc-metric=donations] strong'),'—');
 await match('[data-oc-metric=donations]',/Nicht erfasst/);
 // R11–17. Inspect authorised edits without submitting any changes.
 const train=()=>shortcut('train-today');
 const dismiss=async()=>{await click('[data-td=close]');await p.waitForSelector('dialog[open]',{state:'hidden'})};
 await train();await see('#native-train-body .td-ticket');await screen('train');
 await click('[data-td-card="1"] [data-td=driver]');
 const driver='[data-td=pick][data-id="test-owner"]';
 await click(driver);assert.equal(await p.getAttribute(driver,'aria-pressed'),'true');await dismiss();
 await home();await tab('train');await click('[data-train-view=history]');
 for(const slot of [1,2])await see('.native-train-history[open] [data-oc-ride="2026-12-27"][data-oc-slot="'+slot+'"]');
 await click('.native-train-history [data-oc-ride="2026-12-27"][data-oc-slot="2"]');
 await match('.td-dialog[open]',/Test Nordlicht/);await dismiss();
 await click('.native-train-history [data-native-dice-date="'+day+'"]');await see('#native-dice-save');
 assert.equal(await p.inputValue('#native-dice-save [name=roll_value]'),'55');
 let prompted=false;
 p.once('dialog',async d=>{prompted=d.type()==='prompt'&&/Grund|Begründung/.test(d.message());await d.dismiss()});
 await click('[data-native-dice-delete]');assert.ok(prompted);
 await dismiss();await click('[data-train-view=today]');await click('.rz-next');
 await see('.td-ticket [data-td=driver][data-date="2026-12-29"]');
 assert.equal(await p.locator('.td-ticket').count(),2);
 await click('[data-td-card="2"] [data-td=driver]');await see('[data-td=pick][data-id=test-north]');
 assert.equal(await p.locator('[data-td=pick][data-id=test-former]').count(),0);
 await dismiss();await click('[data-train-view=today]');await click('[data-td=handover]');
 await click('.rz-message>summary');await see('[data-train-message-next]');
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.qaDraft=text}}}));
 await p.fill('[data-train-message-next]','Test Pilot');await click('[data-train-copy=next]');
 await click('[data-td=copy]');
 await p.waitForFunction(()=>window.qaDraft?.includes('Test Pilot'));
 await click('[data-td=close]');await see('.td-pane-handover');await dismiss();
 await query('2026-12-27','Test Nordlicht');
 await see('.oc-detail [data-oc-passenger="1"]');assert.equal(await p.inputValue('#native-train-history-date'),'2026-12-27');
 await match('.oc-detail',/27\.12\.26.*Test Nordlicht.*Test Wellenreiter/s);
 await close();await see('.oc-dashboard');await see('#oc-results [data-oc-result]');
 assert.equal(await p.inputValue('#oc-query'),'2026-12-27');
 // R18–24. Verify periods as well as navigation.
 await shortcut('vs-open');await see('.native-vs-kpis');
 assert.equal(await p.inputValue('#native-vs-week'),week);
 await match('.native-vs-kpis',/28 \/ 30.*Unklar.*1/s);await see('[data-native-vs-day="0"]');
 await shortcut('donations-open');await match('.native-donation-development',/2026-W51.*4 gesunken/s);
 await query('XYZ');await see('[data-native-opponent-week]');
 await match('[data-native-opponent-week] option:checked',/2026-W52.*XYZ/);
 await match('.oc-vs-target',/XYZ/);
 await hub('reports','vs');await see('.native-vs-longterm-fold[open]');
 await match('.native-vs-longterm-fold',/2026-W51/);await match('.native-vs-longterm-fold',/2026-W52/);
 await hub('reports','weeklyReport');await see('[data-native-weekly-report-copy]');
 await see('[data-oc-panel=vs][data-oc-week="2026-W52"]');
 await hub('reports','allianceTrends');await see('[data-alliance-trend-week="2026-W52"]');
 await match('#native-admin-content',/\+200 seit 2026-W51/);
 await hub('reports','duelLeague');await see('.native-dl-history[open] .native-dl-match');
 await match('.native-dl-history',/2026-W43.*Test Historie/s);
 assert.doesNotMatch(await content('.native-dl-current'),/Test Historie/);
 // R25–29, R33. Distinct actions and local record IDs on the same launcher.
 await hub('alliance','events');await click('[data-oc-record=test-event]');
 await match('.oc-detail',/Marshall Guard.*28\.12\.26.*Test Kapitän/s);await close();
 await home();await click('[data-native-action=tasks-open][data-oc-record=test-task]');
 await match('.oc-detail',/Test Übergabe.*Offen.*Test Kapitän/s);await see('.oc-detail [data-native-edit=test-task]');
 await screen('task');await close();await see('.oc-dashboard');
 await hub('alliance','diplomacy');await match('.native-diplomacy-card[data-native-diplomacy-edit=pact]',/Test Pact.*9000/s);
 await query('Bereitschaft');await see('#native-readiness-metric');
 await match('.native-readiness-kpis',/400.*\+200/s);
 await p.selectOption('#native-readiness-metric','army_power');await match('.native-readiness-kpis',/Gesamtwert\s+0/);
 await p.selectOption('#native-readiness-metric','drone');await match('.native-readiness-kpis',/Kein Vergleich/);
 await click('#native-admin-content [data-native-action=member-find]');await see('#native-member-search');
 await hub('more','requirements');await match('.native-requirements-intro',/7/);
 await query('Test Prüfbild');await see('[data-review-id="test-case"][open]');
 await match('[data-review-id="test-case"]',/Prüfung offen/);

 await home();await click('.oc-logout');await see('#native-officer-login');
 await p.goBack();await see('#native-officer-login');assert.equal(await p.locator('.oc-workspace').count(),0);
 assert.doesNotMatch(await p.evaluate(()=>JSON.stringify([history.state,localStorage,sessionStorage,location.href])),/test-north|Test Polar|Prüfbild|blob:|Nordlicht/);
 assert.deepEqual(errors,[]);assert.deepEqual(misses,[]);
 assert.deepEqual(calls.filter(([verb])=>verb==='POST').map(a=>a[1]),['native-login','native-logout']);
 console.log(engine,url,BUILD_VERSION_BASE,'PASS R01–30, R33, R39–40 · synthetic officer');
 await ctx.close();
}
try{await run()}finally{await browser.close();server?.close()}
