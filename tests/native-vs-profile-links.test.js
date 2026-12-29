import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {initNativeAdmin,renderNativeAdmin,clearOfficer,hasOfficer,profileMetricChanges} from '../assets/native-admin.js';
async function openMore(mount) {
 for(let i=0;i<160;i++){
  const more=mount.querySelector('[data-officer-tab=more]');
  if(more){more.click();return}
  await new Promise(resolve=>setTimeout(resolve,6));
 }
 throw Error('More page did not become available');
}


test('Profile development uses only verified repeated samples, not invented changes',()=>{
 const rows=[
  {metric:'power',value:9000000,quality:'observed',captured_at:'2026-10-14T10:00:00Z'},
  {metric:'power',value:8500000,quality:'corrected',captured_at:'2026-10-07T10:00:00Z'},
  {metric:'kills',value:200000,quality:'observed',captured_at:'2026-10-14T10:00:00Z'},
  {metric:'kills',value:10000,quality:'inferred',captured_at:'2026-10-07T10:00:00Z'}
 ];
 const metrics=profileMetricChanges(rows);
 const power=metrics.find(x=>x.metric==='power'),kills=metrics.find(x=>x.metric==='kills');
 assert.equal(power.delta,500000);
 assert.equal(power.deltaSinceFirst,500000);
 assert.equal(power.count,2);
 assert.equal(kills.delta,null);
 assert.equal(kills.deltaSinceFirst,null);
});

