// Run with an existing Playwright installation. No credentials or real member data.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {publicStagingAsset} from './harbor-staging-assets.mjs';
import {createPublicServer} from '../scripts/serve.js';
import {LANGUAGES} from '../assets/i18n.js';
import {BUILD_VERSION_BASE} from '../assets/config.js';
import {ITEMS} from '../assets/guide-library-nav.js';
import {POLAR_GUIDES} from '../assets/polar-storm.js';
import {SEASON_LIBRARY_GUIDES} from '../assets/season-library.js';
import {GUIDE_TEXT} from '../assets/guide-text.js';

const playwright=createRequire(import.meta.url)(process.env.RZSN_PLAYWRIGHT||'playwright');
const engine=process.argv.includes('--webkit')?'webkit':'chromium';
const live=process.argv.includes('--staging');
const matrix=process.argv.includes('--matrix');
const server=live?null:createPublicServer();
if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=live?'https://lunas-empire.github.io/':'http://127.0.0.1:'+server.address().port+'/';
const browser=await playwright[engine].launch();
const problems=new Set(),counts={layouts:0,guides:0,images:0};
const ids=[...Object.values(ITEMS).flat(),...Object.keys(GUIDE_TEXT).filter(id=>id.startsWith('vs-')),
  ...Object.keys(POLAR_GUIDES),...Object.keys(SEASON_LIBRARY_GUIDES),'season-celebration'];
assert.equal(new Set(ids).size,74);
const sizes=[[320,568],[375,667],[375,812],[390,844],[414,896],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080],[844,390]];
const views=['home','quick','vs','daily','today','season','guides','guides/topic/power','guides/search?q=Ofen','guides/s2-heat'];
const subviews=['daily?scope=week','daily?filter=unavailable','vs?date=2026-12-23','season/week/1','season/archive',
  ...['survival','alliance','schedule'].map(t=>'season/topic/'+t),...['alliance','vs','economy','season','season/archive','season/week/1'].map(t=>'guides/topic/'+t)];
