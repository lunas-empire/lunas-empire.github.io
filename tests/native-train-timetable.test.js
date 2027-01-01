import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTrainCsv,trainSheetExportUrl,buildTrainTimetable,trainTimetableHtml,copyTrainText,rankTrainCandidates,trainIsoWeek,trainSourceFromHash,trainLinksFromHash,resolveSetupLinks,rankTrainVips,candidateReason,trainHandover,trainIdentityChoices,recommendTrainCandidates,warKillEvidence,applyWarObservation,validWarObservations} from '../assets/native-train-timetable.js';
const header=' ,Date,Train No. 1 (R4),Train No. 2 (R3),Notes\r\n';
const members=[
 ...Array.from({length:5},(_,i)=>({id:'o'+i,name:'Officer '+i,rank:'R4',status:'active'})),
 {id:'r5',name:'Leader',rank:'R5',status:'active'},
 {id:'m1',name:'Member A',rank:'R3',status:'active',aliases:[{alias:'Old A',verified:true}]},
 {id:'m2',name:'Member B',rank:'R3',status:'active'},
 {id:'m3',name:'Member C',rank:'R3',status:'active'},
 {id:'m4',name:'Member D',rank:'R2',status:'active'}
];
const rows=parseTrainCsv(header+[
 'Wed,2026-12-09,Officer 0,Old A,"note, with comma"',
 'Thu,2026-12-10,Officer 1,,',
 'Fri,2026-12-11,Officer 2,,',
 'Sat,2026-12-12,Officer 3,,',
 'Sun,2026-12-13,Officer 4,,',
 'Mon,2026-12-14,Leader,Leader,',
 'Tue,2026-12-15,Officer 0,,'
].join('\r\n'));
test('real header, quoted notes and two source slots are parsed',()=>{
 assert.equal(rows[0].two,'Old A');assert.equal(rows[0].notes,'note, with comma');
 assert.throws(()=>parseTrainCsv(header+'Wed,2026-12-09,A,B,\nWed,2026-12-09,A,B,'));
 assert.throws(()=>parseTrainCsv(header+'Tue,2026-12-09,A,B,'));
 assert.throws(()=>parseTrainCsv('wrong,Date,Name\n'));
});
test('Google source URL only, no arbitrary hosts or credentials',()=>{
 const url='https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42';
 assert.equal(trainSheetExportUrl(url.replace('edit?','htmlview#')),trainSheetExportUrl(url));
 assert.equal(trainSheetExportUrl(url),'https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/export?format=csv&gid=42');
 for(const bad of ['https://example.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit','https://docs.google.com.evil.example/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit','http://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit'])assert.throws(()=>trainSheetExportUrl(bad));
});
test('Monday does not advance rotation; R5 may occupy both slots',()=>{
 const m=buildTrainTimetable({rows,members,today:'2026-12-13'});
 assert.deepEqual(m.rotation.map(x=>x.id),['o0','o1','o2','o3','o4']);
 assert.equal(m.upcoming[1].slots[0].expected.id,'r5');
 assert.equal(m.upcoming[1].slots[1].member.id,'r5');
 assert.equal(m.upcoming[2].slots[0].expected.id,'o0');
 assert.equal(m.upcoming[3].slots[0].expected.id,'o1');
});
test('renamed and archived drivers keep both historical IDs independently of the current rotation',()=>{
 const renamed=members.map(m=>m.id==='m1'?{...m,name:'Renamed',status:'former'}:m);
 const plan=rows.map((r,i)=>i===0?{...r,one:'Earlier officer'}:r);
 const history=[{date:'2026-11-20',member_id:'o0',linked:true,original_name:'Earlier officer',status:'completed'}];
 const before=structuredClone({history,plan,renamed});
 for(let i=0;i<2;i++){
  const model=buildTrainTimetable({rows:plan,members:renamed,today:'2026-12-13',history});
  assert.deepEqual(model.past.find(r=>r.date==='2026-12-09').slots.map(s=>s.member.id),['o0','m1']);
  assert.equal(model.eligible.some(m=>m.id==='m1'),false);
 }
 assert.deepEqual({history,plan,renamed},before);
});
test('verified aliases, R3 only, absence and recent assignment restrictions',()=>{
 const m=buildTrainTimetable({rows,members,today:'2026-12-13',absences:[{member_id:'m2',start_date:'2026-12-13',end_date:'2026-12-13'}]});
 assert.equal(m.past.at(-1).slots[1].member.id,'m1');
 assert.deepEqual(m.eligible.map(x=>x.id),['m3']);
 assert.equal(m.past.at(-1).slots[1].identity,'linked');
 assert.equal(buildTrainTimetable({rows,members,today:'2026-12-14'}).eligible.length,0);
});
test('ambiguity, unresolved lookback or alias outage never clears candidates',()=>{
 const ambiguous=[...members,{id:'m5',name:'Old A',rank:'R3',status:'active'}];
 const m=buildTrainTimetable({rows,members:ambiguous,today:'2026-12-13'});
 assert.equal(m.past.at(-1).slots[1].identity,'ambiguous');
 assert.equal(m.eligibilityVerified,false);assert.equal(m.eligible.length,0);
 assert.equal(buildTrainTimetable({rows,members,today:'2026-12-13',aliasCoverageComplete:false}).eligible.length,0);
});
test('actual recorded completed and sheet planning never conflated; 14 days exactly allowed',()=>{
 const history=[{date:'2026-11-29',member_id:'m2',status:'completed',linked:true},{date:'2026-12-01',member_id:'m3',status:'completed',linked:true}];
 const m=buildTrainTimetable({rows,members,today:'2026-12-13',history});
 assert.equal(m.eligible.some(x=>x.id==='m2'),true);assert.equal(m.eligible.some(x=>x.id==='m3'),false);
});
test('HTML escapes source names and notes; messages contain guide details and require praise text',()=>{
 const m=buildTrainTimetable({rows:[...rows,{date:'2026-12-16',one:'<script>',two:'',notes:'<img src=x>'}],members,today:'2026-12-13'});
 const html=trainTimetableHtml({model:m,source:'" onfocus="bad'},'en');
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('does not write to the database'));
 assert.match(copyTrainText('guide'),/50,000\+/);assert.match(copyTrainText('guide'),/2 wagons/);
 assert.match(copyTrainText('guide'),/08:00.*20:00 Berlin time.*3 tickets per participant/);
 assert.match(html,/08:00.*20:00 Berlin time.*3 tickets per participant/);
 assert.equal(copyTrainText('praise','A','',''),'');
});