test('VS priority is NOT OCR review count; VS player opens real dossier, history and return',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=dom.window;dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 const id='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
 const member={id,name:'Synthetic Player Long Name',rank:'R2',status:'active',power:9000000,kills:200000,donations_weekly:7000};
 const sample={
  member,stats:[
   {metric:'power',value:9000000,quality:'observed',captured_at:'2026-10-14T10:00:00Z'},
   {metric:'power',value:8500000,quality:'corrected',captured_at:'2026-10-07T10:00:00Z'},
   {metric:'kills',value:200000,quality:'observed',captured_at:'2026-10-14T10:00:00Z'}
  ],
  weeks:[
   {week:'2026-W41',state:'preliminary',weekly_points:85000000,verified_days:3,verified_goal_days:2,uncertain_days:3},
   {week:'2026-W40',state:'final',weekly_points:82000000,verified_days:6,verified_goal_days:5,uncertain_days:0},
   {week:'2026-W39',state:'final',weekly_points:80000000,verified_days:6,verified_goal_days:4,uncertain_days:0}
  ],days:[
   ...Array.from({length:6},(_,weekday)=>({week:'2026-W40',weekday,quality:'observed',points:weekday===0?3700000:5300000})),
   ...Array.from({length:6},(_,weekday)=>({week:'2026-W39',weekday,quality:'observed',points:4000000})),
   {week:'2026-W41',weekday:0,quality:'observed',points:5000000}
  ],
  events:[{recorded_at:'2026-10-01',event:'joined',previous:'none',current:'R2'}],
  rides:[],dice_wins:[],achievements:[]
 };
 const weeks=[{week:'2026-W41',priority:29,failedDays:50,unknownDays:10,perfect:4,
   dayTotals:[{weekday:0,passed:50,failed:20,unknown:5}],
   members:[{id,name:member.name,rank:'R2',failed:3,unknown:1,
     days:[{weekday:0,verified:true,points:1200000}]}]}];
 const routes=[];
 globalThis.fetch=async url=>{
  const path=new URL(url).pathname;routes.push(path);
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Officer',role:'R4'});
  if(path==='/api/overview')return Response.json({active:94,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],absences:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',history:[],calendar:[],counts:{}});
  if(path==='/api/vs-intelligence')return Response.json({weeks});
  if(path.startsWith('/api/vs-source/'))return Response.json({member_name:member.name,value:1200000,source:null});
  if(path.startsWith('/api/vs-days/')){
   const png=new Uint8Array(100);png.set([137,80,78,71,13,10,26,10]);
   return new Response(png,{status:200,headers:{'Content-Type':'image/png','X-Evidence-Source':'direct'}});
  }
  if(path==='/api/members')return Response.json([member]);
  if(path==='/api/member/'+id)return Response.json(sample);
  if(path==='/api/activity'){
   assert.equal(new URL(url).searchParams.get('member_id'),id);
   return Response.json([{actor:'Synthetic Officer',action:'rank_update',at:'2026-10-02T12:00:00Z'}]);
  }
  throw Error('Unexpected '+path);
 };
 const mount=dom.window.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<130;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'UI did not settle')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='synthetic';
 q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('[data-officer-tab=vs]'));
 q('[data-officer-tab=vs]').click();await until(()=>q('.native-vs-single-insight'));
 assert.match(q('.native-vs-single-insight').textContent,/29/);
 assert.match(q('[data-native-action=review-open]').textContent,/Prüffälle · 0/);
 assert.doesNotMatch(q('[data-native-action=review-open]').textContent,/29/);
 q('.native-vs-group summary').click();
 await until(()=>q('[data-native-member="'+id+'"]'));
 assert.ok(q('[data-native-vs-image="2026-W41|'+id+'|0"]'));
 q('[data-native-vs-image="2026-W41|'+id+'|0"]').click();
 await until(()=>q('#native-vs-evidence-image img'));
 assert.ok(routes.includes('/api/vs-days/2026-W41/'+id+'/0/evidence'));
 q('[data-native-vs-image-close]').click();
 await until(()=>!q('#native-vs-evidence-viewer'));
 q('[data-native-member="'+id+'"]').click();
 await until(()=>q('.native-profile h3'));
 assert.equal(q('.native-profile h3').textContent,member.name);
 assert.match(q('[data-native-member-history]').textContent,/joined.*none.*R2/s);
 assert.ok(!routes.includes('/api/activity'));
 q('[data-native-member-history]').open=true;
 await until(()=>q('#native-person-log').textContent.includes('Synthetic Officer'));
 assert.ok(routes.includes('/api/activity'));
 assert.match(q('[data-lw-kpi=power]').textContent,/\+500.000.*2026-10-14/);
 assert.match(q('.native-lw-total-change').textContent,/Gesamt seit 2026-10-07: \+500.000/);
 assert.match(q('[data-lw-kpi=kills]').textContent,/Noch kein Vergleich/);
 assert.match(q('.native-profile-weeks').textContent,/6.200.000 zum 2026-W39/);
 assert.match(q('.native-profile-weeks').textContent,/Vorläufig/);
 assert.match(q('.native-profile-weeks').textContent,/Teilstand 5\.000\.000/);
 assert.doesNotMatch(q('.native-profile-weeks').textContent,/Wochenbeleg fehlt|Originalbeleg ansehen/);
 assert.equal(q('[data-native-vs-image="2026-W40|'+id+'|6"]'),null);
 assert.ok(routes.includes('/api/member/'+id));
 assert.ok(q('[data-native-vs-image="2026-W40|'+id+'|0"]'));
 q('[data-native-vs-image="2026-W40|'+id+'|0"]').click();
 await until(()=>q('#native-vs-evidence-image img'));
 assert.ok(routes.includes('/api/vs-days/2026-W40/'+id+'/0/evidence'));
 q('[data-native-vs-image-close]').click();
 await until(()=>!q('#native-vs-evidence-viewer'));
 q('[data-native-member-close]').click();
 await until(()=>q('.native-vs-single-insight')&&!q('.native-profile'));
 assert.ok(q('[data-native-member="'+id+'"]'),'Return to originating VS results');
});

test('Unavailable player dossier displays useful retry without making roster disappear',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=dom.window;dom.window.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 globalThis.fetch=async url=>{
  const path=new URL(url).pathname;
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Officer',role:'R4'});
  if(path==='/api/overview')return Response.json({active:1,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',history:[],calendar:[],counts:{}});
  if(path==='/api/members')return Response.json([{id:'member-1',name:'Test',rank:'R2',status:'active'}]);
  if(path==='/api/member/member-1')return Response.json({error:'Service temporarily unavailable'},{status:503});
  throw Error(path);
 };
 const mount=dom.window.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'not settled')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('[data-officer-tab=members]'));q('[data-officer-tab=members]').click();
 await until(()=>q('[data-native-member]'));q('[data-native-member]').click();
 await until(()=>q('#native-person [role=alert]'));
 assert.match(q('#native-person [role=alert]').textContent,/Service temporarily unavailable/);
 assert.ok(q('[data-native-member="member-1"]'));
});

