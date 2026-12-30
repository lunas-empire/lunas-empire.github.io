import {FACTORY,FURNACE,PASS_BONUS} from './resistance-data.js';

export const STORAGE_KEY='rzsn-polar-progress-v1';
export const BASES=['air','tank','missile'];
export const TYPES=[...BASES,'hybrid','airHybrid'];
export const JOBS=['furnace','f0','f1','f2','f3','f4',...BASES];
export const INCOME=['mine','firstKill','radar','walker','dishes','other'];
export const MODES=['solo','lead','join'];
const nth=(a,i)=>Array.isArray(a)?a[i]:null;
const choice=(s,options,def='')=>options.includes(s)?s:def;
const number=(n,max=1e12,low=0,int=true)=>typeof n==='number'&&Number.isFinite(n)&&(!int||Number.isInteger(n))&&n>=low&&n<=max?n:null;
const level=n=>number(n,30)??0;
const date=n=>number(n,Date.UTC(2100,0,1)-1,Date.UTC(1999,11,30));
const series=(count,items,fn)=>Array.from({length:count},(_,i)=>fn(nth(items,i),i));

function squad(data){
 const s=data||{};
 return {power:number(s.power,1e6,0.001,false),type:choice(s.type,TYPES),tier:number(s.tier,99,1),
  troops:number(s.troops,1e7,1),resistance:number(s.resistance,1e6),experience:number(s.experience,999,1)};
}
function income(item){
 const kind=choice(item?.kind,INCOME),at=date(item?.at);
 if(!kind||!at)return null;
 const level=number(item.level,kind==='mine'?6:999,1);
 if((kind==='mine'||kind==='firstKill')&&!level)return null;
 return {kind,at,level,coal:number(item.coal),alloy:number(item.alloy)};
}
export function normalize(raw={},now=Date.now()){
 const p=raw||{},plan=Array.isArray(p.events)?p.events:[];
 const size=number(p.size,5,1)??1;
 return {version:1,at:date(p.at)??now,
  ...squad(p),resistanceReadAt:date(p.resistanceReadAt)??date(p.at)??now,furnace:number(p.furnace,30),weekly:p.weekly===true,passEnd:date(p.passEnd),
  renew:p.renew===true,seasonPass:p.seasonPass===true,instant:p.instant===true,
  factories:series(5,p.factories,level),targets:series(5,p.targets,level),bases:series(3,p.bases,level),
  coal:number(p.coal),alloy:number(p.alloy),coalRate:number(p.coalRate,1e9,0,false),alloyRate:number(p.alloyRate,1e9,0,false),
  coalUse:number(p.coalUse,1e9,0,false),discount:number(p.discount,100,0,false),
  target:choice(p.target,['furnace','vr',...BASES],'furnace'),goal:number(p.goal,30,1),goalVR:number(p.goalVR,1e6,1),goalBase:number(p.goalBase,30,1),
  paid:choice(p.paid,JOBS),minutes:number(p.minutes,1e6),custom:choice(p.custom,JOBS),
  customLevel:number(p.customLevel,30,1),customCoal:number(p.customCoal),customAlloy:number(p.customAlloy),
  dailyCoal:number(p.dailyCoal),dailyAlloy:number(p.dailyAlloy),events:plan.slice(0,100).map(income).filter(Boolean),
  claimed:[...new Set((Array.isArray(p.claimed)?p.claimed:[]).filter(n=>number(n,999,1)))].sort((a,b)=>a-b),
  peers:series(4,p.peers,squad),size,leader:number(p.leader,size-1)??0,
  enemyReadings:Object.fromEntries(Object.entries(p.enemyReadings&&typeof p.enemyReadings==='object'?p.enemyReadings:{})
   .filter(([k,v])=>/^[1-9]\d{0,2}$/.test(k)&&number(v,1e6,1))),
  selected:number(p.selected,999,1),boss:choice(p.boss,['gorilla','mammoth','bear'],'gorilla'),
  highest:number(p.highest,999,1),winMode:choice(p.winMode,MODES),winResistance:number(p.winResistance,1e6),
  winEffective:number(p.winEffective,1e6),winCount:number(p.winCount,5,1),winPower:number(p.winPower,1e6,0.001,false),
  ownLoss:number(p.ownLoss,1e7),enemyLoss:number(p.enemyLoss,1e7)
 };
}
export function passActive(p,at){
 return p.weekly&&(p.renew||p.passEnd===null||p.passEnd>at);
}
export function baseResistance(p){
 if(p.resistance!==null)return Math.max(0,p.resistance-(p.weekly&&(!p.passEnd||p.passEnd>(p.resistanceReadAt??p.at)||p.renew)?PASS_BONUS:0));
 if(p.furnace===null)return null;
 return FURNACE[p.furnace]?.resistance??0;
}
export function resistanceAt(p,at,level=p.furnace){
 if(level===p.furnace&&p.resistance!==null){
  // Readings already include a live pass. Never add it a second time.
  const end=p.weekly&&!p.renew&&p.passEnd!==null&&p.passEnd>(p.resistanceReadAt??p.at)&&p.passEnd<=at;
  return end?baseResistance(p):p.resistance;
 }
 if(level===null)return null;
 return (FURNACE[level]?.resistance??0)+(passActive(p,at)?PASS_BONUS:0);
}
// The quick form replaces just the source of the resistance reading. The date
// of the resource snapshot is independent, otherwise production is counted twice.
export function quickProfile(p,values,now=Date.now()){
 if(values.entry==='resistance')return normalize({...p,resistance:values.resistance,resistanceReadAt:now},now);
 const renewExpired=values.weekly&&!passActive(p,now)&&p.passEnd!==null&&p.passEnd<=now;
 return normalize({...p,resistance:null,resistanceReadAt:now,furnace:values.furnace,weekly:values.weekly,
  passEnd:renewExpired?null:p.passEnd,renew:values.weekly&&p.renew},now);
}
export const output=level=>FACTORY[level]?.output??0;
export const factoryRate=(p,at)=>p.factories.reduce((rate,level,i)=>rate+(i===4&&!passActive(p,at)?0:output(level)),0);
export function actualRate(p,at){
 if(p.alloyRate===null)return factoryRate(p,at);
 return Math.max(0,p.alloyRate-(passActive(p,p.at)&&!passActive(p,at)?output(p.factories[4]):0));
}
export function minimumFurnace(target,pass){
 if(!Number.isFinite(target)||target<1)return null;
 return FURNACE.find(row=>row&&row.resistance+(pass?PASS_BONUS:0)>=target)?.level??null;
}
