import {BASE,FACTORY,FURNACE,DIG,elite} from './resistance-data.js';
import {BASES,actualRate,output,passActive,resistanceAt,minimumFurnace} from './resistance-profile.js';

export const HOUR=3600000,DAY=24*HOUR;
const MAX_TIME=Date.UTC(2100,0,1);
function passHours(p,from){
 if(!passActive(p,from))return 0;
 return p.renew||p.passEnd===null?24:Math.min(24,(p.passEnd-from)/HOUR);
}
export function dailyOutput(p,from){
 const hours=passHours(p,from);
 return actualRate(p,from)*hours+actualRate(p,from+DAY)*(24-hours);
}
const factory=job=>/^f[0-4]$/.test(job);
export const tableFor=job=>factory(job)?FACTORY:job==='furnace'?FURNACE:BASE;
export const current=(p,job)=>factory(job)?p.factories[+job[1]]:job==='furnace'?p.furnace:p.bases[BASES.indexOf(job)];
export const discounted=(amount,percent)=>Math.round(amount*(100-(percent??0))/100);
export function cost(p,job,level){
 const row=tableFor(job)[level];
 if(!row)return null;
 const custom=job===p.custom&&level===(p.customLevel??(current(p,job)+1));
 const charge=key=>!row[key]?0:custom&&p[key==='coal'?'customCoal':'customAlloy']!==null?
  p[key==='coal'?'customCoal':'customAlloy']:discounted(row[key],p.discount);
 return {job,level,coal:charge('coal'),alloy:charge('alloy'),duration:p.instant?0:row.seconds*1000};
}
export function nextCost(p,job){
 const lv=current(p,job);
 if(lv==null||lv===30)return null;
 const bill=cost(p,job,lv+1);
 if(p.paid===job)return {...bill,coal:0,alloy:0,paid:true,duration:p.minutes===null?null:p.minutes*60000};
 return bill;
}
export function deficit(required,stock){
 return !required?0:stock===null?null:Math.max(0,required-stock);
}
export function waitMs(need,rate){
 if(need===null)return null;
 if(need<=0)return 0;
 return rate>0?Math.ceil(need*HOUR/rate):null;
}
export function immediate(p,job){
 const bill=nextCost(p,job);
 if(!bill)return null;
 const coal=deficit(bill.coal,p.coal),alloy=deficit(bill.alloy,p.alloy);
 const ct=waitMs(coal,(p.coalRate||0)-(p.coalUse||0)),tt=waitMs(alloy,actualRate(p,p.at));
 const wait=ct===null||tt===null?null:Math.max(ct,tt);
 const bottleneck=coal===null||alloy===null?'unknown':!coal&&!alloy?'':(ct??Infinity)===(tt??Infinity)?'both':(ct??Infinity)>(tt??Infinity)?'coal':'alloy';
 return {...bill,missingCoal:coal,missingAlloy:alloy,wait,bottleneck};
}
export function canBuild(p,job,at){
 if(job==='furnace')return p.furnace!==null&&p.furnace<30;
 if(factory(job)){
  const i=+job[1];
  return p.factories[i]<30&&(i===4?passActive(p,at):!i||p.factories[i-1]>=15);
 }
 return BASES.includes(job)&&p.furnace===30&&current(p,job)<30;
}
export function goalReached(p,s){
 if(p.target==='vr')return p.goalVR!==null&&s.resistance!==null&&s.resistance>=p.goalVR;
 if(BASES.includes(p.target))return s.furnace===30&&s.bases[BASES.indexOf(p.target)]>=(p.goalBase??1);
 return p.furnace!==null&&s.furnace>=(p.goal??Math.min(30,p.furnace+1));
}
function jobsFor(p,state,model,time,asOf){
 const jobs=[];
 if(model!=='A'){
  for(let i=0;i<5;i++){
   const job='f'+i;
   if(p.targets[i]<=state.factories[i]||!canBuild({...p,...state},job,time))continue;
   const bill=cost(p,job,state.factories[i]+1);
   if(i===4&&!passActive(p,Math.max(time,asOf)+bill.duration))continue;
   jobs.push(bill);
  }
  jobs.sort((a,b)=>a.coal-b.coal||a.job.localeCompare(b.job));
 }
 if(state.furnace!==null&&state.furnace<30)jobs.push(cost(p,'furnace',state.furnace+1));
 else if(BASES.includes(p.target)&&state.furnace===30){
  const level=current(state,p.target);
  if(level<(p.goalBase??1))jobs.push(cost(p,p.target,level+1));
 }
 return jobs;
}

