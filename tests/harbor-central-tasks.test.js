import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_GUIDES, TASKS } from '../assets/content.js';
import { guideState, availableTask, DAY_MS } from '../assets/engine.js';
import { memberRoute, taskHash } from '../assets/guide-links.js';
import { seasonTasks, seasonSynergies } from '../assets/season.js';
import { taskSelection, taskProgress, taskReferences, taskToken, taskDone, writeTask, seasonTaskUnlocked } from '../assets/overview.js';

test('daily links keep topic, group, focus, period and filter, ignore untrusted values',()=>{
  for(const scope of ['today','week']) for(const filter of ['open','all','unavailable']){
    const opts={topic:'season',group:'season-routine',task:'s2FuelTask'};
    assert.deepEqual(memberRoute(taskHash(scope,filter,opts)),{view:'daily',guideId:'',sectionId:'',scope,filter,...opts});
  }
  assert.equal(taskHash('today'),'#daily');
  assert.equal(taskHash('week','all'),'#daily?scope=week&filter=all');
  assert.deepEqual(memberRoute('#daily?scope=unknown&group=bad&topic=admin&task=%22&filter=bad'),memberRoute('#daily'));
});
test('VS and season progress come from the unique eligible daily and weekly inventory',()=>{
  const start=Date.parse('2026-09-20T12:00Z');
  for(let n=0;n<200;n++){
    const s=guideState(new Date(start+n*DAY_MS));
    const guide=DAILY_GUIDES[s.weekday];
    const season=seasonTasks(s).filter(id=>seasonTaskUnlocked(id,s));
    const item=(kind,id)=>({id,refs:taskReferences(kind,id,s)});
    const all=[...TASKS.filter(x=>availableTask(x,s)).map(x=>item('daily',x.id)),...season.map(id=>item('season',id)),
      ...guide.tasks.filter(id=>!TASKS.some(task=>task.id===id)).map(id=>item('vs',id))];
    for(const [topic,expected] of [['vs',[...guide.tasks,...seasonSynergies(s)]],['season',season]]){
      const combined=[];
      for(const scope of ['today','week']){
        const selected=taskSelection([...all,...all],s,{scope,topic});
        for(const row of selected)assert.equal(row.refs[0].kind==='season',scope==='week');
        assert.equal(new Set(selected.map(x=>taskToken(x.refs[0]))).size,selected.length);
        if(selected.some(x=>x.id==='minister'))assert.equal(selected[0].id,'minister');
        combined.push(...selected.map(x=>x.id));
      }
      assert.deepEqual(combined.sort(),[...new Set(expected.filter(id=>all.some(x=>x.id===id)))].sort(),s.date+' '+topic);
    }
  }
});
test('a topic never overrides a canonical uncheck, hidden item, or week boundary',()=>{
  const store=new Map();
  const s=guideState(new Date('2026-12-30T12:00Z'));
  const refs=taskReferences('vs','radarClaim',s);
  store.set(refs[1].key,{radarClaim:true});
  assert.equal(taskDone(store,refs),true);
  writeTask(store,refs,false);
  store.set(refs[1].key,{radarClaim:true});
  assert.equal(taskDone(store,refs),false);
  assert.deepEqual(taskProgress([{refs,done:true,unavailable:true}]),{done:0,total:0,unavailable:1});
  const weekly=taskReferences('season','s2FactoryTask',s);
  writeTask(store,weekly,true);
  assert.ok(taskDone(store,taskReferences('season','s2FactoryTask',guideState(new Date('2026-12-31T12:00Z')))));
  assert.equal(taskDone(store,taskReferences('season','s2FactoryTask',guideState(new Date('2027-01-04T12:00Z')))),false);
});