test('ISO weeks use the actual calendar week at year boundaries',()=>{
 assert.equal(trainIsoWeek('2027-01-01'),'2026-W53');
 assert.equal(trainIsoWeek('2027-01-04'),'2027-W01');
 assert.equal(trainIsoWeek('2026-12-13'),'2026-W50');
});
const people=Array.from({length:25},(_,i)=>({id:'rank-'+i,name:'Synthetic '+i,rank:'R3',points:10000-i,days:Array.from({length:6},(_,weekday)=>({weekday,verified:true,points:10000-i}))}));
test('Top 20 is ranked before the R3/cooldown filter; previous donation snapshot is reference only',()=>{
 const eligible=[people[2],people[19],people[20]];
 const r=rankTrainCandidates({today:'2026-12-09',eligible,donationWeeks:[{week:'2026-W49',is_complete:true,active:25,members:people}]});
 assert.equal(r.sourceWeek,'2026-W49');assert.equal(r.provisional,true);
 assert.deepEqual(r.items.map(p=>[p.id,p.rank]),[['rank-2',3],['rank-19',20]]);
 assert.equal(r.items[0].memberRank,'R3');
});
test('VS Hero requires this week and independent six-day confirmation; no invented zero or stale fallback',()=>{
 const args={today:'2026-12-13',eligible:people};
 assert.equal(rankTrainCandidates({...args,vsWeeks:[{week:'2026-W49',state:'final',members:people}]}).kind,'unavailable');
 const r=rankTrainCandidates({...args,vsWeeks:[{week:'2026-W50',state:'provisional',members:people}]});
 assert.equal(r.provisional,true);assert.equal(r.items.length,20);
 const missing=people.map((p,i)=>i===0?{...p,days:p.days.slice(0,5)}:p);
 assert.equal(rankTrainCandidates({...args,vsWeeks:[{week:'2026-W50',state:'final',members:missing}]}).kind,'unavailable');
 assert.equal(rankTrainCandidates({...args,vsWeeks:[{week:'2026-W50',state:'final',members:people,missingMembers:[{id:'unknown'}]}]}).kind,'unavailable');
});
test('Unknown or duplicate donation rankings do not produce a false top twenty',()=>{
 const data={today:'2026-12-09',eligible:people};
 for(const members of [[...people,{...people[0]}],people.map((p,i)=>i===4?{...p,points:null}:p)]){
  assert.equal(rankTrainCandidates({...data,donationWeeks:[{week:'2026-W50',is_complete:true,members}]}).kind,'unavailable');
 }
});
test('Protocol appointment evidence matches permanent IDs and never marks a slot completed',()=>{
 const logs=[
 {event:'train_leader_appointed',member_id:'o4',name:'Old officer',game_timestamp:'2026-12-13 12:34:56'},
 {event:'train_leader_appointed',member_id:'m2',name:'Different member',game_timestamp:'2026-12-13 15:00:00'},
 {event:'train_leader_appointed',member_id:null,name:'Officer 4',game_timestamp:'2026-12-13 16:00:00'},
 {event:'train_leader_appointed',member_id:'r5',name:'Leader',game_timestamp:'2026-12-14 08:00:00'}
 ];
 const m=buildTrainTimetable({rows,members,today:'2026-12-13',protocolEvents:logs,protocolAvailable:true});
 assert.deepEqual(m.upcoming[0].logs.map(p=>p.matchedSlots),[[1],[],[]]);
 assert.deepEqual(m.upcoming[1].logs[0].matchedSlots,[1,2]);
 assert.equal(m.nextOfficer.id,'o0');assert.equal(m.nextDutyDate,'2026-12-15');
 assert.equal(m.upcoming[0].slots[0].status,undefined);
 assert.ok(trainTimetableHtml({model:m}).includes('no proof of departure'));
});
test('Candidate and VIP message controls use distinct permanent IDs and prefill the next officer',()=>{
 const m=buildTrainTimetable({rows,members,today:'2026-12-10'});
 const html=trainTimetableHtml({model:m},'en');
 assert.match(html,/data-train-use-member="m2"/);
 assert.match(html,/data-train-message-vip/);
 assert.doesNotMatch(html,/data-train-use-member="o0"/);
 assert.match(html,/data-train-message-next autocomplete="off" value="Officer 2"/);
});

