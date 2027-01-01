// Synthetic officer data only. Browser QA fulfills every API request locally.
import {publicStagingAsset} from './harbor-staging-assets.mjs';
export const day='2026-12-28',week='2026-W52',previous='2026-W51';
export const crew=[
 {id:'test-officer',name:'Test Kapitän',rank:'R4',status:'active'},
 {id:'test-north',name:'Test Nordlicht',rank:'R3',status:'active'},
 {id:'test-wave',name:'Test Wellenreiter',rank:'R3',status:'active'},
 {id:'test-east',name:'Test Ostwind',rank:'R2',status:'active'},
 {id:'test-former',name:'Test Ehemalig',rank:'R1',status:'former'},
 {id:'test-owner',name:'Test Eigentümer',rank:'R5',status:'active'}
];
const active=crew.filter(m=>m.status==='active');
const revision='a'.repeat(64);
const midnight='2026-12-27T02:00:00Z';
const makeDays=(period,n)=>Array.from({length:6},(_,weekday)=>{
 const known=n!==3||weekday>0;
 return {week:period,weekday,points:known?n===1&&weekday===0?0:4500000+n*150000:null,
  verified:known,quality:known?'observed':'missing'};
});
const match=(period,delta)=>({
 week:period,state:'final',threshold:3600000,priority:1,failedDays:1,unknownDays:1,perfect:3,
 dayTotals:Array.from({length:6},(_,weekday)=>({weekday,passed:weekday?5:3,failed:weekday?0:1,unknown:weekday?0:1})),
 members:active.map((row,n)=>({...row,failed:n===1?1:0,met:n===1||n===3?5:6,unknown:n===3?1:0,
  days:makeDays(period,n).map(d=>({...d,points:d.points?d.points+delta:d.points}))}))
});
const gifts=(period,delta)=>({
 week:period,snapshot_id:period==='2026-W52'?'profile-current':'profile-prior',captured_at:period===week?midnight:'2026-12-20T02:00:00Z',
 is_complete:true,active:5,verified:4,met:3,below:1,unknown:1,
 members:active.map((row,n)=>({...row,status:n===1?'below':n===3?'unknown':'met',
  points:n===3?null:n===1?delta:28000+delta,difference:n===3?null:n===1?delta-20000:8000+delta,
  delta:n===3||period!==week?null:-1000,previous_week:period===week?previous:null}))
});
const trip=(date,slot,n,status='completed')=>({date,slot,status,member_id:crew[n].id,driver:crew[n].name,linked:true,revision:1,source:'officer'});
export function fixtures(role='R4'){
 const history=[trip(day,1,0,'assigned'),trip(day,2,2,'assigned'),trip('2026-12-27',1,1),trip('2026-12-27',2,2)];
 const vip_passengers=[1,2].map(slot=>({ride_date:'2026-12-27',slot,vip_status:'selected',vip_member_id:crew[slot===1?2:1].id,vip_name:crew[slot===1?2:1].name,vip_revision:1}));
 const weeks=[match(week,0),match(previous,10000)];
 const donations=[gifts(week,0),gifts(previous,1000)];
 const members=crew.map((row,i)=>({...row,power:i===3?null:9500000+i,kills:i===3?null:9000+i}));
 const historyFor=(row,n)=>({
  member:row,
  events:[{event:'joined',previous:'none',current:row.rank,recorded_at:'2026-10-12'}],
  stats:donations.map(data=>({week:data.week,snapshot_id:data.snapshot_id,captured_at:data.captured_at,
    metric:'donations_weekly',quality:'observed',value:data.members.find(x=>x.id===row.id)?.points??null})),
  weeks:weeks.map(w=>({week:w.week,state:'final',verified_days:n===3?5:6,verified_goal_days:n===3||n===1?5:6})),
  days:weeks.flatMap(w=>w.members.find(x=>x.id===row.id)?.days||[]),
  rides:history.filter(x=>x.slot===1&&x.member_id===row.id),vip_rides:vip_passengers.filter(x=>x.slot===1&&x.vip_member_id===row.id),
  dice_wins:[],achievements:[]
 });
 const tasks=[{id:'test-task',title:'Test Übergabe',status:'open',assignee_id:crew[0].id,due_date:day,priority:'high'}];
 const events=[{id:'test-event',event_type:'marshall_guard',event_date:day,outcome:'scheduled',lead_id:crew[0].id}];
 const ops={tasks,absences:[],members,events,warnings:[]};
 const appointments=[{date:day,type:'R4',entry:history[0]},{date:'2026-12-29',type:'R4',entry:null}];
 return {
  'native-login':{role,name:crew[0].name,member_id:crew[0].id,token:'synthetic-only'},
  'native-logout':{ok:true},overview:{active:active.length,reviews:1},operations:ops,
  'train-manager':{today:day,counts:{completed:2,assigned:2},train_slots:2,vip_slots:2,members,
   history,vip_passengers,train_identities:members.map((m,i)=>({...m,aliases:i===1?[{alias:'Test Polar',verified:true}]:[]})),calendar:appointments},
  'train-dice':[],'train-rotation':null,
  'officer-alerts':{vs:{week,confirmed_repeated_low:0},donations:{week,confirmed_below:1}},
  'vs-intelligence':{weeks,policy:{}},'donations-intelligence':{minimum:20000,weeks:donations},
  'member-registry':{members:members.map(m=>({...m,lifecycle:m.status,revision,blacklisted:false})),counts:{active:active.length,former:1,blacklisted:0}},
  members,...Object.fromEntries(members.flatMap((m,i)=>[['member/'+m.id,historyFor(m,i)],['member/'+m.id+'/aliases',[]]])),
  'membership-watch':{candidates:[]},'archive-eligibility':{members:[]},
  'identity-options':members,'reviews/pending':{items:[],total_pending:0},
  reviews:[{id:'test-case',source_name:'Test Prüfbild',metric:'Mon',category:'vs_uncertain',kind:'vs_day',source_batch:'vs/'+week,status:'open'}],
  session:{authenticated:true,role,reviewWritesEnabled:false},'profile-captures':[],
  'capture-publication-review':{total_pending:0,member_options:[],items:[]},
  'capture-publication-review/decisions':{items:[]},
  activity:[{action:'rank_update',actor:'Test Kapitän',at:midnight}],
  'data-quality':{sources:{vs:{week,state:'final'},profile:{week,captured_at:midnight,is_complete:0}},items:[],weeks:[],
    coverage:{open_reviews:1,unverified_aliases:0,unmatched_lw:0,pending_protocol:0,generic_protocol:0,incomplete_days:[{weekday:0,n:1}]},
    anomalies:[{member_id:'test-north',metric:'power',previous_value:0,current_value:150,absolute_change:150,percent_change:null}],registry_conflicts:[]},
  'alliance-trends':{weeks:[]},readiness:{batches:[]},'event-insights':{events:[],items:[]},
  'duel-league':{matches:[],snapshots:[]},'opponent-intelligence':{can_register_opponent:true,matches:[{id:'test-duel',iso_week:week,alliance_tag:'XYZ'}],snapshots:[]},
  'officer-access':{accounts:[{id:'test-account',ingame_name:crew[0].name,role,enabled:true,member_id:crew[0].id},
   {id:'test-owner-account',ingame_name:crew[5].name,role:'R5',enabled:true,is_site_owner:true,member_id:crew[5].id}]},
  'alliance-requirements':{revision:7,updated_at:midnight,vs_daily_minimum:3600000,donation_weekly_minimum:20000,
    min_active_vs_days:5,low_vs_day_warning_count:2,shield_reminder_saturday:true},
  diplomacy:[], 'alliance-analysis':{snapshots:[],requests:[]},'lw-import':{batches:[]}
 };
}

