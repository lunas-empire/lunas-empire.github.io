import { TASKS, DAILY_GUIDES } from './content.js';
import { EVENTS, seasonTasks, seasonSynergies, isSeasonDailyTask } from './season.js';
import { checklistKey, DAY_MS, resetInstant } from './engine.js';
import { checkedMap } from './storage.js';
import { POLAR_TASK_GUIDES } from './polar-storm.js';

// Canonical references also read pre-redesign checkmarks. Updates write every
// equivalent legacy reference, so unchecking never resurrects an old checkmark.
export function taskReferences(kind, id, state) {
  let canonical=kind;
  if (TASKS.some(task=>task.id===id)) canonical='daily';
  else if (kind==='season' || kind==='seasonDaily' || seasonTasks(state).includes(id)) {
    canonical=isSeasonDailyTask(id,state)?'seasonDaily':'season';
  }
  const kinds=[canonical];
  if (canonical==='daily' || kind==='vs' || canonical.startsWith('season')) kinds.push('vs');
  return [...new Set(kinds)].map(item=>({kind:item,key:checklistKey(item,state),id}));
}
export function taskDone(storage, refs) {
  const first=refs[0];
  if(first?.kind==='season' && checkedMap(storage.get(first.key+'-undone'))[first.id])return false;
  for(const ref of refs){
    const value=storage.get(ref.key);
    if(!value||typeof value!=='object'||Array.isArray(value))continue;
    if(typeof value[ref.id]==='boolean')return value[ref.id];
  }
  return false;
}
export function writeTask(storage, refs, checked) {
  const first=refs[0];
  if(first?.kind==='season'){
    const key=first.key+'-undone';
    const undone=checkedMap(storage.get(key));
    if(checked)delete undone[first.id];else undone[first.id]=true;
    storage.set(key,undone);
  }
  refs.forEach(ref=>{
    const saved=storage.get(ref.key);
    const checks=saved&&typeof saved==='object'&&!Array.isArray(saved)?{...saved}:{};
    if(checked||ref===first)checks[ref.id]=Boolean(checked);
    else delete checks[ref.id];
    storage.set(ref.key,checks);
  });
}
export function availabilityKey(state) { return `rzsn-unavailable-${state.date}`; }
export function taskToken(ref) { return `${ref.kind}:${ref.id}`; }
// Select from the same eligible inventory as the checklist. A shared routine
// (radar, buildings, etc.) is still a VS action, regardless of its storage key.
export function uniqueTasks(items) {
  return [...new Map(items.map(item=>[taskToken(item.refs[0]),item])).values()];
}
export function taskSelection(items, state, {scope='today',topic}={}) {
  const ids=topic==='vs'?[...DAILY_GUIDES[state.weekday].tasks,...seasonSynergies(state)]:
    topic==='season'?seasonTasks(state):null;
  const filtered=uniqueTasks(items).filter(item=>
    (item.refs[0].kind==='season')===(scope==='week') && (!ids || ids.includes(item.id)));
  if(topic==='vs')filtered.sort((a,b)=>Number(b.id==='minister')-Number(a.id==='minister')||ids.indexOf(a.id)-ids.indexOf(b.id));
  return filtered;
}
export function taskProgress(items) {
  const unique=uniqueTasks(items);
  const available=unique.filter(item=>!item.unavailable);
  return {done:available.filter(item=>item.done).length,total:available.length,unavailable:unique.length-available.length};
}
export function taskVisible(item, filter) {
  return filter==='unavailable' ? item.unavailable : !item.unavailable && (filter==='all' || !item.done);
}
export function seasonTaskUnlocked(id, state) {
  const first=EVENTS.find(event=>event.id===id);
  return !first || state.seasonDay>=first.day;
}
export function nextReset(state) {
  const date=new Date(Date.parse(`${state.date}T12:00:00Z`)+DAY_MS).toISOString().slice(0,10);
  return resetInstant(date);
}
export function conciseTask(text) {
  const first=String(text).split(/;|；|。|\.\s+/u)[0].trim();
  return first.length>=24 ? first.replace(/[.!]$/,'') : text;
}
export const TASK_GUIDES=Object.freeze({
  ...POLAR_TASK_GUIDES,
  profession:'profession',serumPuzzle:'serum',geneticRecombination:'virus',
  farms:'farmsVri',vri:'farmsVri',firstBlood:'farmsVri',pass:'farmsVri',
  mason:'mason',levelSwap:'mason',wishHero:'wishHero',legion:'legion',
  cityCall:'cityClash',apocalypseCity:'cityClash',centers:'troopBoost',
  warzoneExpedition:'outposts',expansion:'outposts',declarationDay:'warDeclaration',
  infiniteOctagon:'octagon',seasonWarmup:'octagon',finalBattle:'octagon',
  seasonSettlement:'rewards',kim:'weapons',dva:'weapons',tesla:'weapons',
  minister:'tech',research:'tech',tech1:'tech',tech2:'tech',
  star:'vs-secret-missions',secret:'vs-secret-missions',
});
