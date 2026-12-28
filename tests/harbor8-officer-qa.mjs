// Run locally or with --staging. All officer API calls are intercepted.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {mockedOfficer} from './officer-fixtures.mjs';
const playwright=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
const browser=await playwright[engine].launch();
try{
 const ctx=await browser.newContext({locale:'de',viewport:{width:375,height:812},serviceWorkers:'block',colorScheme:'light'});
 const p=await ctx.newPage();
 const {calls,errors,misses:unexpected}=await mockedOfficer(p,url,{theme:'light'});
 assert.ok((await p.locator('#build-version').textContent()).includes(BUILD_VERSION_BASE+'-staging'));
 const visible=async s=>await p.waitForSelector(s);
 const button=async a=>p.click('.oc-shortcuts [data-native-action="'+a+'"]');
 const home=async()=>{await p.click('.oc-start');await visible('.oc-dashboard')};
 await button('member-find');await visible('#native-member-search');await home();
 await p.fill('#oc-query','Test Polar');await p.click('[data-oc-result="0"]');await visible('.oc-measures');
 assert.equal(await p.locator('.native-profile h3').textContent(),'Test Nordlicht');
 assert.equal(await p.locator('[data-oc-metric="donations"] strong').textContent(),'0');
 await p.click('[data-oc-metric="donations"]');await visible('.oc-detail-body .oc-period');await p.keyboard.press('Escape');
 await p.waitForSelector('dialog.oc-detail',{state:'detached'});
 await p.click('[data-oc-metric="vip"]');await p.click('[data-oc-ride="2026-12-27"][data-oc-slot="2"]');
 await visible('.native-train-history[open]');assert.equal(await p.inputValue('#native-train-history-date'),'2026-12-27');
 await visible('.oc-detail [data-oc-passenger="2"]');
 assert.equal((await p.textContent('[data-oc-passenger="2"] .oc-person')).trim(),'Test Nordlicht ›');
 await p.click('[data-oc-close]');await visible('[data-oc-metric="vip"]');
 await p.waitForSelector('.oc-detail [data-oc-ride]');
 await p.keyboard.press('Escape');await p.waitForSelector('.oc-detail',{state:'detached'});
 await home();await button('train-today');await visible('#native-train-body');await home();
 await button('vs-open');await visible('.native-vs-kpis');await home();await button('donations-open');await visible('.native-donation-tiles');await home();
 for(const name of ['alliance','reports','more']){await p.click('.native-primary-tab[data-officer-tab="'+name+'"]');await visible('.oc-hub');await home()}
 await p.click('.cc-account summary');await p.click('[data-officer-logout]');await visible('#native-officer-login');
 await p.goBack();await visible('#native-officer-login');
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 assert.deepEqual(calls.filter(([verb])=>verb==='POST').map(x=>x[1]),['native-login','native-logout']);
 await p.click('.brand');await visible('.port-link');assert.equal(await p.locator('.port-link').count(),5);
 console.log(engine,url,BUILD_VERSION_BASE,'PASS / R4 synthetic / four shortcuts + alias + zero + player details + VIP 2 date + local areas + logout + harbor')
}finally{
 await browser.close();server?.close();
}