export async function mockedOfficer(page,base,{role='R4',lang='de',theme='dark',overrides={},readOnly=false,trainSheet,entry='#admin'}={}){
 const responses={...fixtures(role),...overrides};
 const calls=[],errors=[],misses=[];
 page.setDefaultTimeout(7500);
 page.on('pageerror',err=>errors.push(err.message));
 page.on('console',message=>{if(message.type()==='error')errors.push(message.text().slice(0,100));});
 await page.addInitScript(({lang,theme})=>{
  localStorage.setItem('rzsn-language',JSON.stringify(lang));
  localStorage.setItem('rzsn-theme',JSON.stringify(theme));
 },{lang,theme});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(trainSheet&&url.origin==='https://docs.google.com'&&req.method()==='GET')return trainSheet(route);
  if(url.pathname.startsWith('/api/')){
   const path=url.pathname.slice(5);
   calls.push([req.method(),path,url.search]);
   if(req.method()==='OPTIONS')return route.fulfill({status:204});
   if(readOnly&&req.method()!=='GET'&&!(req.method()==='POST'&&['native-login','native-logout'].includes(path))){
    return route.fulfill({status:403,json:{ok:false,error:'read_only'}});
   }
   if(!Object.hasOwn(responses,path))misses.push(path);
   const payload=responses[path];
   if(typeof payload==='function')return route.fulfill(await payload(req,url));
   return route.fulfill({json:payload===undefined?{}:payload});
  }
  if(url.origin===new URL(base).origin&&req.method()==='GET'){
   // Exclude the historical, published dice roster from synthetic UI captures.
   if(url.pathname==='/assets/dice-winners.js'){
    const response=await route.fetch();
    const body=(await response.text()).replace(/export const HISTORY=\[[\s\S]*?\]\.map\(/,'export const HISTORY=[].map(');
    return route.fulfill({response,body});
   }
   return publicStagingAsset(route);
  }
  errors.push('Unmocked remote '+url.hostname);return route.abort();
 });
 await page.goto(base+entry,{waitUntil:'domcontentloaded'});
 await page.fill('#native-officer-login input','synthetic-only');
 await page.click('#native-officer-login button');
 await page.waitForSelector(entry.startsWith('#admin-train')?'.td-board':'.oc-dashboard');
 return {calls,errors,misses};
}
