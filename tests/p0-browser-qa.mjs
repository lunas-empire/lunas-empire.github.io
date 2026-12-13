// Run with `node tests/p0-browser-qa.mjs`. All officer API responses are synthetic.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createPublicServer} from '../scripts/serve.js';

const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lX8AAAAASUVORK5CYII=','base64');
const sha=createHash('sha256').update(image).digest('hex');
const fixture=role=>`(() => {
 const original=window.fetch.bind(window),bytes=Uint8Array.from(atob('${image.toString('base64')}'),c=>c.charCodeAt(0));
 let cases=[
  {id:'case-zero',kind:'vs_day',category:'vs_uncertain',metric:'Montag',source_name:'Synthetic Zero',source_batch:'vs/2026-W41',source_value:null,context:{date:'2026-10-05'},evidence_sha:'${sha}'},
  {id:'case-next',kind:'profile',category:'missing',metric:'power',source_name:'Synthetic Next',source_batch:'profiles/2026-10-11',source_value:null,evidence_sha:'${sha}'}];
 window.__syntheticWrites=[];
 const duel={day_weights:[1,2,2,2,2,4],total_weight:13,matches:[],leagues:[],snapshots:[],evidence:[],proposals:[]};
 let aliases=[{alias:'Prior & Exact',normalized:'prior & exact',origin:'historical',verified:true}];
 window.fetch=(input,options={})=>{
  const path=new URL(input,location.href).pathname;
  if(window.__trainRecommendationsFixture&&new URL(input,location.href).hostname==='docs.google.com'){
   const csv=[' ,Date,Train No. 1 (R4),Train No. 2 (R3),Notes','Wed,2026-12-09,Officer 0,,','Thu,2026-12-10,Officer 1,,','Fri,2026-12-11,Officer 2,,','Sat,2026-12-12,Officer 3,,','Sun,2026-12-13,Officer 4,,','Mon,2026-12-14,Leader,Leader,','Tue,2026-12-15,Officer 0,,'].join(String.fromCharCode(10));
   return Promise.resolve(new Response(csv,{headers:{'Content-Type':'text/csv'}}));
  }
  if(!path.startsWith('/api/'))return original(input,options);
  const json=(value,status=200)=>Promise.resolve(new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}}));
  if(window.__trainRecommendationsFixture){
   const roster=[...Array.from({length:5},(_,i)=>({id:'o'+i,name:'Officer '+i,rank:'R4',status:'active'})),{id:'r5',name:'Leader',rank:'R5',status:'active'},...Array.from({length:7},(_,i)=>({id:'m'+i,name:'Synthetic member '+i,rank:'R3',status:'active'}))];
   if(path==='/api/train-manager')return json({today:window.__trainWarFixture?'2026-12-12':'2026-12-15',calendar:[],counts:{},history:[{date:'2026-12-12',status:'completed',linked:true,member_id:'m0'}],members:roster,absences:[{member_id:'m1',start_date:'2026-12-15',end_date:'2026-12-15'}],vip_passengers:[]});
   if(path==='/api/members'||path==='/api/identity-options')return json(roster);
   if(path==='/api/train-rotation')return json(null);
   if(path==='/api/vs-intelligence')return json({weeks:[{week:'2026-W50',state:'final',threshold:3600000,members:[{id:'m3',days:Array.from({length:6},(_,weekday)=>({weekday,verified:true,points:4000000}))}]}]});
   if(path==='/api/alliance-trends')return json({weeks:[{week:'2026-W48',captured_at:'2026-11-29',members:[{id:'m3',kills:100},{id:'m4',kills:100}]},{week:'2026-W49',captured_at:'2026-12-06',members:[{id:'m3',kills:10000},{id:'m4',kills:200}]}]});
   if(path==='/api/donations-intelligence')return json({minimum:20000,weeks:[{week:'2026-W50',is_complete:true,members:[{id:'m3',points:30000}]}]});
  }
  if(path==='/api/native-login')return json({token:'synthetic-only',name:'Synthetic Officer',role:'${role}'});
  if(path==='/api/session')return json({authenticated:true,reviewWritesEnabled:true});
  if(path==='/api/overview')return json({active:2,reviews:cases.length});
  if(path==='/api/operations')return json({tasks:[],events:[],absences:[],members:[]});
  if(path==='/api/vs-intelligence')return json({weeks:[{week:'2026-W43',threshold:3600000,dayTotals:[],rankings:[],records:[],players:[],members:[],rows:[],groups:[],priority:0,unknownDays:0,failedDays:0,perfect:0}]});
  if(path==='/api/duel-league'&&(!options.method||options.method==='GET'))return json(duel);
  if(path==='/api/duel-league/evidence'&&options.method==='POST'){
   const id='12345678-1234-4234-8234-'+String(duel.evidence.length+1).padStart(12,'0');
   window.__syntheticWrites.push({path,headers:options.headers,size:options.body.size});duel.evidence.push({id,evidence_kind:options.headers['X-Duel-Kind'],scope_key:options.headers['X-Duel-Scope'],image_order:Number(options.headers['X-Duel-Order'])});return json({ok:true,evidence_id:id});
  }
  if(path==='/api/duel-league/ocr-proposal'&&options.method==='POST'){const body=JSON.parse(options.body);window.__syntheticWrites.push({path,body});return json({ok:true,proposal_id:'12345678-1234-4234-8234-000000000099'});}
  if(path==='/api/train-manager')return json({today:'2026-10-15',calendar:[],counts:{completed:1},history:[
   {date:'2026-07-17',status:'completed',linked:false,member_id:null,driver:'Synthetic Short',original_name:'Synthetic Short',revision:5}],members:[
   {id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',name:'Synthetic Confirmed',rank:'R4',status:'active'},
   {id:'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',name:'Synthetic Former',rank:'R3',status:'former'}]});
  if(path==='/api/train-dice')return json([]);
  if(path==='/api/members')return json([{id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',name:'Synthetic Confirmed',rank:'R4',status:'active'}]);
  if(path==='/api/member/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa')return json({member:{id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',name:'Synthetic Confirmed',rank:'R4',status:'active'},stats:[],weeks:[]});
  if(path==='/api/member/aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa/aliases'){
   if(options.method==='POST'){
    const body=JSON.parse(options.body);window.__syntheticWrites.push({path,body});
    aliases.push({alias:body.alias,normalized:body.alias.toLowerCase(),origin:'officer',verified:true});return json({ok:true});
   }
   return json({member_id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',name:'Synthetic Confirmed',aliases});
  }
  if(path==='/api/officer-alerts')return json({});
  if(path==='/api/reviews')return json(cases);
  if(path==='/api/identity-options'||path.startsWith('/api/profile-captures'))return json([]);
  if(path.startsWith('/api/reviews/')&&path.endsWith('/evidence'))return Promise.resolve(new Response(bytes,{headers:{'Content-Type':'image/png'}}));
  if(path.startsWith('/api/reviews/')&&path.endsWith('/resolve')){
   const body=JSON.parse(options.body);window.__syntheticWrites.push({path,body});
   cases=cases.filter(item=>!path.includes(item.id));return json({ok:true,status:'approved'});
  }
  throw Error('Unexpected synthetic API request: '+path);
 };
})()`;
new Function(fixture('R4'));