// Time advances from one saved resource observation. Never write the simulated state
// back into that observation. All builds use one slot. Pass loss and income still
// take effect during construction. A started upgrade has already been paid for.
export function forecast(p,model='A',asOf=p.at){
 let time=p.at,alloy=p.alloy,coal=p.coal,rate=actualRate(p,time);
 let coalRate=(p.coalRate??0)-(p.coalUse??0),hadPass=passActive(p,time);
 const trace=[],receipts=[],used=new Set(p.claimed);
 const state={furnace:p.furnace,factories:p.factories.slice(),bases:p.bases.slice()};
 const events=p.events.map((e,index)=>({...e,index})).filter(e=>e.at>p.at&&(model==='C'||model==='B'&&e.kind==='mine')).sort((a,b)=>a.at-b.at);
 const daily=model==='C'&&(p.dailyCoal||p.dailyAlloy);
 let nextDay=daily?time+DAY:Infinity;
 let building=p.paid?nextCost(p,p.paid):null;
 let reason='';
 if(p.paid&&(!building||building.duration===null||!canBuild(p,p.paid,time)))reason='invalidBuild';
 if(building)building={...building,start:time,finish:time+building.duration};
 // A historical pass can produce resources up to its actual expiry. It cannot
 // satisfy a resistance goal at the time the member returns to the planner.
 const read=()=>({at:time,coal,alloy,rate,coalRate,resistance:resistanceAt(p,Math.max(time,asOf),state.furnace),
   furnace:state.furnace,factories:state.factories.slice(),bases:state.bases.slice()});
 const initial=read();
 const credit=(c,a)=>{
  if(coal!==null)coal+=c||0;
  if(alloy!==null)alloy+=a||0;
 };
 function receive(){
  for(const event of events){
   if(event.at>time||event.taken)continue;
   if(event.kind==='firstKill'){
    const e=elite(event.level);
    if(!e||used.has(e.level))continue;
    // Unverified future kills never finance the level that enables them.
    const vr=resistanceAt(p,time,state.furnace);
    if(vr===null||vr<e.required)continue;
    used.add(e.level);credit(e.coal,e.alloy);
   }else if(event.kind==='mine'){
    if(!DIG[event.level])continue;
    coalRate+=DIG[event.level].output;
   }else credit(event.coal,event.alloy);
   event.taken=true;
   receipts.push({index:event.index,kind:event.kind,level:event.level,at:time});
  }
 }
 function advance(to){
  if(coal!==null)coal=Math.max(0,coal+(to-time)*coalRate/HOUR);
  if(alloy!==null)alloy+=(to-time)*rate/HOUR;
  time=to;
  if(hadPass&&!passActive(p,time)){
   rate=Math.max(0,rate-output(state.factories[4]));
   hadPass=false;
  }
  if(time===nextDay){credit(p.dailyCoal,p.dailyAlloy);nextDay+=DAY}
 }
 function complete(){
  const {job,level}=building;
  if(factory(job)){
   const i=+job[1];
   if(i!==4||passActive(p,time))rate+=output(level)-output(state.factories[i]);
   state.factories[i]=level;
  }else if(job==='furnace')state.furnace=level;
  else state.bases[BASES.indexOf(job)]=level;
  trace.push({...read(),bill:building});
  building=null;
 }
 // Ignore daily deposits that can never unblock a pending bill. In particular,
 // daily coal alone cannot make up a missing alloy reading or zero alloy income.
 function feasible(bill){
  if(bill.alloy&&(alloy===null||bill.alloy>alloy&&!rate&&!(daily&&p.dailyAlloy)))return false;
  if(!bill.coal)return true;
  if(coal===null)return false;
  if(coal>=bill.coal||coalRate>0)return true;
  if(!daily||!p.dailyCoal)return false;
  return p.dailyCoal+24*coalRate>0||p.dailyCoal+Math.max(0,coal+(nextDay-time)*coalRate/HOUR)>=bill.coal;
 }
 let iterations=0;
 while(!reason&&iterations++<20000){
  if(building?.finish===time)complete();
  receive();
  const picks=building?[]:jobsFor(p,state,model,time,asOf);
  if(!building&&!picks.length)break;
  const passEnd=hadPass&&!p.renew&&p.passEnd>time?p.passEnd:Infinity;
  const pending=events.find(e=>e.at>time)?.at??Infinity;
  if(!building&&pending===Infinity&&!picks.some(feasible)){reason='noRate';break}
  let next=Math.min(building?.finish??Infinity,pending,passEnd,nextDay);
  for(const bill of picks){
   const wc=waitMs(deficit(bill.coal,coal),coalRate),wa=waitMs(deficit(bill.alloy,alloy),rate);
   if(wc===null||wa===null)continue;
   const wait=Math.max(wc,wa);
   if(wait){
    // A declining coal stock cannot be relied on after another resource catches up.
    if(!bill.coal||coal+coalRate*wait/HOUR>=bill.coal-1e-6)next=Math.min(next,time+wait);
    continue;
   }
   if(coal!==null)coal-=bill.coal;
   if(alloy!==null)alloy-=bill.alloy;
   building={...bill,start:time,finish:time+bill.duration};
   next=building.finish===time?time:Math.min(next,building.finish);
   break;
  }
  if(!Number.isFinite(next)||next>MAX_TIME){reason='noRate';break}
  if(next>time)advance(next);
 }
 if(iterations>=20000)reason='horizon';
 const steps=[initial,...trace.filter(s=>s.bill.job==='furnace')];
 const target=[initial,...trace].find(s=>goalReached(p,s))??null;
 return {model,asOf,initial,trace,steps,receipts,target,reason:target?'':reason||'unknown'};
}
export function comparePlans(p,asOf=p.at){
 return ['A','B','C'].map(model=>forecast(p,model,asOf));
}
// Sum direct goal costs at the saved reading. Side projects count only when
// actually scheduled before the selected target in this model.
export function goalBudget(p,simulation){
 const base=BASES.includes(p.target);
 const goal=p.target==='vr'?simulation.target?.furnace??minimumFurnace(p.goalVR,passActive(p,simulation.asOf)):
  base?30:p.goal??Math.min(30,p.furnace+1);
 if(goal===null||p.furnace===null)return null;
 const bills=[];
 function levels(job,end){
  const level=current(p,job);
  for(let n=level+1;n<=end;n++)if(!(job===p.paid&&n===level+1))bills.push(cost(p,job,n));
 }
 if(simulation.target!==simulation.initial){
  levels('furnace',goal);
  if(base)levels(p.target,p.goalBase??1);
  if(simulation.target){
   for(const step of simulation.trace){
    if(factory(step.bill.job))bills.push(step.bill);
    if(step===simulation.target)break;
   }
  }
 }
 const coal=bills.reduce((sum,b)=>sum+b.coal,0),alloy=bills.reduce((sum,b)=>sum+b.alloy,0);
 return {coal,alloy,missingCoal:deficit(coal,p.coal),missingAlloy:deficit(alloy,p.alloy)};
}
export function factoryChoices(p,baseline=forecast(p,'A')){
 const choices=[];
 for(let i=0;i<5;i++){
  const job='f'+i;
  if(!canBuild(p,job,baseline.asOf))continue;
  const bill=immediate(p,job);
  const unlock=i<3&&bill.level===15&&p.factories[i+1]===0;
  const targets=p.factories.slice();targets[i]++;
  const scenario=forecast({...p,targets},'B',baseline.asOf);
  const step=scenario.trace.find(s=>s.bill.job===job);
  const hours=i!==4?24:step?passHours(p,Math.max(step.at,baseline.asOf)):null;
  const gain=hours===0?0:output(bill.level)-output(bill.level-1);
  const dailyGain=hours===null?null:hours*gain;
  const saved=baseline.target&&scenario.target?baseline.target.at-scenario.target.at:null;
  choices.push({...bill,i,gain,dailyGain,unlock,at:step?.at??null,saved});
 }
 return choices.sort((a,b)=>Number(b.paid||false)-Number(a.paid||false)||
   Number(b.at!==null)-Number(a.at!==null)||Number(b.unlock)-Number(a.unlock)||
   (b.saved??-Infinity)-(a.saved??-Infinity)||a.coal-b.coal);
}