const issue=value=>problems.add(value);
async function openPage(lang='de',theme='dark',date='2026-12-26T12:00:00Z') {
  const context=await browser.newContext({locale:'de-DE',viewport:{width:320,height:568},serviceWorkers:'block',colorScheme:theme,timezoneId:'Europe/Berlin'});
  const page=await context.newPage();
  if(live)await page.route(base+'**',publicStagingAsset);
  page.setDefaultTimeout(12000);
  page.on('pageerror',err=>issue('Exception '+err.message));
  page.on('console',m=>{if(m.type()==='error')issue(m.text().slice(0,200));});
  page.on('response',res=>{if(res.status()>=400)issue(res.status()+' '+res.url());});
  await page.addInitScript(({lang,theme,date})=>{
    localStorage.setItem('rzsn-language',JSON.stringify(lang));
    localStorage.setItem('rzsn-theme',JSON.stringify(theme));
    window.__GUIDE_TEST_DATE__=date;
  },{lang,theme,date});
  await page.goto(base+'#home',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.port-link');
  assert.match(await page.locator('#build-version').textContent(),new RegExp(BUILD_VERSION_BASE+'-staging'));
  return page;
}
async function inspect(page,paths,lang,theme,articles=false){
  const found=await page.evaluate(async({paths,lang,theme,articles})=>{
    const issues=new Set();
    const main=document.querySelector('main');
    const bad=(path,reason)=>issues.add([lang,theme,innerWidth,path,reason].join(' '));
    for(const path of paths){
      if(location.hash!=='#'+path){
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(new Error('No hashchange for '+location.hash+' → '+path)),2500);
          window.addEventListener('hashchange',()=>{clearTimeout(timeout);resolve();},{once:true});
          location.hash=path;
        });
      }
      const root=document.documentElement;
      if(root.lang!==lang||root.dir!==(lang==='ar'?'rtl':'ltr')||root.dataset.theme!==theme)bad(path,'language, direction or theme');
      if(!main.querySelector('h1')||main.querySelector('[data-retry]'))bad(path,'render');
      const visibleText=main.innerText;
      if(/\bundefined\b|\[object Object\]|\bNaN\b|\{\w+\}|�|https?:\/\/|[a-z0-9-]+\.(?:com|org|wiki|net)\b/i.test(visibleText))bad(path,'text '+visibleText.match(/.{0,18}(?:\bundefined\b|\[object Object\]|\bNaN\b|\{\w+\}|�|https?:\/\/|[a-z0-9-]+\.(?:com|org|wiki|net)\b).{0,26}/i)?.[0]);
      const language=document.querySelector('#language');
      const code=getComputedStyle(language.parentElement,':after').content;
      if(code.includes(lang.toUpperCase())&&getComputedStyle(language).color!=='rgba(0, 0, 0, 0)')bad(path,'overlapping language labels');
      if(articles){
        const id=path.slice(7);
        const article=main.querySelector('[data-guide-id]');
        if(article?.dataset.guideId!==id||!article.open||!article.querySelector('[data-share-guide]')||!article.querySelector('p,li')||
           main.querySelectorAll('[data-guide-id]').length!==1||!main.querySelector('.local-back'))bad(path,'article');
        if(article?.querySelector('img:not([alt]),img:not([width]),img:not([height])'))bad(path,'image metadata');
        if(!article?.querySelector('.reading-next a[href^="#guides/"]'))bad(path,'related');
        if(article?.querySelector('figure img:not(a img)'))bad(path,'picture without zoom');
        if(article?.querySelector('li:nth-child(7)'))bad(path,'long list');
        let previous=1;
        for(const h of article?.querySelectorAll('h2,h3,h4,h5,h6')||[]){
          const level=Number(h.tagName[1]);
          if(level>previous+1)bad(path,'heading '+previous+' to '+level);
          previous=level;
        }
        for(const table of article?.querySelectorAll('table')||[]){
          if(!table.closest('[tabindex="0"][role="region"][aria-label]')||!table.querySelector('th[scope="col"]'))bad(path,'table accessibility');
        }
        if(id==='store-buy-priorities'&&!/blueprint/i.test(article.textContent))bad(path,'missing Blueprints');
      }
      if(path==='home'){
        const cards=main.querySelectorAll('.port-link');
        if(cards.length!==5)bad(path,'category count');
        if(lang==='de'&&innerHeight>=812&&innerWidth===375&&cards[4].getBoundingClientRect().bottom>innerHeight)bad(path,'fold 5');
        if(innerHeight>=568&&cards[2].getBoundingClientRect().bottom>innerHeight)bad(path,'fold 3');
      }
      const periods=main.querySelector('.week-links');
      if(periods){
        if(periods.querySelectorAll('a').length!==14)bad(path,'S2 week count');
        periods.querySelector('details').open=true;
        if(periods.scrollWidth>periods.clientWidth+1)bad(path,'S2 weeks clipped');
      }
      if(path==='quick'){
        const list=main.querySelectorAll('[data-check]');
        if(list.length!==3||!main.querySelector('[data-shield-check]'))bad(path,'quick');
        if(innerHeight>=568&&list[0]?.getBoundingClientRect().bottom>innerHeight)bad(path,'fold action');
      }
      if(path==='guides'&&(main.querySelectorAll('*').length>=500||main.querySelector('[data-guide-id],article img')))bad(path,'eager guide');
      if(document.documentElement.scrollWidth>innerWidth+1)bad(path,'scroll');
      for(const el of document.querySelectorAll('main h1,main h2,main h3,main p,main button,main a,main summary,main .task-text,main li,main strong,main .topic-row,main figure,main img,.site-header a,.site-header select,.site-header button,main .port-link span')){
        if(el.closest('details:not([open])')&&!el.matches('details:not([open])>summary'))continue;
        if(el.closest('[hidden],.week-selector,.reader-table,.guide-context-bar,.sr-only'))continue;
        const rect=el.getBoundingClientRect();
        if(rect.width<1||rect.height<1)continue;
        if(rect.left< -2||rect.right>innerWidth+2||el.clientWidth>0&&el.scrollWidth>el.clientWidth+3&&getComputedStyle(el).overflowX==='hidden')
          bad(path,'overflow '+el.tagName+' '+el.className+' '+Math.round(rect.left)+'..'+Math.round(rect.right));
        if(el.matches('button,summary,.port-link,.topic-row,.week-links a,.site-header a,.site-header select')&&(rect.height<43.95||rect.width<43.95))bad(path,'touch '+el.tagName+' '+el.className+' '+Math.round(rect.width)+'x'+Math.round(rect.height));
      }
    }
    return [...issues];
  },{paths,lang,theme,articles});
  found.forEach(issue);
  counts[articles?'guides':'layouts']+=paths.length;
}
async function layouts(){
  for(const lang of Object.keys(LANGUAGES)){
    let page=await openPage(lang);
    try{
      let pending=0;
      for(const theme of ['dark','light']){
        if(theme==='light')await page.click('#theme-toggle');
        for(const [width,height] of sizes){
          if(!matrix&&!['de','ar'].includes(lang)&&![320,390,1440].includes(width))continue;
          if(engine==='webkit'&&pending>=48){
            await page.context().close();
            page=await openPage(lang,theme);
            pending=0;
          }
          const paths=width===320||matrix?[...views,...subviews]:views;
          pending+=paths.length;
          await page.setViewportSize({width,height});
          await inspect(page,paths,lang,theme);
        }
      }
      console.log(lang,'layouts',counts.layouts,'issues',problems.size);
    }finally{await page.context().close();}
  }
}
async function guides(){
  for(const lang of Object.keys(LANGUAGES)){
    for(const theme of matrix?['dark','light']:['dark']){
      const page=await openPage(lang,theme);
      try{
        await inspect(page,ids.map(id=>'guides/'+id),lang,theme,true);
        console.log(lang,theme,'guides',counts.guides,'issues',problems.size);
      }finally{await page.context().close();}
    }
  }
}
async function images(){
  const page=await openPage();
  try{
    const pictures=await page.evaluate(async ids=>{
      const originals=new Map();
      for(const id of ids){
        await new Promise(resolve=>{window.addEventListener('hashchange',resolve,{once:true});location.hash='guides/'+id;});
        for(const img of document.querySelectorAll('main figure img')){
          const width=+img.getAttribute('width'),height=+img.getAttribute('height');
          for(const url of [img.src,img.closest('a')?.href]){
            if(!url||!url.startsWith(location.origin+'/assets/member/'))throw Error('Missing local graphic for '+id);
            originals.set(url,{ratio:width/height,id});
          }
        }
      }
      const media=[...originals.entries()];
      const errors=[];
      for(let i=0;i<media.length;i+=6){
        await Promise.all(media.slice(i,i+6).map(async([url,{ratio,id}])=>{
          const img=new Image();
          img.src=url;
          try{await img.decode();}catch{errors.push(id+' cannot decode '+url);return;}
          if(!img.naturalWidth||Math.abs(img.naturalWidth/img.naturalHeight/ratio-1)>.02)errors.push(id+' bad aspect ratio '+url);
        }));
      }
      return {images:media.length,errors};
    },ids);
    counts.images=pictures.images;
    pictures.errors.forEach(issue);
  }finally{await page.context().close();}
}
try{
  if(process.argv.includes('--tasks'))await (await import('./harbor-scenarios.mjs')).checklistScenarios(openPage);
  if(process.argv.includes('--flows'))await (await import('./harbor-scenarios.mjs')).scenarios(openPage);
  if(process.argv.includes('--images'))await images();
  if(process.argv.includes('--layouts'))await layouts();
  if(process.argv.includes('--guides'))await guides();
}finally{
  await browser.close();
  if(server)server.close();
}
console.log(engine,base,counts,problems.size+' issues');
if(problems.size){
  const summary=new Map();
  for(const p of problems){
    const reason=p.split(' ').slice(4,7).join(' ');
    if(!summary.has(reason))summary.set(reason,p);
  }
  console.error([...summary.values()].slice(0,40));
  console.error([...problems].slice(0,8));
  process.exitCode=1;
}
