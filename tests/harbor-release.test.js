import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStorage,shieldConfirmed,setShield} from '../assets/storage.js';
import {guideState,DAY_MS,formatCountdown} from '../assets/engine.js';
import {taskDone,writeTask,taskReferences} from '../assets/overview.js';
import {quickPriorities} from '../assets/priority.js';
import {DAILY_GUIDES} from '../assets/content.js';
import {seasonTasks} from '../assets/season.js';
import {LOCALES} from '../assets/i18n.js';
const at=iso=>guideState(new Date(iso));
const day=n=>guideState(new Date(Date.parse('2026-12-28T02:00:00Z')+(n-1)*DAY_MS));
const ids=items=>items.map(item=>item.id);
const picks=(s, options={},notice)=>quickPriorities(s,[...new Set([...DAILY_GUIDES[s.weekday].tasks,...seasonTasks(s),'phone','trucks'])].map(id=>({id,...options[id]})),notice);

test('failed writes win over stale readable data until the next successful save',()=>{
  let raw='{"old":true}',blocked=true;
  const store=createStorage(()=>({getItem:()=>raw,setItem:(_,v)=>{if(blocked)throw Error('quota');raw=v;}}));
  store.set('x',{fresh:true}); assert.deepEqual(store.get('x'),{fresh:true});
  blocked=false;store.set('x',false);raw='true';assert.equal(store.get('x'),true);
  raw='broken';assert.equal(store.get('y',null),null);
});
test('weekly revocation takes precedence over a stale daily VS alias, including reload',()=>{
  const values=new Map();
  const open=()=>createStorage(()=>({getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}));
  const refs=d=>taskReferences('season','s2FactoryTask',day(d));
  const store=open();
  writeTask(store,refs(1),true);
  writeTask(store,refs(2),false);
  assert.equal(taskDone(open(),refs(1)),false);
  writeTask(store,refs(2),true);assert.ok(taskDone(open(),refs(1)));
  assert.equal(taskDone(open(),refs(8)),false);
});
test('shield self-report only valid for a real active day and matching timestamp',()=>{
  const store=createStorage(()=>null);
  const fri=at('2026-12-26T01:59:59Z'),sat=at('2026-12-26T02:00:00Z'),sun=at('2026-12-27T02:00:00Z');
  store.set('rzsn-enemy-buster-shield-'+sat.date,true);
  assert.equal(shieldConfirmed(store,sat),false);
  assert.equal(setShield(store,fri,sat.date,true),false);
  assert.equal(setShield(store,sat,sun.date,true),false);
  assert.equal(setShield(store,sat,sat.date,true),true);
  assert.ok(shieldConfirmed(store,at('2026-12-27T01:59:59Z')));
  assert.equal(shieldConfirmed(store,sun),false);
  assert.equal(setShield(store,sun,sat.date,true),false);
  setShield(store,sat,sat.date,false);assert.equal(shieldConfirmed(store,sat),false);
});
test('three stable actions across preparation, active weeks, celebration and post-season',()=>{
  for(let n=-100;n<=100;n++){
    const s=day(n),a=ids(picks(s));
    assert.ok(a.length<=3 && a.length>0);
    assert.deepEqual(a,[...new Set(a)]);assert.ok(!a.includes('shield'));
    assert.deepEqual(ids(picks(s,Object.fromEntries(a.map(id=>[id,{done:true}])))),a);
    const dep=['construction','research'].find(id=>a.includes(id));
    if(dep)assert.ok(a.indexOf('minister')>=0 && a.indexOf('minister')<a.indexOf(dep));
    assert.ok(!ids(picks(s,{[a[0]]:{unavailable:true}})).includes(a[0]));
    assert.ok(!ids(picks(s,{}, {active:true,suppressTaskIds:[a[0]]})).includes(a[0]));
  }
  assert.deepEqual(ids(picks(day(1))),['s2StartRadar','s2StartFactory','s2StartHeat']);
  assert.ok(!ids(picks(day(1),{s2StartFactory:{unavailable:true}})).includes('radarClaim'));
  assert.ok(ids(picks(day(8))).includes('radarClaim'),'subsequent Mondays retain normal VS priorities');
  assert.deepEqual(ids(picks(day(2))),['minister','construction','s2FuelTask']);
  for(const n of [3,10,17]) assert.deepEqual(ids(picks(day(n))),['minister','research','s2CityTask']);
  for(const n of [24,31,38,45])assert.deepEqual(ids(picks(day(n))),['minister','research','s2WarWed']);
  for(const n of [27,34,41,48])assert.ok(ids(picks(day(n))).includes('s2WarSat'));
  assert.ok(ids(picks(day(2),{minister:{unavailable:true}})).includes('construction'));
  assert.deepEqual(quickPriorities(day(2),[]),[]);
});
test('localized countdown omits empty units, handles singular and subminute',()=>{
  assert.equal(formatCountdown(38*3600000,'de-DE'),'1 Tag · 14 Std.');
  assert.match(formatCountdown(2*DAY_MS,'de-DE'),/2 Tage/);
  for(const locale of Object.values(LOCALES)){
    for(const delta of [1,59999,60000,DAY_MS,2*DAY_MS])assert.ok(formatCountdown(delta,locale).length>0);
    assert.equal(formatCountdown(0,locale),'');
  }
});

