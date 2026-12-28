import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {OFFICER_PANELS,OFFICER_AREAS,officerArea,officerNavigation,officerHub,localAreas} from '../assets/officer-navigation.js';
import {OFFICER_LANGUAGES} from '../assets/native-admin-i18n.js';
import {OFFICER_ROWS,officerCopy} from '../assets/officer-copy.js';
import {officerStatus,asCount} from '../assets/officer-data-status.js';
import {searchRecords,searchOfficer,createOfficerIndex} from '../assets/officer-search.js';
import {officerPriorities,officerPlan} from '../assets/officer-cockpit.js';
import {initNativeAdmin,renderNativeAdmin,clearOfficer} from '../assets/native-admin.js';

test('Every existing function belongs to one of six officer areas, with seven real report destinations',()=>{
 const panels=Object.values(OFFICER_AREAS).flat();
 assert.equal(new Set(panels).size,panels.length);
 assert.equal(OFFICER_PANELS.length,panels.length+4);
 const document=new JSDOM('').window.document;
 for(const panel of OFFICER_PANELS){
  document.body.innerHTML=officerNavigation(panel,'en',false);
  assert.equal(document.querySelectorAll('.native-primary-tab').length,7);
  assert.equal(document.querySelector('.native-primary-tab[aria-current]').dataset.officerTab,officerArea(panel));
 }
 for(const area of localAreas){
  document.body.innerHTML=officerHub(area,'en');
  for(const tab of document.querySelectorAll('button')){
   assert.ok(OFFICER_PANELS.includes(tab.dataset.officerTab));
   assert.ok(tab.textContent.trim());
  }
 }
 document.body.innerHTML=officerHub('reports','de');
 assert.equal(document.querySelectorAll('.native-hub-tile').length,7);
 document.defaultView.close();
});

test('All new captions cover each of the fifteen languages',()=>{
 assert.equal(OFFICER_LANGUAGES.length,15);
 for(const [key,row] of Object.entries(OFFICER_ROWS)){
  assert.equal(row.length,15,key);assert.ok(row.every(text=>text.trim()),key);
 }
 for(const lang of OFFICER_LANGUAGES){
  const t=officerCopy(lang);
  for(const key of OFFICER_PANELS)assert.notEqual(t(key),key,lang+' '+key);
  assert.doesNotMatch(officerNavigation('vs',lang,false),/undefined|null/);
 }
});

test('A measured zero, absence, conflicts, provisional decisions and applied corrections are separate',()=>{
 assert.equal(officerStatus(0,{confirmed:true}),'confirmed');
 assert.equal(officerStatus(null,{confirmed:true}),'missing');
 assert.equal(officerStatus(undefined,{applied:true}),'missing');
 assert.equal(officerStatus(65,{quality:'corrected',conflict:true}),'pending');
 assert.equal(officerStatus(0,{quality:'verified_pending_application'}),'pending');
 assert.equal(officerStatus(0,{applied:true}),'corrected');
 assert.equal(officerStatus(0,{denied:true}),'unavailable');
 assert.deepEqual([0,5,-1,'',false,undefined,null].map(asCount),[0,5,null,null,null,null,null]);
});

const day='2026-12-28';
const members=[{id:'m1',name:'Test Sonne',rank:'R4',status:'active'},{id:'m2',name:'Test Meer',rank:'R3',status:'former'}];
const trains={today:day,history:[{date:day,slot:1,driver:'A'},{date:day,slot:2,driver:'B'}],
 train_identities:[{...members[0],aliases:[{alias:'Kapitän',verified:true},{alias:'Vorschlag'},{alias:'Gescheitert',verified:false}]}],
 vip_passengers:[{ride_date:day,slot:1,vip_name:'Alpha'},{ride_date:day,slot:2,vip_name:'Beta'}],
 calendar:[{date:day}],counts:{}};