test('R5 can choose eligible officers and create a member; codes appear once, without persistence',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const win=dom.window,prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=win;win.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 const member={id:'r4-new',name:'Synthetic Deputy',rank:'R4',lifecycle:'active',blacklisted:0};
 const posts=[],resultCode='RZSN-ABCD-EFGH-JKLM-NPQR-STUV';
 globalThis.fetch=async(url,opt={})=>{
  const path=new URL(url).pathname;posts.push([path,opt.method||'GET',opt.body]);
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Chief',role:'R5'});
  if(path==='/api/overview')return Response.json({active:10,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',calendar:[],history:[],counts:{}});
  if(path==='/api/officer-access')return Response.json({accounts:[{id:'chief-id',ingame_name:'Chief',role:'R5',enabled:1,member_id:null}]});
  if(path==='/api/member-registry'){
   return Response.json({members:[member],counts:{active:1,former:0,blacklisted:0}});
  }
  if(path==='/api/officer-access/issue')return Response.json({ok:true,role:'R4',ingame_name:member.name,member_id:member.id,officer_id:'issued-synthetic',code:resultCode});
  if(path==='/api/member-registry/create')return Response.json({ok:true,member_id:'new-player'});
  throw Error('Unexpected '+path);
 };
 const mount=win.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<120;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'UI did not settle')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.native-officer-badge')?.textContent.includes('R5 · Chief'));
 await openMore(mount);
 await until(()=>q('[data-officer-tab=access]'));
 await openMore(mount);
 q('[data-officer-tab=access]').click();await until(()=>q('[data-native-access-mode=issue]'));
 q('[data-native-access-mode=issue]').click();
 assert.equal(q('#native-access-save [name=member_id]').options.length,2);
 q('#native-access-save [name=member_id]').value=member.id;
 q('#native-access-save [name=reason]').value='Approved deputy onboarding';
 q('#native-access-save').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('#native-credential-output'));
 assert.equal(q('#native-credential-output').value,resultCode);
 assert.ok(posts.some(([path,method])=>path==='/api/officer-access/issue'&&method==='POST'));
 q('[data-officer-tab=members]').click();
 q('[data-officer-tab=registry]').click();await until(()=>q('[data-native-member-create]'));
 assert.equal(q('#native-credential-output'),null,'One-time code hidden after leaving access tab');
 q('[data-native-member-create]').click();
 q('#native-member-create-save [name=name]').value='Manual Player';
 q('#native-member-create-save [name=rank]').value='R2';
 q('#native-member-create-save [name=reason]').value='Approved manual addition';
 q('#native-member-create-save').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>posts.some(([path,method])=>path==='/api/member-registry/create'&&method==='POST'));
 const payload=JSON.parse(posts.find(([path,method])=>path==='/api/member-registry/create'&&method==='POST')[2]);
 assert.deepEqual({name:payload.name,rank:payload.rank},{name:'Manual Player',rank:'R2'});
 await until(()=>q('[data-native-member-create]')&&!q('#native-member-create-save'));
});

test('R4 can rotate own code but not issue or reset other accounts',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const win=dom.window,prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=win;win.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 globalThis.fetch=async url=>{
  const path=new URL(url).pathname;
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Deputy',role:'R4'});
  if(path==='/api/overview')return Response.json({active:1,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',history:[],calendar:[],counts:{}});
  if(path==='/api/officer-access')return Response.json({accounts:[{id:'deputy',role:'R4',ingame_name:'Deputy',enabled:1}]});
  if(path==='/api/member-registry')return Response.json({members:[],counts:{active:0,former:0,blacklisted:0}});
  throw Error(path);
 };
 const mount=win.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'UI did not settle')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.native-officer-badge')?.textContent.includes('R4 · Deputy'));
 await openMore(mount);
 await until(()=>q('[data-officer-tab=access]'));
 await openMore(mount);
 q('[data-officer-tab=access]').click();await until(()=>q('[data-native-access-mode=self]'));
 assert.equal(q('[data-native-access-mode=issue]'),null);
 assert.equal(q('[data-native-access-mode=reset]'),null);
 q('[data-native-access-mode=self]').click();
 assert.ok(q('#native-access-save [name=current_code]'));
 q('[data-officer-tab=members]').click();
 q('[data-officer-tab=registry]').click();await until(()=>q('[data-native-member-create]'));
 q('[data-native-member-create]').click();
 const options=[...q('#native-member-create-save [name=rank]').options].map(x=>x.value);
 assert.deepEqual(options,['R1','R2','R3']);
});