test('Private one-click setup is accepted only from a valid fragment with a Google sheet',()=>{
 const source='https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42';
 assert.equal(trainSourceFromHash('#admin-train?sheet='+encodeURIComponent(source)),trainSheetExportUrl(source));
 assert.equal(trainSourceFromHash('#admin-train?sheet='+encodeURIComponent('https://evil.example/')), '');
 assert.equal(trainSourceFromHash('#admin-train?sheet='+encodeURIComponent(source)+'&sheet='+encodeURIComponent(source)), '');
 assert.equal(trainSourceFromHash('#admin'), '');
});
test('Formatting matches and confirmed alias schema work; prefix matches stay suggestions',()=>{
 const people=[...members,{id:'x',name:'SyntheticName 77',rank:'R3',status:'active',aliases:[{alias:'Former X',confirmed:true}]},
 {id:'y',name:'Synthetic Other',rank:'R3',status:'active',aliases:[{alias:'Unconfirmed',confirmed:false}]}];
 const plan=[...rows,{date:'2026-12-16',one:'Officer 1',two:'Synthetic Name 77',notes:''},{date:'2026-12-17',one:'Officer 2',two:'SyntheticName',notes:''},
 {date:'2026-12-18',one:'Officer 3',two:'Former X',notes:''},{date:'2026-12-19',one:'Officer 4',two:'Unconfirmed',notes:''}];
 const model=buildTrainTimetable({rows:plan,members:people,today:'2026-12-16'});
 assert.equal(model.upcoming[0].slots[1].member.id,'x');
 assert.equal(model.upcoming[1].slots[1].member,null);
 assert.ok(model.upcoming[1].slots[1].suggestions.some(m=>m.id==='x'));
 assert.equal(model.upcoming[2].slots[1].member.id,'x');
 assert.equal(model.upcoming[3].slots[1].member,null);
 const linked=buildTrainTimetable({rows:plan,members:people,today:'2026-12-16',confirmedNames:{syntheticname:'x'}});
 assert.equal(linked.upcoming[1].slots[1].member.id,'x');
 assert.equal(linked.upcoming[1].slots[1].localOnly,true);
 assert.equal(linked.identityReviews.find(r=>r.key==='syntheticname').localId,'x');
 assert.equal(linked.dayAt('2026-12-17').slots[1].member.id,'x');
});
test('Normalization collision needs a decision; exact ID cannot be overridden by local link',()=>{
 const people=[...members,{id:'x',name:'Alpha Beta',rank:'R3',status:'active'},{id:'y',name:'AlphaBeta',rank:'R3',status:'active'}];
 const plan=[...rows,{date:'2026-12-16',one:'Officer 1',two:'Alpha-Beta',notes:''},{date:'2026-12-17',one:'Officer 2',two:'AlphaBeta',notes:''}];
 const open=buildTrainTimetable({rows:plan,members:people,today:'2026-12-16'});
 assert.equal(open.upcoming[0].slots[1].identity,'ambiguous');
 const confirmed=buildTrainTimetable({rows:plan,members:people,today:'2026-12-16',confirmedNames:{'alpha-beta':'x',alphabeta:'x'}});
 assert.equal(confirmed.upcoming[0].slots[1].member.id,'x');
 assert.equal(confirmed.upcoming[1].slots[1].member.id,'y');
});
test('Two separate VIP selectors, daily task count, direct sheet link and private connection settings',()=>{
 const model=buildTrainTimetable({rows,members,today:'2026-12-13'});
 const html=trainTimetableHtml({model,checked:new Set([0,2]),source:'https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42'},'en');
 assert.match(html,/data-train-message-vip="1"/);
 assert.match(html,/data-train-message-vip="2"/);
 assert.match(html,/data-train-duty-count>2 \/ 6/);
 assert.match(html,/Open spreadsheet/);
 assert.match(html,/Connection saved on this device/);
 assert.doesNotMatch(html,/native-duty-source-settings" open/);
});
import {JSDOM} from 'jsdom';
import {ALLIANCE_CONFIG} from '../assets/config.js';
import {initNativeAdmin,renderNativeAdmin,clearOfficer,openNativeTrain} from '../assets/native-admin.js';
test('Authenticated setup is read-only; explicit alias confirmation handles conflict and independently verifies registry',async t=>{
 const source='https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42';
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin-train?sheet='+encodeURIComponent(source)});
 const previousWindow=globalThis.window,previousFetch=globalThis.fetch,previousForm=globalThis.FormData;
 globalThis.window=dom.window;globalThis.FormData=dom.window.FormData;
 dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{ALLIANCE_CONFIG.trainRegistryWriteEnabled=false;clearOfficer();globalThis.window=previousWindow;globalThis.fetch=previousFetch;globalThis.FormData=previousForm;dom.window.close()});
 const calls=[];
 const registry=members.map(m=>({...m,aliases:[...(m.aliases||[])]}));
 let rejectAlias=true,omitAlias=true,today='2026-12-13';
 globalThis.fetch=async (url,options={})=>{
  const u=new URL(url);calls.push({path:u.pathname,host:u.hostname,method:options.method||'GET'});
  if(u.hostname==='docs.google.com')return new Response(header+['Wed,2026-12-09,Officer 0,Old A,','Thu,2026-12-10,Officer 1,Sheet B,','Fri,2026-12-11,Officer 2,,','Sat,2026-12-12,Officer 3,,','Sun,2026-12-13,Officer 4,Member B,','Mon,2026-12-14,Leader,Leader,','Tue,2026-12-15,Officer 0,,'].join('\r\n'),{headers:{'Content-Type':'text/csv'}});
  if(u.pathname==='/api/native-login')return Response.json({token:'test-token',name:'Synthetic R4',role:'R4',siteOwner:true});
  if(u.pathname==='/api/train-manager')return Response.json({today,history:[],calendar:[],counts:{},members:registry,absences:[],vip_passengers:[{ride_date:'2026-12-09',vip_member_id:'m1',vip_status:'selected'}]});
  if(u.pathname==='/api/train-dice')return Response.json([]);
  if(u.pathname==='/api/members'||u.pathname==='/api/identity-options')return Response.json(registry.map(({aliases,...m})=>({...m})));
  if(u.pathname==='/api/train-rotation')return Response.json(null);
  if(u.pathname==='/api/vs-intelligence'||u.pathname==='/api/donations-intelligence')return Response.json({weeks:[]});
  if(u.pathname==='/api/operations')return Response.json({tasks:[],events:[],members:[],absences:[],protocolEvents:[]});
  if(u.pathname.endsWith('/aliases')){
   const member=registry.find(m=>m.id===u.pathname.split('/')[3]);
   if(options.method==='POST'){
    if(rejectAlias)return Response.json({error:'Name belongs to another member'},{status:409});
    const body=JSON.parse(options.body);if(!omitAlias)member.aliases.push({alias:body.alias,verified:true});return Response.json({ok:true});
   }
   return Response.json({aliases:member?.aliases||[]});
  }
  if(u.pathname==='/api/overview')return Response.json({active:registry.length,reviews:0});
  throw Error('Unexpected '+u.pathname);
 };
 const mount=dom.window.document.querySelector('#mount'),q=x=>mount.querySelector(x);
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10))}assert.ok(fn(),'render did not settle')};
 initNativeAdmin(mount);await openNativeTrain(mount,dom.window.location.hash);
 assert.equal(calls.length,0);
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.native-duty-live')?.textContent.includes('loaded')||q('.native-duty-live')?.textContent.includes('eingelesen'));
 assert.equal(q('[data-native-train-timetable] .td-ticket [data-td=driver] strong').textContent,'Officer 4');
 assert.equal(dom.window.localStorage.getItem('rzsn-train-source:device'),trainSheetExportUrl(source));
 assert.equal(dom.window.location.hash,'#admin');
 assert.equal(q('[data-native-train-timetable]').dataset.activeView,'today');
 for(const id of ['plan','history','today']){
  q('[data-train-view="'+id+'"]').click();
  assert.equal(q('[data-train-panel="'+id+'"]').hidden,false);
  assert.equal(dom.window.document.querySelectorAll('[data-train-panel]:not([hidden])').length,1);
 }
 assert.equal(q('.native-train-legacy'),null);
 assert.equal(mount.querySelectorAll('.td-nav [data-train-view]').length,3);
 assert.ok(q('[data-td=handover]'));assert.ok(q('[data-td=settings]'));
 assert.equal(q('.native-duty-source-settings').open,false);
 assert.ok(q('[data-native-train-timetable] a[href*="docs.google.com"]'));
 assert.equal(calls.filter(c=>c.method!=='GET').length,1);
 clearOfficer();
 await openNativeTrain(mount,'');
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.td-ticket [data-td=driver] strong')?.textContent==='Officer 4');
 assert.equal(calls.filter(c=>c.host==='docs.google.com').length,2);
 assert.equal(calls.filter(c=>c.method!=='GET').length,2);
 dom.window.confirm=()=>true;
 let review=q('[data-train-identity-row]');
 assert.ok(review);
 assert.match(q('.native-duty-identity-status').textContent,/1 (unresolved name links|offene Namenszuordnungen)/);
 assert.equal(review.querySelector('select option[value="m2"]'),null);
 const search=review.querySelector('[data-train-identity-search]');
 search.value='Member B';search.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 assert.ok(review.querySelector('select option[value="m2"]'));
 review.querySelector('select').value='m2';
 review.querySelector('button').click();
 await until(()=>q('[data-train-identity-row]')!==review&&q('[data-train-identity-row]')?.querySelector('select').value==='m2');
 assert.equal(calls.filter(c=>c.method!=='GET').length,2);
 assert.equal(q('.native-duty-identity').open,false);
 assert.match(q('.native-duty-identity-status').textContent,/0 (unresolved name links|offene Namenszuordnungen).*1 (confirmed locally|lokal best)/);
 assert.match(q('.native-duty-local-edit summary').textContent,/Sheet B.*Member B/);
 assert.equal(q('.native-duty-local-edit').open,false);
 ALLIANCE_CONFIG.trainRegistryWriteEnabled=true;
 review=q('[data-train-identity-row]');
 review.querySelector('button').click();
 await until(()=>q('[data-train-sheet-status]').textContent.includes('belongs to another member'));
 assert.ok(q('[data-train-identity-row]'));
 assert.equal(registry.find(m=>m.id==='m2').aliases.length,0);
 rejectAlias=false;
 review.querySelector('button').click();
 await until(()=>q('[data-train-sheet-status]').textContent.includes('registry verification failed'));
 assert.ok(q('[data-train-identity-row]'));
 assert.equal(q('[data-train-sheet-sync]').disabled,false);
 omitAlias=false;
 review.querySelector('button').click();
 await until(()=>!q('[data-train-identity-row]'));
 assert.deepEqual(registry.find(m=>m.id==='m2').aliases,[{alias:'Sheet B',verified:true}]);
 const writes=calls.filter(c=>c.method==='POST'&&c.path==='/api/member/m2/aliases');
 assert.equal(writes.length,3);
 assert.ok(calls.slice(calls.findLastIndex(c=>c.method==='POST')).some(c=>c.method==='GET'&&c.path==='/api/member/m2/aliases'));
 // A different day with manual category, a clear eligible candidate and
 // historical VIP selections. No new database write is allowed for drafts.
 clearOfficer();ALLIANCE_CONFIG.trainRegistryWriteEnabled=false;today='2026-12-15';
 await openNativeTrain(mount,'');
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('[data-train-use-member="m3"]'));
 const before=calls.filter(c=>c.method!=='GET').length;
 const input=(el,val)=>{el.value=val;el.dispatchEvent(new dom.window.Event('input',{bubbles:true}));};
 input(q('[data-train-candidate-filter]'),'no such member');
 assert.equal(q('[data-train-candidate-row]').hidden,true);
 input(q('[data-train-candidate-filter]'),'Member C');
 assert.equal(q('[data-train-candidate-row]').hidden,false);
 q('[data-train-use-member="m3"]').click();
 assert.equal(q('[data-train-message-name]').value,'Member C');
 assert.equal(q('[data-train-use-member="m3"]').getAttribute('aria-pressed'),'true');
 assert.match(q('[data-train-selected-status]').textContent,/Entwurf · Member C · Nicht gespeichert/);
 assert.equal(q('[data-train-message-vip="1"] option[value="m3"]'),null);
 const vip1=q('[data-train-message-vip="1"]'),vip2=q('[data-train-message-vip="2"]');
 input(vip1,'m1');assert.equal(vip2.querySelector('option[value="m1"]').disabled,true);
 input(vip2,'m1');assert.equal(vip2.value,'');
 input(vip2,'m2');
 const duty=q('[data-train-duty="0"]');duty.checked=true;duty.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 assert.equal(q('[data-train-duty-progress]').value,1);
 let copied='';Object.defineProperty(dom.window.navigator,'clipboard',{value:{writeText:async text=>{copied=text;}},configurable:true});
 input(q('[data-train-message-notes]'),'Verify in game');
 q('[data-train-copy="next"]').click();
 await until(()=>copied.includes('Verify in game'));
 assert.match(copied,/1\/6 R4 tasks checked locally/);
 assert.match(copied,/Member train draft: Member C/);
 q('[data-train-copy="summary"]').click();
 await until(()=>copied.includes('Train 2 draft: Member C'));
 assert.match(copied,/Draft only/);
 input(q('[data-train-message-reason]'),'previous reason');
 input(q('[data-train-message-name]'),'New manual name');
 assert.equal(q('[data-train-message-reason]').value,'');
 assert.equal(q('[data-train-selected-label]'),null);
 assert.equal(calls.filter(c=>c.method!=='GET').length,before);
 q('[data-duty-preview]').click();
 assert.equal(mount.querySelectorAll('[data-duty-grid] label').length,28);
 input(q('[data-duty-find]'),'Member C');
 assert.equal([...mount.querySelectorAll('[data-duty-person]')].filter(x=>!x.hidden).length,1);
 const original=globalThis.fetch;
 let shared=[];
 globalThis.fetch=async (url,options={})=>{
  const path=new URL(url).pathname;
  if(path==='/api/operations')return Response.json({tasks:shared});
  if(path==='/api/operations/tasks'){shared=[{...JSON.parse(options.body),id:'task1'}];return Response.json({ok:true})}
  return original(url,options);
 };
 q('[data-duty-share]').click();
 await until(()=>q('[data-duty-share-text]').textContent.includes('Verify in game'));
 assert.equal(shared[0].status,'in_progress');
 assert.match(shared[0].description,/Member A \/ Member B/);
 globalThis.fetch=original;
 // Saturday: officer observation, never a backend mutation.
 clearOfficer();today='2026-12-12';
 await openNativeTrain(mount,'');
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('[data-train-war-member]'));
 const warBefore=calls.filter(c=>c.method!=='GET').length;
 input(q('[data-train-war-member]'),'m3');input(q('[data-train-war-kind]'),'defense');
 q('[data-train-war-save]').click();
 assert.match(q('[data-train-war-status]').textContent,/specific observed action/);
 input(q('[data-train-war-note]'),'reinforcing our frontline');
 q('[data-train-war-save]').click();
 assert.match(q('[data-train-war-status]').textContent,/recommendations updated/);
 assert.equal(q('[data-train-recommendation] button').dataset.trainUseMember,'m3');
 q('[data-train-recommendation] button').click();
 assert.equal(q('[data-train-message-reason]').value,'reinforcing our frontline');
 q('[data-train-copy="praise"]').click();await until(()=>copied.includes('reinforcing our frontline'));
 q('[data-train-war-remove]').click();
 assert.equal(q('[data-train-message-reason]').value,'');
 assert.equal(calls.filter(c=>c.method!=='GET').length,warBefore);

});

