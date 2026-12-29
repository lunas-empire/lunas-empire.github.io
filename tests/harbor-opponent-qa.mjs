// Local or Luna frontend only. All officer requests stay inside the synthetic fixture.
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {OPPONENT_LANGUAGES,opponentCopy} from '../assets/opponent-intelligence-i18n.js';
import {mockedOfficer} from './officer-fixtures.mjs';

const playwright=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
const browser=await playwright[engine].launch();
const prev={id:'match-test-52',iso_week:'2026-W52',alliance_name:'Test North',alliance_tag:'XYZ',server_number:9002};
const week='2026-W53',day='2027-01-03';
const next={id:'match-test-53',iso_week:week,alliance_tag:'SNOW',alliance_name:'Test Snow',server_number:9001,status:'live'};
const teams=['T1','T2','T3','T4'].flatMap(t=>[t+' power',t+' type',t+' heroes']);
async function scenario(lang,theme,width,role){
 const ctx=await browser.newContext({locale:lang,viewport:{width,height:width===320?568:844},serviceWorkers:'block',colorScheme:theme});
 const p=await ctx.newPage();
 await p.clock.setFixedTime(new Date('2026-12-29T11:00:00Z'));
 const middle=role==='R4'?'Hero power,Total troops,Drone,Gorilla power,Kills,VIP,Profession,Coords,Shield':'Army power,Total troops,Drone,Kills,VIP,Profession,Coords,Shield,Left / away';
 const columns=['#','Rank','Name','HQ','Power',...middle.split(','),...teams];
 const csv=Buffer.from(columns.join(',')+'\r\n'+columns.map(k=>({'#':1,Name:'Synthetic Zero',Rank:'R1',Power:0,HQ:30})[k]??'').join(','));
 const hash=createHash('sha256').update(csv).digest('hex');
 const report={...next,id:'opponent-lw-'+hash,match_id:next.id,sha256:hash,report_date:day,row_count:1};
 let created,uploaded;
 const response=filter=>{
  const matches=(created?[next,prev]:[prev]).filter(m=>!filter||m.iso_week===filter);
  const selected=uploaded&&matches.includes(next)?report:null;
  return {can_register_opponent:true,matches,selected,snapshots:selected?[selected]:[],ownRows:[],
   opponentRows:selected?[{source_row:1,source_name:'Synthetic Zero',source_rank:'R1',values:{power:0}}]:[]};
 };
 try{
  const {calls,errors,misses}=await mockedOfficer(p,url,{role,lang,theme,overrides:{
   'duel-league/match':async req=>{
    created=req.postDataJSON();
    return {status:201,json:{ok:true,match_id:next.id,revision:1,league_id:null}};
   },
   'opponent-intelligence':async(req,u)=>{
    if(req.method()==='POST')uploaded={bytes:req.postDataBuffer(),type:req.headers()['content-type'],args:Object.fromEntries(u.searchParams)};
    return {status:req.method()==='POST'?201:200,json:response(u.searchParams.get('week'))};
   }
  }});
  assert.ok((await p.locator('#build-version').textContent()).includes(BUILD_VERSION_BASE+'-staging'));
  await p.click('.oc-shortcuts [data-native-action=vs-open]');
  await p.waitForSelector('.native-vs-kpis');
  if(await p.locator('.cc-section-picker').isVisible())await p.selectOption('.cc-section-picker','opponentIntel');
  else await p.click('[data-officer-tab=opponentIntel]:visible');
  await p.waitForSelector('.oc-vs-register>summary');
  const fit=async step=>{
   const overflow=await p.locator('.native-opponent-intel').evaluate(root=>{
    const limit=document.documentElement.clientWidth;
    const items=[root,...root.querySelectorAll('input,button,select,summary')].filter(el=>el.offsetWidth>0);
    return [document.documentElement.scrollWidth-limit,...items.filter(el=>{
     const r=el.getBoundingClientRect();return r.left< -1||r.right>limit+1;
    }).map(el=>el.name||el.className||el.tagName)];
   });
   assert.deepEqual(overflow,[0],[lang,theme,width,step,overflow].join(' '));
  };
  const draft=p.locator('[data-native-opponent-create]'),file=p.locator('.native-opponent-add input[name=csv]');
  assert.ok((await p.locator('.oc-vs-register>summary').textContent()).includes(opponentCopy(lang).newOpponent));
  await p.click('.oc-vs-register>summary');
  const picker=draft.locator('[name=iso_week]');
  assert.equal(await picker.inputValue(),week);
  await fit('create');
  await picker.fill(prev.iso_week);
  await p.waitForSelector('[data-oc-existing-week]');
  assert.equal(await draft.locator('[type=submit]').isVisible(),false);
  await picker.fill(week);
  await draft.locator('[name=opponent_tag]').fill('snow');
  await draft.locator('[name=server_number]').fill('9001');
  await draft.locator('[name=opponent_name]').fill('Test Snow');
  await draft.locator('[type=submit]').click();
  await p.waitForSelector('.native-opponent-add[open] [name=csv]');
  assert.deepEqual(created.opponent,{tag:'SNOW',name:'Test Snow',server_number:9001});
  assert.equal(created.iso_week,week);
  assert.equal(created.opponent_only,true);
  assert.equal(created.status,'live');
  assert.equal(created.league,undefined);
  assert.equal(created.league_round,undefined);
  assert.equal(await p.locator('[data-native-opponent-week]').inputValue(),week);
  assert.equal(await picker.inputValue(),'2027-W01');
  assert.ok((await p.locator('.oc-vs-target').textContent()).includes('SNOW'));
  await fit('import');
  const date=p.locator('[name=report_date]'),confirm=p.locator('[name=confirmed]');
  assert.equal(await date.getAttribute('min'),'2026-12-28');
  assert.equal(await date.getAttribute('max'),day);
  await file.setInputFiles({name:'opponent-test.csv',mimeType:'text/csv',buffer:csv});
  await confirm.check();
  await date.fill(day);
  assert.equal(await confirm.isChecked(),false);
  await confirm.check();
  await p.click('.native-opponent-add button[type=submit]');
  await p.waitForSelector('.native-opponent-current');
  assert.deepEqual(uploaded,{bytes:csv,type:'text/csv',args:{match_id:next.id,report_date:day,confirmed:'1'}});
  assert.equal(await p.locator('[data-native-opponent-status]').textContent(),opponentCopy(lang).uploadSuccess);
  assert.equal(await p.locator('.native-opponent-player-name strong').textContent(),'Synthetic Zero');
  assert.ok(calls.some(([m,path,q])=>m==='GET'&&path==='opponent-intelligence'&&q.includes('snapshot='+report.id)));
  await fit('result');
  await p.selectOption('[data-native-opponent-week]',prev.iso_week);
  await p.waitForSelector('input[name=match_id][value="'+prev.id+'"]',{state:'attached'});
  assert.equal(await p.locator('.native-opponent-current').count(),0);
  assert.deepEqual(calls.filter(([m,path])=>m==='POST'&&path!=='native-login').map(([,path])=>path),['duel-league/match','opponent-intelligence']);
  assert.deepEqual([errors,misses],[[],[]]);
  console.log(engine,lang,theme,width,role,'OK');
 }finally{await ctx.close()}
}
try{
 if(process.argv.includes('--matrix')){
  const widths=[320,375,390,414,430,768,1024,1440];
  for(const [index,lang] of OPPONENT_LANGUAGES.entries()){
   await scenario(lang,'light',320,'R4');
   await scenario(lang,'dark',widths[index%widths.length],'R5');
  }
 }else{
  await scenario('de','light',375,'R4');
  await scenario('ar','dark',320,'R5');
 }
}finally{await browser.close();if(server)server.close()}
