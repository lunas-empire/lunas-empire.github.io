import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createHash} from 'node:crypto';
import {weekDates,validLwHeader,suggestedWeek} from '../assets/opponent-entry.js';
import {OPPONENT_LANGUAGES,OPPONENT_KEYS,OPPONENT_COPY,opponentCopy} from '../assets/opponent-intelligence-i18n.js';
import {renderOpponentIntelligence,createOpponentIntelligenceController} from '../assets/opponent-intelligence.js';
import {initNativeAdmin,renderNativeAdmin,clearOfficer} from '../assets/native-admin.js';
const wait=async condition=>{for(let i=0;i<250;i++){if(condition())return;await new Promise(resolve=>setTimeout(resolve,7))}assert.ok(condition())};
const side=(median,verified)=>({median,verified,p25:median,p75:median,min:0,max:median});
const columns=['#','Rank','Name','HQ','Power','Hero power','Total troops','Drone','Gorilla power','Kills','VIP','Profession','Coords','Shield',...['T1','T2','T3','T4'].flatMap(t=>[t+' power',t+' type',t+' heroes'])];
const csvBytes=new TextEncoder().encode([columns.join(','),...['Synthetic Zero','Synthetic High'].map((Name,i)=>columns.map(k=>({'#':i+1,Rank:'R1',Name,Power:i*100})[k]??'').join(','))].join('\r\n')).buffer;
const sha=createHash('sha256').update(new Uint8Array(csvBytes)).digest('hex');
const selected={id:'opponent-lw-'+sha,sha256:sha,match_id:'match',iso_week:'2026-W47',report_date:'2026-11-21',row_count:2,alliance_tag:'TEST',alliance_name:'Synthetic Opponent',server_number:9999};
const previous={...selected,id:'opponent-lw-'+'b'.repeat(64),report_date:'2026-11-16'};
const data={matches:[{id:'match',iso_week:'2026-W47',alliance_tag:'TEST',alliance_name:'Synthetic Opponent',server_number:9999}],snapshots:[selected,previous],selected,ownBatch:{report_date:'2026-11-15'},opponentRows:[{source_row:1,source_name:'Synthetic Zero',source_rank:'R1',values:{power:0,'T1 type':'Tank'}},{source_row:2,source_name:'Synthetic High',source_rank:'R4',values:{power:200,'T1 type':'Aircraft'}}],comparison:{metrics:{power:{own:side(100,1),opponent:side(100,2)},drone:{own:side(null,0),opponent:side(null,0)}}}};
test('All opponent UI languages have complete non-empty dictionaries',()=>{
 assert.equal(OPPONENT_LANGUAGES.length,15);
 for(const language of OPPONENT_LANGUAGES){const copy=OPPONENT_COPY[language];assert.ok(copy);for(const key of OPPONENT_KEYS){assert.equal(typeof copy[key],'string');assert.ok(copy[key].trim(),language+' '+key)}assert.equal(opponentCopy(language).title,copy.title)}
});
test('Opponent rendering preserves zero, hides missing values and contains no coordinates or prediction',()=>{
 const html=renderOpponentIntelligence(data,{language:'en',metric:'power'});
 assert.match(html,/Synthetic Opponent/);assert.match(html,/Measurable differences only/);assert.match(html,/100/);assert.match(html,/2026-11-15/);
 assert.match(html,/Own snapshot/);assert.match(html,/Opponent development/);assert.doesNotMatch(html,/Coords|1:2|win probability|LWMap/i);
 assert.equal(new JSDOM(html).window.document.querySelector('.native-opponent-history').open,false);
 const empty=renderOpponentIntelligence({matches:data.matches,snapshots:[],selected:null},{language:'en'});assert.match(empty,/One import is enough/);
 const other={...data.matches[0],id:'other-match',iso_week:'2026-W48',alliance_tag:'NEXT'};
 const emptyWeek=renderOpponentIntelligence({matches:[other],snapshots:[],selected:null},{language:'en',allMatches:[data.matches[0],other]});
 assert.match(emptyWeek,/name="match_id" value="other-match"/);assert.doesNotMatch(emptyWeek,/name="match_id" value="match"/);
});
test('Controller loads history, uploads confirmed raw CSV and selects another metric',async t=>{
 const dom=new JSDOM('<main id="root"></main>',{url:'https://lunas-empire.github.io/#admin'});t.after(()=>dom.window.close());
 let upload=null,reads=[],result={...data,reused:false};
 const controller=createOpponentIntelligenceController({root:dom.window.document.querySelector('main'),language:'en',api:{
  read:async params=>{reads.push(params);return data},
  upload:async(bytes,params)=>{upload={bytes,params};return result},
  original:async()=>({bytes:new TextEncoder().encode('synthetic').buffer,sha256:''})
 }});
 await controller.load();const root=dom.window.document.querySelector('main'),form=root.querySelector('[data-native-opponent-upload]');
 assert.ok(form);form.elements.report_date.value='2026-11-21';form.elements.confirmed.checked=true;
 const bytes=csvBytes;Object.defineProperty(form.elements.csv,'files',{value:[{size:bytes.byteLength,arrayBuffer:async()=>bytes}]});
 form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));await wait(()=>upload);
 assert.equal(upload.bytes,bytes);assert.equal(upload.params.matchId,'match');assert.equal(upload.params.reportDate,'2026-11-21');assert.equal(upload.params.confirmed,true);
 assert.equal(reads.at(-1).snapshot,selected.id);
 await wait(()=>root.querySelector('[data-native-opponent-status]').textContent.includes('saved and read back'));
 root.querySelector('[data-native-opponent-metric]').value='drone';root.querySelector('[data-native-opponent-metric]').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 assert.match(root.querySelector('.native-opponent-table caption').textContent,/Drone/);
 root.querySelector('[data-native-opponent-previous]').value=previous.id;root.querySelector('[data-native-opponent-previous]').dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 await wait(()=>reads.some(params=>params.previous===previous.id));
 assert.equal(dom.window.localStorage.length,0);assert.equal(dom.window.sessionStorage.length,0);
});
test('Native admin opens VS opponent panel with authenticated read-only API',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'}),oldWindow=globalThis.window,oldFetch=globalThis.fetch;
 globalThis.window=dom.window;dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=oldWindow;globalThis.fetch=oldFetch;dom.window.close()});
 let opponentReads=0;
 globalThis.fetch=async(url,options={})=>{
  const parsed=new URL(url),path=parsed.pathname;
  if(path==='/api/native-login')return Response.json({token:'synthetic-token',name:'Synthetic R4',role:'R4'});
  if(path==='/api/overview')return Response.json({active:1,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[]});
  if(path==='/api/train-manager')return Response.json({counts:{}});
  if(path==='/api/opponent-intelligence'){opponentReads++;assert.equal(options.headers.Authorization,'Bearer synthetic-token');assert.equal(options.credentials,'omit');return Response.json(data)}
  throw Error('Unexpected route '+path);
 };
 const mount=dom.window.document.querySelector('#mount');initNativeAdmin(mount);await renderNativeAdmin(mount);
 mount.querySelector('[name=code]').value='synthetic';mount.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await wait(()=>mount.querySelector('[data-officer-tab=vs]'));mount.querySelector('[data-officer-tab=vs]').click();await wait(()=>mount.querySelector('[data-officer-tab=opponentIntel]'));
 mount.querySelector('[data-officer-tab=opponentIntel]').click();await wait(()=>mount.querySelector('.native-opponent-intel'));
 assert.equal(opponentReads,1);assert.match(mount.textContent,/VS-Gegner/);assert.equal(mount.querySelector('iframe'),null);
});


