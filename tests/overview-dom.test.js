import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { LANGUAGES } from '../assets/i18n.js';
import { guideState, checklistKey } from '../assets/engine.js';
import { ALLIANCE_CONFIG } from '../assets/config.js';

test('member workflow: legacy checks, shared tasks, availability, guides, languages and reset',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:'https://lunas-empire.github.io/#today',pretendToBeVisual:true});
  const win=dom.window;
  const errors=[];
  win.addEventListener('error',event=>errors.push(event.error));
  win.matchMedia=()=>({matches:false});
  win.scrollTo=()=>{};
  win.HTMLElement.prototype.scrollIntoView=()=>{};
  const saved=new Map();
  const expose=(key,value)=>{saved.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});};
  for (const key of ['window','document','navigator','location','HTMLImageElement']) expose(key,key==='window'?win:win[key]);
  expose('requestAnimationFrame',callback=>win.requestAnimationFrame(callback));
  expose('ResizeObserver',class {observe(){} disconnect(){}});
  expose('IntersectionObserver',class {observe(){} disconnect(){}});
  let tick;
  expose('setInterval',(callback,delay)=>{if(delay===15000)tick=callback;return 0;});
  expose('__GUIDE_TEST_DATE__','2026-09-30T19:30:00Z');
  const state=guideState();
  const store=win.localStorage;
  store.setItem('rzsn-language',JSON.stringify('de'));
  store.setItem('rzsn-theme',JSON.stringify('dark'));
  store.setItem(checklistKey('vs',state),JSON.stringify({radarClaim:true}));
  store.setItem(checklistKey('season',state),JSON.stringify({mason:true}));
  store.setItem(checklistKey('seasonDaily',state),JSON.stringify({pumpkinLikes:true}));
  const q=selector=>win.document.querySelector(selector);
  const change=element=>element.dispatchEvent(new win.Event('change',{bubbles:true}));
  const nav=async hash=>{
    if (win.location.hash===hash) return;
    await new Promise(resolve=>{win.addEventListener('hashchange',resolve,{once:true});win.location.hash=hash;});
  };
  const until=async predicate=>{
    for (let i=0;i<50;i++) {if(predicate()) return;await new Promise(resolve=>setTimeout(resolve,10));}
    assert.ok(predicate(),'UI update did not complete');
  };
  try {
    await import('../assets/app.js');
    assert.equal(q('h1').textContent,'Tagesstrategie');
    assert.equal(q('.main-nav'),null);
    assert.equal(q('.brand [data-home-label]').textContent,'Heimathafen');
    assert.equal(q('[data-arms-state]').dataset.state,'ended');
    assert.equal(Number(q('[data-hud-vs-target]').dataset.hudVsTarget),ALLIANCE_CONFIG.vsDailyMinimum);
    assert.equal(Number(q('[data-server-time]').dataset.serverMinute),state.serverMinute);
    assert.equal(q('[data-server-time]').textContent,'17:30 ST');
    assert.equal(q('[data-task-progress]'),null,'Today displays checklist progress once in the compact HUD');
    assert.match(q('[data-hud-task-count]').textContent,/^\d+ \/ \d+$/);
    assert.equal(q('.command-hud__heading'),null,'duplicate command-center heading removed');
    assert.ok(q('.command-hud[aria-label]'),'HUD keeps an accessible localized label');
    assert.equal(q('[data-check]'),null);
    assert.ok(q('.task-bridge[href^="#daily"] .port-art'));
    await nav('#daily');
    assert.equal(q('h1').textContent,'Tagesaufgaben');
    assert.ok(q('[data-check="radarClaim"]').checked,'old VS check appears in daily tasks');
    assert.equal(q('[data-check="mason"]'),null,'weekly progress is separate');
    await nav('#daily?scope=week');
    assert.ok(q('[data-check="mason"]').checked,'old weekly progress stays checked');
    await nav('#daily');
    assert.ok(q('[data-check="pumpkinLikes"]').checked,'old Season daily progress stays checked');
    assert.equal(q('[data-check="wishHero"]'),null,'future unlock is not an active task');
    q('[data-task-filter-button="all"]').click();
    const radar=q('[data-check="radarClaim"]');radar.checked=false;change(radar);
    await nav('#vs');
    assert.equal(q('[data-check]'),null);
    assert.equal(q('[data-task-bridge="vs"] progress').value,0,'uncheck reaches VS summary');
    await nav(q('[data-task-bridge="vs"]').hash);
    assert.equal(q('[data-check="minister"]'),q('[data-check]'));
    assert.equal(q('[data-check="radarClaim"]').checked,false);
    const radarVs=q('[data-check="radarClaim"]');radarVs.checked=true;change(radarVs);
    await nav('#daily');
    assert.ok(q('[data-check="radarClaim"]').checked,'focused VS check propagates to full daily list');
    const total=Number(q('[data-task-progress] progress').max);
    q('[data-check="tower"]').closest('li').querySelector('[data-unavailable-toggle]').click();
    assert.equal(Number(q('[data-task-progress] progress').max),total-1);
    q('[data-task-filter-button="unavailable"]').click();
    assert.equal(q('[data-check="tower"]').closest('li').hidden,false);
    q('[data-check="tower"]').closest('li').querySelector('[data-unavailable-toggle]').click();
    assert.equal(Number(q('[data-task-progress] progress').max),total);
    await nav('#season');
    assert.equal(q('[data-check]'),null);
    assert.ok(q('[data-task-bridge="season"]'));
    assert.equal(win.document.querySelectorAll('[data-chapter-week]').length,8);
    assert.equal(q('[data-chapter-week="2"]').getAttribute('aria-current'),'step');
    const nextTitles=[...win.document.querySelectorAll('.next-event summary strong')].map(el=>el.textContent);
    assert.equal(new Set(nextTitles.slice(0,2)).size,2,'same-day milestones have distinct titles');
    assert.equal(q('.roadmap-disclosure').open,false);
    await nav('#guides');
    assert.equal(win.document.querySelectorAll('[data-guide-topic-select]').length,5,'five topic categories replace old filters');
    assert.equal(q('[data-guide-home]').hidden,false,'category selection visible initially');
    assert.equal(q('[data-guide-topic="power"]'),null,'topic guides are lazy');
    assert.ok(win.document.querySelectorAll('main *').length<500);
    q('#search').value='Mason';q('#search').dispatchEvent(new win.Event('input',{bubbles:true}));
    assert.equal(q('[data-guide-link="mason"]').hash,'#guides/mason');
    assert.equal(q('[data-guide-id]'),null);
    await nav('#guides/tech/mastery');
    assert.ok(q('[data-guide-id="tech"]').open);
    assert.ok(q('[data-section-id="mastery"]').open);
    for (const lang of Object.keys(LANGUAGES)) {
      q('#language').value=lang;change(q('#language'));
      await until(()=>win.document.documentElement.lang===lang);
      for (const view of ['home','quick','today','daily','vs','season','guides']) {
        await nav(`#${view}`);
        assert.equal(q('.main-nav'),null);
        assert.equal(q('.brand[href="#home"] .port-back').hidden,view==='home');
        assert.ok(q('[data-home-label]').textContent.trim());
        assert.ok(q('h1').textContent.trim(),`${lang} ${view}: heading`);
        assert.ok(!q('main').textContent.includes('undefined'),`${lang} ${view}: missing text in ${q('main').textContent}`);
        assert.equal(q('html').dir,lang==='ar'?'rtl':'ltr');
      }
    }
    await nav('');
    assert.deepEqual([...win.document.querySelectorAll('.port-link')].map(a=>a.hash),['#quick','#vs','#season','#daily','#guides']);
    for(const id of ['quick','vs','season','daily','guides']){
      const clickAndWait=async el=>{
        const target=el.hash;
        el.click();
        await until(()=>win.location.hash===target);
      };
      await clickAndWait(q('.port-link[href="#'+id+'"]'));
      assert.equal(q('html').dataset.view,id);
      assert.equal(q('.port-back').hidden,false);
      await clickAndWait(q('.brand'));
      assert.equal(q('html').dataset.view,'home');
      assert.equal(win.document.querySelectorAll('.port-link').length,5);
    }
    await nav('#quick');
    const picks=()=>[...win.document.querySelectorAll('[data-check]')];
    const ids=picks().map(el=>el.dataset.check);
    assert.equal(ids.length,3);
    for(const input of picks()) if (!input.checked) input.click();
    assert.equal(q('[data-quick-done]').hidden,false);
    assert.deepEqual(picks().map(el=>el.dataset.check),ids);
    await nav('#daily');
    for(const id of ids) {
      if(!q('[data-check="'+id+'"]'))await nav('#daily?scope=week');
      assert.ok(q('[data-check="'+id+'"]').checked);
      await nav('#daily');
    }
    await nav('#today');
    globalThis.__GUIDE_TEST_DATE__='2026-10-01T03:00:00Z';tick();
    await nav('#daily');
    assert.equal(q('[data-check="pumpkinLikes"]').checked,false,'daily check resets at 00:00 ST');
    await nav('#daily?scope=week');
    assert.equal(q('[data-check="mason"]').checked,true,'weekly check survives daily reset');
    assert.ok(q('[data-check="wishHero"]'),'day 11 activates Wish Hero');
    assert.deepEqual(errors,[]);
  } finally {
    dom.window.close();
    for (const [key,descriptor] of saved) {
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
    }
  }
});
