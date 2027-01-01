// No account or real sheet is used. All API and sheet requests remain in Playwright.
import {fixtures,mockedOfficer} from './officer-fixtures.mjs';
export const sheetURL='https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42';
export const today='2027-01-05';
export const csv=[' ,Date,Train No. 1 (R4),Train No. 2 (R3),Notes',
 'Wed,2026-12-09,Test Kapitän,,','Thu,2026-12-10,Test Komet,,',
 'Tue,2027-01-05,Test Kapitän,,','Wed,2027-01-06,Test Komet,,','Thu,2027-01-07,,,'].join('\n');
export function trainData(){
 const f=fixtures(),m=f['train-manager'],people=m.train_identities;
 for(const [id,name,rank] of [['dawn','Morgenrot','R3'],['sky','Himmel','R3'],['reef','Riff','R3'],['bay','Bucht','R3'],['star','Komet','R4']]){
  people.push({id:'test-'+id,name:'Test '+name,rank,status:'active',aliases:[]});
 }
 const names=id=>people.find(m=>m.id===id).name;
 const ride=(date,slot,id,status)=>({date,slot,member_id:id,driver:names(id),status,assignment_status:status==='completed'?null:status,linked:true,revision:1,source:status==='completed'?'historical_sheet':'officer',note:''});
 m.members=people.filter(p=>p.status==='active');m.today=today;m.absences=[{member_id:'test-bay',start_date:'2027-01-05',end_date:'2027-01-06'}];
 m.history=[ride(today,1,'test-officer','planned'),ride('2026-12-15',2,'test-north','completed'),ride('2026-12-11',1,'test-former','completed'),ride('2026-12-12',2,'test-wave','assigned')];
 m.calendar=[{date:today,entry:m.history[0],coordinator_id:'test-officer'},{date:'2027-01-06',coordinator_id:'test-star'}];
 m.counts={completed:2,assigned:1,planned:1,unlinked:0};m.sheet_url=sheetURL;
 m.vip_passengers.push({ride_date:'2026-12-13',slot:1,vip_name:names('test-north'),vip_member_id:'test-north',vip_status:'selected',vip_revision:1});
 m.appointments=[];
 f.members=people;
 f['train-rotation']={types:['R5','Members Day','Donation King','Members Day','R4','Members Day','VS Hero'],coordinators:[null,'test-officer','test-star',null,null,null,null],auto_suggest:true,revision:2};
 return f;
}
export async function trainSession(p,url,options={}){
 const f=options.data||trainData(),sheets=[];
 const trainSheet=r=>{
  sheets.push(r.request().url());
  return options.sheet?options.sheet(r):r.fulfill({contentType:'text/csv',body:csv});
 };
 const result=await mockedOfficer(p,url,{...options,trainSheet,overrides:{...f,'native-login':{...f['native-login'],role:options.role||'R4'},...options.overrides}});
 const offset=result.calls.length;
 if(!options.entry)await p.locator('.native-primary-tab[data-officer-tab=train]').click();
 await p.waitForSelector('[data-native-train-timetable]');
 return {...result,offset,sheets,f};
}

// Minimal in-memory versions of the existing receipts for offline write tests only.
export function writableTrainData(data){
 const m=data['train-manager'],names=id=>m.train_identities.find(p=>p.id===id)?.name;
 const conflict={status:409,json:{ok:false,error:'conflict'}};
 const update=(rows,row,match)=>{const index=rows.findIndex(match);if(index>=0)rows[index]=row;else rows.push(row)};
 return {
  'train-assignments'(req){
   const b=req.postDataJSON(),{date,slot,status,member_id}=b;
   const match=r=>r.date===date&&(r.slot||1)===slot,old=m.history.find(match);
   if(!names(member_id)||b.expected_revision!==(old?.revision||0))return conflict;
   const revision=b.expected_revision+1,driver=names(member_id);
   const item={date,slot,member_id,driver,revision,note:b.note,linked:true,source:'officer',assignment_status:status,status:status==='completed'&&old?.status!=='completed'?'assigned':status};
   update(m.history,item,match);
   const day=m.calendar.find(x=>x.date===date);
   if(day)day[slot===1?'entry':'second']=item;
   return {json:{...b,ok:true,driver_name:driver,revision}};
  },
  'train-assignments/confirm-protocol'(req){
   const b=req.postDataJSON(),r=m.appointments.find(x=>x.event_id===b.event_id&&x.source_sha256===b.source_sha256);
   if(!r||!b.completed||r.status!=='appointed_not_completed')return conflict;
   r.status='completed';
   m.history.push({date:r.date,slot:1,status:'completed',member_id:r.member_id,driver:names(r.member_id),source:'protocol',linked:true,revision:0});
   return {json:{...r,ok:true}};
  },
  'train-vip'(req,url){
   const get=req.method()==='GET',b=get?{date:url.searchParams.get('date'),slot:Number(url.searchParams.get('slot'))||1}:req.postDataJSON();
   const {date,slot=1,member_id}=b,match=r=>r.ride_date===date&&(r.slot||1)===slot,old=m.vip_passengers.find(match);
   if(get)return {json:old||{ride_date:date,slot,vip_status:'unknown',vip_revision:0}};
   if((member_id&&!names(member_id))||b.expected_revision!==(old?.vip_revision||0))return conflict;
   const revision=b.expected_revision+1;
   update(m.vip_passengers,{ride_date:date,slot,vip_member_id:member_id,vip_name:names(member_id)||null,vip_revision:revision,vip_status:member_id?'selected':'unassigned'},match);
   return {json:{ok:true,date,slot,member_id,revision}};
  },
  'train-dice'(req,url){
   const rows=data['train-dice'];
   if(req.method()==='GET')return {json:url.searchParams.has('date')?rows.find(r=>r.ride_date===url.searchParams.get('date'))||null:rows};
   const b=req.postDataJSON(),match=r=>r.ride_date===b.date,old=rows.find(match);
   if(b.expected_revision!==(old?.revision||0))return conflict;
   const revision=b.expected_revision+1;
   if(req.method()==='DELETE')rows.splice(rows.findIndex(match),1);
   else update(rows,{...b,revision,ride_date:b.date,winner_name:names(b.winner_id)},match);
   return {json:{ok:true,revision,date:b.date,winner_id:b.winner_id}};
  },
  'train-dice/delete'(req){
   const b=req.postDataJSON(),rows=data['train-dice'],idx=rows.findIndex(x=>x.ride_date===b.date&&x.revision===b.expected_revision);
   if(idx<0)return conflict;
   rows.splice(idx,1);
   return {json:{ok:true}};
  },
  'train-rotation'(req){
   if(req.method()==='GET')return {json:data['train-rotation']};
   const b=req.postDataJSON();
   if(b.revision!==data['train-rotation'].revision)return conflict;
   data['train-rotation']=m.rotation={...b,revision:b.revision+1};
   return {json:{ok:true,revision:b.revision+1}};
  }
 };
}