test('Top-N lists expose own and opponent LW details and direct player comparison',async t=>{
 const rows=side=>Array.from({length:60},(_,index)=>({source_row:index+1,source_name:side+' '+(index+1),source_rank:index%2?'R4':'R1',values:{power:index+1,drone:100+index,hq:30,vip:7,'T1 type':index%2?'Aircraft':'Tank','T1 heroes':'Hero '+(index+1),Shield:index%2?'1h':null}}));
 const rich={...data,ownRows:rows('Own'),opponentRows:rows('Opponent')};
 const html=renderOpponentIntelligence(rich,{language:'en',metric:'power',limit:'15'});
 const dom=new JSDOM(html);t.after(()=>dom.window.close());
 assert.deepEqual([...dom.window.document.querySelectorAll('[data-native-opponent-limit] option')].map(node=>node.value),['10','15','20','30','50','all']);
 assert.equal(dom.window.document.querySelectorAll('.native-opponent-player-columns>section')[0].querySelectorAll('.native-opponent-player').length,15);
 assert.equal(dom.window.document.querySelectorAll('.native-opponent-player-columns>section')[1].querySelectorAll('.native-opponent-player').length,15);
 assert.match(html,/Hero 60/);assert.match(html,/Total Troops/);assert.match(html,/T1 Power/);assert.match(html,/VIP/);
 const live=new JSDOM('<main id="root"></main>',{url:'https://lunas-empire.github.io/#admin'});t.after(()=>live.window.close());
 live.window.HTMLElement.prototype.scrollIntoView=()=>{};
 const root=live.window.document.querySelector('#root'),controller=createOpponentIntelligenceController({root,language:'en',api:{read:async()=>rich}});
 await controller.load();const first=root.querySelector('.native-opponent-player-columns>section:last-child .native-opponent-player');
 first.querySelector('summary').click();assert.equal(first.open,true);
 first.querySelector('[data-native-opponent-compare]').click();
 const comparison=root.querySelector('#native-opponent-person-comparison');assert.ok(comparison);
 assert.match(comparison.textContent,/Own 60/);assert.match(comparison.textContent,/Opponent 60/);
 const ownSelect=comparison.querySelector('[data-native-opponent-compare-own]');ownSelect.value='1';ownSelect.dispatchEvent(new live.window.Event('change',{bubbles:true}));
 assert.match(root.querySelector('#native-opponent-person-comparison').textContent,/Own 1/);
 const limit=root.querySelector('[data-native-opponent-limit]');limit.value='all';limit.dispatchEvent(new live.window.Event('change',{bubbles:true}));
 assert.equal(root.querySelectorAll('.native-opponent-player-columns>section')[0].querySelectorAll('.native-opponent-player').length,60);
 assert.equal(live.window.localStorage.length,0);assert.equal(live.window.sessionStorage.length,0);
});

