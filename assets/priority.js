import { LIVE_NOTICE } from './config.js';
import { DAILY_GUIDES } from './content.js';
import { POLAR_EVENTS, POLAR_START_TASKS } from './polar-storm.js';
import { EVENTS, seasonTodayTasks, seasonSynergies, seasonTasks } from './season.js';
export function todayPriorities(state, notice = LIVE_NOTICE) {
  const guide = DAILY_GUIDES[state.weekday];
  const tasks = [];
  const add = (id, priority, source) => tasks.push({id, priority, source});
  if (notice.active) add('notice',1,'call');
  add(guide.focus,3,'vs');
  seasonSynergies(state).forEach(id=>add(id,4,'season'));
  if (state.seasonDay === 1 && state.seasonNumber !== 2) ['firstBlood','farms','vri'].forEach(id=>add(id,4,'season'));
  if (guide.arms) add('arms',5,'bestArms');
  add('save',6,'save');
  add('phone',7,'daily');
  seasonTasks(state).slice(0,1).forEach(id=>add(id,8,'season'));
  const seen = new Set();
  return tasks.sort((a,b)=>a.priority-b.priority).filter(t=>{
    if (seen.has(t.id) || (notice.active && notice.suppressTaskIds.includes(t.id))) return false;
    seen.add(t.id); return true;
  }).slice(0,5);
}

// Select actions, never UI rows. Completion deliberately plays no role here.
// The first two places may form a prerequisite pair. A timed season goal then
// has a reserved slot before any additional VS or routine action.
export function quickPriorities(state, items, notice=LIVE_NOTICE) {
  const blocked=new Set(notice.active?notice.suppressTaskIds:[]);
  const available=new Map();
  for(const item of items) {
    if(item.unavailable || item.id==='shield' || blocked.has(item.id) || available.has(item.id))continue;
    available.set(item.id,item);
  }
  const picked=[];
  function take(id) {
    if(!available.has(id)||picked.length>=3)return;
    if(['construction','research'].includes(id) && available.has('minister')) {
      if(picked.length>1)return;
      take('minister');
    }
    picked.push(available.get(id));available.delete(id);
  }
  // On the first Polar day the radar rescue comes before factory and heat.
  // Leave the regular Monday claims in the full list and keep the three slots stable.
  if(isPolarLaunch(state)){
    POLAR_START_TASKS.slice(0,3).forEach(take);
    if(picked.some(item=>item.id==='s2StartRadar'))available.delete('radarClaim');
  }
  const vs=DAILY_GUIDES[state.weekday]?.tasks||[];
  const primary=vs.find(id=>available.has(id)&&id!=='minister');
  take(primary);
  const candidates=seasonPriorities(state);
  take(candidates.find(id=>available.has(id)));
  vs.filter(id=>id!=='minister').forEach(take);
  candidates.forEach(take);
  for(const id of available.keys()) {
    if(id!=='minister' && available.get(id).refs?.[0].kind!=='season')take(id);
  }
  return picked;
}

export const isPolarLaunch=state=>state.seasonNumber===2&&state.seasonDay===1;
export function seasonPriorities(state) {
  if(isPolarLaunch(state))return [...new Set([...POLAR_START_TASKS,...seasonTodayTasks(state)])];
  const events=state.seasonNumber===2?POLAR_EVENTS:EVENTS;
  const today=events.filter(event=>event.day===state.seasonDay)
    .sort((a,b)=>(a.time||'24:00').localeCompare(b.time||'24:00'));
  return [...new Set([...today.map(event=>event.id), ...seasonSynergies(state),
    ...seasonTodayTasks(state),...(!state.week?seasonTasks(state):[])])];
}