import {memberRoute,taskHash,guideUrl} from '../assets/guide-links.js';
test('addressable member routes retain existing deep links and reject malformed dates',()=>{
  assert.equal(memberRoute('#guides/topic/season/week/1').week,1);
  assert.equal(memberRoute('#guides/topic/power').topic,'power');
  assert.equal(memberRoute('#guides/topic/season/archive').archive,true);
  assert.equal(memberRoute('#season/week/0').week,0);
  assert.equal(memberRoute('#season/week/14').week,undefined);
  assert.equal(memberRoute('#season/topic/survival').topic,'survival');
  assert.equal(memberRoute('#guides/search?q=%D9%81%D8%B1%D9%86').query,'فرن');
  assert.equal(memberRoute('#vs?date=2026-02-29').date,undefined);
  assert.equal(memberRoute('#vs?date=2028-02-29').date,'2028-02-29');
  assert.equal(memberRoute('#guides/%E0%A4%A').invalid,true);
  assert.equal(guideUrl('tech','https://example.invalid/?foo=test#guides/search?q=abc','mastery'),'https://example.invalid/#guides/tech/mastery');
  for(const scope of ['today','week']) for(const filter of ['open','all','unavailable']){
    const r=memberRoute(taskHash(scope,filter));
    assert.deepEqual([r.scope,r.filter],[scope,filter]);
  }
});

import {nextPolarEvent, POLAR_EVENTS, POLAR_GUIDES} from '../assets/polar-storm.js';
import {POLAR_TOPICS,ITEMS,TOPIC_GROUPS} from '../assets/guide-library-nav.js';
test('every configured time leaves the next slot at its own ST minute',()=>{
  for(const event of POLAR_EVENTS.filter(e=>e.time)){
    const [h,m]=event.time.split(':').map(Number);
    const minute=h*60+m;
    const before={...day(event.day),serverMinute:minute-1};
    assert.equal(nextPolarEvent(before)?.id,event.id);
    assert.ok(nextPolarEvent({...before,serverMinute:minute}).day>event.day);
    assert.notEqual(nextPolarEvent(before,id=>id!==event.id)?.id,event.id);
  }
  assert.equal(nextPolarEvent(day(65)),undefined);
});
test('all topic assignments form disjoint sets without empty pages',()=>{
  assert.deepEqual(Object.values(POLAR_TOPICS).flat().sort(),Object.keys(POLAR_GUIDES).sort());
  for(const [key,groups] of Object.entries(TOPIC_GROUPS)){
    assert.deepEqual(Object.values(groups).flat().map(i=>ITEMS[key][i]).sort(),[...ITEMS[key]].sort());
    assert.ok(Object.values(groups).every(ids=>ids.length));
  }
});


test('explicit false overrides old aliases and survives changes to another task',()=>{
  const s=day(3);
  const store=createStorage(()=>null);
  const refs=taskReferences('daily','radarClaim',s);
  store.set(refs[0].key,{radarClaim:false});
  store.set(refs[1].key,{radarClaim:true});
  assert.equal(taskDone(store,refs),false);
  writeTask(store,taskReferences('daily','phone',s),true);
  assert.equal(taskDone(store,refs),false);
  writeTask(store,refs,true);
  assert.equal(taskDone(store,refs),true);
  writeTask(store,refs,false);
  store.set(refs[1].key,{radarClaim:true});
  assert.equal(taskDone(store,refs),false);
});