test('R5 explicitly links a legacy account and can disable access without exposing any code',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const win=dom.window,prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=win;win.HTMLElement.prototype.scrollIntoView=()=>{};win.confirm=()=>true;
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 const account={id:'old-r4',ingame_name:'Legacy Officer',role:'R4',enabled:1,member_id:null};
 const me={id:'r5-current',ingame_name:'Chief',role:'R5',enabled:1,member_id:null};
 const r4={id:'real-r4',name:'Verified Member',rank:'R4',lifecycle:'active',blacklisted:0};
 const r5={id:'real-r5',name:'Chief',rank:'R5',lifecycle:'active',blacklisted:0};
 const requests=[];
 globalThis.fetch=async(url,opt={})=>{
  const path=new URL(url).pathname;requests.push([path,opt.method||'GET',opt.body]);
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Chief',role:'R5'});
  if(path==='/api/overview')return Response.json({active:2,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',calendar:[],history:[],counts:{}});
  if(path==='/api/officer-access')return Response.json({accounts:[me,account]});
  if(path==='/api/member-registry')return Response.json({members:[r4,r5],counts:{active:2}});
  if(path==='/api/officer-access/link'){
   const body=JSON.parse(opt.body);account.member_id=body.member_id;
   return Response.json({ok:true,officer_id:account.id,member_id:body.member_id});
  }
  if(path==='/api/officer-access/disable'){
   account.enabled=0;return Response.json({ok:true,disabled:true,sessions_revoked:true});
  }
  throw Error(path);
 };
 const mount=win.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<140;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'UI did not settle')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.native-officer-badge')?.textContent.includes('R5 · Chief'));
 await openMore(mount);
 await until(()=>q('[data-officer-tab=access]'));
 await openMore(mount);
 q('[data-officer-tab=access]').click();await until(()=>q('[data-native-access-link=old-r4]'));
 assert.match(q('.native-evidence-note').textContent,/2 bestehende Offizierszugänge/);
 q('[data-native-access-link=old-r4]').click();
 const form=q('#native-access-save');
 assert.equal(form.dataset.mode,'link');
 const values=[...form.elements.namedItem('member_id').options].map(x=>x.value);
 assert.deepEqual(values,['',r4.id],'R5 names must not be offered for a legacy R4 account');
 form.elements.namedItem('member_id').value=r4.id;
 form.elements.namedItem('reason').value='R5 personally confirmed identity';
 form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>account.member_id===r4.id&&q('[data-native-access-link=old-r4]')===null&&q('[data-native-access-disable=old-r4]'));
 assert.equal(q('[data-native-access-link=old-r4]'),null);
 assert.equal(q('#native-credential-output'),null);
 const post=requests.find(([url,method])=>url==='/api/officer-access/link'&&method==='POST');
 assert.deepEqual(JSON.parse(post[2]),{officer_id:'old-r4',member_id:r4.id,reason:'R5 personally confirmed identity'});
 q('[data-native-access-disable=old-r4]').click();
 const disableForm=q('#native-access-save');
 disableForm.elements.namedItem('reason').value='Officer access retired by R5';
 disableForm.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>!account.enabled&&q('#native-access-result')?.textContent.includes('deaktiviert'));
 assert.match(q('#native-access-result').textContent,/deaktiviert/);
 assert.equal(q('[data-native-access-disable=old-r4]'),null);
});

