import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GUIDE_CONFIG } from '../assets/config.js';
import { guideState, seasonEventInstant, checklistKey, DAY_MS } from '../assets/engine.js';
import { POLAR_GUIDES, POLAR_MEDIA, POLAR_WEEKS, POLAR_EVENTS, POLAR_TASK_GUIDES, POLAR_START_TASKS, POLAR_ROADMAP, POLAR_FURNACE_LEVELS, polarWeekGuides } from '../assets/polar-storm.js';
import { POLAR_COPY } from '../assets/polar-copy.js';
import { LANGUAGES, loadLanguage, translate } from '../assets/i18n.js';
import { seasonTasks, seasonContext, seasonTodayTasks, upcoming } from '../assets/season.js';
import { polarProfessionHtml } from '../assets/profession-guide.js';
import { taskReferences } from '../assets/overview.js';

const start = Date.parse(GUIDE_CONFIG.season2Start);
const day = n => guideState(new Date(start + (n-1)*DAY_MS));

test('Polar countdown and week changes use the provisional Berlin reset across New Year',()=>{
  assert.equal(GUIDE_CONFIG.season2Provisional,true);
  assert.equal(new Date(start).toISOString(),'2026-12-28T02:00:00.000Z');
  for(let week=1;week<=9;week++){
    const instant=start+(week-1)*7*DAY_MS;
    const before=guideState(new Date(instant-1)),after=guideState(new Date(instant));
    assert.equal(before.countdown,week===1?1:0);
    assert.equal(after.countdown,0);
    assert.equal(before.week,week-1);
    assert.equal(after.week,week);
    assert.equal(after.weekday,'monday');
  }
});

test('Season 2 switches at reset and keeps the archive and checklist states separate', () => {
  const archive=guideState(seasonEventInstant(84));
  assert.equal(archive.seasonNumber,1);
  assert.equal(archive.phase,'POST_SEASON');
  const prep=guideState(new Date(start-1));
  assert.equal(prep.seasonNumber,2);
  assert.equal(prep.phase,'PRE_SEASON');
  assert.ok(seasonTasks(prep).includes('s2PrepTask'));
  assert.equal(upcoming(prep)[0].id,'s2StartRadar');
  assert.equal(day(1).seasonDay,1);
  assert.equal(day(56).week,8);
  assert.equal(day(57).phase,'POST_SEASON');
  assert.notEqual(checklistKey('season',archive),checklistKey('season',day(57)));
  assert.notEqual(taskReferences('season','s2FuelTask',day(1))[0].key,taskReferences('season','s2FuelTask',day(2))[0].key);
  assert.equal(taskReferences('season','s2FactoryTask',day(1))[0].key,taskReferences('season','s2FactoryTask',day(2))[0].key);
});

test('Weekly goals, recurring events and milestone guides follow the Polar Storm calendar', () => {
  for (let n=1;n<=95;n++) {
    const s=day(n);
    const tasks=seasonTasks(s);
    assert.equal(new Set(tasks).size,tasks.length);
    assert.ok(tasks.every(id=>POLAR_COPY[id]));
    assert.ok(seasonTodayTasks(s).every(id=>tasks.includes(id)));
    assert.ok(polarWeekGuides(s.week).every(id=>POLAR_GUIDES[id]));
  }
  for(const {day:n,id} of POLAR_EVENTS) {
    assert.equal(+seasonEventInstant(n,GUIDE_CONFIG.season2Start),+day(n).now);
    assert.ok(POLAR_GUIDES[POLAR_TASK_GUIDES[id]]);
    assert.ok(seasonTasks(day(n)).includes(id),id);
  }
  assert.deepEqual(POLAR_EVENTS.filter(e=>e.hero).map(e=>[e.day,e.hero]),[[4,'Murphy'],[18,'Carlie'],[39,'Swift']]);
  for(const n of [24,31,38,45]) assert.ok(seasonTodayTasks(day(n)).includes('s2WarWed'));
  for(const n of [27,34,41,48]) assert.ok(seasonTodayTasks(day(n)).includes('s2WarSat'));
  for(const n of [17,21,50]) assert.ok(!seasonTodayTasks(day(n)).some(id=>id.startsWith('s2War')));
  assert.ok(!seasonTasks(day(50)).includes('s2KitchenTask'));
  assert.ok(polarWeekGuides(6).includes('s2-weapons'));
});