test('Private setup links validate current registry and cannot override a different exact identity',()=>{
 const source='https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42';
 const list=[['Short name','Member A'],['Other','Member B']];
 const h='#admin-train?sheet='+encodeURIComponent(source)+'&links='+encodeURIComponent(JSON.stringify(list));
 assert.deepEqual(trainLinksFromHash(h),list);
 const result=resolveSetupLinks(list,members);
 assert.deepEqual({...result.links},{'short name':'m1',other:'m2'});
 assert.equal(result.issues.length,0);
 assert.deepEqual(resolveSetupLinks([['Member B','Member A']],members).issues,['Member B']);
 assert.deepEqual(resolveSetupLinks([['Unknown','Not in registry']],members).issues,['Unknown']);
 assert.deepEqual({...resolveSetupLinks([['Short name','Old A']],members).links},{'short name':'m1'});
 assert.deepEqual(trainLinksFromHash(h+'&links='+encodeURIComponent(JSON.stringify(list))),[]);
});

test('VIP fairness counts documented past selections by ID, excludes current conductor and absent R3, marks missing coverage',()=>{
 const vipHistory=[
  {ride_date:'2026-12-08',vip_member_id:'m1',vip_status:'selected'},
  {ride_date:'2026-12-08',vip_member_id:'m1',vip_status:'selected'},
  {ride_date:'2026-12-09',vip_member_id:'m1',vip_status:'unknown'},
  {ride_date:'2026-12-15',vip_member_id:'m2',vip_status:'selected'}
 ];
 const args={members,today:'2026-12-13',excludedIds:['m3']};
 assert.deepEqual(rankTrainVips({...args,vipHistory}).map(m=>[m.id,m.vipCount,m.lastVip]),[['m2',0,null],['m1',1,'2026-12-08']]);
 assert.equal(rankTrainVips(args)[0].vipCount,null);
 assert.deepEqual(rankTrainVips({...args,vipHistory,absences:[{member_id:'m2',start_date:'2026-12-13',end_date:'2026-12-13'}]}).map(m=>m.id),['m1']);
});
test('Praise is populated only from verified final ranking and handover is explicitly a draft',()=>{
 const c={points:123456};
 const r={kind:'ranked',theme:'VS Hero',sourceWeek:'2026-W50',provisional:false};
 assert.equal(candidateReason(c,r),'your 123,456 verified VS points in 2026-W50');
 assert.equal(candidateReason(c,{...r,provisional:true}),'');
 assert.equal(candidateReason(c,{...r,kind:'manual'}),'');
 assert.equal(candidateReason({points:null},r),'');
 assert.match(trainHandover({next:'Officer',date:'2026-12-15',checked:[0,2],name:'Member A',notes:'Check'}),/2\/6 R4 tasks checked locally.*Member train draft: Member A.*Notes: Check/);
});
test('Monthly view contains only source dates in selected month, never manufactured assignments',()=>{
 const model=buildTrainTimetable({rows:[...rows,{date:'2027-01-01',one:'',two:'',notes:''}],members,today:'2026-12-13'});
 assert.deepEqual(model.month.map(d=>d.date),rows.map(r=>r.date));
 assert.match(trainTimetableHtml({model}),/Monthly timetable/);
});