const ops={members,absences:[],tasks:[{id:'T',title:'Teamtermin',status:'open',assignee_id:'m1',due_date:day},
 {id:'T2',title:'Entwurf',status:'done',assignee_id:'m1',due_date:day}]};

test('Only verified aliases, current tasks, real weeks, both ride slots and open cases are discoverable',()=>{
 const rows=searchRecords({members,trains,ops,vs:{weeks:[{week:'2026-W52'}]},donations:{weeks:[{week:'2026-W53'}]},
  reviews:[{id:'R',source_name:'Fotofall'},{id:'R2',source_name:'Altfoto',status:'resolved'}],
  opponents:{matches:[{id:'O',iso_week:'2026-W51',alliance_tag:'XYZ'}]}});
 const find=term=>searchOfficer(rows,term)[0]?.action;
 assert.equal(find('Test Sonne').member,'m1');
 assert.equal(find('kapitan').member,'m1');
 assert.equal(find('Test Meer').member,'m2');
 for(const term of ['Vorschlag','Gescheitert','Altfoto','Entwurf'])assert.equal(find(term),undefined);
 assert.deepEqual(find('KW 52'),{panel:'vs',week:'2026-W52'});
 assert.equal(find('Spenden KW53').week,'2026-W53');
 assert.equal(find('XYZ').week,'2026-W51');
 assert.equal(find('Teamtermin').record,'T');assert.equal(find('Fotofall').review,'R');
 assert.equal(find('Drohne').metric,'drone');assert.equal(find('VIP').jump,'vip');
 assert.deepEqual(searchOfficer(rows,day).map(r=>r.action.slot||r.action.record),[1,2,'T']);
 assert.equal(find('VIP Beta').slot,2);
 assert.equal(find('Zug').panel,'train');
});

test('Delayed discovery uses one GET per missing collection, no typed query or per-person lookup',async()=>{
 const paths=[];
 const index=createOfficerIndex(async path=>{
  paths.push(path);
  if(path.includes('opponent'))return {matches:[]};
  if(path.includes('intelligence'))return {weeks:[]};
  return [];
 },()=>({ops,trains}),()=>assert.fail('unexpected expiry'));
 await Promise.all([index.load('Privat'),index.load('Private')]);
 assert.deepEqual(paths.sort(),['/api/members','/api/opponent-intelligence','/api/reviews?status=open']);
 await index.load('2026-W50');
 assert.equal(paths.length,5);assert.ok(paths.every(path=>!path.includes('2026')&&!path.includes('Privat')));
 await index.load('KW 51');assert.equal(paths.length,5);
});

test('Partial discovery retries a failed collection and handles 401 without leaking the previous session',async()=>{
 let status=403,expired=0;
 const index=createOfficerIndex(async()=>{if(status)throw Object.assign(Error(),{status});return {matches:[]};},
  ()=>({ops,trains,members,reviews:[]}),()=>expired++);
 assert.equal(await index.load('Alpha'),true);assert.equal(expired,0);
 status=401;assert.equal(await index.load('Alpha'),true);assert.equal(expired,1);
 status=0;assert.equal(await index.load('Alpha'),false);
});

test('First three priorities favor a real ride issue, assigned work and review, with no count fabricated',()=>{
 const plan=officerPlan(ops,{member_id:'m1'},day);
 const alerts={vs:{confirmed_repeated_low:2,week:'2026-W52'},donations:{confirmed_below:1}};
 const rows=officerPriorities({day,plan,summary:{reviews:3},alerts,rides:[{issue:'away',slot:2}]});
 assert.deepEqual(rows.map(row=>row.key),['train-today','tasks-open','review-open']);
 assert.equal(rows[0].slot,2);assert.equal(rows[1].record,'T');
 assert.deepEqual(officerPriorities({day,plan:{tasks:[],conflicts:[]},summary:{reviews:null}}),[]);
 assert.deepEqual(officerPriorities({day,plan,alerts}).map(row=>row.key),['tasks-open','vs-open','donations-open']);
});