test('Every Polar Storm guide, cross-link and illustration resolves exactly once in the library', async () => {
  assert.deepEqual(POLAR_WEEKS.map(g=>g.week),[0,1,2,3,4,5,6,7,8,9]);
  const ids=POLAR_WEEKS.flatMap(group=>group.guides);
  assert.equal(ids.length,27);
  assert.deepEqual(ids.sort(),Object.keys(POLAR_GUIDES).sort());
  const pictures=[];
  for(const guide of Object.values(POLAR_GUIDES)) {
    assert.ok(POLAR_COPY[guide.title] && guide.media.length && guide.blocks.length>=2);
    for(const block of guide.blocks) assert.ok(POLAR_COPY[block.text]);
    for(const target of guide.related) assert.ok(POLAR_GUIDES[target] || target==='tech');
    pictures.push(...guide.media);
  }
  assert.equal(pictures.length,32);
  assert.deepEqual(pictures.sort(),Object.keys(POLAR_MEDIA).sort());
  for(const {src,credit,width,height,alt} of Object.values(POLAR_MEDIA)) {
    assert.ok(credit && width>0 && height>0 && (!alt || POLAR_COPY[alt]));
    for(const path of [src,src.replace('/member/','/member/preview/')]) {
      const file=await readFile(new URL('..'+path,import.meta.url));
      assert.equal(file.toString('ascii',8,12),'WEBP',path);
    }
  }
});

test('All 15 languages include all Polar Storm guide, navigation and task texts', async () => {
  assert.equal(Object.keys(LANGUAGES).length,15);
  for(const lang of Object.keys(LANGUAGES)) {
    await loadLanguage(lang);
    for(const key of Object.keys(POLAR_COPY)) {
      const value=translate(POLAR_COPY,key,lang);
      assert.ok(value.trim() && !/undefined|\{\w+\}|�/.test(value),key+' '+lang);
    }
  }
});

test('Polar start, reminders and closing week stay actionable without duplicating goals',()=>{
  assert.equal(POLAR_START_TASKS.length,7);
  assert.deepEqual(seasonTodayTasks(day(1)).slice(0,7),POLAR_START_TASKS);
  assert.ok(!seasonTodayTasks(day(2)).some(id=>POLAR_START_TASKS.includes(id)));
  assert.deepEqual(POLAR_FURNACE_LEVELS.map(row=>row[1]),[100,500,1750,3000,5000,7500,10000]);
  assert.ok(seasonContext(day(0)).includes('s2HintStart'));
  assert.ok(seasonContext(day(1)).includes('s2HintStorm'));
  for(const n of [2,5,9,12,16,19]) assert.ok(seasonContext(day(n)).includes('s2HintCity'));
  assert.ok(seasonContext(day(14)).includes('s2HintViolet'));
  assert.ok(seasonContext(day(48)).includes('s2HintDishes'));
  assert.ok(seasonTodayTasks(day(49)).includes('s2KitchenLast'));
  const close=Array.from({length:7},(_,i)=>seasonTodayTasks(day(50+i))[0]);
  assert.equal(new Set(close).size,7);
  assert.equal(close.at(-1),'s2CloseMail');
  for(let n=1;n<=57;n++){
    assert.ok(seasonContext(day(n)).length);
    for(const id of seasonContext(day(n))) assert.ok(POLAR_COPY[id],id);
    for(const id of seasonTasks(day(n))) assert.ok(POLAR_GUIDES[POLAR_TASK_GUIDES[id]],id);
  }
});

test('Rare Soil War rotates by server weekday and distinguishes both battle windows',()=>{
  const keys=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  for(let n=22;n<=49;n++){
    const war=seasonTodayTasks(day(n)).filter(id=>id.startsWith('s2War'));
    assert.deepEqual(war,['s2War'+keys[(n-22)%7]]);
    if(war[0]==='s2WarWed') assert.ok(seasonContext(day(n)).includes('s2HintWed'));
    if(war[0]==='s2WarSat') assert.ok(seasonContext(day(n)).includes('s2HintSat'));
  }
  assert.equal(POLAR_ROADMAP.length,34);
  assert.deepEqual(POLAR_ROADMAP.map(e=>e.day),POLAR_ROADMAP.map(e=>e.day).sort((a,b)=>a-b));
  assert.equal(POLAR_ROADMAP.filter(e=>e.time==='12:30').length,8);
  assert.deepEqual(POLAR_ROADMAP.filter(e=>e.level).map(e=>[e.day,e.level]),[[3,1],[6,2],[10,3],[13,4],[17,5],[20,6]]);
  for(const e of POLAR_ROADMAP) assert.ok(POLAR_COPY[e.label] && e.guides.every(id=>POLAR_GUIDES[id]));
});

test('Both professions and their shared seasonal branch have stable translated section links',async()=>{
  for(const lang of Object.keys(LANGUAGES)){
    await loadLanguage(lang);
    const t=key=>translate(POLAR_COPY,key,lang);
    const html=polarProfessionHtml(lang,String,t);
    for(const id of ['season-skills','engineer','war-leader','usage-respec']) assert.ok(html.includes('data-section-id="'+id+'"'));
    assert.equal((html.match(/class="profession-path__row"/g)||[]).length,16);
    assert.doesNotMatch(html,/undefined|NaN|S1 ·/);
    for(const key of ['s2WarWed','s2WarSat']){
      assert.ok(t(key).includes('12:00') && t(key).includes('12:30'),lang+' '+key);
    }
  }
});