test('Friday prioritises only the recorded eligible game winner; no winner is not proof no game took place',()=>{
 const args={today:'2026-12-11',eligible:members.filter(m=>m.rank==='R3')};
 const r=rankTrainCandidates({...args,diceResults:[{ride_date:args.today,winner_id:'m2'}]});
 assert.equal(r.kind,'game');assert.deepEqual(r.items.map(m=>m.id),['m2']);
 assert.equal(candidateReason(r.items[0],r),'winning the recorded Dice Game');
 assert.equal(rankTrainCandidates({...args,diceResults:[{ride_date:args.today,winner_id:'m4'}]}).kind,'unavailable');
 assert.match(rankTrainCandidates({...args,diceResults:[]}).reason,/Check whether a game took place/);
});

test('Four device-local links are not unresolved; only compact confirmed names and targeted search appear',()=>{
 const plan=[...rows,{date:'2026-12-16',one:'Short A',two:'Short B',notes:''},{date:'2026-12-17',one:'Short C',two:'Short D',notes:''}];
 const model=buildTrainTimetable({rows:plan,members,today:'2026-12-16',confirmedNames:{'short a':'o1','short b':'m1','short c':'o2','short d':'m2'}});
 const dom=new JSDOM(trainTimetableHtml({model},'en'));
 const q=s=>dom.window.document.querySelector(s);
 assert.match(q('.native-duty-identity-status').textContent,/0 unresolved name links.*4 confirmed locally/);
 assert.equal(q('.native-duty-local-links').open,false);
 assert.equal(dom.window.document.querySelectorAll('.native-duty-local-edit').length,4);
 assert.match(q('.native-duty-local-edit summary').textContent,/Short A.*Officer 1/);
 const local=q('.native-duty-local-edit select');
 assert.equal(local.options.length,2);
 assert.equal(local.value,'o1');
 const review=model.identityReviews[0];
 const options=trainIdentityChoices(review,model.identityOptions,'Member C',review.localId);
 assert.match(options,/value="m3"/);
 assert.doesNotMatch(options,/value="m4"/);
 dom.window.close();
});

