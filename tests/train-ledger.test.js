import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trainLedger,saveTrainChange,dayGap,monday,validDay} from '../assets/train-ledger.js';
import {trainLabels} from '../assets/train-desk-copy.js';
import {trainData,today,writableTrainData} from './train-desk-fixtures.mjs';
function setup(config=()=>{}){
 const f=trainData(),data=f['train-manager'],dice=f['train-dice'],calls=[];
 config(data,dice);
 const ledger=trainLedger(data,dice),write=writableTrainData(f);
 const request=async (url,{body}={})=>{
  calls.push([url,body]);
  if(url==='/api/train-manager?fresh=1')return structuredClone(data);
  const out=await write[url.slice(5)]({method:()=>'POST',postDataJSON:()=>body});
  if(out.status)throw Error('conflict');
  return out.json;
 };
 const save=patch=>saveTrainChange({data,ledger,request,role:'R4',date:today,slot:2,id:'test-sky',kind:'driver',revision:0,...patch});
 return {ledger,data,dice,calls,save,request};
}
test('Week boundaries and daylight saving change dates do not alter the day gap',()=>{
 assert.equal(monday('2027-01-01'),'2026-12-28');
 assert.equal(monday('2027-01-04'),'2027-01-04');
 assert.equal(dayGap('2027-03-27','2027-03-29'),2);
 assert.equal(dayGap('2027-10-30','2027-11-01'),2);
 assert.equal(validDay('2027-02-29'),false);
});
test('Every train label is present in all 15 languages',()=>{
 for(const [k,row] of Object.entries(trainLabels)){assert.equal(row.length,15,k);assert.ok(row.every(v=>v.trim().length),k)}
});
test('Only confirmed rides count. VIP and Dice stay independent and former owners stay searchable',()=>{
 const {ledger}=setup((_,dice)=>dice.push({ride_date:today,winner_id:'test-wave',winner_name:'Test Wellenreiter'}));
 assert.equal(ledger.stats('test-wave').rides,0);
 assert.equal(ledger.stats('test-officer').rides,0);
 assert.equal(ledger.stats('test-former').rides,1);
 assert.equal(ledger.stats('test-north').last,'2026-12-15');
 assert.equal(ledger.stats('test-north').days,21);
 assert.equal(ledger.stats('test-north').vipCount,2);
 assert.equal(ledger.stats('test-north').lastVip,'2026-12-27');
 assert.match(ledger.stats('test-north').events[0].search,/testpolar/);
 assert.equal(ledger.candidates(today,2,'vip').find(r=>r.id==='test-wave').blocked,'conflict');
 assert.equal(ledger.events[0].date,today);
});
test('Unknown data is not zero. Ranks, absences and double bookings constrain selection',()=>{
 const {ledger,save}=setup(m=>{delete m.vip_passengers;delete m.history});
 assert.equal(ledger.stats('test-wave').rides,null);assert.equal(ledger.stats('test-wave').vipCount,null);
 assert.equal(ledger.candidates(today,1,'driver').every(m=>m.rank==='R4'),true);
 assert.equal(ledger.candidates(today,2,'driver').find(m=>m.id==='test-bay').blocked,'away');
 assert.ok(ledger.candidates('2027-01-11',2,'driver').every(m=>m.rank==='R5'));
 return assert.rejects(save(),/conflict/);
});
test('Reject unauthorized, stale, invalid and conflicting mutations before sending',async()=>{
 const {calls,save}=setup();
 for(const patch of [{date:'not-a-day'},{id:'test-bay'},{id:'test-officer'},{id:'test-former'},{role:'R3'},{revision:3},{live:()=>false},{slot:3},{kind:'attest',date:'2027-01-06'}])await assert.rejects(save(patch));
 assert.deepEqual(calls,[]);
 const duplicate=setup(m=>m.history.push({...m.history[0]}));
 await assert.rejects(duplicate.save({slot:1,id:'test-star',revision:1}));
 assert.equal(duplicate.calls.length,0);
});
test('Assignment readback must prove the correct slot, revision, owner and effective state',async()=>{
 for(const mismatch of ['owner','slot','revision','status','duplicate','date']){
  const {request,calls,save}=setup();
  await assert.rejects(save({request:async(...a)=>{
   const res=await request(...a);
   if(res.history){
    const row=res.history.find(r=>r.date===today&&r.slot===2);
    if(mismatch==='duplicate')res.history.push(row);
    else if(mismatch==='date')res.today='2027-01-06';
    else row[mismatch==='owner'?'member_id':mismatch]=null;
   }
   return res;
  }}),/unverified/);
  assert.equal(calls.length,2);
 }
 const {save,calls,request}=setup();
 await assert.rejects(save({request:async(...a)=>({...await request(...a),revision:88})}),/unverified/);
 assert.equal(calls.length,1);
});
test('Two saved VIPs do not depend on either driver, the second VIP is independent of Dice',async()=>{
 const {save,data}=setup();
 await save({kind:'vip',id:'test-wave',slot:1});
 await save({kind:'vip',id:'test-dawn'});
 const ledger=trainLedger(data,[]);
 const day=ledger.day(today);
 assert.deepEqual(day.slots.map(x=>x.passenger),['test-wave','test-dawn']);
 assert.equal(day.slots[1].driverId,null);
 assert.equal(ledger.candidates(today,1,'vip').find(m=>m.id==='test-dawn').blocked,'conflict');
 assert.equal(ledger.candidates(today,2,'driver').find(m=>m.id==='test-wave').blocked,'conflict');
 await save({kind:'vip',ledger,id:null,revision:1});
 assert.deepEqual(trainLedger(data,[]).day(today).slots.map(x=>x.passenger),['test-wave',null]);
});
test('An assignment report is not a ride. A source-bound protocol is a separate verified action',async()=>{
 const recorded=setup(m=>m.history.push({...m.history[0],slot:2,member_id:'test-sky'}));
 const fresh=await recorded.save({kind:'attest',revision:1});
 assert.equal(trainLedger(fresh,[]).stats('test-sky').rides,0);
 const proof={date:today,linked:true,member_id:'test-officer',status:'appointed_not_completed',event_id:'b'.repeat(64),source_sha256:'a'.repeat(64)};
 const fixture=setup(m=>{m.history.shift();m.calendar[0].entry=null;m.appointments=[proof]});
 assert.ok(fixture.ledger.day(today).attestation);
 const after=await fixture.save({kind:'protocol',slot:1,id:'test-officer'});
 assert.equal(trainLedger(after,[]).stats('test-officer').rides,1);
 assert.deepEqual(fixture.calls[0][1],{event_id:proof.event_id,source_sha256:proof.source_sha256,completed:true});
});
test('Private archive-only names remain read-only without synthetic member links',()=>{
 const {ledger}=setup(m=>{
  m.history.push({date:'2026-04-04',source:'historical_sheet',driver:'Test Archiv',status:'completed',former_archive:true,linked:false});
  m.archivedFormerTrainDrivers=[{source:'historical_train',name:'Test Archiv',dates:['2026-04-04','2026-04-05']}];
 });
 assert.deepEqual(ledger.archive[0].dates,['2026-04-05','2026-04-04']);
 assert.equal(ledger.events.filter(x=>x.archiveIndex===0).length,2);
 assert.ok(ledger.events.filter(x=>x.archiveIndex===0).every(x=>!x.id));
 assert.ok(ledger.day('2026-04-04').slots[0].former);
 assert.ok(!ledger.candidates(today,2,'vip').some(m=>m.name==='Test Archiv'));
});
test('Pre-slot VIP records are verified against the first VIP, never the second',async()=>{
 const {save,request}=setup();
 const res=await save({date:'2026-12-13',kind:'vip',id:'test-reef',slot:1,revision:1,request:async(...a)=>{
  const r=await request(...a);
  if(r.vip_passengers)delete r.vip_passengers.find(v=>v.ride_date==='2026-12-13').slot;
  return r;
 }});
 assert.equal(res.vip_passengers.find(v=>v.ride_date==='2026-12-13').vip_member_id,'test-reef');
});
test('A partial train-manager snapshot and a future attestation cannot be used to write',async()=>{
 const partial=setup(m=>m.summary_only=true);
 await assert.rejects(partial.save());assert.equal(partial.calls.length,0);
 const future=setup(m=>m.appointments=[{date:'2027-01-08',linked:true,member_id:'test-star',event_id:'8'.repeat(64),source_sha256:'a'.repeat(64),status:'appointed_not_completed'}]);
 assert.equal(future.ledger.day('2027-01-08').attestation,null);
});
