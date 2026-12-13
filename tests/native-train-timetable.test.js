import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTrainCsv,trainSheetExportUrl,buildTrainTimetable,trainTimetableHtml,copyTrainText,rankTrainCandidates,trainIsoWeek} from '../assets/native-train-timetable.js';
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
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<img src=x>'));assert.ok(html.includes('read-only'));
 assert.match(copyTrainText('guide'),/50,000\+/);assert.match(copyTrainText('guide'),/2 wagons/);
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