test('Ranked reward shortlist prioritises fairness only inside verified top twenty; five maximum',()=>{
 const today='2026-12-13',eligible=people.map((p,i)=>({...p,last:'2026-11-01',assigned:i===0?'2026-11-28':'2026-11-02',recordedRides:i===1?0:3}));
 const candidates=rankTrainCandidates({today,eligible,vsWeeks:[{week:'2026-W50',state:'final',members:people}]});
 const r=recommendTrainCandidates({today,candidates});
 assert.equal(r.mode,'ranked');assert.equal(r.items.length,5);assert.equal(r.items[0].id,'rank-1');
 assert.ok(r.items.every(m=>m.rank<=20));assert.ok(!r.items.some(m=>m.id==='rank-0'));
 assert.equal(recommendTrainCandidates({today,candidates:{...candidates,provisional:true}}).mode,'reference');
 assert.equal(recommendTrainCandidates({today,candidates:{...candidates,kind:'unavailable'}}).items.length,0);
});
test('Members Day uses confirmed six daily goals and verified donation goal before waiting time; missing is not zero',()=>{
 const today='2026-12-15';
 const eligible=[{id:'a',name:'A',last:'2026-11-01'},{id:'b',name:'B',last:'2026-11-05'},{id:'c',name:'C',last:'2026-11-07'},{id:'d',name:'D',last:'2026-11-02'}];
 const candidates=rankTrainCandidates({today,eligible});
 const days=Array.from({length:6},(_,weekday)=>({weekday,verified:true,points:3600000}));
 const vsWeeks=[{week:'2026-W50',state:'final',members:[{id:'b',days},{id:'c',days},{id:'d',days:days.slice(1)}]}];
 const donationWeeks=[{week:'2026-W50',is_complete:true,members:[{id:'b',points:10000},{id:'c',points:50000},{id:'d',points:40000}]}];
 const r=recommendTrainCandidates({today,candidates,vsWeeks,donationWeeks,donationMinimum:20000});
 assert.deepEqual(r.items.map(m=>m.id),['c','b','d','a']);
 assert.equal(r.items[3].evidence.goalDays,null);assert.equal(r.items[3].evidence.donations,null);
 assert.equal(candidateReason(r.items[0],candidates,r.items[0]),'achieving all 6 VS daily goals in 2026-W50 and your 50,000 verified tech donations in 2026-W50');
 const old=recommendTrainCandidates({today,candidates,vsWeeks:vsWeeks.map(w=>({...w,week:'2026-W49'}))});
 assert.equal(old.items[0].id,'a');assert.equal(old.items[0].evidence.vsTotal,null);
 const provisional=recommendTrainCandidates({today,candidates,vsWeeks:vsWeeks.map(w=>({...w,state:'provisional'}))});
 assert.equal(provisional.items[0].evidence.goalDays,null);
});
test('War Hero is a fairness shortlist, not a fictional combat ranking; Monday none',()=>{
 const eligible=people.slice(0,7);
 const today='2026-12-12',candidates=rankTrainCandidates({today,eligible});
 const r=recommendTrainCandidates({today,candidates});
 assert.equal(r.mode,'war-review');assert.equal(r.items.length,5);
 assert.equal(candidateReason(r.items[0],candidates,r.items[0]),'');
 assert.equal(recommendTrainCandidates({today:'2026-12-14',candidates}).items.length,0);
});
test('Unresolved VS rows and wrong declared population prevent top-20 recommendation',()=>{
 const today='2026-12-13',eligible=people;
 for(const invalid of [{scopeMembers:26},{unresolvedPlayerDays:1}]){
  const candidates=rankTrainCandidates({today,eligible,vsWeeks:[{week:'2026-W50',state:'final',members:people,...invalid}]});
  assert.equal(candidates.kind,'unavailable');
 }
});
test('Recommendation cards precede the collapsed full list; existing assignment is never overwritten',()=>{
 const model=buildTrainTimetable({rows,members,today:'2026-12-10'});
 const dom=new JSDOM(trainTimetableHtml({model},'en'));
 const q=s=>dom.window.document.querySelector(s);
 assert.ok(q('[data-train-recommendation]'));assert.equal(q('.native-duty-candidates').open,false);
 assert.equal(q('[data-train-recommendation] button').getAttribute('data-train-use-member'),'m2');
 dom.window.close();
 const occupied=buildTrainTimetable({rows:rows.map(r=>r.date==='2026-12-10'?{...r,two:'Member B'}:r),members,today:'2026-12-10'});
 const existing=new JSDOM(trainTimetableHtml({model:occupied},'en'));
 assert.ok(existing.window.document.querySelector('.native-duty-candidates').textContent.includes('already has a sheet entry'));
 assert.equal(existing.window.document.querySelector('[data-train-recommendation]').closest('details').open,false);
 existing.window.close();
});

test('Next open member train preview uses its own date and cooldown, without creating an assignment or today action',()=>{
 const plan=rows.map(r=>r.date==='2026-12-13'?{...r,two:'Member B'}:r);
 const model=buildTrainTimetable({rows:plan,members,today:'2026-12-13'});
 const preview=model.nextOpenRecommendation;
 assert.equal(preview.date,'2026-12-15');
 assert.ok(preview.recommendations.items.some(m=>m.id==='m3'));
 assert.ok(!preview.recommendations.items.some(m=>m.id==='m2'));
 assert.equal(model.upcoming[2].slots[1].source,'');
 const dom=new JSDOM(trainTimetableHtml({model},'en'));
 const q=s=>dom.window.document.querySelector(s);
 assert.equal(q('.native-duty-next-preview').open,true);
 assert.ok(q('[data-train-preview-recommendation]'));
 assert.equal(q('.native-duty-next-preview [data-train-use-member]'),null);
 dom.window.close();
});