test('Search → player → Back restores focus and query. Logout removes private results, including on Forward',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const win=dom.window,mount=win.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const original={fetch:globalThis.fetch,window:globalThis.window};
 globalThis.window=win;win.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();Object.assign(globalThis,original);win.close();});
 const requests=[];
 globalThis.fetch=async (url,options)=>{
  const path=new URL(url).pathname.slice(5);
  requests.push([options.method,path]);
  const values={'native-login':{role:'R4',member_id:'m1',name:'Test Officer',token:'mock'},
   'train-manager':trains,operations:ops,overview:{active:1,reviews:0},
   'officer-alerts':{vs:{confirmed_repeated_low:0},donations:{confirmed_below:0}},
   'opponent-intelligence':{matches:[]},members,'member/m1':{member:members[0],weeks:[],stats:[]}};
  return Response.json(values[path]??{});
 };
 const until=async fn=>{for(let i=0;i<120&&!fn();i++)await new Promise(r=>setTimeout(r,10));assert.ok(fn());};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='mock';q('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.oc-dashboard'));
 q('#oc-query').value='Kapitän';q('#oc-query').dispatchEvent(new win.Event('input',{bubbles:true}));
 q('[data-oc-result]').click();await until(()=>q('.native-profile'));
 assert.equal(q('.native-profile h3').textContent,members[0].name);
 assert.equal(win.location.hash,'#admin');assert.doesNotMatch(JSON.stringify(win.history.state),/Kapitän|m1|Sonne/);
 win.history.back();await until(()=>q('.oc-dashboard')&&q('[data-oc-result]'));
 assert.equal(q('#oc-query').value,'Kapitän');assert.equal(win.document.activeElement,q('[data-oc-result]'));
 assert.equal(win.localStorage.length,0);assert.equal(win.sessionStorage.length,0);
 q('[data-officer-logout]').click();await until(()=>q('#native-officer-login'));
 win.history.forward();await new Promise(r=>setTimeout(r,50));
 assert.equal(q('.oc-workspace'),null);assert.doesNotMatch(mount.textContent,/Kapitän|Test Sonne/);
 assert.deepEqual(requests.filter(([verb])=>verb==='POST').map(x=>x[1]),['native-login','native-logout']);
});

test('Member ride counts retain both slots on a date and exclude unrelated and cancelled rows',async()=>{
 const {memberRides,profileMeasures}=await import('../assets/officer-details.js');
 const roster={history:[{date:day,slot:1,status:'completed',member_id:'m1'},{date:day,slot:2,status:'assigned',member_id:'m1',assignment_status:'completed'}],
  vip_passengers:[{ride_date:day,slot:1,vip_member_id:'m1'},{ride_date:day,slot:2,vip_member_id:'m1'},
   {ride_date:'2026-12-27',vip_member_id:'m2'}]};
 const p={rides:[roster.history[0]],vip_rides:[{ride_date:day},{ride_date:'2026-12-27'}]};
 const trips=memberRides(p,roster,'m1');
 assert.deepEqual(trips.vipRides.map(v=>v.slot),[1,2]);
 assert.deepEqual(profileMeasures(p,trips,day).map(x=>x.value),[null,null,1,2],'an assignment is not proof of a completed ride');
 assert.equal(profileMeasures(p,trips,day)[2].items.length,2,'retain the assigned ride in details');
 assert.deepEqual(profileMeasures({},memberRides({},null,'m1'),day).map(x=>x.value),[null,null,null,null]);
});

test('Personal measurements honor the non-final Saturday cutoff, unknown values and corrected 0',async()=>{
 const {memberRides,profileMeasures}=await import('../assets/officer-details.js');
 const week='2026-W52';
 const person={weeks:[{week,state:'final',in_game_final:false}],days:Array.from({length:6},(_,weekday)=>({week,weekday,points:0,quality:'observed'})),
  stats:[{week,metric:'donations_weekly',quality:'corrected',value:0}]};
 const rows=()=>profileMeasures(person,memberRides(person,null,'m'),day);
 assert.equal(rows()[0].provisional,true);
 assert.equal(rows()[0].value,0);
 assert.equal(rows()[1].status,'corrected');
 person.days.push({...person.days[0]});
 assert.equal(rows()[0].status,'pending');
 person.stats[0].value=null;assert.equal(rows()[1].status,'missing');
});