test('ISO weeks include January days of the preceding year and reject fictional W53',()=>{
 assert.deepEqual(weekDates('2026-W53'),{start:'2026-12-28',end:'2027-01-03'});
 assert.deepEqual(weekDates('2027-W01'),{start:'2027-01-04',end:'2027-01-10'});
 for(const key of ['2025-W53','2026-W54','2026-W00','2027-W53','<img>'])assert.equal(weekDates(key),null);
 assert.equal(suggestedWeek('2027-01-02',[]),'2026-W53');
 assert.equal(suggestedWeek('2026-12-29',[{iso_week:'2026-W53'}]),'2027-W01');
 assert.ok(validLwHeader(csvBytes));
 const legacy=[...columns.slice(0,5),'Army power','Total troops','Drone','Kills','VIP','Profession','Coords','Shield','Left / away',...columns.slice(14)];
 assert.ok(validLwHeader(new TextEncoder().encode('\uFEFF'+legacy.map(k=>'"'+k+'"').join(',')+'\r\n')));
 assert.equal(validLwHeader(new TextEncoder().encode([...columns].reverse().join(','))),false);
});

const upcoming={id:'match53',iso_week:'2026-W53',alliance_tag:'SNOW',alliance_name:'Test Snow',server_number:9001,status:'live'};
const unreported={can_register_opponent:true,matches:[upcoming],snapshots:[],selected:null};
async function panelFixture(t,api){
 const dom=new JSDOM('<main></main>',{url:'https://lunas-empire.github.io/#admin'});
 t.after(()=>dom.window.close());
 const root=dom.window.document.querySelector('main');
 const controller=createOpponentIntelligenceController({root,api,language:'de',today:'2026-12-29'});
 await controller.load();
 const submit=form=>form.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 return {root,submit,controller,dom};
}
function fillOpponent(root){
 const form=root.querySelector('[data-native-opponent-create]');
 form.elements.opponent_tag.value='snow';form.elements.opponent_name.value='Test Snow';form.elements.server_number.value='9001';
 return form;
}

test('Register without a league from a prior week and focus LW upload only after rereading the matching saved opponent',async t=>{
 const writes=[],reads=[];
 const {root,submit,dom}=await panelFixture(t,{
  read:async query=>{reads.push(query);return query.week==='2026-W53'?unreported:{...data,can_register_opponent:true}},
  create:async payload=>{writes.push(payload);return {ok:true,match_id:upcoming.id,revision:1,league_id:null}}
 });
 const form=fillOpponent(root);
 assert.equal(form.elements.iso_week.value,'2026-W53');
 assert.equal(form.querySelector('[name=cycle_label],[name=tier],[name=starts_week],[name=league_round],[name=revision]'),null);
 submit(form);submit(form);
 await wait(()=>root.querySelector('[name=match_id]')?.value==='match53');
 assert.equal(writes.length,1);const body=writes[0];
 assert.equal(body.opponent_only,true);assert.equal(body.revision,0);assert.equal(body.league,undefined);
 assert.equal(body.days,undefined);assert.equal(body.official_result,undefined);
 assert.deepEqual(body.opponent,{tag:'SNOW',name:'Test Snow',server_number:9001});
 assert.equal(reads.at(-1).week,'2026-W53');
 assert.ok(root.querySelector('.native-opponent-add[open]'));
 assert.equal(root.querySelector('[data-native-opponent-week]').options.length,2);
 const date=root.querySelector('[name=report_date]');
 assert.deepEqual([date.min,date.value,date.max],['2026-12-28','2026-12-29','2027-01-03']);
 assert.equal(root.querySelector('[name=iso_week]').value,'2027-W01');
 const week=root.querySelector('[name=iso_week]');week.value='2026-W53';
 week.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 assert.ok(root.querySelector('[data-oc-fields]').disabled);assert.ok(root.querySelector('[data-oc-existing-week]'));
 submit(week.form);assert.equal(writes.length,1);
});