test('War proxy uses consecutive dated weekly captures, verified numeric gains only; zero is distinct from missing',()=>{
 const today='2026-12-19';
 const trends={weeks:[
  {week:'2026-W49',captured_at:'2026-12-06',members:[{id:'a',kills:100},{id:'b',kills:100},{id:'c',kills:100},{id:'d',kills:null},{id:'e',kills:100}]},
  {week:'2026-W50',captured_at:'2026-12-13',members:[{id:'a',kills:120},{id:'b',kills:100},{id:'c',kills:90},{id:'d',kills:500},{id:'e',kills:200},{id:'e',kills:200}]},
  {week:'2026-W51',captured_at:'2026-12-20',members:[{id:'a',kills:900}]}
 ]};
 const evidence=warKillEvidence(today,trends);
 assert.deepEqual([...evidence.keys()],['a','b']);
 assert.equal(evidence.get('a').gain,20);assert.equal(evidence.get('b').gain,0);
 assert.equal(warKillEvidence(today,{weeks:trends.weeks.slice(1)}).size,0);
 assert.equal(warKillEvidence(today,{weeks:[{...trends.weeks[0],captured_at:null},trends.weeks[1]]}).size,0);
 const eligible=['a','b','c','d','e'].map(id=>({id,name:id,recordedRides:0}));
 const candidates=rankTrainCandidates({today,eligible});
 const r=recommendTrainCandidates({today,candidates,trends});
 assert.equal(r.mode,'war-proxy');assert.equal(r.items[0].id,'a');assert.equal(r.items.find(x=>x.id==='c').evidence.killGain,null);
 assert.equal(candidateReason(r.items[0],candidates,r.items[0]),'');
});
test('War observations outrank the weekly proxy and are bound to date and eligible IDs; removal restores prior ranking',()=>{
 const today='2026-12-12',model=buildTrainTimetable({rows,members,today});
 const note={date:today,memberId:'m3',kind:'defense',note:'reinforcing the frontline'};
 const altered=applyWarObservation(model,[note,{...note,date:'2026-12-05'},{...note,memberId:'o1'},{...note,memberId:'m2',note:''}]);
 assert.equal(altered.warObservations.length,1);assert.equal(altered.recommendations.mode,'war-observed');
 assert.equal(altered.recommendations.items[0].id,'m3');
 assert.equal(candidateReason(altered.recommendations.items[0],altered.candidates,altered.recommendations.items[0]),note.note);
 assert.equal(applyWarObservation(altered,[]).recommendations.mode,'war-review');
 assert.equal(validWarObservations([note],'2026-12-13',model.eligible).length,0);
 const dom=new JSDOM(trainTimetableHtml({model:altered},'en'));
 assert.match(dom.window.document.querySelector('[data-train-recommendation]').textContent,/Officer observation, local/);
 dom.window.close();
});

test('officer assignments keep slots separate and preserve disagreement with a sheet name',()=>{
 const history=[{date:'2026-12-09',slot:2,status:'planned',linked:true,member_id:'m2'}];
 const model=buildTrainTimetable({rows,members,today:'2026-12-09',history});
 assert.deepEqual(model.upcoming[0].slots.map(s=>s.member.id),['o0','m2']);
 assert.equal(model.upcoming[0].slots[1].sheetName,'Old A');
 assert.equal(model.eligible.some(m=>m.id==='m2'),false);
 assert.equal(rows[0].two,'Old A');
 assert.equal(model.dayAt('2026-12-09').slots[1].member.id,'m2');
 assert.equal(model.dayAt('2026-12-09').slots[1].sheetName,'Old A');
});