async function browserQA(executable,role){
 const profile=await mkdtemp(join(tmpdir(),'luna-p0-browser-'));
 const child=spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
  '--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{windowsHide:true,stdio:'ignore'});
 try{
  let port;
  for(let i=0;i<120;i++){
   try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break}
   catch{await delay(100)}
  }
  assert.ok(port,`${executable}: DevTools did not start`);
  const tabs=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page=tabs.find(item=>item.type==='page');assert.ok(page);
  const socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
  let nextId=0;const pending=new Map();
  socket.onmessage=event=>{
   const message=JSON.parse(event.data);
   if(!message.id)return;
   const job=pending.get(message.id);if(!job)return;pending.delete(message.id);
   if(message.error)job.reject(Error(message.error.message));else job.resolve(message.result);
  };
  const send=(method,params={})=>new Promise((resolve,reject)=>{
   const id=++nextId;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
   const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
   if(result.exceptionDetails)throw Error(result.exceptionDetails.text);
   return result.result.value;
  };
  const until=async expression=>{
   for(let i=0;i<140;i++){
    const value=await evaluate(expression);if(value)return value;await delay(50);
   }
   throw Error(`${executable}: browser wait failed: ${expression}`);
  };
  await send('Page.enable');await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:fixture(role)});
  await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/#admin`});
  await until(`Boolean(document.querySelector('#native-officer-login'))`);
  const measures=[];
  for(const width of [320,375,390,430])for(const theme of ['dark','light']){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]});
   const result=await evaluate(`({viewport:innerWidth,scroll:document.documentElement.scrollWidth,theme:matchMedia('(prefers-color-scheme: ${theme})').matches})`);
   assert.equal(result.viewport,width);assert.equal(result.theme,true);
   assert.ok(result.scroll<=width,`${executable} ${width} ${theme}: horizontal scroll ${result.scroll}`);
   measures.push(`${width}/${theme}`);
  }
  await evaluate(`(()=>{const form=document.querySelector('#native-officer-login');form.elements.code.value='synthetic';form.requestSubmit()})()`);
  await until(`Boolean(document.querySelector('[data-officer-tab=more]'))`);
  async function checkTrainRecommendations(){
  await evaluate(`(()=>{window.__trainRecommendationsFixture=true;localStorage.setItem('rzsn-train-source:device','https://docs.google.com/spreadsheets/d/abcdefghijklmnopqrstuvwxyz012345/edit?gid=42');document.querySelector('[data-officer-tab=train]').click()})()`);
  await until(`document.querySelectorAll('[data-train-recommendation]').length===5`);
  assert.equal(await evaluate(`document.querySelector('[data-train-recommendation] button').dataset.trainUseMember`),'m3');
  assert.equal(await evaluate(`document.querySelector('[data-train-use-member="m0"]')===null&&document.querySelector('[data-train-use-member="m1"]')===null`),true);
  for(const width of [320,375,390,430])for(const theme of ['dark','light']){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]});
   assert.ok(await evaluate(`document.documentElement.scrollWidth`)<=width,executable+' train recommendations '+width+' '+theme+': horizontal scroll');
  }
  const writesBeforeRecommendation=await evaluate(`window.__syntheticWrites.length`);
  await evaluate(`document.querySelector('[data-train-recommendation] button').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-train-message-name]').value`),'Synthetic member 3');
  assert.match(await evaluate(`document.querySelector('[data-train-message-reason]').value`),/6 VS daily goals.*30,000 verified tech donations/);
  assert.equal(await evaluate(`window.__syntheticWrites.length`),writesBeforeRecommendation);
  await evaluate(`(()=>{window.__trainWarFixture=true;document.querySelector('[data-officer-tab=train]').click()})()`);
  await until(`Boolean(document.querySelector('[data-train-war-member]'))`);
  assert.equal(await evaluate(`document.querySelector('[data-train-recommendation] button').dataset.trainUseMember`),'m3');
  await evaluate(`(()=>{const section=document.querySelector('.native-duty-war');section.open=true;section.querySelector('[data-train-war-member]').value='m4';section.querySelector('[data-train-war-kind]').value='defense';section.querySelector('[data-train-war-note]').value='reinforcing the frontline';window.confirm=()=>true;section.querySelector('[data-train-war-save]').click()})()`);
  assert.equal(await evaluate(`document.querySelector('[data-train-recommendation] button').dataset.trainUseMember`),'m4');
  for(const width of [320,375,390,430])for(const theme of ['dark','light']){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]});
   assert.ok(await evaluate(`document.documentElement.scrollWidth`)<=width,executable+' war assessment '+width+' '+theme+': horizontal scroll');
  }
  await evaluate(`document.querySelector('[data-train-recommendation] button').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-train-message-reason]').value`),'reinforcing the frontline');
  await evaluate(`document.querySelector('[data-train-war-remove]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-train-recommendation] button').dataset.trainUseMember`),'m3');
  assert.equal(await evaluate(`document.querySelector('[data-train-message-reason]').value`),'');
  assert.equal(await evaluate(`window.__syntheticWrites.length`),writesBeforeRecommendation);
  await evaluate(`(()=>{window.__trainWarFixture=false;window.__trainRecommendationsFixture=false;localStorage.removeItem('rzsn-train-source:device')})()`);
  }
  if(process.argv.includes('--train')){
   await checkTrainRecommendations();
   socket.close();
   return executable.split('\\').at(-1)+' '+role+': recommendation and war assessment flow passed at 320, 375, 390, 430 px, dark/light';
  }
  await evaluate(`document.querySelector('[data-officer-tab=more]').click()`);
  await until(`Boolean(document.querySelector('[data-officer-tab=reviews]'))`);
  await evaluate(`document.querySelector('[data-officer-tab=reviews]').click()`);
  await until(`Boolean(document.querySelector('[data-review-id=case-zero]'))`);
  for(const width of [320,375,390,430])for(const theme of ['dark','light']){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]});
   const scroll=await evaluate(`document.documentElement.scrollWidth`);
   assert.ok(scroll<=width,`${executable} review ${width} ${theme}: horizontal scroll ${scroll}`);
  }
  await evaluate(`document.querySelector('[data-review-id=case-zero]').open=true`);
  await until(`Boolean(document.querySelector('[data-review-id=case-zero] [data-native-review-expand]'))`);
  assert.equal(await evaluate(`document.querySelector('[data-review-id=case-zero] [data-native-review-expand]').tagName`),'BUTTON');
  await evaluate(`(()=>{window.__opened=[];window.open=(...args)=>window.__opened.push(args);document.querySelector('[data-review-id=case-zero] [data-native-review-expand]').click()})()`);
  assert.equal(await evaluate(`window.__opened.length`),1);
  assert.equal(await evaluate(`document.querySelector('[data-review-id=case-zero] [data-native-review-resolve=approve]').disabled`),false);
  assert.match(await evaluate(`document.querySelector('[data-review-id=case-zero] .native-review-source').textContent`),/2026-10-05.*unbekannt.*SHA-256/);
  await evaluate(`(()=>{const card=document.querySelector('[data-review-id=case-zero]');card.querySelector('[data-native-review-value]').value='0';card.querySelector('[data-native-review-reason]').value='Synthetic source shows a visible zero';window.confirm=()=>true;card.querySelector('[data-native-review-resolve=approve]').click()})()`);
  await until(`window.__syntheticWrites.length===1`);
  assert.equal(await evaluate(`window.__syntheticWrites[0].body.corrected_value`),0);
  await until(`Boolean(document.querySelector('[data-review-id=case-next][open]'))`);
  assert.equal(await evaluate(`document.activeElement===document.querySelector('[data-review-id=case-next] summary')`),true);
  await evaluate(`document.querySelector('[data-officer-tab=vs]').click()`);
  await until(`Boolean(document.querySelector('[data-officer-tab=duelLeague]'))`);
  await evaluate(`document.querySelector('[data-officer-tab=duelLeague]').click()`);
  await until(`Boolean(document.querySelector('.native-dl-upload-form'))`);
  await evaluate(`document.querySelector('.native-dl-upload-form').closest('details').open=true`);
  await evaluate(`(()=>{const form=document.querySelector('.native-dl-upload-form'),transfer=new DataTransfer();transfer.items.add(new File([Uint8Array.of(137,80,78,71)],'league first.png',{type:'image/png',lastModified:1}));transfer.items.add(new File([Uint8Array.of(255,216,255,217)],'league second.jpg',{type:'image/jpeg',lastModified:2}));Object.defineProperty(form.elements.files,'files',{configurable:true,value:transfer.files});form.elements.files.dispatchEvent(new Event('change',{bubbles:true}));form.elements.scope_key.value='S38';form.elements.captured_at.value='2026-10-20T12:00';form.elements.ocr_text.value='only one OCR block'})()`);
  assert.equal(await evaluate(`document.querySelectorAll('.native-dl-upload-preview li').length`),2);
  assert.match(await evaluate(`document.querySelector('.native-dl-upload-preview').textContent`),/league first\.png.*league second\.jpg/s);
  assert.equal(await evaluate(`document.querySelector('[data-native-dl-remove-file="0"]').getBoundingClientRect().height>=44`),true);
  for(const width of [320,375,390,430]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   assert.ok(await evaluate(`document.documentElement.scrollWidth`)<=width,`${executable} duel upload preview ${width}: horizontal scroll`);
  }
  const writesBeforeUpload=await evaluate(`window.__syntheticWrites.length`);
  await evaluate(`document.querySelector('.native-dl-upload-form').requestSubmit()`);
  assert.equal(await evaluate(`window.__syntheticWrites.length`),writesBeforeUpload);
  assert.match(await evaluate(`document.querySelector('.native-dl-upload-form [role=status]').textContent`),/Zahl der OCR-Textblöcke|number of OCR text blocks/);
  await evaluate(`document.querySelector('[data-native-dl-remove-file="1"]').click()`);
  assert.equal(await evaluate(`document.querySelectorAll('.native-dl-upload-preview li').length`),1);
  await evaluate(`document.querySelector('.native-dl-upload-form').requestSubmit()`);
  await until(`window.__syntheticWrites.some(item=>item.path==='/api/duel-league/ocr-proposal')`);
  assert.equal(await evaluate(`window.__syntheticWrites.filter(item=>item.path==='/api/duel-league/evidence').length`),1);
  await evaluate(`document.querySelector('[data-officer-tab=train]').click()`);
  await until(`Boolean(document.querySelector('.native-train-unlinked-dates button'))`);
  await evaluate(`document.querySelector('.native-train-unlinked-dates button').click()`);
  assert.equal(await evaluate(`document.querySelector('#native-train-save').dataset.repairDate`),'2026-07-17');
  assert.equal(await evaluate(`Boolean(document.querySelector('#native-train-save [name=driver_name]'))`),false);
  assert.equal(await evaluate(`Boolean(document.querySelector('#native-train-save option[value="bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb"]'))`),false);
  for(const width of [320,375,390,430]){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   assert.ok(await evaluate(`document.documentElement.scrollWidth`)<=width,`${executable} train repair ${width}: horizontal scroll`);
  }
  await checkTrainRecommendations();
  await evaluate(`document.querySelector('[data-officer-tab=members]').click()`);
  await until(`Boolean(document.querySelector('[data-native-member]'))`);
  await evaluate(`document.querySelector('[data-native-member]').click()`);
  await until(`document.querySelector('[data-native-alias-count]')?.textContent==='1'`);
  assert.equal(await evaluate(`document.querySelector('.native-member-aliases').open`),false);
  await evaluate(`(()=>{document.querySelector('.native-member-aliases').open=true;document.querySelector('[data-native-alias-open]').click()})()`);
  for(const width of [320,375,390,430])for(const theme of ['dark','light']){
   await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:2,mobile:true});
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:theme}]});
   assert.ok(await evaluate(`document.documentElement.scrollWidth`)<=width,`${executable} alias profile ${width} ${theme}: horizontal scroll`);
  }
  await evaluate(`(()=>{const form=document.querySelector('[data-native-alias-form]');form.elements.alias.value='Exact New Name';form.elements.reason.value='Historical screenshot';form.elements.ack.checked=true;form.requestSubmit()})()`);
  await until(`document.querySelector('[data-native-alias-count]')?.textContent==='2'`);
  assert.equal(await evaluate(`document.querySelector('[data-native-alias-list] li:last-child').textContent`),'Exact New Name');
  socket.close();
  return `${executable.split('\\').at(-1)} ${role}: ${measures.join(', ')}; synthetic OCR, train repair, train recommendations, and member aliases passed`;
 }finally{
  child.kill();await delay(250);
  await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});
 }
}

const server=createPublicServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
 for(const [exe,role] of [
  ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe','R4'],
  ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe','R5']]){
  console.log(await browserQA(exe,role));
 }
}finally{await new Promise(resolve=>server.close(resolve))}