test('Week with no import wins over stale previous snapshot. Missing registration capability hides the write path',async t=>{
 const {root,submit}=await panelFixture(t,{read:async()=>({...data,matches:[upcoming,...data.matches]}),
  create:async()=>assert.fail('write forbidden'),upload:async()=>assert.fail('outside the duel week')});
 assert.equal(root.querySelector('[data-native-opponent-create]'),null);
 assert.equal(root.querySelector('[name=match_id]').value,'match53');
 assert.equal(root.querySelector('.native-opponent-current'),null);
 const form=root.querySelector('[data-native-opponent-upload]');
 form.elements.report_date.value='2027-01-04';form.elements.confirmed.checked=true;
 submit(form);
 assert.match(form.querySelector('[role=status]').textContent,/außerhalb/);
});

test('Failed or conflicting creation stays unconfirmed. No automatic replay or cross-week upload',async t=>{
 for(const failure of ['conflict','changed','offline']){
  let writes=0;
  const {root,submit}=await panelFixture(t,{
   read:async()=>({can_register_opponent:true,matches:[],snapshots:[]}),
   create:async()=>{writes++;if(failure==='conflict')throw Object.assign(Error('Changed'),{status:409});
    if(failure==='offline')throw Error('offline');return {ok:true,match_id:'wrong',revision:1,league_id:null}}
  });
  const form=fillOpponent(root);submit(form);await wait(()=>form.querySelector('[data-oc-existing-week]'));
  submit(form);assert.equal(writes,1);
  assert.equal(root.querySelector('[data-native-opponent-upload]'),null);
  assert.doesNotMatch(root.textContent,/Gespeichert und neu geladen/);
 }
});

test('LW import rejects invalid headers and a mismatched receipt without claiming success',async t=>{
 let sent=0;
 const {root,submit}=await panelFixture(t,{read:async()=>unreported,upload:async()=>{sent++;return data}});
 const form=root.querySelector('[data-native-opponent-upload]'),messages=form.querySelector('[role=status]');
 const choose=bytes=>Object.defineProperty(form.elements.csv,'files',{configurable:true,value:[{size:bytes.byteLength,arrayBuffer:async()=>bytes}]});
 choose(new TextEncoder().encode('not a valid header').buffer);form.elements.confirmed.checked=true;submit(form);
 await wait(()=>messages.textContent.includes('LW-Datei'));assert.equal(sent,0);
 choose(csvBytes);submit(form);await wait(()=>messages.textContent.includes('nicht bestätigt'));
 assert.equal(sent,1);assert.equal(root.querySelector('.native-opponent-current'),null);
});

test('Opening a search result and reloading preserves the chosen opponent and refreshes the other weeks',async t=>{
 const dom=new JSDOM('<main></main>');
 t.after(()=>dom.window.close());
 let weeks=[...data.matches,upcoming];
 const calls=[],root=dom.window.document.querySelector('main');
 const controller=createOpponentIntelligenceController({root,today:'2026-12-29',api:{
  read:async({week})=>{
   calls.push(week);
   return week===upcoming.iso_week?unreported:{...data,matches:weeks,can_register_opponent:true};
  },create:async()=>assert.fail('read only')
 }});
 await controller.load({week:upcoming.iso_week});
 const picker=()=>root.querySelector('[data-native-opponent-week]');
 assert.deepEqual(calls,[null,upcoming.iso_week]);
 assert.equal(picker().options.length,2);
 assert.equal(picker().value,upcoming.iso_week);
 assert.equal(root.querySelector('[data-oc-week-label]').hidden,true);
 assert.equal(root.querySelector('.native-opponent-history'),null);
 weeks=[...weeks,{...upcoming,id:'future',iso_week:'2027-W01'}];
 root.querySelector('[data-native-opponent-reload]').click();
 await wait(()=>picker().options.length===3);
 assert.equal(picker().value,upcoming.iso_week);
 assert.equal(root.querySelector('[name=match_id]').value,upcoming.id);
 assert.equal(root.querySelector('[data-oc-fields]').disabled,true);
});

test('A future opponent only needs the tag and name, without server or league',async t=>{
 let request;
 const {root,submit}=await panelFixture(t,{
  read:async()=>unreported,
  create:async payload=>{request=payload;throw Object.assign(Error('Synthetic validation'),{status:400})}
 });
 const form=fillOpponent(root);
 form.elements.server_number.value='';
 submit(form);
 await wait(()=>form.querySelector('[role=status]').textContent==='Synthetic validation');
 assert.equal(request.iso_week,'2027-W01');
 assert.equal(request.status,'scheduled');
 assert.equal(request.opponent.server_number,null);
 assert.equal('league' in request,false);
 assert.equal(form.querySelector('[type=submit]').disabled,false);
});
