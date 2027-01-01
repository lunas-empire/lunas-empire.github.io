// All authenticated traffic is intercepted before navigating, including on Luna.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {mockedOfficer,crew} from './officer-fixtures.mjs';
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const pw=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const server=process.argv.includes('--staging')?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=server?'http://127.0.0.1:'+server.address().port+'/':'https://lunas-empire.github.io/';
const browser=await pw[engine].launch();
import {OFFICER_LANGUAGES} from '../assets/native-admin-i18n.js';
const sizes=[[320,568],[375,667],[375,812],[390,844],[414,896],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080],[844,390]];
const problems=new Set();
let count=0;
async function session(lang,theme){
 const role=theme==='dark'?'R5':'R4';
 const ctx=await browser.newContext({locale:lang,viewport:{width:320,height:568},serviceWorkers:'block',colorScheme:theme,reducedMotion:'reduce'});
 try{
  const p=await ctx.newPage();
  const {errors,misses,calls}=await mockedOfficer(p,url,{role,lang,theme});
  assert.ok((await p.textContent('#build-version')).includes(BUILD_VERSION_BASE+'-staging'));
  assert.deepEqual(await p.evaluate(()=>[document.documentElement.lang,document.documentElement.dir,document.documentElement.dataset.theme]),[lang,lang==='ar'?'rtl':'ltr',theme]);
  const check=async (name,selector)=>{
   await p.waitForSelector(selector);
   for(const [width,height] of sizes){
    await p.setViewportSize({width,height});
    const result=await p.evaluate(()=>{
     const bad=[],doc=document.documentElement;
     if(doc.scrollWidth>innerWidth+1)bad.push('page+'+(doc.scrollWidth-innerWidth));
     const lang=document.querySelector('#language'),label=lang.closest('.language');
     const code=doc.lang.toUpperCase(),visible=getComputedStyle(label,'::after');
     if(label.dataset.code!==code||!visible.content.includes(code)||getComputedStyle(lang).appearance!=='none'||visible.color==='rgba(0, 0, 0, 0)')bad.push('language label');
     for(const ctrl of [lang,document.querySelector('#theme-toggle'),document.querySelector('#menu>summary')]){
      const box=ctrl.getBoundingClientRect();
      if(box.width<43.9||box.height<43.9||box.left<-.5||box.right>innerWidth+.5)bad.push((ctrl.id||'menu')+' target');
     }
     const back=document.querySelector('.site-header [data-home-label]');
     if(back.scrollWidth>back.clientWidth+1||back.offsetHeight>back.closest('.site-header').offsetHeight)bad.push('home link overflow');
     const targets='.oc-logout,.oc-action,.oc-shortcuts button,.native-primary-tab,.native-hub-tile,.oc-measure,.oc-profile-actions button,.rz-tab,.oc-open-ride,.oc-crew button,.oc-report-link,.oc-detail .oc-item,.native-readiness-toolbar select';
     for(const el of document.querySelectorAll(targets)){
      const rect=el.getBoundingClientRect();
      if(!rect.width||!rect.height)continue;
      if(rect.height<43.9||rect.width<43.9)bad.push([el.className,'size',rect.width,rect.height].join(' '));
      if(el.scrollWidth-el.clientWidth>2)bad.push(el.className+' overflow '+(el.scrollWidth-el.clientWidth));
     }
     return [...new Set(bad)];
    });
    for(const error of result)problems.add([name,lang,width,theme,error].join(' '));
    count++;
   }
  };
  const click=q=>p.locator(q).first().click(),home=async()=>{
   await click('.oc-start');await p.waitForSelector('.oc-dashboard');
  };
  const tab=key=>click('.native-primary-tab[data-officer-tab="'+key+'"]');
  await check('home','.oc-dashboard');
  if(process.argv.includes('--header')){
   assert.deepEqual(errors,[]);assert.deepEqual(misses,[]);
   return;
  }
  await p.fill('#oc-query',crew[1].name);
  await click('[data-oc-result="0"]');await check('profile','.oc-measures');
  assert.equal(await p.innerText('.native-profile h3'),crew[1].name);
  await click('[data-oc-metric=donations]');await check('detail','.oc-detail');
  await p.keyboard.press('Escape');await p.waitForSelector('.oc-detail',{state:'detached'});
  await home();await tab('train');await check('train','.td-ticket');
  await click('[data-td-card="2"] [data-td=driver]');await check('crew','.td-picker');
  await click('[data-td=close]');await p.waitForSelector('dialog[open]',{state:'hidden'});
  await click('[data-td=handover]');await check('handover','.rz-check[open]');
  await click('[data-td=close]');await p.waitForSelector('dialog[open]',{state:'hidden'});
  await home();await tab('vs');await check('vs','.native-vs-kpis');
  await home();await click('.oc-shortcuts [data-native-action=donations-open]');await check('gifts','.native-donation-tiles');
  for(const area of ['alliance','reports','more']){
   await home();await tab(area);await check(area,'.native-hub-tile');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(misses,[]);
  assert.deepEqual(calls.filter(([verb])=>verb==='POST').map(a=>a[1]),['native-login']);
 }finally{await ctx.close()}
}
try{
 const sample=process.argv.includes('--sample');
 const langs=sample?['de','ar','ja']:OFFICER_LANGUAGES;
 for(const lang of langs)for(const theme of (sample?['light']:['light','dark']))await session(lang,theme);
 console.log(engine,url,BUILD_VERSION_BASE,count+' officer viewports',problems.size+' issues',[...problems].slice(0,20));
 assert.equal(problems.size,0);
}finally{await browser.close();server?.close()}
