import {ELITES,REPORTS,elite} from './resistance-data.js';
import {resistanceAt} from './resistance-profile.js';

export const RISK_BANDS=[[2,'extreme'],[4,'experiment'],[10,'strong'],[25,'candidate'],[50,'assess'],[100,'reduced'],[101,'full']];
export function risk(damage,bands=RISK_BANDS){
 if(!Number.isFinite(damage)||damage<0||damage>100)return 'unknown';
 return bands.find(([upper])=>damage<upper)?.[1]??'unknown';
}
// Community curve. Integer percentage BEFORE doubling. No agreed minimum near 50%.
export function combat(resistance,required){
 if(!Number.isSafeInteger(resistance)||resistance<0||!Number.isSafeInteger(required)||required<=0)
  return {ratio:null,damage:null,reduction:null,risk:'unknown'};
 const ratio=Math.min(100,Math.floor(resistance*100/required));
 if(ratio<=50)return {ratio,damage:null,reduction:null,risk:'extreme'};
 const damage=2*ratio-100;
 return {ratio,damage,reduction:100-damage,risk:risk(damage)};
}
export function ceiling(resistance,minDamage=4){
 if(!Number.isSafeInteger(resistance)||resistance<0||!Number.isInteger(minDamage)||minDamage<2||minDamage>100)return null;
 return Math.floor(100*resistance/Math.ceil(50+minDamage/2));
}
export function effective(personal,leader){
 return Number.isFinite(personal)&&Number.isFinite(leader)?Math.max(personal,leader):null;
}
export function rally(p,at=Date.now(),resistance=resistanceAt(p,at)){
 const members=[{...p,resistance},...p.peers].slice(0,p.size);
 const lead=members[p.leader]?.resistance;
 return members.map((s,i)=>({...s,leader:i===p.leader,effective:effective(s.resistance,lead)}));
}
export function reportSummary(report){
 if(!Array.isArray(report?.rounds)||!Number.isInteger(report.enemy)||report.enemy<1||
  !Number.isInteger(report.size)||report.size<report.rounds.length||report.size>5)return null;
 let remaining=report.enemy,loss=0;
 const sequence=[remaining];
 for(const row of report.rounds){
  if(!Number.isInteger(row.defeated)||!Number.isInteger(row.lost)||row.defeated<0||row.defeated>remaining||
   !Number.isInteger(row.troops)||row.troops<1||row.lost<0||row.lost>row.troops||remaining===0)return null;
  remaining-=row.defeated;loss+=row.lost;sequence.push(remaining);
 }
 return {sequence,loss,defeated:report.enemy-remaining,fought:sequence.length-1,
  reserve:report.size-report.rounds.length,won:report.won};
}
export function references(kind,level,mode){
 return REPORTS.filter(r=>r.verified&&r.season===2&&r.kind===kind&&r.level===level&&(!mode||r.mode===mode));
}
// A claimed reward confirms only its own level. Keep the separately reported
// battle mode and all unmarked rewards independent of this display value.
const highestDefeated=p=>p.claimed.reduce((n,level)=>Math.max(n,level),p.highest||0)||null;
export function firstTarget(p){
 const highest=highestDefeated(p)??0;
 return highest<999?highest+1:null;
}
// A reference point for comparison, never a conversion of squad power to losses.
// Count known observations, not implied participation of the remaining reservists.
export function compareReport(group,enemy,report){
 const actual=reportSummary(report);
 if(!actual||!report.verified||report.kind!=='elite'||report.mode!=='rally'||report.level!==enemy?.level)return null;
 const range=key=>[Math.min(...report.rounds.map(s=>s[key])),Math.max(...report.rounds.map(s=>s[key]))];
 const power=range('power'),troops=range('troops');
 const similar=group.filter(m=>m.effective>=report.effective&&m.tier!==null&&
  m.power>=power[0]&&m.troops>=troops[0]&&report.rounds.some(s=>s.type===m.type));
 return {power,troops,similar:similar.length,fought:actual.fought,size:report.size,
  // Tier and opponent modifiers are not known in the initial report.
  complete:report.rounds.every(s=>Number.isInteger(s.tier))&&group.length===report.size&&
   report.rounds.every(s=>similar.some(m=>m.tier===s.tier&&m.type===s.type&&m.power>=s.power&&m.troops>=s.troops))};
}
export function evaluation(p,enemy,vr,group){
 const solo=combat(vr,enemy?.required);
 const joined=combat(group[0]?.effective,enemy?.required);
 const power=enemy?.power;
 const hasPower=!!power&&p.power!==null&&p.power*1e6>=power;
 const previous=!!enemy&&enemy.level===p.highest;
 const priorVR=p.winEffective??p.winResistance;
 const currentVR=p.winMode==='join'?group[0]?.effective:vr;
 const enoughMembers=p.winMode==='solo'||!p.winCount||p.size>=p.winCount;
 const knownMembers=group.filter(s=>s.power!==null);
 const enoughPower=!p.winPower||(knownMembers.length>=(p.winCount||1)&&
  knownMembers.reduce((sum,s)=>sum+s.power,0)/knownMembers.length>=p.winPower);
 const comparable=previous&&Number.isFinite(currentVR)&&Number.isFinite(priorVR)&&currentVR>=priorVR&&enoughMembers&&enoughPower;
 const personalSolo=comparable&&p.winMode==='solo';
 const personalRally=comparable&&['lead','join'].includes(p.winMode);
 // No sum of powers or extrapolated kills. These are comparison screens only.
 const soloFit=personalSolo||(hasPower&&solo.damage===100);
 const partners=group.slice(1).filter(m=>m.power!==null&&m.power*1e6>=power&&combat(m.effective,enemy?.required).damage>=4);
 const lead=personalRally&&p.winMode==='lead'||!!enemy&&hasPower&&solo.damage>=4&&solo.damage<100;
 const join=personalRally&&p.winMode==='join'||!!enemy&&joined.damage>=4&&
   (group[0]?.effective>vr||partners.length>0||hasPower&&solo.damage<100);
 const signal=personalSolo?'soloWin':personalRally?'rallyWin':soloFit?'soloCheck':
  join&&joined.damage>solo.damage?'join':lead?'lead':join?'join':solo.risk;
 return {solo,joined,soloFit,lead,join,signal,previous,personalRally,comparable,hasPower};
}
export function targets(p,vr,at){
 const group=rally(p,at,vr);
 const full=ELITES.filter(e=>e.required<=vr).at(-1)?.level??null;
 const rows=ELITES.map(e=>({level:e.level,...evaluation(p,e,vr,group)}));
 const solo=rows.filter(r=>r.soloFit).at(-1)?.level??null;
 const repeat=rows.find(r=>r.personalRally);
 const available=rows.filter(r=>r.lead||r.join);
 const conservative=available.filter(r=>Math.max(r.solo.damage||0,r.joined.damage||0)>=25).at(-1);
 const attempt=available.at(-1)?.level??null;
 const best=Math.max(repeat?.level??0,conservative?.level??0)||null;
 return {full,solo,rally:best,ambitious:attempt&&attempt>(best||0)?attempt:null,
  next:firstTarget(p),highest:highestDefeated(p),ceiling:ceiling(vr)};
}
export function timelineTarget(steps,required,threshold=100){
 if(!required)return null;
 return steps.find(s=>combat(s.resistance,required).damage>=threshold)?.at??null;
}
export function nextEnemy(p){
 return p.selected||firstTarget(p)||elite(p.highest)?.level||1;
}