test('Donation history only compares the same ID in two comparable snapshots and never counts a missing measurement as zero',async()=>{
 const {donationMeasure,canCompare,profileMeasures,memberRides}=await import('../assets/officer-details.js');
 const {fixtures}=await import('./officer-fixtures.mjs');
 const data=fixtures();
 const weeks=data['donations-intelligence'].weeks;
 const row=donationMeasure(weeks,'test-north','2026-W52');
 assert.deepEqual(row.items.map(x=>x.value),[0,1000]);
 assert.equal(canCompare(row.items[0],row.items[1],'donations'),true);
 assert.equal(canCompare({...row.items[0],delta:null},row.items[1],'donations'),false);
 assert.equal(donationMeasure(weeks,'test-east','2026-W52').items[0].status,'missing');
 const p=data['member/test-north'];
 const series=()=>profileMeasures(p,memberRides(p,null,p.member.id),day)[1].items;
 assert.ok(canCompare(...series(),'donations'));
 p.stats[1].captured_at='2026-12-10T02:00:00Z';
 assert.equal(canCompare(...series(),'donations'),false);
 weeks[0].members.push({...weeks[0].members[1]});
 const duplicate=donationMeasure(weeks,'test-north','2026-W52').items[0];
 assert.equal(duplicate.status,'pending');assert.equal(duplicate.value,null);
});
test('Donation reports represent absent counts and an explicitly disabled goal independently',async()=>{
 const {donationReportText}=await import('../assets/officer-reports.js');
 assert.match(donationReportText({week:'2026-W53'},{minimum:0}),/Wochenziel: 0 .*Ziel erreicht: —\/—/);
 assert.match(donationReportText({week:'2026-W53',met:0,verified:0},{minimum:null}),/Wochenziel: — .*Ziel erreicht: 0\/0/);
});

test('Ride details keep saved occupants, assignments, draft suggestions and VIP write paths separate',async()=>{
 const {rideDetail}=await import('../assets/officer-details.js');
 const rows=[1,2].map(slot=>({date:day,slot,member_id:'d'+slot,driver:'D'+slot,status:'assigned',assignment_status:'completed'}));
 const passengers=[1,2].map(slot=>({ride_date:day,slot,vip_status:'selected',vip_member_id:'v'+slot,vip_name:'V'+slot}));
 const trains={today:day,history:rows,train_slots:2,vip_slots:2,vip_passengers:passengers,members:[{id:'d2'}]};
 const options={lang:'en',esc:String,tracked:()=>true,absent:id=>id==='d2'};
 const sheet={today:day,model:{upcoming:[{date:day,slots:[{}, {expected:{name:'Suggestion'}}]}]}};
 const detail=()=>rideDetail(trains,sheet,{date:day,slot:2},options).body;
 assert.match(detail(),/data-native-member="d2"/);assert.match(detail(),/data-native-member="v2"/);
 assert.doesNotMatch(detail(),/data-native-member="[dv]1"|Completed/);
 assert.match(detail(),/Assigned/);assert.match(detail(),/Suggestion/);
 assert.match(detail(),/data-oc-vip-editor="2"/);
 sheet.stale=true;rows[1].linked=false;
 assert.doesNotMatch(detail(),/data-oc-vip-editor|data-native-vip-date|data-native-member="d2"/);
 assert.match(detail(),/data-oc-driver="2"/);
 const missing=rideDetail(trains,sheet,{date:'2025-01-02',slot:1},options);
 assert.doesNotMatch(missing.body,/<button/);
});
