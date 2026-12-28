import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {initNativeAdmin,renderNativeAdmin,clearOfficer} from '../assets/native-admin.js';
test('Six officer work areas include three local directories with focused links, back navigation and no extra API calls',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const original={window:globalThis.window,fetch:globalThis.fetch};
 globalThis.window=dom.window;dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=original.window;globalThis.fetch=original.fetch;dom.window.close()});
 const seen=[];
 globalThis.fetch=async url=>{
  const pathname=new URL(url).pathname;seen.push(pathname);
  if(pathname==='/api/native-login')return Response.json({token:'test-token',name:'Luna',role:'R4',siteOwner:true});
  if(pathname==='/api/overview')return Response.json({active:92,reviews:0});
  if(pathname==='/api/operations')return Response.json({tasks:[],events:[],absences:[],members:[]});
  if(pathname==='/api/train-manager')return Response.json({today:'2026-10-14',history:[],calendar:[],counts:{}});
  if(pathname==='/api/alliance-requirements')return Response.json({vs_daily_minimum:3600000,donation_weekly_minimum:20000,min_active_vs_days:5,low_vs_day_warning_count:2,shield_reminder_saturday:true,revision:1});
  if(pathname==='/api/activity')return Response.json([]);
  throw Error('Unexpected API request '+pathname)
 };
 const mount=dom.window.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'navigation timeout')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='test';q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('[data-officer-tab=more]'));
 assert.equal(q('.native-more-hub'),null);
 const tabs=[...mount.querySelectorAll('.native-primary-tab')].map(tab=>tab.dataset.officerTab);
 assert.deepEqual(tabs,['overview','members','vs','train','alliance','reports','more']);
 const countBefore=seen.length;
 for(const [area,items] of Object.entries({
  alliance:['tasks','events','diplomacy'],
  reports:['weeklyReport','allianceTrends','duelLeague','vsHistory','donationHistory','insights','rewards'],
  more:['reviews','dataQuality','lwImport','requirements','access','activity']
 })){
  q('[data-officer-tab='+area+']').click();
  assert.equal(seen.length,countBefore,'The directory never queries private data');
  assert.equal(q('.native-more-menu'),null);
  assert.equal(q('.cc-archive'),null);
  assert.equal(mount.querySelectorAll('.native-hub-section').length,1);
  const tiles=[...mount.querySelectorAll('.native-hub-tile[data-officer-tab]')];
  assert.deepEqual(tiles.map(x=>x.dataset.officerJump||x.dataset.officerTab),items);
  for(const tile of tiles){
   assert.equal(tile.tagName,'BUTTON');
   assert.equal(tile.type,'button');
   assert.ok(tile.querySelector('svg[aria-hidden=true]'));
   assert.ok(tile.querySelector('strong').textContent.trim().length);
  }
 }
 assert.equal(q('[data-officer-tab=more]').getAttribute('aria-current'),'page');
 q('.native-hub-tile[data-officer-tab=requirements]').click();
 await until(()=>q('#native-requirements-save'));
 assert.equal(q('[data-officer-tab=more]').getAttribute('aria-current'),'page');
 assert.ok(q('.native-hub-return [data-officer-tab=more]'));
 q('.native-hub-return [data-officer-tab=more]').click();
 assert.equal(mount.querySelectorAll('.native-hub-tile').length,6);
 q('.native-hub-tile[data-officer-tab=activity]').click();
 await until(()=>q('#activity-list'));
 assert.ok(q('.native-hub-return'));
 q('[data-officer-tab=more]').click();
 assert.equal(q('.native-hub-tile[data-officer-tab=activity]')!==null,true);
 q('[data-officer-tab=overview]').click();
 await until(()=>q('.native-dashboard'));
 assert.equal(q('.native-more-hub'),null,'Normal main tabs still work');
});