test('Site owner Luna remains R4 in-game but sees and uses all R5-only management UI',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const win=dom.window,prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=win;win.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 const lunaAccount={id:'officer-luna',ingame_name:'Luna',role:'R4',enabled:1,is_site_owner:1,member_id:null};
 const other={id:'officer-other',ingame_name:'Deputy',role:'R4',enabled:1,is_site_owner:0,member_id:null};
 const lunaMember={id:'luna-member',name:'Luna',rank:'R4',lifecycle:'active',blacklisted:0};
 const deputyMember={id:'deputy-member',name:'Deputy',rank:'R4',lifecycle:'active',blacklisted:0};
 globalThis.fetch=async url=>{
  const path=new URL(url).pathname;
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Luna',role:'R4',siteOwner:true});
  if(path==='/api/overview')return Response.json({active:2,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',calendar:[],history:[],counts:{}});
  if(path==='/api/officer-access')return Response.json({accounts:[lunaAccount,other]});
  if(path==='/api/member-registry')return Response.json({members:[lunaMember,deputyMember],counts:{active:2,former:0,blacklisted:0}});
  throw Error(path);
 };
 const mount=win.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<130;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'UI did not settle')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 q('[name=code]').value='synthetic';q('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}));
 await until(()=>q('.native-officer-badge')?.textContent.includes('R4 · Luna · Website-Eigentümerin'));
 await openMore(mount);
 await until(()=>q('[data-officer-tab=access]'));
 assert.match(q('.native-officer-badge').textContent,/R4 · Luna · Website-Eigentümerin/);
 await openMore(mount);
 q('[data-officer-tab=access]').click();
 await until(()=>q('[data-native-access-mode=issue]'));
 assert.ok(q('[data-native-access-mode=reset]'));
 assert.ok(q('[data-native-access-link=officer-other]'));
 assert.equal(q('[data-native-access-disable=officer-luna]'),null);
 q('[data-officer-tab=members]').click();
 q('[data-officer-tab=registry]').click();
 await until(()=>q('[data-native-member-create]'));
 q('[data-native-member-create]').click();
 assert.deepEqual([...q('#native-member-create-save [name=rank]').options].map(x=>x.value),['R1','R2','R3','R4','R5']);
 q('[data-registry-edit=deputy-member]').click();
 assert.equal(q('#registry-save [name=rank]').options.length,5);
});

test('A late 401 from an old session cannot revoke a newer owner login',async t=>{
 const dom=new JSDOM('<main id="mount"></main>',{url:'https://lunas-empire.github.io/#admin'});
 const win=dom.window,prevWindow=globalThis.window,prevFetch=globalThis.fetch;
 globalThis.window=win;win.HTMLElement.prototype.scrollIntoView=()=>{};
 t.after(()=>{clearOfficer();globalThis.window=prevWindow;globalThis.fetch=prevFetch;dom.window.close()});
 let resolveOldOverview,overviewCalls=0;
 const oldOverview=new Promise(resolve=>{resolveOldOverview=resolve});
 globalThis.fetch=async url=>{
  const path=new URL(url).pathname;
  if(path==='/api/native-login')return Response.json({token:'synthetic',name:'Luna',role:'R4',siteOwner:true});
  if(path==='/api/overview')return ++overviewCalls===1?oldOverview:Response.json({active:1,reviews:0});
  if(path==='/api/operations')return Response.json({tasks:[],events:[],members:[]});
  if(path==='/api/train-manager')return Response.json({today:'2026-10-14',calendar:[],history:[],counts:{}});
  if(path==='/api/officer-alerts')return Response.json({});
  if(path==='/api/officer-access')return Response.json({error:'Session disabled'},{status:401});
  throw Error(path);
 };
 const mount=win.document.querySelector('#mount'),q=s=>mount.querySelector(s);
 const until=async fn=>{for(let i=0;i<120;i++){if(fn())return;await new Promise(r=>setTimeout(r,5))}assert.ok(fn(),'UI did not settle')};
 initNativeAdmin(mount);await renderNativeAdmin(mount);
 const login=()=>{q('[name=code]').value='synthetic';q('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true}))};
 login();await until(()=>overviewCalls===1&&hasOfficer());
 const oldTarget=q('#native-admin-content');
 clearOfficer();await renderNativeAdmin(mount);
 login();await until(()=>overviewCalls===2&&q('.native-dashboard'));
 resolveOldOverview(Response.json({error:'Old session expired'},{status:401}));
 await until(()=>!oldTarget?.isConnected&&q('.native-dashboard'));
 assert.ok(!q('.native-dashboard').textContent.includes('Old session expired'));
 assert.equal(hasOfficer(),true);
 assert.match(q('.native-officer-badge').textContent,/R4 · Luna · Website-Eigentümerin/);
 q('[data-officer-tab=access]').click();
 await until(()=>!hasOfficer());
});