test('expanded officer cycle skips Monday and keeps sheet plans separate from rides',()=>{
 const roster=[...members,{id:'o5',name:'Officer 5',rank:'R4',status:'active'}];
 const dates=['2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-26','2026-12-27','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'];
 const plan=dates.map((date,i)=>({date,one:'Officer '+(i%6),two:i===0?'Member B':''}));
 const history=[{date:'2026-12-18',member_id:'m1',status:'completed',linked:true,slot:2}];
 const model=buildTrainTimetable({today:dates[0],members:roster,rows:[...rows,...plan],history,vipHistory:[]});
 assert.equal(model.rotation.length,6);
 assert.equal(model.upcoming[5].slots[0].expected.id,'o5');
 assert.equal(model.upcoming[6].slots[0].expected.id,'r5');
 assert.deepEqual(model.unserved.map(m=>[m.id,m.planned]),[['m3',false]]);
 const html=trainTimetableHtml({model,twoTrains:true},'en');
 assert.equal(model.vipOptions.length,2);
 assert.ok(!model.vipOptions.some(m=>m.id==='m2'));
 assert.equal((html.match(/data-train-message-vip=/g)||[]).length,2);
 assert.doesNotMatch(html,/data-native-train="/,'no duplicate schedule in the supporting tools');
});

test('Duty review counts verified zeroes and leaves partial weeks out',async()=>{
 const {trainReview,trainMessage,dutyIcs}=await import('../assets/native-train-timetable.js');
 const rows=[0,1,2,3,4,5].map(weekday=>({weekday,verified:true,points:weekday?4000000:0}));
 const weeks=[{week:'2026-W51',state:'final',members:[{id:'m1',days:rows}]},{week:'2026-W50',state:'final',members:[{id:'m1',days:rows.slice(1)}]}];
 const review=trainReview({id:'m1',recordedRides:0},'2026-12-22',weeks,[],null);
 assert.equal(review.hits,5);assert.equal(review.weeks,1);assert.equal(review.trend,null);
 assert.equal(review.days,null);
 assert.match(trainMessage('praise','A','help',1),/3 tickets/);
 assert.equal(trainMessage('praise','A','',1),'');
 assert.match(dutyIcs(['2026-12-31'],true),/20270101/);
 assert.doesNotMatch(dutyIcs(['2026-12-31']),/VALARM/);
});
test('Rotation preview locks officer decisions and skips Monday',async()=>{
 const {trainDutyPlan}=await import('../assets/native-train-timetable.js');
 const today='2026-12-13';
 const model=buildTrainTimetable({today,rows,members,history:[{date:today,member_id:'o3',linked:true,status:'planned',slot:1}]});
 const plan=trainDutyPlan(model,today,members.slice(0,5));
 assert.equal(plan.length,28);assert.equal(plan[0].person.id,'o3');assert.equal(plan[1].person.id,'r5');assert.equal(plan[2].person.id,'o1');
 assert.equal(trainDutyPlan(model,today,[members[0],members[0]]).length,0);
});

test('Historical sheet assignments in either slot exclude members from never assigned and count once',()=>{
 const roster=[...members,{id:'b',name:'Bosse test',rank:'R3',status:'active'},{id:'s',name:'Shadow test',rank:'R3',status:'active'}];
 const model=buildTrainTimetable({today:'2026-12-22',members:roster,rows:[{date:'2026-07-01',one:'Bosse test',two:'Shadow test'},{date:'2026-07-02',one:'',two:'Bosse test'}],history:[{date:'2026-07-01',member_id:'b',linked:true,status:'completed',slot:1}],vipHistory:[]});
 assert.ok(!model.unserved.some(m=>['b','s'].includes(m.id)));
 const html=trainTimetableHtml({model,today:'2026-12-22'},'en');
 assert.doesNotMatch(html,/Historical assignment without ride confirmation|rz-unconfirmed|Confirmed ride /);
 assert.match(html,/Last assignment 2026-07-01/);
 assert.equal(model.fairness.find(m=>m.id==='s').knownAssignments,1);
 assert.equal(model.fairness.find(m=>m.id==='b').knownAssignments,2);
 assert.equal(model.fairness.find(m=>m.id==='s').recordedRides,0);
});

test('Imported database-only historical assignments count in both slots without inventing rides',()=>{
 const roster=[...members,{id:'db1',name:'Imported A',rank:'R3',status:'active'},{id:'db2',name:'Imported B',rank:'R3',status:'active'}];
 const model=buildTrainTimetable({today:'2026-12-22',members:roster,rows:[],history:[{date:'2026-11-21',member_id:'db1',linked:true,status:'planned'},{date:'2026-12-07',member_id:'db2',linked:true,status:'planned',slot:2}],vipHistory:[]});
 assert.ok(!model.unserved.some(m=>['db1','db2'].includes(m.id)));
 assert.equal(model.fairness.find(m=>m.id==='db1').knownAssignments,1);
 assert.equal(model.fairness.find(m=>m.id==='db2').recordedRides,0);
 assert.equal(model.past.find(r=>r.date==='2026-12-07').slots[1].member.id,'db2');
 assert.equal(model.past.find(r=>r.date==='2026-11-21').slots[0].member.id,'db1');
});

test('Alliance train sync only inserts missing verified plans and independently checks the result',async()=>{
 const {syncTrainAssignments}=await import('../assets/native-train-timetable.js');
 const source='https://docs.google.com/spreadsheets/d/12345678901234567890123/edit#gid=1',today='2026-12-22';
 const trains={today,sheet_url:source,train_slots:2,history:[],train_identities:[{id:'a',name:'Officer A',status:'active',rank:'R4'},{id:'b',name:'Member B',status:'active',rank:'R3',aliases:[{alias:'Alias',verified:true}]}]};
 const rows=[{date:today,one:'Officer A',two:'Alias'},{date:'2026-12-23',one:'Officer A',two:'Alias'}];
 const writes=[],history=[];
 const args={rows,source,trains,role:'R4',live:()=>true,request:async(url,options)=>{
  if(url==='/api/train-manager')return {...trains,history};
  assert.equal(url,'/api/train-assignments');
  const b=options.body;assert.equal(b.expected_revision,0);assert.equal(b.status,'planned');
  writes.push(b.slot);history.push({...b,linked:true,revision:1,assignment_status:'planned'});
 }};
 for(const changes of [{role:'R3'},{source:source.replace('gid=1','gid=2')},{live:()=>false}])await syncTrainAssignments({...args,...changes});
 assert.deepEqual(writes,[]);
 assert.equal((await syncTrainAssignments(args)).verified,2);
 assert.deepEqual(writes,[1,2]);
 assert.equal((await syncTrainAssignments({...args,trains:{...trains,history}})).verified,0);
 assert.deepEqual(writes,[1,2]);
 const mismatch=await syncTrainAssignments({...args,trains:{...trains,history},rows:[{date:today,two:'Unknown'}]});
 assert.deepEqual(mismatch.review,[today+' #2']);
 const failed=await syncTrainAssignments({...args,request:async(url)=>{if(url==='/api/train-manager')return trains;throw Error('conflict')}});
 assert.equal(failed.verified,0);assert.equal(failed.review.length,2);
});

test('save and read back a VIP per slot, never claim an unverified write',async()=>{
 const {persistTrainVip}=await import('../assets/native-train-timetable.js');
 const date='2026-12-22',vip_passengers=[];
 const request=async(url,opt)=>{
  if(!opt)return {today:date,vip_passengers};
  const b=opt.body;
  vip_passengers.push({ride_date:date,slot:b.slot,vip_member_id:b.member_id,vip_revision:1});
  return {...b,ok:true,revision:1};
 };
 for(const slot of [1,2])await persistTrainVip(request,date,slot,'m'+slot,0);
 assert.equal(vip_passengers.length,2);
 await assert.rejects(persistTrainVip(async(url,opt)=>opt?{...opt.body,ok:true,revision:1}:{today:date,vip_passengers:[]},date,2,'m3',0));
 const model=buildTrainTimetable({today:date,rows,members,history:[],vipHistory:[]});
 const html=trainTimetableHtml({model,today:date,vipSlots:2,twoTrains:true},'en');
 assert.equal((html.match(/data-train-message-vip=/g)||[]).length,2);
 assert.doesNotMatch(html,/data-save-train-vip=/,'draft controls cannot issue a save');
 assert.ok(!trainTimetableHtml({model,today:date},'en').includes('data-save-train-vip'));
});

test('Earlier reward days break Members Day ties, same day VIPs stay outside the pool',()=>{
 const today='2026-12-22',members=['A','B','C'].map(id=>({id,name:id,rank:'R3',status:'active'}));
 const vipHistory=[{vip_member_id:'C',ride_date:today,vip_status:'selected'}];
 const model=buildTrainTimetable({today,rows:[],members,vipHistory,diceResults:[{winner_id:'A',ride_date:'2026-12-11'}]});
 assert.deepEqual(model.recommendations.items.map(x=>x.id),['B','A']);
 assert.equal(model.vipOptions[0].id,'B');
});
