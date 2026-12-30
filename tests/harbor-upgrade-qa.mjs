// Browser migration of the actual previous site. All old resources stay in memory.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {createPublicServer} from '../scripts/serve.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {STORAGE_KEY} from '../assets/resistance-profile.js';
import {readFileSync} from 'node:fs';

const {chromium}=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const previous=process.env.RZSN_PREVIOUS||'7b07ce57';
assert.match(previous,/^[0-9a-f]{7,40}$/);
const files=new Map();
function historic(path){
  if(!files.has(path))files.set(path,execFileSync('git',['show',previous+':'+path],{maxBuffer:8000000}));
  return files.get(path);
}
const server=createPublicServer(),serve=server.listeners('request')[0];
let mode='previous',dropped=0;
const worker=readFileSync('service-worker.js','utf8');
const previousVersion=historic('service-worker.js').toString().match(/rzsn-shell-([^']+)'/)[1];
assert.notEqual(previousVersion,BUILD_VERSION_BASE);
server.removeListener('request',serve);
server.on('request',(req,res)=>{
  const path=req.url.split('?')[0];
  const send=(type,body,status=200)=>{
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});
    res.end(body);
  };
  // Older shells included a retired roster graphic. Exercise those cache entries with public art only.
  if(mode==='previous'&&path==='/assets/member/rzsn-desert-storm/friday-announcement.webp')
    return send('image/webp',readFileSync('assets/port/harbor.webp'));
  if((mode==='previous'||req.url.endsWith('?v='+previousVersion))&&
      /^\/(?:index\.html|service-worker\.js|assets\/[a-z0-9-]+\.(?:css|js))?$/.test(path)){
    const type=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html';
    return send(type,historic(path.slice(1)||'index.html'));
  }
  if(mode!=='previous'&&path==='/service-worker.js')return send('text/javascript',worker+'\n// test '+mode);
  if(mode==='interrupted'&&path==='/assets/config.js'){dropped++;return res.destroy();}
  if(mode==='missing'&&path==='/index.html')return send('text/html','Not found',404);
  if(mode==='invalid'&&path==='/index.html')return send('text/html','<html>Maintenance</html>');
  if(mode==='stale'&&path==='/assets/priority.js')return send('text/javascript',historic('assets/priority.js').toString()+'\n// stale');
  if(mode==='optional'&&path==='/assets/port/wiki-alliance.webp')return send('text/html','Not found',404);
  if(path==='/assets/member/test-private.png')return send('image/png','fake');
  return serve(req,res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch();
const context=await browser.newContext({locale:'de-DE',timezoneId:'Europe/Berlin',viewport:{width:375,height:812}});
await context.addInitScript(()=>{window.__GUIDE_TEST_DATE__='2026-12-26T14:00:00Z';});
const page=await context.newPage();
page.setDefaultTimeout(12000);
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
const assertReady=async(p=page)=>p.waitForFunction(()=>!!navigator.serviceWorker.controller);
const getCaches=()=>page.evaluate(()=>caches.keys());
async function update(){
  return page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    const result=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('No updatefound')),10000);
      reg.addEventListener('updatefound',()=>{
        const incoming=reg.installing;
        incoming.addEventListener('statechange',()=>{
          if(['redundant','installed'].includes(incoming.state)){
            clearTimeout(timer);
            resolve(incoming.state);
          }
        });
      },{once:true});
    });
    await reg.update();
    return result;
  });
}
try{
  await page.goto(base+'#quick');
  await page.evaluate(()=>navigator.serviceWorker.register('/service-worker.js').then(()=>true));
  await assertReady();
  assert.ok((await getCaches()).includes('rzsn-shell-'+previousVersion));
  await page.evaluate(async()=>{
    await caches.open('another-application');
    localStorage.setItem('test-other','untouched');
  });
  await page.selectOption('#language','fr');
  await page.click('#theme-toggle');
  const theme=await page.getAttribute('html','data-theme');
  await page.locator('[data-shield-check]').check({force:true});
  await page.goto(base+'#vs');
  // From .10 onward VS links into the same daily checklist.
  if(await page.locator('[data-task-bridge="vs"]').count())await page.locator('[data-task-bridge="vs"][data-scope="today"]').click();
  await page.locator('[data-check="groupWar"]').evaluate(input=>input.click());
  const hasCenter=Number(previousVersion.split('harbor.')[1])>=17;
  if(hasCenter){
    await page.goto(base+'#season/resistance');
    await page.locator('[data-rc-form=quick] [name=furnace]').fill('11');
    await page.locator('[data-rc-form=quick] [name=weekly]').check();
    await page.click('[data-rc-form=quick] .rc-save');
    await page.waitForSelector('.rc-results');
  }
  const old=await page.evaluate(()=>({...localStorage}));
  if(hasCenter)assert.equal(JSON.parse(old[STORAGE_KEY]).furnace,11);
  assert.equal(old['rzsn-enemy-buster-shield-2026-12-26'],'true');
  assert.equal(JSON.parse(old['rzsn-vs-2026-12-26']).groupWar,true);
  await page.goto(base+'#quick');
  for(mode of ['missing','invalid','stale','interrupted']){
    assert.equal(await update(),'redundant',mode);
    assert.ok((await getCaches()).includes('rzsn-shell-'+previousVersion));
    assert.equal(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration()).waiting),false);
  }
  assert.ok(dropped>0);
  mode='optional';
  assert.equal(await update(),'installed');
  console.log(previousVersion,'→',BUILD_VERSION_BASE,'rejected 404, HTML, stale JS, interrupted install. Optional failure accepted.');
  const tab=await context.newPage();
  await tab.goto(base+'#quick');
  await tab.waitForSelector('#apply-release');
  // Early builds could pre-confirm a future Saturday. Only retain a timestamped report for the active day.
  const recorded=old['rzsn-enemy-buster-shield-2026-12-26-at'];
  assert.equal(await tab.isChecked('[data-shield-check]'),recorded===String(Date.parse('2026-12-26T14:00:00Z')));
  assert.equal(await tab.evaluate(()=>localStorage.getItem('rzsn-enemy-buster-shield-2026-12-26')),'true');
  await tab.locator('[data-shield-check]').check();
  let reloads=0;
  tab.on('load',()=>{reloads++;});
  await Promise.all([tab.waitForEvent('load'),tab.click('#apply-release')]);
  await assertReady(tab);
  assert.equal(reloads,1);
  assert.equal(await tab.locator('#apply-release').isVisible(),false);
  assert.equal(await tab.locator('#build-version').textContent(),BUILD_VERSION_BASE+'-staging');
  assert.equal(await tab.getAttribute('html','lang'),'fr');
  assert.equal(await tab.getAttribute('html','data-theme'),theme);
  assert.equal(await tab.isChecked('[data-check="groupWar"]'),true);
  assert.equal(await tab.isChecked('[data-shield-check]'),true);
  const oldTab=await page.evaluate(()=>({version:document.querySelector('script[type="module"]').src,storage:{...localStorage}}));
  assert.ok(oldTab.version.includes(previousVersion),'never reload other tabs');
  for(const [key,value] of Object.entries(old))assert.equal(oldTab.storage[key],value,key);
  const names=await getCaches();
  assert.ok(names.includes('another-application'));
  assert.ok(!names.includes('rzsn-shell-'+previousVersion));
  const keys=await tab.evaluate(async name=>{
    await fetch('/assets/member/test-private.png',{headers:{Authorization:'synthetic'}});
    return (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname);
  },'rzsn-shell-'+BUILD_VERSION_BASE);
  assert.ok(keys.includes('/index.html')&&!keys.some(k=>k.includes('test-private')||k.startsWith('/admin/')||k.startsWith('/api/')));
  assert.ok(!keys.some(k=>k.endsWith('/friday-announcement.webp')));
  await context.setOffline(true);
  await tab.reload();
  await tab.waitForSelector('.offline-notice');
  assert.equal(await tab.isChecked('[data-check="groupWar"]'),true);
  assert.equal(await tab.isChecked('[data-shield-check]'),true);
  await tab.locator('[data-shield-check]').uncheck({force:true});
  await tab.reload();
  assert.equal(await tab.isChecked('[data-shield-check]'),false);
  await tab.goto(base+'#guides/s2-heat');
  assert.equal(await tab.locator('main [data-guide-id]').count(),1);
  await tab.goto(base+'#season/resistance');
  if(hasCenter){
    await tab.waitForSelector('.rc-results');
    assert.equal(await tab.evaluate(key=>localStorage.getItem(key),STORAGE_KEY),old[STORAGE_KEY]);
    assert.match(await tab.innerText('.rc-lead'),/2\s*250/);
  }else{
    await tab.waitForSelector('[data-rc-form=quick]');
    assert.equal(await tab.evaluate(key=>localStorage.getItem(key),STORAGE_KEY),null);
  }
  if(!hasCenter&&process.argv.includes('--rollback')){
    await tab.fill('[data-rc-form=quick] [name=furnace]','11');
    await tab.check('[data-rc-form=quick] [name=weekly]');
    await tab.click('[data-rc-form=quick] .rc-save');
    await tab.waitForSelector('.rc-results');
  }
  await tab.goto(base+'s1/');
  await tab.waitForURL(/#season\/archive/);
  await context.setOffline(false);
  await tab.waitForSelector('.offline-notice',{state:'hidden'});
  if(process.argv.includes('--rollback')){
    await tab.goto(base+'#quick');
    const saved=await tab.evaluate(key=>localStorage.getItem(key),STORAGE_KEY);
    assert.equal(JSON.parse(saved).furnace,11);
    mode='previous';
    assert.equal(await update(),'installed');
    await tab.waitForSelector('#apply-release');
    await Promise.all([tab.waitForEvent('load'),tab.click('#apply-release')]);
    await assertReady(tab);
    assert.equal(await tab.textContent('#build-version'),previousVersion+'-staging');
    assert.ok((await getCaches()).includes('rzsn-shell-'+previousVersion));
    await context.setOffline(true);
    await tab.reload();
    await tab.waitForSelector('.offline-notice');
    assert.equal(await tab.getAttribute('html','lang'),'fr');
    assert.equal(await tab.getAttribute('html','data-theme'),theme);
    assert.equal(await tab.isChecked('[data-check="groupWar"]'),true);
    assert.equal(await tab.isChecked('[data-shield-check]'),false);
    assert.equal(await tab.evaluate(key=>localStorage.getItem(key),STORAGE_KEY),saved);
    assert.equal(await tab.evaluate(()=>localStorage.getItem('test-other')),'untouched');
    if(hasCenter){
      await tab.goto(base+'#season/resistance');
      await tab.waitForSelector('.rc-results');
      assert.match(await tab.innerText('.rc-lead'),/2\s*250/);
    }
    console.log('PASS local rollback to',previousVersion,'and offline restart without losing the new profile');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS activation, preserved previous tab and unrelated data, French, theme, shield and task, offline resistance, archive, cache boundaries');
}finally{
  await browser.close();
  server.close();
}
