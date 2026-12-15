import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GUIDE_CONFIG } from '../assets/config.js';
import { guideState, seasonEventInstant, checklistKey, DAY_MS } from '../assets/engine.js';
import { POLAR_GUIDES, POLAR_MEDIA, POLAR_WEEKS, POLAR_EVENTS, POLAR_TASK_GUIDES, polarWeekGuides } from '../assets/polar-storm.js';
import { POLAR_COPY } from '../assets/polar-copy.js';
import { LANGUAGES, loadLanguage, translate } from '../assets/i18n.js';
import { seasonTasks, seasonTodayTasks, upcoming } from '../assets/season.js';
import { taskReferences } from '../assets/overview.js';

const start = Date.parse(GUIDE_CONFIG.season2Start);
const day = n => guideState(new Date(start + (n-1)*DAY_MS));

test('Season 2 switches at reset and keeps the archive and checklist states separate', () => {
  const archive=guideState(seasonEventInstant(84));
  assert.equal(archive.seasonNumber,1);
  assert.equal(archive.phase,'POST_SEASON');
  const prep=guideState(new Date(start-1));
  assert.equal(prep.seasonNumber,2);
  assert.equal(prep.phase,'PRE_SEASON');
  assert.ok(seasonTasks(prep).includes('s2PrepTask'));
  assert.equal(upcoming(prep)[0].id,'s2DayTask');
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
  for(const n of [24,27,45,48]) assert.ok(seasonTodayTasks(day(n)).includes('s2WarTask'));
  for(const n of [17,28,50]) assert.ok(!seasonTodayTasks(day(n)).includes('s2WarTask'));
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
