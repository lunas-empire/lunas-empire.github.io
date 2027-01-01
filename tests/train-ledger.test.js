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
